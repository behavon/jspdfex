/**
 * 문서 레이아웃 패스 (Phase 3): <Document>의 <Page>/<Flow> 자식을 출력 페이지 목록으로 확정한다.
 * Paint는 세션이 이 결과를 받아 수행하므로 totalPages·북마크 페이지·목차 번호는 Paint 시점에 모두 알려져 있다.
 *
 *  Flow 한 페이지 = [header] + 콘텍츠 띠들(단일/다단/span=all) + [각주] + [footer], 배경에 [watermark]
 *  각주 높이는 블록이 놓이면서 늘어나므로 같은 페이지를 최대 3회 재적재해 수렴시킨다.
 */

import { breakPartsOf, measureNode, type NodeSlice, type PdfRenderContext } from './compiler.js';
import { balanceBand, fillBand, fillColumn, leadHeight, makeBlock, policyOf, sliceHeight, type Cursor, type FlowBlock } from './flow-engine.js';
import { resolveTracks, trackOffset, type Rect } from './layout-math.js';
import { normalizeSpacing, parseTracks, type Spacing } from './shorthand.js';
import { walkNodes, type PdfNode } from './vnode.js';
import type { LayoutDiagnostic } from './diagnostics.js';
import type { FlowMargin, FlowProps, PageProps, PageStampInfo, PaperFormat } from '../nodes/document.js';
import { Col, type BoxProps } from '../nodes/box.js';
import { Text } from '../nodes/text.js';

export interface PageSpec {
  paper: PaperFormat | undefined;
  orientation: 'portrait' | 'landscape' | undefined;
  designWidth: number | undefined;
}

export interface PlacedItem {
  node: PdfNode;
  rect: Rect;
  slice: NodeSlice | null;
}

export interface LaidPage {
  /** 1-based 출력 페이지 번호 */
  number: number;
  spec: PageSpec;
  ctx: PdfRenderContext;
  items: PlacedItem[];
  /** 고정 Page 노드면 그 노드 */
  page: PdfNode | null;
  flow: PdfNode<FlowProps> | null;
  info: PageStampInfo;
  headerRect: Rect | null;
  footerRect: Rect | null;
  contentRect: Rect;
  footnotes: PdfNode | null;
  footnoteRect: Rect | null;
  /** 단 구분선용 */
  colDividers: Array<{ x: number; y1: number; y2: number; spec: string }>;
}

export interface LayoutEnv {
  ctxFor(spec: PageSpec): PdfRenderContext;
  defaultDesignWidth: number;
}

const EPS = 0.01;

export function specOf(props: { paper?: PaperFormat; orientation?: 'portrait' | 'landscape'; designWidth?: number }): PageSpec {
  return { paper: props.paper, orientation: props.orientation, designWidth: props.designWidth };
}

export function marginOf(m: FlowMargin | undefined): Spacing {
  if (m === undefined) return normalizeSpacing({ p: 40 });
  if (typeof m === 'number') return normalizeSpacing({ p: m });
  return normalizeSpacing({ p: 40, px: m.x, py: m.y, pt: m.top, pr: m.right, pb: m.bottom, pl: m.left });
}

/** 트리를 미리 걸어 bookmark 노드(깊이 포함)를 문서 순서로 등록한다. */
export function indexBookmarks(tree: PdfNode, ctx: PdfRenderContext): void {
  const state = ctx.docState;
  state.bookmarks = [];
  const visit = (node: PdfNode, depth: number) => {
    const bm = (node.props as { bookmark?: unknown }).bookmark;
    let d = depth;
    if (typeof bm === 'string' && bm.length > 0) {
      state.bookmarks.push({ node, title: bm, page: 0, depth });
      d = depth + 1;
    }
    for (const c of node.children) if (typeof c !== 'string') visit(c, d);
  };
  visit(tree, 0);
}

/** 배치된 노드(또는 조각)의 하위 북마크·id에 페이지를 부여한다. */
function assignPages(node: PdfNode, slice: NodeSlice | null, page: number, ctx: PdfRenderContext): void {
  const state = ctx.docState;
  const mark = (n: PdfNode) => {
    if (!state.bookmarkPages.has(n) && typeof (n.props as { bookmark?: unknown }).bookmark === 'string') {
      state.bookmarkPages.set(n, page);
      const entry = state.bookmarks.find((b) => b.node === n);
      if (entry) entry.page = page;
    }
    const id = (n.props as { id?: unknown }).id;
    if (typeof id === 'string' && !state.idPages.has(id)) state.idPages.set(id, page);
  };
  if (slice && (node.type === 'col' || node.type === 'section')) {
    if (slice.isFirst) mark(node);
    const kids = node.children.filter((c): c is PdfNode => typeof c !== 'string');
    for (let i = slice.from; i < slice.to; i++) {
      const k = kids[i];
      if (k) walkNodes(k, mark);
    }
    return;
  }
  if (slice && !slice.isFirst) return;
  walkNodes(node, mark);
}

/** 노드(또는 조각)에 들어 있는 각주 항목 */
function footnotesIn(node: PdfNode, slice: NodeSlice | null, ctx: PdfRenderContext): Array<{ n: number; node: PdfNode }> {
  const out: Array<{ n: number; node: PdfNode }> = [];
  const collect = (n: PdfNode) => {
    const list = ctx.docState.footnotes.get(n);
    if (list) out.push(...list);
  };
  if (slice && (node.type === 'col' || node.type === 'section')) {
    const kids = node.children.filter((c): c is PdfNode => typeof c !== 'string');
    for (let i = slice.from; i < slice.to; i++) {
      const k = kids[i];
      if (k) walkNodes(k, collect);
    }
    return out;
  }
  if (slice && !slice.isFirst) return out;
  walkNodes(node, collect);
  return out;
}

function footnoteBlock(entries: Array<{ n: number; node: PdfNode }>, ctx: PdfRenderContext): PdfNode | null {
  if (entries.length === 0) return null;
  const size = ctx.theme.font.caption;
  return Col(
    { gap: 3, pt: 6, borderTop: `0.5 solid ${ctx.tokens.border ?? '#D8D8D8'}` } as BoxProps,
    ...entries.map((e) => Text({ size, color: 'muted', lineHeight: 1.3 }, `${e.n}. `, ...e.node.children)),
  );
}

/**
 * 블록을 재는 동안 나온 진단(쪽 = Flow의 첫 쪽)을, 그 노드가 놓인 쪽으로 고친다. 나뉜 Col·Section은 조각에 든 자식만,
 * 나뉜 Table은 조각에 든 행의 셀만 이 쪽이다. 그 밖의 나뉜 블록(Text 등)은 첫 조각의 쪽을 쓴다.
 */
function placeDiagnostics(node: PdfNode, slice: NodeSlice | null, page: number, unplaced: Map<PdfNode, LayoutDiagnostic[]>, ctx: PdfRenderContext): void {
  if (unplaced.size === 0) return;
  const hit = (n: PdfNode) => {
    const list = unplaced.get(n);
    if (!list) return;
    for (const d of list) ctx.diagnostics.movePage(d, page);
    unplaced.delete(n);
  };
  type Cells = { head: PdfNode[]; body: Array<Array<{ node: PdfNode }>>; foot: PdfNode[] };
  // 표의 셀 노드는 트리에 없다 (docState.tableCells에 있다)
  const deep = (n: PdfNode) =>
    walkNodes(n, (x) => {
      hit(x);
      const cells = x.type === 'table' ? (ctx.docState.tableCells.get(x) as Cells | undefined) : undefined;
      if (cells) for (const c of [...cells.head, ...cells.body.flatMap((r) => r.map((b) => b.node)), ...cells.foot]) deep(c);
    });
  if (slice && (node.type === 'col' || node.type === 'section')) {
    if (slice.isFirst) hit(node);
    const kids = node.children.filter((c): c is PdfNode => typeof c !== 'string');
    for (let i = slice.from; i < slice.to; i++) {
      const k = kids[i];
      if (k) deep(k);
    }
    return;
  }
  if (slice && node.type === 'table') {
    const cells = ctx.docState.tableCells.get(node) as Cells | undefined;
    if (slice.isFirst) {
      hit(node);
      for (const c of cells?.head ?? []) deep(c);
    }
    for (let i = slice.from; i < slice.to; i++) for (const b of cells?.body[i] ?? []) deep(b.node);
    if (slice.isLast) for (const c of cells?.foot ?? []) deep(c);
    return;
  }
  if (slice && !slice.isFirst) return;
  deep(node);
}

function buildInfoNode(builder: ((info: PageStampInfo) => PdfNode | null) | undefined, info: PageStampInfo): PdfNode | null {
  return builder ? builder(info) : null;
}

export function layoutDocument(tree: PdfNode, env: LayoutEnv): LaidPage[] {
  const pages: LaidPage[] = [];
  const children = tree.children.filter((c): c is PdfNode => typeof c !== 'string');
  const defaultCtx = env.ctxFor(specOf({}));
  indexBookmarks(tree, defaultCtx);

  for (const child of children) {
    if (child.type === 'page') layoutFixedPage(child as PdfNode<PageProps>, env, pages);
    else if (child.type === 'flow') layoutFlow(child as PdfNode<FlowProps>, env, pages);
    else throw new Error(`behavon-jspdfex: <Document> children must be <Page> or <Flow>, got "${child.type}"`);
  }
  const total = pages.length;
  for (const p of pages) {
    p.info.totalPages = total;
    p.ctx.docState.totalPages = total;
  }
  return pages;
}

function layoutFixedPage(page: PdfNode<PageProps>, env: LayoutEnv, pages: LaidPage[]): void {
  const spec = specOf(page.props);
  const ctx = env.ctxFor(spec);
  const number = pages.length + 1;
  ctx.docState.currentPage = number;
  ctx.diagnostics.page = number;
  const pageW = ctx.coords.designWidth;
  const pageH = ctx.coords.pageHeightPx;
  measureNode(page, ctx, { maxW: pageW, maxH: pageH, stretchW: true });
  const entries = footnotesIn(page, null, ctx);
  let footnotes: PdfNode | null = null;
  let footnoteRect: Rect | null = null;
  if (entries.length > 0) {
    footnotes = footnoteBlock(entries, ctx);
    const pad = normalizeSpacing(page.props);
    const innerW = pageW - pad.left - pad.right;
    const fh = measureNode(footnotes as PdfNode, ctx, { maxW: innerW, maxH: pageH, stretchW: true }).h;
    footnoteRect = { x: pad.left, y: pageH - pad.bottom - fh, w: innerW, h: fh };
    measureNode(page, ctx, { maxW: pageW, maxH: pageH - fh, stretchW: true });
  }
  assignPages(page, null, number, ctx);
  pages.push({
    number,
    spec,
    ctx,
    items: [{ node: page, rect: { x: 0, y: 0, w: pageW, h: pageH }, slice: null }],
    page,
    flow: null,
    info: { page: number, totalPages: 0, flowPage: 1 },
    headerRect: null,
    footerRect: null,
    contentRect: { x: 0, y: 0, w: pageW, h: pageH },
    footnotes,
    footnoteRect,
    colDividers: [],
  });
}

function layoutFlow(flow: PdfNode<FlowProps>, env: LayoutEnv, pages: LaidPage[]): void {
  const props = flow.props;
  const spec = specOf(props);
  const ctx = env.ctxFor(spec);
  const pageW = ctx.coords.designWidth;
  const pageH = ctx.coords.pageHeightPx;
  const m = marginOf(props.margin);
  const gap = props.gap ?? 0;
  const contentX = m.left;
  const contentW = Math.max(0, pageW - m.left - m.right);
  const tracks = parseTracks(props.cols ?? 1).map((t) => (t.kind === 'auto' ? { kind: 'fr' as const, value: 1 } : t));
  const colGap = props.colGap ?? 24;
  const widths = resolveTracks(tracks, contentW, colGap);
  const colCount = widths.length;
  // 비균등 단(cols="2fr 1fr")은 가장 좁은 단 폭으로 계획한다 (넓은 단에서 재측정하면 높이가 같거나 작아져 넘치지 않는다; MultiCol과 같은 규칙)
  const planColW = Math.min(...widths);
  let sectionTitle = props.sectionTitle;
  let flowPage = 0;

  // header/footer 높이는 자릿수가 바뀌어도 거의 같으므로 임시 info로 1회 측정한다
  const probeInfo: PageStampInfo = { page: pages.length + 1, totalPages: 999, flowPage: 1, ...(sectionTitle !== undefined ? { sectionTitle } : {}) };
  const headerNode = buildInfoNode(props.header, probeInfo);
  const footerNode = buildInfoNode(props.footer, probeInfo);
  const headerH = headerNode ? measureNode(headerNode, ctx, { maxW: contentW, maxH: pageH, stretchW: true }).h : 0;
  const footerH = footerNode ? measureNode(footerNode, ctx, { maxW: contentW, maxH: pageH, stretchW: true }).h : 0;
  const contentTop = m.top + headerH;
  const contentBottom = pageH - m.bottom - footerH;
  const fullH = Math.max(0, contentBottom - contentTop);
  if (fullH <= EPS) {
    throw new Error(`behavon-jspdfex: <Flow> has no content height: margin + header (${Math.round(contentTop)}px) + footer (${Math.round(pageH - contentBottom)}px) fill the ${Math.round(pageH)}px page`);
  }

  // 블록 측정 (문서 순서 = 각주 번호 순서). 이때는 블록이 놓일 쪽을 모른다: 진단 쪽을 이 Flow의 첫 쪽으로 적어 두고,
  // 블록이 놓일 때 그 쪽으로 고친다 (placeDiagnostics).
  ctx.diagnostics.page = pages.length + 1;
  const diagFrom = ctx.diagnostics.items.length;
  const kids = flow.children.filter((c): c is PdfNode => typeof c !== 'string');
  const blocks: FlowBlock[] = kids.map((k) => {
    if (k.type === 'pagebreak') return makeBlock(k, 0, null, 0, ctx);
    const spanAll = (k.props as { span?: unknown }).span === 'all' || colCount === 1;
    const w = spanAll ? contentW : planColW;
    // 표 회전: 단일 단 Flow의 직속 자식일 때만 돌린다. 표 폭 = 쪽 내용 높이 (다단이면 table.ts가 TABLE_ROTATE_IN_COLUMNS를 남기고 돌리지 않는다)
    const rotated = k.type === 'table' && (k.props as { rotate?: unknown }).rotate === true && colCount === 1;
    if (rotated) ctx.docState.rotatedTableWidth.set(k, fullH);
    else ctx.docState.rotatedTableWidth.delete(k);
    let s = measureNode(k, ctx, { maxW: w, maxH: fullH, stretchW: true });
    const fn = footnotesIn(k, null, ctx);
    let footH = 0;
    if (fn.length > 0) {
      const fb = footnoteBlock(fn, ctx) as PdfNode;
      footH = measureNode(fb, ctx, { maxW: contentW, maxH: pageH, stretchW: true }).h;
    }
    if (rotated && footH > EPS) {
      // 돌린 표의 각주는 첫 조각의 쪽 아래에 예약되어 그 쪽의 내용 높이가 footH만큼 준다. 표 폭(돌리기 전)은 조각마다 같아야 하므로
      // 각주를 뺀 높이로 다시 잰다 (BUG-034). 셀 노드·각주 번호는 문서 상태에 남아 있어 그대로 다시 쓴다
      ctx.docState.rotatedTableWidth.set(k, Math.max(0, fullH - footH));
      s = measureNode(k, ctx, { maxW: w, maxH: fullH, stretchW: true });
    }
    return makeBlock(k, s.h, breakPartsOf(k, ctx), footH, ctx, rotated);
  });

  const unplaced = new Map<PdfNode, LayoutDiagnostic[]>();
  for (const d of ctx.diagnostics.items.slice(diagFrom)) {
    const n = ctx.diagnostics.nodeOf(d);
    if (n) unplaced.set(n, [...(unplaced.get(n) ?? []), d]);
  }

  let cursor: Cursor = { idx: 0, from: 0 };
  const onForced = (b: FlowBlock, measured: number, limit: number) => {
    ctx.diagnostics.report('UNBREAKABLE_OVERFLOW', b.node, measured, limit);
  };

  while (cursor.idx < blocks.length) {
    // 선두 PageBreak는 빈 페이지를 만들지 않고 sectionTitle만 바꾼다
    while (cursor.idx < blocks.length && (blocks[cursor.idx] as FlowBlock).pageBreak) {
      const pb = (blocks[cursor.idx] as FlowBlock).node.props as { sectionTitle?: string };
      if (pb.sectionTitle !== undefined) sectionTitle = pb.sectionTitle;
      cursor = { idx: cursor.idx + 1, from: 0 };
    }
    if (cursor.idx >= blocks.length) break;

    const number = pages.length + 1;
    flowPage++;
    ctx.docState.currentPage = number;
    ctx.diagnostics.page = number;
    const info: PageStampInfo = { page: number, totalPages: 0, flowPage, ...(sectionTitle !== undefined ? { sectionTitle } : {}) };

    // 각주 높이 수렴 루프
    let footH = 0;
    let need = 0;
    let result: { items: PlacedItem[]; cursor: Cursor; dividers: LaidPage['colDividers']; entries: Array<{ n: number; node: PdfNode }> } | null = null;
    let laidBottom = contentBottom;
    for (let attempt = 0; attempt < 3; attempt++) {
      laidBottom = contentBottom - footH;
      result = fillPage(blocks, cursor, contentX, contentTop, contentBottom - footH, contentW, widths, colGap, gap, props.fill ?? 'sequential', onForced, ctx, props.colDivider);
      need = result.entries.length > 0 ? measureNode(footnoteBlock(result.entries, ctx) as PdfNode, ctx, { maxW: contentW, maxH: pageH, stretchW: true }).h : 0;
      if (need <= footH + EPS) break;
      footH = need;
    }
    // 예약(footH)보다 실제 각주가 작아졌으면 각주 상자를 실제 높이로 줄여 바닥글 바로 위에 붙인다 (콘텍츠는 더 큰 예약으로 배치됐으므로 겹치지 않는다)
    footH = Math.min(footH, need);
    const r = result as NonNullable<typeof result>;
    reportSeparatedHeading(r.items, blocks, r.cursor, laidBottom, gap, ctx);
    for (const it of r.items) {
      assignPages(it.node, it.slice, number, ctx);
      placeDiagnostics(it.node, it.slice, number, unplaced, ctx);
    }
    const footnotes = r.entries.length > 0 ? footnoteBlock(r.entries, ctx) : null;
    if (footnotes) measureNode(footnotes, ctx, { maxW: contentW, maxH: pageH, stretchW: true });
    pages.push({
      number,
      spec,
      ctx,
      items: r.items,
      page: null,
      flow,
      info,
      headerRect: headerNode ? { x: contentX, y: m.top, w: contentW, h: headerH } : null,
      footerRect: footerNode ? { x: contentX, y: pageH - m.bottom - footerH, w: contentW, h: footerH } : null,
      contentRect: { x: contentX, y: contentTop, w: contentW, h: fullH },
      footnotes,
      footnoteRect: footnotes ? { x: contentX, y: contentBottom - footH, w: contentW, h: footH } : null,
      colDividers: r.dividers,
    });
    if (r.cursor.idx === cursor.idx && r.cursor.from === cursor.from) {
      // 진전 없음 (이론상 fillColumn이 빈 단에서 강제 배치하므로 도달하지 않음)
      throw new Error('behavon-jspdfex: flow layout made no progress');
    }
    cursor = r.cursor;
    // PageBreak를 만났으면 소비하고 sectionTitle 갱신
    if (cursor.idx < blocks.length && (blocks[cursor.idx] as FlowBlock).pageBreak) {
      const pb = (blocks[cursor.idx] as FlowBlock).node.props as { sectionTitle?: string };
      if (pb.sectionTitle !== undefined) sectionTitle = pb.sectionTitle;
      cursor = { idx: cursor.idx + 1, from: 0 };
    }
  }
}

/**
 * 확정된 페이지가 제목(breakPolicy="avoidBreakAfter")으로 끝나고 그 뒤 내용이 다음 페이지로 넘어가면 HEADING_SEPARATED를 기록한다.
 *  - Flow 직속 제목 블록이 페이지 마지막에 놓였고 다음 블록이 PageBreak가 아닐 때
 *  - 분할 블록(Section·Col) 조각이 avoidBreakAfter 자식으로 끝날 때 (그 뒤 자식이 남았거나, 블록이 끝났고 다음 블록이 있을 때)
 * 각주 수렴·balance 탐색의 시험 배치가 아니라 확정 결과만 보므로 한 페이지에 한 번만 판정한다.
 */
function reportSeparatedHeading(items: PlacedItem[], blocks: FlowBlock[], cursor: Cursor, laidBottom: number, gap: number, ctx: PdfRenderContext): void {
  const last = items[items.length - 1];
  if (!last) return;
  const continues = last.slice !== null && !last.slice.isLast;
  const block = continues ? (blocks[cursor.idx] as FlowBlock) : blocks.find((b) => b.node === last.node);
  if (!block) return;
  let heading: PdfNode | null = null;
  let need = 0;
  if (last.slice === null) {
    if (block.policy === 'avoidBreakAfter') heading = block.node;
  } else {
    const child = block.parts?.itemNodes?.[last.slice.to - 1];
    if (child && policyOf(child) === 'avoidBreakAfter') heading = child;
  }
  if (!heading) return;
  if (continues) {
    const p = block.parts as NonNullable<FlowBlock['parts']>;
    const to = last.slice!.to;
    need = p.gap + sliceHeight(p, to, to + 1, false, to + 1 === p.items.length);
  } else {
    const next = blocks[cursor.idx];
    // 표 회전은 늘 새 쪽에서 시작하므로 제목과 떨어지는 것이 배치 규칙이다
    if (!next || next.pageBreak || next.rotated) return;
    need = gap + leadHeight(next);
  }
  const left = Math.max(0, laidBottom - (last.rect.y + last.rect.h));
  ctx.diagnostics.report('HEADING_SEPARATED', heading, need, left);
}

function fillPage(
  blocks: FlowBlock[],
  start: Cursor,
  contentX: number,
  contentTop: number,
  contentBottom: number,
  contentW: number,
  widths: number[],
  colGap: number,
  gap: number,
  fill: 'sequential' | 'balance',
  onForced: (b: FlowBlock, measured: number, limit: number) => void,
  ctx: PdfRenderContext,
  colDivider: string | undefined,
): { items: PlacedItem[]; cursor: Cursor; dividers: LaidPage['colDividers']; entries: Array<{ n: number; node: PdfNode }> } {
  const items: PlacedItem[] = [];
  const dividers: LaidPage['colDividers'] = [];
  const entries: Array<{ n: number; node: PdfNode }> = [];
  const colCount = widths.length;
  let cursor = start;
  let y = contentTop;
  const push = (p: { block: FlowBlock; slice: NodeSlice | null; y: number; h: number }, x: number, w: number, baseY: number) => {
    const rect: Rect = { x, y: baseY + p.y, w, h: p.h };
    items.push({ node: p.block.node, rect, slice: p.slice });
    entries.push(...footnotesIn(p.block.node, p.slice, ctx));
  };

  while (cursor.idx < blocks.length) {
    const b = blocks[cursor.idx] as FlowBlock;
    if (b.pageBreak) break;
    const gapBefore = items.length > 0 ? gap : 0;
    const avail = contentBottom - y - gapBefore;
    if (avail <= EPS) break;
    const pageEmpty = items.length === 0;
    if (colCount === 1 || b.spanAll) {
      const r = fillColumn(blocks, cursor, avail, { gap, stopAtSpanAll: false, single: b.spanAll && colCount > 1, onForced, freshStart: pageEmpty, rotatedAvail: contentW });
      if (r.placed.length === 0) break; // 남은 공간에 못 넣음 → 다음 페이지
      for (const p of r.placed) push(p, contentX, contentW, y + gapBefore);
      y += gapBefore + r.used;
      cursor = r.cursor;
      if (colCount === 1) break; // 단일 단: fillColumn이 멈춘 이유는 전부 '다음 페이지로'다 (끝·조각 잔여·안 맞음·PageBreak)
      if (cursor.from > 0) break; // span=all 조각이 남았다
      continue;
    }
    // 다단 띠
    let band = fillBand(blocks, cursor, colCount, avail, { gap, stopAtSpanAll: true, onForced, freshStart: pageEmpty });
    if (band.cursor.idx === cursor.idx && band.cursor.from === cursor.from) break; // 아무것도 못 넣음 → 다음 페이지
    if (fill === 'balance' && band.exhausted) {
      band = balanceBand(blocks, cursor, colCount, avail, { gap, stopAtSpanAll: true, onForced, freshStart: pageEmpty });
    }
    band.columns.forEach((col, ci) => {
      const x = contentX + trackOffset(widths, colGap, ci);
      for (const p of col) push(p, x, widths[ci] as number, y + gapBefore);
    });
    if (colDivider) {
      for (let ci = 1; ci < colCount; ci++) {
        dividers.push({ x: contentX + trackOffset(widths, colGap, ci) - colGap / 2, y1: y + gapBefore, y2: y + gapBefore + band.height, spec: colDivider });
      }
    }
    y += gapBefore + band.height;
    cursor = band.cursor;
    if (!band.exhausted) {
      const next = blocks[cursor.idx];
      if (!next || (!next.spanAll && !next.pageBreak)) break; // 마지막 단까지 찼다
    }
  }
  return { items, cursor, dividers, entries };
}
