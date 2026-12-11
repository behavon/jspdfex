/**
 * Document / Page / Flow / PageBreak / TableOfContents (Phase 3).
 *  - <Page>: 고정 페이지. 콘텐츠가 용지(각주 영역 제외)를 넘으면 PAGE_VERTICAL_OVERFLOW.
 *  - <Flow>: 자동 페이지 분할. 실제 적재는 src/core/paginate.ts가 수행한다 (header/footer/watermark/cols/balance/각주/세로·가로 혼합).
 *  - <PageBreak sectionTitle>: Flow 안 강제 페이지 전환 + 이후 페이지 sectionTitle 변경.
 *  - <TableOfContents>: bookmark 노드들의 확정 페이지 번호 + 점선 리더 + 클릭 점프 링크.
 */

import { pageRect, registerNode, type LayoutConstraints, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import type { Rect, Size } from '../core/layout-math.js';
import { applyTextColor, withGraphicsState } from '../core/paint.js';
import { parseColor, type GridTrackSpec } from '../core/shorthand.js';
import { defineContainer, defineLeaf, type PdfChild, type PdfNode } from '../core/vnode.js';
import { measureBox, paintBox, type BoxProps, type NodeMetaProps } from './box.js';
import { splitByFont } from './text.js';

export interface DocumentProps {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  children?: PdfChild;
}

export type PaperFormat = 'a4' | 'letter' | 'a3' | 'a5' | 'legal' | [number, number];

/** Page는 Col과 같은 규칙으로 콘텐츠를 세로로 쌓는다. 크기는 용지에 고정된다. */
export interface PageProps extends Omit<BoxProps, 'w' | 'h' | 'minH' | 'maxH' | 'flex' | 'wrap' | 'reverse' | 'radius' | 'overflow'> {
  /** 이 페이지만의 용지·방향 (기본 config.paper/orientation) */
  paper?: PaperFormat;
  orientation?: 'portrait' | 'landscape';
  designWidth?: number;
}

export interface PageStampInfo {
  /** 문서 전체 기준 1-based 페이지 */
  page: number;
  totalPages: number;
  /** 현재 Flow 안 페이지 번호 */
  flowPage: number;
  sectionTitle?: string;
}

export type FlowMargin = number | { top?: number; right?: number; bottom?: number; left?: number; x?: number; y?: number };

export interface FlowProps extends NodeMetaProps {
  paper?: PaperFormat;
  orientation?: 'portrait' | 'landscape';
  /** 미지정 시 config.designWidth */
  designWidth?: number;
  /** 기본 40 */
  margin?: FlowMargin;
  /** 블록 사이 세로 간격 (기본 0) */
  gap?: number;
  sectionTitle?: string;
  /** 다단 (기본 1). 'auto' 트랙은 1fr */
  cols?: GridTrackSpec;
  /** 단 간격 (기본 24) */
  colGap?: number;
  colDivider?: string;
  /** 'balance'면 마지막 페이지의 띠를 이진 탐색으로 균등 배분 */
  fill?: 'sequential' | 'balance';
  header?: (info: PageStampInfo) => PdfNode | null;
  footer?: (info: PageStampInfo) => PdfNode | null;
  /** 매 페이지 배경(콘텐츠 아래) 워터마크 */
  watermark?: PdfNode | ((info: PageStampInfo) => PdfNode | null);
  children?: PdfChild;
}

export interface PageBreakProps {
  sectionTitle?: string;
}

export interface TableOfContentsProps extends NodeMetaProps {
  leader?: 'dotted' | 'none';
  size?: number;
  rowGap?: number;
  /** 제외할 북마크 제목 */
  exclude?: string[];
  /** 깊이당 들여쓰기 (기본 18) */
  indent?: number;
  color?: string;
  pageColor?: string;
}

const EPS = 0.01;

const pageImpl: NodeImpl<PageProps> = {
  measure(node, ctx, c: LayoutConstraints): Size {
    // 자식 측정·캐시는 Col 규칙 그대로, 자기 크기는 용지 전체 (c.maxH = 각주 영역을 뺀 유효 높이)
    const natural = measureBox(node as PdfNode<BoxProps>, ctx, c, 'col');
    if (natural.h > c.maxH + EPS) ctx.diagnostics.report('PAGE_VERTICAL_OVERFLOW', node, natural.h, c.maxH);
    const size: Size = { w: c.maxW, h: c.maxH };
    const cached = ctx.layoutCache.get(node);
    if (cached) ctx.layoutCache.set(node, { ...cached, size });
    return size;
  },
  paint(node, ctx: PdfRenderContext, rect: Rect): void {
    // 각주가 있으면 measure의 c.maxH(= 용지 − 각주 높이)가 cached.size.h다. 자식은 그 높이 안에 놓고(justify/stretch가 각주를 덮지 않게), 배경·테두리는 용지 전체에 그린다.
    const cached = ctx.layoutCache.get(node);
    const content: Rect = cached && cached.size.h < rect.h - EPS ? { ...rect, h: cached.size.h } : rect;
    paintBox(node as PdfNode<BoxProps>, ctx, content, rect);
  },
};

const sessionOnly = (name: string): NodeImpl<object> => ({
  measure(): Size {
    throw new Error(`behavon-jspdfex: <${name}> is compiled by the session, not measured as a child`);
  },
  paint(): void {
    throw new Error(`behavon-jspdfex: <${name}> is compiled by the session, not painted as a child`);
  },
});

const pageBreakImpl: NodeImpl<PageBreakProps> = {
  measure(node, ctx): Size {
    ctx.layoutCache.set(node, { size: { w: 0, h: 0 }, data: undefined });
    return { w: 0, h: 0 };
  },
  paint(): void {},
};

interface TocRow {
  title: string;
  depth: number;
  node: PdfNode;
  h: number;
}

interface TocLayoutData {
  rows: TocRow[];
  size: number;
  rowGap: number;
  indent: number;
}

const tocImpl: NodeImpl<TableOfContentsProps> = {
  measure(node, ctx, c): Size {
    const p = node.props;
    const size = p.size ?? ctx.theme.font.body;
    const rowGap = p.rowGap ?? 8;
    const indent = p.indent ?? 18;
    const exclude = new Set(p.exclude ?? []);
    const font = { family: ctx.defaultFontFamily, style: 'normal', sizePx: size };
    const lineH = size * ctx.theme.font.lineHeight;
    const rows: TocRow[] = ctx.docState.bookmarks
      .filter((b) => !exclude.has(b.title) && b.node !== node)
      .map((b) => ({ title: b.title, depth: b.depth, node: b.node, h: lineH }));
    void font;
    const h = rows.reduce((s, r) => s + r.h, 0) + rowGap * Math.max(0, rows.length - 1);
    const data: TocLayoutData = { rows, size, rowGap, indent };
    const out: Size = { w: c.maxW, h };
    ctx.layoutCache.set(node, { size: out, data });
    return out;
  },
  paint(node, ctx, rect): void {
    const cached = ctx.layoutCache.get(node);
    if (!cached) throw new Error('behavon-jspdfex: paint before measure (toc)');
    const d = cached.data as TocLayoutData;
    const p = node.props;
    const font = { family: ctx.defaultFontFamily, style: 'normal', sizePx: d.size };
    const { doc, coords } = ctx;
    const color = parseColor(p.color ?? 'text', ctx.tokens);
    const pageColor = parseColor(p.pageColor ?? 'muted', ctx.tokens);
    withGraphicsState(ctx, () => {
      ctx.applyFont(font);
      const asc = ctx.fontMetrics(font).ascent;
      let y = rect.y;
      for (const row of d.rows) {
        const page = ctx.docState.bookmarkPages.get(row.node) ?? 0;
        const pageText = page > 0 ? String(page) : '—';
        const baseline = y + (row.h - d.size) / 2 + d.size * asc;
        const x = rect.x + row.depth * d.indent;
        ctx.applyFont(font);
        const pw = ctx.measureText(pageText);
        // 기본 패밀리에 없는 글자(라틴 글꼴이 먼저인 설정의 한글 제목 등)는 Text처럼 폴백 패밀리로 그린다
        applyTextColor(ctx, color);
        let tw = 0;
        for (const part of splitByFont(row.title, font, ctx)) {
          ctx.applyFont(part.font);
          doc.text(part.text, coords.tx(x + tw), coords.tx(baseline), { baseline: 'alphabetic', align: 'left' });
          tw += ctx.measureText(part.text);
        }
        ctx.applyFont(font);
        applyTextColor(ctx, pageColor);
        doc.text(pageText, coords.tx(rect.x + rect.w - pw), coords.tx(baseline), { baseline: 'alphabetic', align: 'left' });
        if ((p.leader ?? 'dotted') === 'dotted') {
          const from = x + tw + 6;
          const to = rect.x + rect.w - pw - 6;
          if (to > from) {
            doc.setDrawColor(pageColor.hex);
            doc.setLineWidth(coords.tx(0.6));
            doc.setLineDashPattern([coords.tx(1), coords.tx(3)], 0);
            doc.line(coords.tx(from), coords.tx(baseline), coords.tx(to), coords.tx(baseline), 'S');
            doc.setLineDashPattern([], 0);
          }
        }
        if (page > 0 && !ctx.dryRun) {
          ctx.docState.pendingLinks.push({ page: ctx.docState.currentPage, rect: pageRect(ctx.docState, { x: rect.x, y, w: rect.w, h: row.h }), target: `#page:${page}` });
        }
        y += row.h + d.rowGap;
      }
    });
  },
};

registerNode<PageProps>('page', pageImpl);
registerNode<DocumentProps>('document', sessionOnly('Document'));
registerNode<FlowProps>('flow', sessionOnly('Flow'));
registerNode<PageBreakProps>('pagebreak', pageBreakImpl);
registerNode<TableOfContentsProps>('toc', tocImpl);

export const Document = defineContainer<DocumentProps>('document');
export const Page = defineContainer<PageProps>('page');
/** 자동 페이지 분할 섹션. `<Flow margin={40} gap={24} header={({ page, totalPages }) => …}>…</Flow>` */
export const Flow = defineContainer<FlowProps>('flow');
/** Flow 안 강제 페이지 전환. `<PageBreak sectionTitle="비용 정산" />` */
export const PageBreak = defineLeaf<PageBreakProps>('pagebreak');
/** 자동 목차. bookmark 노드의 확정 페이지 번호와 클릭 점프 링크를 그린다. */
export const TableOfContents = defineLeaf<TableOfContentsProps>('toc');

export function isFlowNode(node: PdfNode): node is PdfNode<FlowProps> {
  return node.type === 'flow';
}
