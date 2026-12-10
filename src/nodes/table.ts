/**
 * <Table> (Phase 3): 2-Stage 동적 행 높이, 트랙 폭('px' | 'Nfr' | 'auto' Water-filling) 1회 확정·캐싱,
 * header/footer/zebra/divider, afterRender 기하 콜백, autoPageBreak(행 단위 분할 + 조각마다 헤더 복제).
 *
 * 컬럼은 `columns` 배열 또는 JSX `<Column … />` 자식(type 'column') 둘 다 받는다.
 */

import type { jsPDF } from 'jspdf';
import { measureNode, paintNode, registerNode, sliceOf, type BreakParts, type LayoutConstraints, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import { resolveTracks, trackOffset, type Rect, type Size } from '../core/layout-math.js';
import { fillShape } from '../core/paint.js';
import { normalizeSpacing, parseColor, type Track } from '../core/shorthand.js';
import { createNode, isPdfNode, type PdfChild, type PdfNode } from '../core/vnode.js';
import { paintBoxChrome, type BoxChromeProps, type NodeMetaProps } from './box.js';
import { Text, type TextAlign, type TextVAlign } from './text.js';

export type TrackWidth = number | `${number}fr` | 'auto';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface TableColumnSpec<T = any> {
  header: string | PdfNode;
  /** 고정 px · 'Nfr' · 'auto' (기본 '1fr') */
  w?: TrackWidth;
  align?: TextAlign;
  /** 기본 'middle' */
  valign?: TextVAlign;
  p?: number;
  px?: number;
  py?: number;
  /** 데이터 접근 키 또는 추출 함수 */
  field?: keyof T | ((row: T, index: number) => string | number | null | undefined);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  format?: (val: any, row: T, index: number) => string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  color?: string | ((val: any, row: T, index: number) => string | undefined);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  bg?: string | ((val: any, row: T, index: number) => string | undefined);
  bold?: boolean;
  size?: number;
  /** 셀 줄바꿈 (기본 true) */
  wrap?: boolean;
  maxLines?: number;
  /** 셀 안에 임의 노드 */
  cell?: (row: T, index: number) => PdfNode;
  footer?: string | PdfNode | ((rows: T[]) => string | PdfNode);
}

export interface TableSliceGeometry {
  /** Virtual px, 표 전체(헤더 포함) 경계 */
  bounds: { left: number; top: number; right: number; bottom: number };
  /** 각 열의 좌측 오프셋 (bounds.left 기준, 마지막 원소는 전체 폭) */
  colOffsets: number[];
  /** 헤더 아래 각 행의 상단 오프셋 (bounds.top 기준, 마지막 원소는 footer 상단 또는 바닥) */
  rowOffsets: number[];
  /** 이 조각에 그려진 데이터 행 범위 [from, to) */
  rowRange: [number, number];
  page: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface TableProps<T = any> extends NodeMetaProps, Pick<BoxChromeProps, 'border' | 'borderTop' | 'borderBottom' | 'borderLeft' | 'borderRight' | 'radius' | 'bg'> {
  data: T[];
  columns?: TableColumnSpec<T>[];
  flex?: number;
  w?: number;
  /** 헤더 최소 높이 (기본 38) */
  headerH?: number;
  /** 행 최소 높이 (기본 30) */
  minRowH?: number;
  headerBg?: string;
  headerColor?: string;
  headerSize?: number;
  /** 짝수 행 배경 (true → '#FAFBFD') */
  zebra?: boolean | string;
  colDivider?: string;
  rowDivider?: string;
  /** 헤더 아래 구분선 (기본 rowDivider) */
  headerDivider?: string;
  footerBg?: string;
  /** 페이지 초과 시 행 단위 분할 + 다음 조각 상단 헤더 복제 (기본 true) */
  autoPageBreak?: boolean;
  /** 헤더를 조각마다 반복 (기본 true) */
  repeatHeader?: boolean;
  afterRender?: (doc: jsPDF, geom: TableSliceGeometry, ctx: PdfRenderContext) => void;
  children?: PdfChild;
}

interface Cell {
  node: PdfNode;
  size: Size;
  bg: string | undefined;
  padX: number;
  padY: number;
  valign: TextVAlign;
}

interface TableLayoutData {
  widths: number[];
  header: Cell[];
  headerH: number;
  rows: Cell[][];
  rowHeights: number[];
  footer: Cell[] | null;
  footerH: number;
  cols: TableColumnSpec[];
}

const DEFAULT_HEADER_H = 38;
const DEFAULT_ROW_H = 30;
const DEFAULT_PAD_X = 8;
const DEFAULT_PAD_Y = 4;

function trackOf(w: TrackWidth | undefined): Track {
  if (w === undefined) return { kind: 'fr', value: 1 };
  if (typeof w === 'number') return { kind: 'px', value: w };
  if (w === 'auto') return { kind: 'auto' };
  return { kind: 'fr', value: parseFloat(w) || 1 };
}

function columnsOf(node: PdfNode<TableProps>): TableColumnSpec[] {
  if (node.props.columns && node.props.columns.length > 0) return node.props.columns;
  const out: TableColumnSpec[] = [];
  for (const c of node.children) {
    if (typeof c !== 'string' && c.type === 'column') out.push(c.props as TableColumnSpec);
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function valueOf(col: TableColumnSpec, row: any, i: number): unknown {
  if (typeof col.field === 'function') return col.field(row, i);
  if (col.field !== undefined && row !== null && typeof row === 'object') return (row as Record<string, unknown>)[col.field as string];
  return undefined;
}

function cellNode(col: TableColumnSpec, row: unknown, i: number, ctx: PdfRenderContext, props: TableProps): { node: PdfNode; bg: string | undefined } {
  if (col.cell) return { node: col.cell(row, i), bg: typeof col.bg === 'function' ? col.bg(valueOf(col, row, i), row, i) : col.bg };
  const raw = valueOf(col, row, i);
  const text = col.format ? col.format(raw, row, i) : raw === null || raw === undefined ? '' : String(raw);
  const color = typeof col.color === 'function' ? col.color(raw, row, i) : col.color;
  const bg = typeof col.bg === 'function' ? col.bg(raw, row, i) : col.bg;
  const node = Text(
    {
      size: col.size ?? ctx.theme.font.small,
      align: col.align ?? 'left',
      wrap: col.wrap !== false,
      ...(col.maxLines !== undefined ? { maxLines: col.maxLines } : {}),
      ...(col.bold ? { bold: true } : {}),
      ...(color ? { color } : {}),
    },
    text,
  );
  void props;
  return { node, bg };
}

function headerNode(col: TableColumnSpec, props: TableProps, ctx: PdfRenderContext): PdfNode {
  if (typeof col.header !== 'string') return col.header;
  return Text({ size: props.headerSize ?? ctx.theme.font.small, bold: true, align: col.align ?? 'left', color: props.headerColor ?? 'text' }, col.header);
}

function footerNode(col: TableColumnSpec, data: unknown[], props: TableProps, ctx: PdfRenderContext): PdfNode | null {
  if (col.footer === undefined) return null;
  const v = typeof col.footer === 'function' ? col.footer(data) : col.footer;
  if (typeof v === 'string') return Text({ size: col.size ?? ctx.theme.font.small, bold: true, align: col.align ?? 'left' }, v);
  void props;
  return v;
}

function padsOf(col: TableColumnSpec): { padX: number; padY: number } {
  // px/py 기본값은 p가 없을 때만 넣는다. 항상 넣으면 normalizeSpacing에서 px/py가 p를 덮어 열의 p가 무시된다.
  const sp = normalizeSpacing({ p: col.p, px: col.px ?? col.p ?? DEFAULT_PAD_X, py: col.py ?? col.p ?? DEFAULT_PAD_Y });
  return { padX: sp.left, padY: sp.top };
}

function measureCells(nodes: Array<{ node: PdfNode; bg: string | undefined }>, cols: TableColumnSpec[], widths: number[], ctx: PdfRenderContext, c: LayoutConstraints, minH: number): { cells: Cell[]; h: number } {
  const cells: Cell[] = nodes.map((n, ci) => {
    const col = cols[ci] as TableColumnSpec;
    const { padX, padY } = padsOf(col);
    const size = measureNode(n.node, ctx, { maxW: Math.max(0, (widths[ci] as number) - padX * 2), maxH: c.maxH, stretchW: true });
    return { node: n.node, size, bg: n.bg, padX, padY, valign: col.valign ?? 'middle' };
  });
  const h = Math.max(minH, ...cells.map((cell) => cell.size.h + cell.padY * 2));
  return { cells, h };
}

const tableImpl: NodeImpl<TableProps> = {
  measure(node, ctx, c): Size {
    const props = node.props;
    const cols = columnsOf(node);
    if (cols.length === 0) throw new Error('behavon-jspdfex: <Table> needs columns (columns prop or <Column> children)');
    const w = props.w ?? c.maxW;
    const data = props.data ?? [];
    const headerNodes = cols.map((col) => ({ node: headerNode(col, props, ctx), bg: undefined as string | undefined }));
    const bodyNodes = data.map((row, i) => cols.map((col) => cellNode(col, row, i, ctx, props)));
    const footerNodes = cols.some((col) => col.footer !== undefined) ? cols.map((col) => ({ node: footerNode(col, data, props, ctx) ?? Text(''), bg: props.footerBg })) : null;

    // Pass 1: 'auto' 열의 고유 폭 (헤더 + 모든 셀의 자연 폭, 1회)
    const tracks = cols.map((col) => trackOf(col.w));
    const intrinsic = new Array<number>(cols.length).fill(0);
    tracks.forEach((t, ci) => {
      if (t.kind !== 'auto') return;
      const { padX } = padsOf(cols[ci] as TableColumnSpec);
      const all = [headerNodes[ci] as { node: PdfNode }, ...bodyNodes.map((r) => r[ci] as { node: PdfNode }), ...(footerNodes ? [footerNodes[ci] as { node: PdfNode }] : [])];
      for (const cell of all) {
        const s = measureNode(cell.node, ctx, { maxW: w, maxH: c.maxH, stretchW: false });
        intrinsic[ci] = Math.max(intrinsic[ci] as number, s.w + padX * 2);
      }
    });
    const widths = resolveTracks(tracks, w, 0, intrinsic);

    // Stage 1: 행별 최대 셀 높이
    const header = measureCells(headerNodes, cols, widths, ctx, c, props.headerH ?? DEFAULT_HEADER_H);
    const rows = bodyNodes.map((r) => measureCells(r, cols, widths, ctx, c, props.minRowH ?? DEFAULT_ROW_H));
    const footer = footerNodes ? measureCells(footerNodes, cols, widths, ctx, c, props.minRowH ?? DEFAULT_ROW_H) : null;
    const data2: TableLayoutData = {
      widths,
      header: header.cells,
      headerH: header.h,
      rows: rows.map((r) => r.cells),
      rowHeights: rows.map((r) => r.h),
      footer: footer ? footer.cells : null,
      footerH: footer ? footer.h : 0,
      cols,
    };
    const h = header.h + data2.rowHeights.reduce((s, x) => s + x, 0) + data2.footerH;
    const size: Size = { w, h };
    ctx.layoutCache.set(node, { size, data: data2 });
    return size;
  },

  breakParts(node, ctx): BreakParts | null {
    if (node.props.autoPageBreak === false) return null;
    const cached = ctx.layoutCache.get(node);
    if (!cached) return null;
    const d = cached.data as TableLayoutData;
    // repeatHeader=false: 머리글은 첫 조각에만 그려지므로(paint의 showHeader) 높이도 첫 조각에만(padTop) 더한다
    const once = node.props.repeatHeader === false;
    return { head: once ? 0 : d.headerH, items: d.rowHeights, gap: 0, foot: d.footerH, padTop: once ? d.headerH : 0, padBottom: 0, cloneChrome: false };
  },

  paint(node, ctx, rect: Rect): void {
    const cached = ctx.layoutCache.get(node);
    if (!cached) throw new Error('behavon-jspdfex: paint before measure (table)');
    const d = cached.data as TableLayoutData;
    const props = node.props;
    const slice = sliceOf(node, ctx) ?? { from: 0, to: d.rows.length, isFirst: true, isLast: true };
    const showHeader = slice.isFirst || props.repeatHeader !== false;
    const showFooter = slice.isLast && d.footer !== null;
    const { doc } = ctx;

    const paintRow = (cells: Cell[], y: number, h: number, rowBg: string | undefined) => {
      if (rowBg) fillShape(ctx, { x: rect.x, y, w: rect.w, h }, parseColor(rowBg, ctx.tokens));
      cells.forEach((cell, ci) => {
        const x = rect.x + trackOffset(d.widths, 0, ci);
        const cw = d.widths[ci] as number;
        if (cell.bg) fillShape(ctx, { x, y, w: cw, h }, parseColor(cell.bg, ctx.tokens));
        const innerH = h - cell.padY * 2;
        const ch = Math.min(cell.size.h, innerH);
        const dy = cell.valign === 'middle' ? (innerH - ch) / 2 : cell.valign === 'bottom' ? innerH - ch : 0;
        paintNode(cell.node, ctx, { x: x + cell.padX, y: y + cell.padY + dy, w: cw - cell.padX * 2, h: ch });
      });
    };

    const chrome: BoxChromeProps = { bg: props.bg, radius: props.radius, border: props.border, borderTop: props.borderTop, borderBottom: props.borderBottom, borderLeft: props.borderLeft, borderRight: props.borderRight };
    paintBoxChrome(chrome, ctx, rect, () => {
      let y = rect.y;
      const rowOffsets: number[] = [];
      if (showHeader) {
        paintRow(d.header, y, d.headerH, props.headerBg ?? '#E8ECF2');
        y += d.headerH;
        const hd = props.headerDivider ?? props.rowDivider;
        if (hd) ctx.drawLine(rect.x, y, rect.x + rect.w, y, hd);
      }
      const zebra = props.zebra === undefined || props.zebra === true ? '#FAFBFD' : typeof props.zebra === 'string' ? props.zebra : undefined;
      for (let ri = slice.from; ri < slice.to; ri++) {
        rowOffsets.push(y - rect.y);
        const h = d.rowHeights[ri] as number;
        paintRow(d.rows[ri] as Cell[], y, h, zebra && ri % 2 === 1 ? zebra : undefined);
        y += h;
        if (props.rowDivider && (ri < slice.to - 1 || showFooter)) ctx.drawLine(rect.x, y, rect.x + rect.w, y, props.rowDivider);
      }
      rowOffsets.push(y - rect.y);
      if (showFooter && d.footer) {
        paintRow(d.footer, y, d.footerH, props.footerBg ?? '#F1F5F9');
        y += d.footerH;
      }
      if (props.colDivider) {
        for (let ci = 1; ci < d.widths.length; ci++) {
          const lx = rect.x + trackOffset(d.widths, 0, ci);
          ctx.drawLine(lx, rect.y, lx, y, props.colDivider);
        }
      }
      if (props.afterRender && !ctx.dryRun) {
        const colOffsets = d.widths.map((_, ci) => trackOffset(d.widths, 0, ci));
        colOffsets.push(rect.w);
        props.afterRender(doc, { bounds: { left: rect.x, top: rect.y, right: rect.x + rect.w, bottom: y }, colOffsets, rowOffsets, rowRange: [slice.from, slice.to], page: ctx.docState.currentPage }, ctx);
      }
    });
  },
};

const columnImpl: NodeImpl<TableColumnSpec> = {
  measure(): Size {
    throw new Error('behavon-jspdfex: <Column> is only valid as a direct child of <Table>');
  },
  paint(): void {},
};

registerNode<TableProps>('table', tableImpl);
registerNode<TableColumnSpec>('column', columnImpl);

/** 선언형 표. `Table({ data, columns })` 또는 `<Table data={rows}><Column header="…" field="…" /></Table>` */
export function Table<T>(props: TableProps<T>, ...children: PdfChild[]): PdfNode<TableProps<T>> {
  return createNode<TableProps<T>>('table', props as TableProps<T> & { children?: PdfChild }, children, { promoteStrings: false });
}

/** JSX 컬럼 선언. 자식으로만 쓰이며 그려지지 않는다. */
export function Column<T>(props: TableColumnSpec<T>): PdfNode<TableColumnSpec<T>> {
  return createNode<TableColumnSpec<T>>('column', props as TableColumnSpec<T> & { children?: PdfChild }, [], { promoteStrings: false });
}

export function isColumnNode(v: unknown): v is PdfNode<TableColumnSpec> {
  return isPdfNode(v) && v.type === 'column';
}
