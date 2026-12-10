/**
 * VNode → Measure → Paint 컴파일러의 공통 타입과 노드 레지스트리.
 * 노드 구현(src/nodes/*)은 `registerNode`로 등록되고, 컨테이너는 `measureNode`/`paintNode`로 자식을 다룬다.
 * paintNode는 placeholder 숨김과 플래그 레이어(underlay/overlay)를 모든 노드에 공통 적용한다.
 */

import type { ImageCompression, jsPDF } from 'jspdf';
import type { CoordSystem } from './coords.js';
import type { DiagnosticsCollector } from './diagnostics.js';
import { activeFlagStyles, type FlagLayerStyle, type FlagSet } from './flags.js';
import type { Rect, Size } from './layout-math.js';
import { paintFlagLayer } from './paint.js';
import type { PdfTheme } from './theme.js';
import type { PdfNode } from './vnode.js';

export interface LayoutConstraints {
  /** 가용 가로 폭 (Virtual px) */
  maxW: number;
  /** 가용 세로 높이 (Virtual px) */
  maxH: number;
  /** true면 명시 폭이 없는 노드가 maxW를 그대로 자기 폭으로 삼는다 (Col의 align="stretch") */
  stretchW: boolean;
}

export interface LayoutResult<D = unknown> {
  size: Size;
  data: D;
  /** 상단에서 첫 줄 베이스라인까지의 거리 (Row align="baseline"용) */
  baseline?: number;
}

export interface ResolvedFont {
  family: string;
  style: string;
  sizePx: number;
}

/** 폰트 크기 대비 비율 */
export interface FontMetrics {
  ascent: number;
  descent: number;
}

/** 페이지/단 경계에서 쪼갤 수 있는 노드가 Measure 뒤에 돌려주는 분할 단위 높이 (Virtual px) */
export interface BreakParts {
  /** 조각마다 반복되는 머리 높이 (표 헤더 등) */
  head: number;
  /** 순서대로 쪼갤 수 있는 항목 높이 */
  items: number[];
  /** 항목 사이 간격 */
  gap: number;
  /** 마지막 조각에만 붙는 꼬리 높이 (표 footer 등) */
  foot: number;
  /** 첫 조각 위 / 마지막 조각 아래 패딩 (boxBreak='clone'이면 모든 조각에) */
  padTop: number;
  padBottom: number;
  cloneChrome: boolean;
}

/** 분할된 조각 하나: items[from, to) */
export interface NodeSlice {
  from: number;
  to: number;
  isFirst: boolean;
  isLast: boolean;
}

export interface BookmarkEntry {
  node: PdfNode;
  title: string;
  /** 레이아웃 패스에서 확정된 1-based 페이지 */
  page: number;
  depth: number;
}

export interface PendingLink {
  page: number;
  rect: Rect;
  /** 외부 URL 또는 '#id' */
  target: string;
}

/** 문서 한 번 컴파일하는 동안 공유되는 상태 (페이지 번호·북마크·링크·각주) */
export interface DocumentState {
  /** 현재 Measure/Paint 중인 1-based 페이지 */
  currentPage: number;
  totalPages: number;
  /** bookmark prop을 가진 노드 → 확정 페이지 (레이아웃 패스에서 채움) */
  bookmarks: BookmarkEntry[];
  bookmarkPages: Map<PdfNode, number>;
  /** id prop → 페이지 (내부 링크 '#id' 대상) */
  idPages: Map<string, number>;
  pendingLinks: PendingLink[];
  /** 문서 전체 각주 일련번호 */
  footnoteSeq: number;
  /** <Footnote> 노드 → 확정된 번호 (재측정 시 재사용; 렌더마다 새로 만든다) */
  footnoteNumbers: WeakMap<PdfNode, number>;
  /** Text 노드 → 그 안의 각주 (번호, 내용 노드) */
  footnotes: Map<PdfNode, FootnoteEntry[]>;
  /** 분할 Paint 중인 노드의 조각 */
  slices: WeakMap<PdfNode, NodeSlice>;
}

export interface FootnoteEntry {
  n: number;
  node: PdfNode;
}

export function createDocumentState(): DocumentState {
  return {
    currentPage: 1,
    totalPages: 0,
    bookmarks: [],
    bookmarkPages: new Map(),
    idPages: new Map(),
    pendingLinks: [],
    footnoteSeq: 0,
    footnoteNumbers: new WeakMap(),
    footnotes: new Map(),
    slices: new WeakMap(),
  };
}

export interface PdfRenderContext {
  readonly doc: jsPDF;
  readonly coords: CoordSystem;
  readonly imageCompression: ImageCompression;
  readonly theme: PdfTheme;
  /** 테마 색 토큰 (theme.colors) */
  readonly tokens: Readonly<Record<string, string>>;
  /** Text의 font 생략 시 패밀리 (웹 폰트 프리셋이 로드되면 그 패밀리, 아니면 helvetica) */
  readonly defaultFontFamily: string;
  /** Pre-Pass에서 래스터화된 SVG PNG 바이트 (svgCacheKey → bytes) */
  readonly rasterCache: ReadonlyMap<string, Uint8Array>;
  /** Measure 결과 캐시. Paint가 같은 측정값을 재사용한다. */
  readonly layoutCache: WeakMap<PdfNode, LayoutResult>;
  readonly diagnostics: DiagnosticsCollector;
  readonly flags: FlagSet;
  readonly flagStyles: Readonly<Record<string, FlagLayerStyle>>;
  /** measurePdf Dry-Run이면 true (Paint가 호출되지 않는다) */
  readonly dryRun: boolean;
  /** Virtual px → jsPDF 단위 (Custom 노드용 escape hatch) */
  tx(px: number): number;
  ty(px: number): number;
  /** 폰트를 doc에 적용한다 (측정·작도 공용) */
  applyFont(font: ResolvedFont): void;
  /** 현재 적용된 폰트로 텍스트 폭(Virtual px)을 측정한다 */
  measureText(text: string): number;
  /** 현재 적용된 폰트의 실제 ascender/descender 비율 (없으면 근사값) */
  fontMetrics(font: ResolvedFont): FontMetrics;
  /** `'1 dashed #D8D8D8'` 단축 문자열로 선을 긋는다 (Virtual px 좌표) */
  drawLine(x1: number, y1: number, x2: number, y2: number, border: string): void;
  /** 그라디언트 패턴 키 (문서 내 유일) */
  nextPatternKey(): string;
  /** 폰트가 해당 코드포인트의 글리프를 갖는지 (cmap 조회; 표준 폰트는 Latin-1만) */
  fontSupports(font: ResolvedFont, codePoint: number): boolean;
  /** 한·영 폴백 후보 패밀리 (defaultFontFamily → 로드된 웹 폰트 순) */
  readonly fallbackFamilies: readonly string[];
  readonly docState: DocumentState;
}

export interface NodeImpl<P extends object = object> {
  measure(node: PdfNode<P>, ctx: PdfRenderContext, constraints: LayoutConstraints): Size;
  paint(node: PdfNode<P>, ctx: PdfRenderContext, rect: Rect): void;
  /** Measure 뒤 호출. 페이지/단 경계에서 쪼갤 수 있으면 분할 단위를 돌려준다 (없으면 keepTogether). */
  breakParts?(node: PdfNode<P>, ctx: PdfRenderContext): BreakParts | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry = new Map<string, NodeImpl<any>>();

export function registerNode<P extends object>(type: string, impl: NodeImpl<P>): void {
  registry.set(type, impl);
}

export function hasNode(type: string): boolean {
  return registry.has(type);
}

function implFor(node: PdfNode): NodeImpl {
  const impl = registry.get(node.type);
  if (!impl) {
    throw new Error(`behavon-jspdfex: unknown node type "${node.type}"`);
  }
  return impl;
}

export function measureNode(node: PdfNode, ctx: PdfRenderContext, constraints: LayoutConstraints): Size {
  return implFor(node).measure(node, ctx, constraints);
}

export function breakPartsOf(node: PdfNode, ctx: PdfRenderContext): BreakParts | null {
  const impl = implFor(node);
  return impl.breakParts ? impl.breakParts(node, ctx) : null;
}

/** 조각 Paint: 슬라이스를 등록한 채 paintNode를 호출한다. */
export function paintNodeSlice(node: PdfNode, ctx: PdfRenderContext, rect: Rect, slice: NodeSlice): void {
  ctx.docState.slices.set(node, slice);
  try {
    paintNode(node, ctx, rect);
  } finally {
    ctx.docState.slices.delete(node);
  }
}

export function sliceOf(node: PdfNode, ctx: PdfRenderContext): NodeSlice | undefined {
  return ctx.docState.slices.get(node);
}

export function isPlaceholder(node: PdfNode): boolean {
  return (node.props as { hidden?: unknown }).hidden === 'placeholder';
}

export function paintNode(node: PdfNode, ctx: PdfRenderContext, rect: Rect): void {
  // placeholder: 크기는 차지하지만 아무것도 그리지 않는다 (필터 결과)
  if (isPlaceholder(node)) return;
  const active = activeFlagStyles(node, ctx.flags, ctx.flagStyles);
  const label = (node.props as { label?: unknown }).label;
  const labelText = typeof label === 'string' ? label : undefined;
  const overflowed = ctx.diagnostics.hasOverflow(node);
  const applicable = active.filter((a) => !a.style.onlyOnOverflow || overflowed);
  for (const a of applicable) if (a.style.placement === 'underlay') paintFlagLayer(ctx, rect, a.style, a.flag, labelText);
  implFor(node).paint(node, ctx, rect);
  for (const a of applicable) if (a.style.placement !== 'underlay') paintFlagLayer(ctx, rect, a.style, a.flag, labelText);
  // 네비게이션: 외부 URL / '#id' 링크 (대상 페이지는 Paint가 모두 끝난 뒤 세션이 확정한다)
  const link = (node.props as { link?: unknown }).link;
  if (typeof link === 'string' && link.length > 0 && !ctx.dryRun) {
    ctx.docState.pendingLinks.push({ page: ctx.docState.currentPage, rect: { ...rect }, target: link });
  }
}

/** 컨테이너 자식 중 노드만 돌려준다 (문자열 런은 컨테이너 정규화 단계에서 이미 text 노드로 승격됨). */
export function childNodes(node: PdfNode): PdfNode[] {
  const out: PdfNode[] = [];
  for (const c of node.children) if (typeof c !== 'string') out.push(c);
  return out;
}
