/**
 * Col / Row / ZBox / Anchor 컨테이너 (Phase 2 자동 배선).
 * Measure: 자식 측정(flex 2-pass) → measureStack/줄 패킹. Paint: ① bg(단색·그라디언트) → [overflow=hidden 클립]
 * ② 자식 & divider → ③ border(변 선택) → ④ 플래그 레이어(compiler.paintNode 공통).
 * layout-math.ts의 distributeMainAxis/alignCrossAxis/resolveAnchorRect를 엔진 내부에서 호출한다.
 */

import { normalizeRadii, type Radii, type RadiusSpec, type Sides } from '../core/bezier-box.js';
import { childNodes, measureNode, paintNode, registerNode, sliceOf, type BreakParts, type LayoutConstraints, type NodeImpl, type NodeSlice, type PdfRenderContext } from '../core/compiler.js';
import type { HideMode } from '../core/filter.js';
import type { FlagLayerStyle } from '../core/flags.js';
import { alignCrossAxis, distributeMainAxis, measureStack, resolveAnchorRect, type Align, type AnchorAlign, type Axis, type Justify, type Rect, type Size } from '../core/layout-math.js';
import { clipShape, fillGradientShape, fillShape, strokeShape, withGraphicsState } from '../core/paint.js';
import { isGradient, normalizeSpacing, parseBorder, parseColor, parseGradient, type Spacing, type SpacingProps } from '../core/shorthand.js';
import { defineContainer, type PdfChild, type PdfNode } from '../core/vnode.js';

const EPS = 0.01;

/** 배경·반경·클리핑·테두리 (Col/Row/ZBox/Grid/Page 공통) */
export interface BoxChromeProps {
  /** 단색/알파('#2E5DCC/15'), 테마 토큰, 또는 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)' / 'radial-gradient(...)' */
  bg?: string;
  /** 단일 반경 또는 [tl, tr, br, bl] */
  radius?: RadiusSpec;
  /** 'hidden'이면 둥근 모서리 패스로 자식을 벡터 클리핑 */
  overflow?: 'visible' | 'hidden';
  /** 예: '1 solid #2E5DCC/80', '1 dashed #D8D8D8' */
  border?: string;
  borderTop?: string;
  borderRight?: string;
  borderBottom?: string;
  borderLeft?: string;
}

/** 필터·플래그·진단용 메타 (모든 노드 공통) */
export interface NodeMetaProps {
  /** 와이어프레임 배지와 오버플로우 메시지에 쓰는 이름 */
  label?: string;
  id?: string;
  /** config.flags에 켜져 있으면 flagStyles를 덧그림 */
  flag?: string | string[];
  flagStyle?: FlagLayerStyle | Record<string, FlagLayerStyle>;
  /** config.includeTags / excludeTags 대상 */
  tag?: string | string[];
  /** true|'collapse': 제거 후 당김, 'placeholder': 크기만 유지 */
  hidden?: boolean | HideMode;
  /** <MultiCol>/<Flow cols> 안에서 모든 단을 가로지르는 전체 폭 블록 */
  span?: 1 | 'all';
  /** 페이지·단 경계 정책 (기본 keepTogether). split은 Col/Table/Text를 조각으로 나눈다 */
  breakPolicy?: 'keepTogether' | 'split' | 'avoidBreakAfter';
  /** split 시 장식(bg/border/radius) 마감: slice(기본) | clone */
  boxBreak?: 'slice' | 'clone';
  /** PDF 뷰어 좌측 목차 + <TableOfContents> 항목 */
  bookmark?: string;
  /** 외부 URL 또는 '#id' 내부 점프 */
  link?: string;
}

export interface BoxProps extends SpacingProps, BoxChromeProps, NodeMetaProps {
  /** 고정 폭 (Virtual px). 생략 시 Col 부모 안에서는 가용 폭, Row 부모 안에서는 콘텐츠 폭 */
  w?: number;
  /** 고정 높이 (Virtual px). 생략 시 콘텐츠 높이. 콘텐츠가 넘치면 BOX_VERTICAL_OVERFLOW */
  h?: number;
  minH?: number;
  /** 최대 높이 가드. 넘치면 maxH로 수축 + BOX_VERTICAL_OVERFLOW */
  maxH?: number;
  /** 부모 Row/Col 잔여 주축 공간 분배 비율 */
  flex?: number;
  gap?: number;
  /** wrap 줄 사이 세로 간격 (기본 gap) */
  rowGap?: number;
  justify?: Justify;
  align?: Align;
  /** 주축 진행 방향 반전 (row-reverse / column-reverse) */
  reverse?: boolean;
  /** Row 가용 폭 초과 시 줄바꿈. 'reverse'면 줄 적재 순서도 아래→위 */
  wrap?: boolean | 'reverse';
  /** 자식 사이 gap 중앙에 자동으로 그릴 구분선 (Row: 세로선, Col: 가로선) */
  divider?: string;
  children?: PdfChild;
}

export interface Frame {
  pad: Spacing;
  outerW: number;
  innerW: number;
  innerH: number;
  hFixed: boolean;
  /** 폭이 명시되지 않았고 부모도 폭을 늘려 주지 않는(Row 안의 Col 등) shrink-to-fit 상자 */
  shrinkW: boolean;
}

export function frameOf(props: BoxProps, c: LayoutConstraints): Frame {
  const pad = normalizeSpacing(props);
  const outerW = props.w ?? c.maxW;
  const hLimit = props.h ?? (props.maxH !== undefined ? Math.min(props.maxH, c.maxH) : c.maxH);
  return {
    pad,
    outerW,
    innerW: Math.max(0, outerW - pad.left - pad.right),
    innerH: Math.max(0, hLimit - pad.top - pad.bottom),
    hFixed: props.h !== undefined,
    shrinkW: props.w === undefined && !c.stretchW,
  };
}

/** 콘텐츠 크기 → 박스 크기. h/maxH/폭 초과를 진단한다. */
export function finishSize(node: PdfNode, props: BoxProps, ctx: PdfRenderContext, c: LayoutConstraints, content: Size, pad: Spacing): Size {
  const padX = pad.left + pad.right;
  const padY = pad.top + pad.bottom;
  const w = props.w ?? (c.stretchW ? c.maxW : content.w + padX);
  const natural = content.h + padY;
  let h = props.h ?? Math.max(props.minH ?? 0, natural);
  if (props.h !== undefined) {
    if (natural > props.h + EPS) ctx.diagnostics.report('BOX_VERTICAL_OVERFLOW', node, natural, props.h);
  } else if (props.maxH !== undefined && h > props.maxH + EPS) {
    ctx.diagnostics.report('BOX_VERTICAL_OVERFLOW', node, natural, props.maxH);
    h = props.maxH;
  }
  if (content.w + padX > w + EPS) ctx.diagnostics.report('HORIZONTAL_OVERFLOW', node, content.w + padX, w);
  return { w, h };
}

function flexOf(node: PdfNode): number {
  const f = (node.props as { flex?: unknown }).flex;
  return typeof f === 'number' && f > 0 ? f : 0;
}

export function isAnchorNode(node: PdfNode): node is PdfNode<AnchorProps> {
  return node.type === 'anchor';
}

interface StackLayoutData {
  pad: Spacing;
  axis: Axis;
  children: PdfNode[];
  childSizes: Size[];
  baselines: Array<number | undefined>;
  /** wrap 시 줄별 자식 인덱스 */
  lines: number[][] | null;
}

function measureStackChildren(node: PdfNode<BoxProps>, ctx: PdfRenderContext, frame: Frame, axis: Axis): { children: PdfNode[]; sizes: Size[]; baselines: Array<number | undefined> } {
  const props = node.props;
  const align: Align = props.align ?? 'stretch';
  const gap = props.gap ?? 0;
  const children = childNodes(node);
  const sizes: Size[] = new Array<Size>(children.length);
  const flexTotal = children.reduce((s, ch) => s + flexOf(ch), 0);
  // shrink-to-fit Col은 자식을 자연 폭으로 재고(폭 = 가장 넓은 자식), 늘리기는 placeLine이 배치 시점에 한다.
  // 그렇지 않으면 Row 안의 Col이 가용 폭 전체를 차지해 justify="between"이 깨진다 (Showcase B 헤더에서 발견).
  const stretchW = axis === 'col' && align === 'stretch' && !frame.shrinkW;
  const base: LayoutConstraints = { maxW: frame.innerW, maxH: frame.innerH, stretchW: axis === 'col' ? stretchW : false };
  const canFlex = flexTotal > 0 && (axis === 'row' || frame.hFixed);

  // Pass A: 고정 자식
  let used = 0;
  children.forEach((ch, i) => {
    if (canFlex && flexOf(ch) > 0) return;
    const s = measureNode(ch, ctx, base);
    sizes[i] = s;
    used += axis === 'row' ? s.w : s.h;
  });
  // Pass B: flex 자식에 잔여 주축 공간 분배
  if (canFlex) {
    const avail = axis === 'row' ? frame.innerW : frame.innerH;
    const free = Math.max(0, avail - used - gap * (children.length - 1));
    children.forEach((ch, i) => {
      const f = flexOf(ch);
      if (f <= 0) return;
      const share = (free * f) / flexTotal;
      const s = measureNode(ch, ctx, axis === 'row' ? { maxW: share, maxH: frame.innerH, stretchW: true } : { maxW: frame.innerW, maxH: share, stretchW });
      sizes[i] = axis === 'row' ? { w: share, h: s.h } : { w: s.w, h: share };
    });
  }
  const baselines = children.map((ch) => ctx.layoutCache.get(ch)?.baseline);
  return { children, sizes, baselines };
}

/** align='baseline' 한 줄: 기준선(없으면 바닥)을 maxBaseline에 맞춘 뒤 가장 아래로 내려가는 자식의 바닥이 줄 높이다. placeLine과 같은 식. */
function baselineLineHeight(indices: number[], sizes: Size[], baselines: Array<number | undefined>): { h: number; maxBaseline: number } {
  let maxBaseline = 0;
  for (const i of indices) maxBaseline = Math.max(maxBaseline, baselines[i] ?? (sizes[i] as Size).h);
  let h = 0;
  for (const i of indices) {
    const s = sizes[i] as Size;
    h = Math.max(h, maxBaseline - (baselines[i] ?? s.h) + s.h);
  }
  return { h, maxBaseline };
}

function packLines(sizes: Size[], innerW: number, gap: number): number[][] {
  const lines: number[][] = [];
  let cur: number[] = [];
  let curW = 0;
  sizes.forEach((s, i) => {
    const add = (cur.length > 0 ? gap : 0) + s.w;
    if (cur.length > 0 && curW + add > innerW + EPS) {
      lines.push(cur);
      cur = [];
      curW = 0;
    }
    curW += (cur.length > 0 ? gap : 0) + s.w;
    cur.push(i);
  });
  if (cur.length > 0) lines.push(cur);
  return lines;
}

export function measureBox(node: PdfNode<BoxProps>, ctx: PdfRenderContext, c: LayoutConstraints, axis: Axis): Size {
  const props = node.props;
  const frame = frameOf(props, c);
  const gap = props.gap ?? 0;
  const { children, sizes, baselines } = measureStackChildren(node, ctx, frame, axis);
  // align='baseline' Row: placeLine이 자식을 (maxBaseline - baseline_i)만큼 내리므로 줄 높이는 내려간 자식의 바닥까지,
  // 보고하는 기준선은 첫 자식이 아니라 맞춰진 maxBaseline이다 (아니면 다음 형제와 겹치고 중첩 Row의 기준선이 어긋난다).
  const baselineRow = axis === 'row' && (props.align ?? 'stretch') === 'baseline';
  let rowBaseline: number | undefined;

  let content: Size;
  let lines: number[][] | null = null;
  if (axis === 'row' && props.wrap) {
    lines = packLines(sizes, frame.innerW, gap);
    const rowGap = props.rowGap ?? gap;
    let h = 0;
    let w = 0;
    lines.forEach((line, li) => {
      const lineSizes = line.map((i) => sizes[i] as Size);
      const ls = measureStack(lineSizes, gap, 'row');
      let lh = ls.h;
      if (baselineRow) {
        const b = baselineLineHeight(line, sizes, baselines);
        lh = b.h;
        if (li === 0) rowBaseline = b.maxBaseline;
      }
      h += lh + (li > 0 ? rowGap : 0);
      w = Math.max(w, ls.w);
    });
    content = { w, h };
  } else {
    content = measureStack(sizes, gap, axis);
    if (baselineRow && sizes.length > 0) {
      const b = baselineLineHeight(sizes.map((_, i) => i), sizes, baselines);
      content = { w: content.w, h: b.h };
      rowBaseline = b.maxBaseline;
    }
  }
  const size = finishSize(node, props, ctx, c, content, frame.pad);
  const data: StackLayoutData = { pad: frame.pad, axis, children, childSizes: sizes, baselines, lines };
  let baseline: number | undefined;
  if (children.length > 0) {
    if (rowBaseline !== undefined) baseline = frame.pad.top + rowBaseline;
    else {
      const first = baselines[0];
      if (first !== undefined) baseline = frame.pad.top + first;
    }
  }
  const result = baseline !== undefined ? { size, data, baseline } : { size, data };
  ctx.layoutCache.set(node, result);
  return size;
}

type SideKey = keyof Sides;

/** ① 배경 → [클립] 자식 → ③ 테두리. Grid/Page도 이 함수로 공통 외형을 그린다. */
export function paintBoxChrome(props: BoxChromeProps, ctx: PdfRenderContext, rect: Rect, paintInner: () => void): void {
  const radii = normalizeRadii(props.radius, rect.w, rect.h);
  if (props.bg) {
    if (isGradient(props.bg)) fillGradientShape(ctx, rect, parseGradient(props.bg, ctx.tokens), radii);
    else fillShape(ctx, rect, parseColor(props.bg, ctx.tokens), radii);
  }
  if (props.overflow === 'hidden') {
    withGraphicsState(ctx, () => {
      clipShape(ctx, rect, radii);
      paintInner();
    });
  } else {
    paintInner();
  }
  const specs: Record<SideKey, string | undefined> = {
    top: props.borderTop ?? props.border,
    right: props.borderRight ?? props.border,
    bottom: props.borderBottom ?? props.border,
    left: props.borderLeft ?? props.border,
  };
  const groups = new Map<string, Sides>();
  (Object.keys(specs) as SideKey[]).forEach((side) => {
    const spec = specs[side];
    if (!spec) return;
    const g = groups.get(spec) ?? { top: false, right: false, bottom: false, left: false };
    g[side] = true;
    groups.set(spec, g);
  });
  for (const [spec, sides] of groups) {
    const border = parseBorder(spec, ctx.tokens);
    if (border) strokeShape(ctx, rect, border, radii, sides);
  }
}

export function innerRect(rect: Rect, pad: Spacing): Rect {
  return {
    x: rect.x + pad.left,
    y: rect.y + pad.top,
    w: Math.max(0, rect.w - pad.left - pad.right),
    h: Math.max(0, rect.h - pad.top - pad.bottom),
  };
}

interface Placed {
  index: number;
  rect: Rect;
}

/** 한 줄(또는 한 열)의 자식을 주축 분배·교차축 정렬로 배치한다. */
/** 자식이 w/h를 명시했으면 align='stretch'가 그 축을 덮어쓰지 않는다. */
export function hasFixed(node: PdfNode, key: 'w' | 'h'): boolean {
  const p = node.props as { w?: number; h?: number };
  if (p[key] !== undefined) return true;
  // 고유 크기를 가진 노드: CheckBox는 w 기본 18·h=w(문서 23), Image는 h를 늘 비율로 정하고 w·h 중 하나라도 있으면 w도 정한다(문서 19).
  // 이들을 stretch로 늘리면 체크박스가 직사각형이 되고 이미지가 찌그러진다.
  if (node.type === 'checkbox') return true;
  if (node.type === 'image') return key === 'h' || p.w !== undefined || p.h !== undefined;
  return false;
}

function placeLine(
  indices: number[],
  data: StackLayoutData,
  props: BoxProps,
  line: Rect,
  axis: Axis,
): Placed[] {
  const gap = props.gap ?? 0;
  const align: Align = props.align ?? 'stretch';
  const sizes = indices.map((i) => data.childSizes[i] as Size);
  const content = measureStack(sizes, gap, axis);
  const mainAvail = axis === 'row' ? line.w : line.h;
  const mainContent = axis === 'row' ? content.w : content.h;
  const { offset, between } = distributeMainAxis(mainAvail - mainContent, indices.length, props.justify ?? 'start');
  const maxBaseline = align === 'baseline' ? Math.max(0, ...indices.map((i) => data.baselines[i] ?? (data.childSizes[i] as Size).h)) : 0;
  let cursor = offset;
  const placed: Placed[] = [];
  indices.forEach((i, k) => {
    const size = sizes[k] as Size;
    let r: Rect;
    const child = data.children[i] as PdfNode;
    if (axis === 'row') {
      const h = align === 'stretch' && !hasFixed(child, 'h') ? line.h : size.h;
      const yOff = align === 'baseline' ? maxBaseline - (data.baselines[i] ?? size.h) : alignCrossAxis(line.h, h, align);
      r = { x: line.x + cursor, y: line.y + yOff, w: size.w, h };
      cursor += size.w + gap + between;
    } else {
      const w = align === 'stretch' && !hasFixed(child, 'w') ? line.w : size.w;
      r = { x: line.x + alignCrossAxis(line.w, w, align), y: line.y + cursor, w, h: size.h };
      cursor += size.h + gap + between;
    }
    placed.push({ index: i, rect: r });
  });
  if (props.reverse) {
    // 주축 미러링: Row는 우→좌, Col은 하→상
    for (const p of placed) {
      if (axis === 'row') p.rect.x = line.x + line.w - (p.rect.x - line.x) - p.rect.w;
      else p.rect.y = line.y + line.h - (p.rect.y - line.y) - p.rect.h;
    }
  }
  return placed;
}

function paintDividers(ctx: PdfRenderContext, placed: Placed[], axis: Axis, line: Rect, spec: string): void {
  const sorted = [...placed].sort((a, b) => (axis === 'row' ? a.rect.x - b.rect.x : a.rect.y - b.rect.y));
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!.rect;
    const next = sorted[i]!.rect;
    if (axis === 'row') {
      const x = (prev.x + prev.w + next.x) / 2;
      ctx.drawLine(x, line.y, x, line.y + line.h, spec);
    } else {
      const y = (prev.y + prev.h + next.y) / 2;
      ctx.drawLine(line.x, y, line.x + line.w, y, spec);
    }
  }
}

/** Col의 분할 단위: 자식 높이 + gap, 패딩. breakPolicy='split'(Section은 기본)일 때만. */
export function boxBreakParts(node: PdfNode<BoxProps>, ctx: PdfRenderContext): BreakParts | null {
  const policy = node.props.breakPolicy ?? (node.type === 'section' ? 'split' : 'keepTogether');
  if (policy !== 'split') return null;
  const cached = ctx.layoutCache.get(node);
  if (!cached) return null;
  const data = cached.data as StackLayoutData;
  if (data.axis !== 'col' || data.lines) return null;
  const gap = node.props.gap ?? 0;
  // h/minH로 자연 높이보다 커진 만큼은 마지막 조각 꼬리(foot)에 둔다. 아니면 쪼개질 때 그 높이가 사라져 통째 배치와 달라진다.
  const natural = data.pad.top + measureStack(data.childSizes, gap, 'col').h + data.pad.bottom;
  const extra = Math.max(0, cached.size.h - natural);
  return {
    head: 0,
    items: data.childSizes.map((s) => s.h),
    gap,
    foot: extra,
    padTop: data.pad.top,
    padBottom: data.pad.bottom,
    cloneChrome: node.props.boxBreak === 'clone',
    itemNodes: data.children,
  };
}

/** 조각(slice)에 맞춘 장식: slice 모드는 위/아래 조각의 반경·테두리를 열고, clone은 조각마다 닫는다. */
function sliceChrome(props: BoxProps, slice: NodeSlice): BoxChromeProps {
  if (props.boxBreak === 'clone') return props;
  const radii = normalizeRadii(props.radius, 1e9, 1e9);
  const radius: Radii = [slice.isFirst ? radii[0] : 0, slice.isFirst ? radii[1] : 0, slice.isLast ? radii[2] : 0, slice.isLast ? radii[3] : 0];
  return {
    bg: props.bg,
    radius,
    overflow: props.overflow,
    border: props.border,
    borderTop: slice.isFirst ? props.borderTop : '0',
    borderBottom: slice.isLast ? props.borderBottom : '0',
    borderLeft: props.borderLeft,
    borderRight: props.borderRight,
  };
}

function paintBoxSlice(node: PdfNode<BoxProps>, ctx: PdfRenderContext, rect: Rect, data: StackLayoutData, slice: NodeSlice): void {
  const props = node.props;
  const chrome = sliceChrome(props, slice);
  const clone = props.boxBreak === 'clone';
  paintBoxChrome(chrome, ctx, rect, () => {
    const padTop = slice.isFirst || clone ? data.pad.top : 0;
    const inner: Rect = { x: rect.x + data.pad.left, y: rect.y + padTop, w: Math.max(0, rect.w - data.pad.left - data.pad.right), h: rect.h };
    const gap = props.gap ?? 0;
    const align: Align = props.align ?? 'stretch';
    let y = inner.y;
    const placed: Placed[] = [];
    for (let i = slice.from; i < slice.to; i++) {
      const child = data.children[i] as PdfNode;
      const size = data.childSizes[i] as Size;
      const w = align === 'stretch' && !hasFixed(child, 'w') ? inner.w : size.w;
      const r: Rect = { x: inner.x + alignCrossAxis(inner.w, w, align), y, w, h: size.h };
      placed.push({ index: i, rect: r });
      paintNode(child, ctx, r);
      y += size.h + gap;
    }
    if (props.divider) paintDividers(ctx, placed, 'col', inner, props.divider);
  });
}

/**
 * @param chromeRect 배경·테두리·클립을 그릴 영역. 생략하면 rect. Page가 각주 영역을 뺀 rect로 자식을 놓으면서 외형은 용지 전체에 그릴 때 쓴다.
 */
export function paintBox(node: PdfNode<BoxProps>, ctx: PdfRenderContext, rect: Rect, chromeRect: Rect = rect): void {
  const cached = ctx.layoutCache.get(node);
  if (!cached) throw new Error(`behavon-jspdfex: paint before measure (${node.type})`);
  const data = cached.data as StackLayoutData;
  const props = node.props;
  const slice = sliceOf(node, ctx);
  if (slice) {
    paintBoxSlice(node, ctx, rect, data, slice);
    return;
  }
  paintBoxChrome(props, ctx, chromeRect, () => {
    const inner = innerRect(rect, data.pad);
    const paintPlaced = (placed: Placed[], line: Rect) => {
      for (const p of placed) paintNode(data.children[p.index] as PdfNode, ctx, p.rect);
      if (props.divider) paintDividers(ctx, placed, data.axis, line, props.divider);
    };
    if (data.lines) {
      const gap = props.gap ?? 0;
      const rowGap = props.rowGap ?? gap;
      const baselineRow = (props.align ?? 'stretch') === 'baseline';
      const lineHeights = data.lines.map((line) => (baselineRow ? baselineLineHeight(line, data.childSizes, data.baselines).h : measureStack(line.map((i) => data.childSizes[i] as Size), gap, 'row').h));
      const order = props.wrap === 'reverse' ? [...data.lines.keys()].reverse() : [...data.lines.keys()];
      let y = inner.y;
      for (const li of order) {
        const lineRect: Rect = { x: inner.x, y, w: inner.w, h: lineHeights[li] as number };
        paintPlaced(placeLine(data.lines[li] as number[], data, props, lineRect, 'row'), lineRect);
        y += (lineHeights[li] as number) + rowGap;
      }
    } else {
      const all = data.children.map((_, i) => i);
      paintPlaced(placeLine(all, data, props, inner, data.axis), inner);
    }
  });
}

const colImpl: NodeImpl<BoxProps> = {
  measure: (node, ctx, c) => measureBox(node, ctx, c, 'col'),
  paint: paintBox,
  breakParts: boxBreakParts,
};

const rowImpl: NodeImpl<BoxProps> = {
  measure: (node, ctx, c) => measureBox(node, ctx, c, 'row'),
  paint: paintBox,
};

// ---------------------------------------------------------------------------
// ZBox / Anchor: 자식을 같은 영역에 겹쳐 그린다 (선언 순서 = Z-Order)
// ---------------------------------------------------------------------------

export type ZBoxProps = Omit<BoxProps, 'gap' | 'rowGap' | 'justify' | 'reverse' | 'wrap' | 'divider'>;

export interface AnchorProps {
  /** 컨테이너 안 9개 앵커 지점 */
  align: AnchorAlign;
  offsetX?: number;
  offsetY?: number;
  children?: PdfChild;
}

interface ZLayoutData {
  pad: Spacing;
  children: PdfNode[];
  childSizes: Size[];
}

const zboxImpl: NodeImpl<ZBoxProps> = {
  measure(node, ctx, c): Size {
    const props = node.props as BoxProps;
    const frame = frameOf(props, c);
    const children = childNodes(node);
    const stretch = (props.align ?? 'stretch') === 'stretch';
    const sizes = children.map((ch) =>
      measureNode(ch, ctx, { maxW: frame.innerW, maxH: frame.innerH, stretchW: isAnchorNode(ch) ? false : stretch }),
    );
    const content: Size = {
      w: sizes.reduce((m, s) => Math.max(m, s.w), 0),
      h: sizes.reduce((m, s) => Math.max(m, s.h), 0),
    };
    const size = finishSize(node, props, ctx, c, content, frame.pad);
    const data: ZLayoutData = { pad: frame.pad, children, childSizes: sizes };
    ctx.layoutCache.set(node, { size, data });
    return size;
  },
  paint(node, ctx, rect): void {
    const cached = ctx.layoutCache.get(node);
    if (!cached) throw new Error('behavon-jspdfex: paint before measure (zbox)');
    const data = cached.data as ZLayoutData;
    const props = node.props as BoxProps;
    const align: Align = props.align ?? 'stretch';
    paintBoxChrome(props, ctx, rect, () => {
      const inner = innerRect(rect, data.pad);
      data.children.forEach((ch, i) => {
        const size = data.childSizes[i] as Size;
        let r: Rect;
        if (isAnchorNode(ch)) {
          r = resolveAnchorRect(inner, size, ch.props.align, ch.props.offsetX ?? 0, ch.props.offsetY ?? 0);
        } else {
          const w = align === 'stretch' && !hasFixed(ch, 'w') ? inner.w : size.w;
          r = { x: inner.x + alignCrossAxis(inner.w, w, align), y: inner.y, w, h: size.h };
        }
        paintNode(ch, ctx, r);
      });
    });
  },
};

const anchorImpl: NodeImpl<AnchorProps> = {
  measure(node, ctx, c): Size {
    const child = childNodes(node)[0];
    const size = child ? measureNode(child, ctx, { maxW: c.maxW, maxH: c.maxH, stretchW: false }) : { w: 0, h: 0 };
    ctx.layoutCache.set(node, { size, data: child ?? null });
    return size;
  },
  paint(node, ctx, rect): void {
    const child = ctx.layoutCache.get(node)?.data as PdfNode | null | undefined;
    if (child) paintNode(child, ctx, rect);
  },
};

registerNode<BoxProps>('col', colImpl);
registerNode<BoxProps>('section', colImpl);
registerNode<BoxProps>('row', rowImpl);
registerNode<ZBoxProps>('zbox', zboxImpl);
registerNode<AnchorProps>('anchor', anchorImpl);

/** 세로 스택 컨테이너. DSL `Col({ p: 20 }, ...children)` / JSX `<Col p={20}>…</Col>` */
export const Col = defineContainer<BoxProps>('col');
/** 챕터 묶음. Col과 같은 규칙으로 쌓이며 기본 breakPolicy='split', bookmark/id로 목차·내부 링크 대상이 된다. */
export const Section = defineContainer<BoxProps>('section');
/** 가로 스택 컨테이너. DSL `Row({ gap: 8 }, ...children)` / JSX `<Row gap={8}>…</Row>` */
export const Row = defineContainer<BoxProps>('row');
/** 겹침 컨테이너. 자식은 선언 순서대로 같은 영역에 쌓이고, <Anchor>는 9개 지점에 배치된다. */
export const ZBox = defineContainer<ZBoxProps>('zbox');
/** ZBox 안에서 자식 하나를 비율 지점 + 오프셋으로 배치한다 (ratioPosition/offsetPosition 계승). */
export const Anchor = defineContainer<AnchorProps>('anchor');
