/**
 * <Table> (Phase 3): 2-Stage 동적 행 높이, 트랙 폭('px' | 'Nfr' | 'auto' Water-filling) 1회 확정·캐싱,
 * header/footer/zebra/divider, afterRender 기하 콜백, autoPageBreak(행 단위 분할 + 조각마다 헤더 복제).
 *
 * 컬럼은 `columns` 배열 또는 JSX `<Column … />` 자식(type 'column') 둘 다 받는다.
 *
 * 헤더·푸터 span과 row헤더 세로 합치기, 90도 회전 (plan/archive/07):
 *  - `group` 경로로 헤더 단계를 쌓고 같은 경로 앞부분끼리 col-span, 짧은 경로의 머리글은 남은 단계를 row-span.
 *  - `merge` 열은 이웃한 같은 값을 여러 행에 걸친 한 칸으로 그린다 (merge 블록은 표 가장자리에 가까운 열이 바깥 단계).
 *  - `footer` 배열은 푸터 단계, `null`은 옆 칸에 합침, 짧은 배열의 마지막 항목은 남은 단계를 차지한다.
 *  - `headerVertical`·`vertical`·`{ text, vertical: true }`는 칸 글자를 반시계 90도로, `rotate`는 표 전체를 돌린다.
 */

import type { jsPDF } from 'jspdf';
import { measureNode, paintNode, registerNode, sliceOf, type BreakParts, type LayoutConstraints, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import { resolveTracks, trackOffset, type Rect, type Size } from '../core/layout-math.js';
import { fillShape, withRotatedCcw } from '../core/paint.js';
import { normalizeSpacing, parseColor, type Track } from '../core/shorthand.js';
import { createNode, isPdfNode, walkNodes, type PdfChild, type PdfNode } from '../core/vnode.js';
import { paintBoxChrome, type BoxChromeProps, type NodeMetaProps } from './box.js';
import { Text, type TextAlign, type TextVAlign } from './text.js';
import type { PdfTheme } from '../core/theme.js';

export type TrackWidth = number | `${number}fr` | 'auto';

/** 헤더 그룹 경로 원소. `{ text, vertical: true }`면 그 그룹 칸 글자를 90도로 돌린다 (합칠 때는 text로 비교). */
export type TableGroupLabel = string | { text: string; vertical: true };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TableFooterValue<T = any> = string | PdfNode | ((rows: T[]) => string | PdfNode);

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
  /**
   * 마지막 조각에만 그리는 꼬리 칸. 배열이면 항목 하나가 푸터 단계 하나 (규칙 6).
   * `null` 항목은 같은 단계의 왼쪽 칸(맨 왼쪽부터면 오른쪽 칸)에 합친다 (규칙 7).
   * 항목 수가 가장 긴 배열보다 적으면 마지막 항목이 남은 단계를 차지한다 (규칙 8).
   */
  footer?: TableFooterValue<T> | Array<TableFooterValue<T> | null>;
  /**
   * 헤더 그룹 경로 (위 단계부터). 같은 단계에서 이웃한 열의 경로가 그 단계까지 같으면 한 칸 (규칙 1),
   * 경로가 가장 긴 열보다 짧으면 머리글이 남은 단계를 차지 (규칙 2), 위아래 같은 이름은 세로로 합침 (규칙 3).
   */
  group?: TableGroupLabel | TableGroupLabel[];
  /**
   * 이웃한 행의 값이 같으면 한 칸으로 합친다 (규칙 4). 붙어 있는 merge 열들은 표 가장자리에 가까운 열이 바깥 단계이고,
   * 바깥 열이 같은 칸에 묶여 있을 때만 안쪽 열을 합친다 (규칙 5, 가장자리에 붙지 않은 블록은 왼쪽 열이 바깥).
   */
  merge?: boolean;
  /** 머리글 칸 글자를 반시계 90도로 (한 줄) */
  headerVertical?: boolean;
  /** 데이터 칸(합친 칸 포함) 글자를 반시계 90도로 (한 줄) */
  vertical?: boolean;
}

export interface TableSliceGeometry {
  /** Virtual px, 표 전체(헤더 포함) 경계 */
  bounds: { left: number; top: number; right: number; bottom: number };
  /** 각 열의 좌측 오프셋 (bounds.left 기준, 마지막 원소는 전체 폭) */
  colOffsets: number[];
  /** 헤더(모든 단계) 아래 각 행의 상단 오프셋 (bounds.top 기준, 마지막 원소는 footer 상단 또는 바닥) */
  rowOffsets: number[];
  /** 이 조각에 그려진 데이터 행 범위 [from, to) */
  rowRange: [number, number];
  page: number;
  /** 표 회전(`rotate`)으로 그렸으면 true. 좌표는 돌리기 전 표 좌표이고, 콜백은 회전 상태 안에서 불린다. */
  rotated: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface TableProps<T = any> extends NodeMetaProps, Pick<BoxChromeProps, 'border' | 'borderTop' | 'borderBottom' | 'borderLeft' | 'borderRight' | 'radius' | 'bg'> {
  data: T[];
  columns?: TableColumnSpec<T>[];
  flex?: number;
  w?: number;
  /** 헤더 맨 아래 단계 최소 높이 (기본 38) */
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
  /**
   * 세로 쪽에 표 전체를 반시계 90도로 돌려 그린다 (규칙 10). 단일 단 <Flow>의 직속 자식일 때만 돌고,
   * 표는 새 쪽에서 시작해 조각 하나가 쪽 하나를 차지한다. 표 폭 = 쪽 내용 높이.
   */
  rotate?: boolean;
  afterRender?: (doc: jsPDF, geom: TableSliceGeometry, ctx: PdfRenderContext) => void;
  children?: PdfChild;
}

interface Cell {
  node: PdfNode;
  /** 돌리기 전 글자 노드 크기 */
  size: Size;
  bg: string | undefined;
  padX: number;
  padY: number;
  valign: TextVAlign;
  vertical: boolean;
}

/** 여러 열·단계에 걸친 칸: 열 [c0, c1), 단계 [r0, r1) */
interface SpanCell {
  c0: number;
  c1: number;
  r0: number;
  r1: number;
  cell: Cell;
}

/** 세로 합치기 칸: 열 col, 행 [from, to) */
interface Run {
  col: number;
  from: number;
  to: number;
  cell: Cell;
}

interface TableLayoutData {
  widths: number[];
  head: SpanCell[];
  headRowH: number[];
  headerH: number;
  /** merge 열 칸은 runs로 그린다 */
  rows: Cell[][];
  rowHeights: number[];
  runs: Run[];
  mergeCols: boolean[];
  foot: SpanCell[] | null;
  footRowH: number[];
  footerH: number;
  cols: TableColumnSpec[];
  rotated: boolean;
  tableW: number;
}

const DEFAULT_HEADER_H = 38;
const DEFAULT_ROW_H = 30;
const DEFAULT_PAD_X = 8;
const DEFAULT_PAD_Y = 4;
/** 회전 칸 글자를 줄바꿈 없이 잴 때의 폭 한도 */
const UNBOUNDED_W = 1e6;

function trackOf(w: TrackWidth | undefined): Track {
  if (w === undefined) return { kind: 'fr', value: 1 };
  if (typeof w === 'number') return { kind: 'px', value: w };
  if (w === 'auto') return { kind: 'auto' };
  // '0fr'은 Grid처럼 0으로 둔다 (읽을 수 없는 값만 1fr)
  const v = parseFloat(w);
  return { kind: 'fr', value: Number.isFinite(v) && v >= 0 ? v : 1 };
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

function cellNode(col: TableColumnSpec, row: unknown, i: number, ctx: ThemeSource, props: TableProps): { node: PdfNode; bg: string | undefined } {
  if (col.cell) return { node: col.cell(row, i), bg: typeof col.bg === 'function' ? col.bg(valueOf(col, row, i), row, i) : col.bg };
  const raw = valueOf(col, row, i);
  const text = col.format ? col.format(raw, row, i) : raw === null || raw === undefined ? '' : String(raw);
  const color = typeof col.color === 'function' ? col.color(raw, row, i) : col.color;
  const bg = typeof col.bg === 'function' ? col.bg(raw, row, i) : col.bg;
  const node = Text(
    {
      size: col.size ?? ctx.theme.font.small,
      align: col.align ?? 'left',
      wrap: col.vertical ? false : col.wrap !== false,
      ...(col.maxLines !== undefined ? { maxLines: col.maxLines } : {}),
      ...(col.bold ? { bold: true } : {}),
      ...(color ? { color } : {}),
    },
    text,
  );
  void props;
  return { node, bg };
}

export interface TableCellNodes {
  head: PdfNode[];
  body: Array<Array<{ node: PdfNode; bg: string | undefined }>>;
  foot: PdfNode[];
}

/** 세로 합치기 비교 값 (규칙 4): 셀에 쓰는 값(format 결과), `cell` 열은 field 값 */
function mergeKeyOf(col: TableColumnSpec, row: unknown, i: number): string {
  // field 없는 `cell` 열은 비교할 값이 없다. 모든 행이 ''로 같아져 열 전체가 한 칸이 되지 않게 행마다 다른 키를 준다
  if (col.cell && col.field === undefined) return `\u0000${i}`;
  const raw = valueOf(col, row, i);
  if (!col.cell && col.format) return col.format(raw, row, i);
  return raw === null || raw === undefined ? '' : String(raw);
}

function headerNode(col: TableColumnSpec, props: TableProps, ctx: ThemeSource): PdfNode {
  if (typeof col.header !== 'string') return col.header;
  return Text({ size: props.headerSize ?? ctx.theme.font.small, bold: true, align: col.align ?? 'left', color: props.headerColor ?? 'text', ...(col.headerVertical ? { wrap: false } : {}) }, col.header);
}

function groupNode(text: string, vertical: boolean, props: TableProps, ctx: ThemeSource): PdfNode {
  return Text({ size: props.headerSize ?? ctx.theme.font.small, bold: true, align: 'center', color: props.headerColor ?? 'text', ...(vertical ? { wrap: false } : {}) }, text);
}

function footerValueNode(col: TableColumnSpec, v: TableFooterValue, data: unknown[], ctx: ThemeSource): PdfNode {
  const r = typeof v === 'function' ? v(data) : v;
  if (typeof r === 'string') return Text({ size: col.size ?? ctx.theme.font.small, bold: true, align: col.align ?? 'left' }, r);
  return r;
}

/** 표의 칸 노드를 만드는 데 필요한 것: 테마 글자 크기만 쓴다 (PdfRenderContext도 된다) */
interface ThemeSource {
  readonly theme: PdfTheme;
}

/**
 * 머리글·셀·푸터 노드를 만든다. `cell`·푸터 함수를 행마다 한 번 부른다.
 * 렌더 세션은 폰트를 고르기 전에 이것을 불러 생성 노드의 글자·글꼴도 폰트 준비에 넣는다(BUG-025·026).
 */
export function makeTableCells(node: PdfNode, src: ThemeSource): TableCellNodes {
  const t = node as PdfNode<TableProps>;
  const props = t.props;
  const cols = columnsOf(t);
  const data = props.data ?? [];
  const fl = footLayout(cols);
  return {
    head: cols.map((col) => headerNode(col, props, src)),
    body: data.map((row, i) => cols.map((col) => cellNode(col, row, i, src, props))),
    foot: fl ? fl.cells.map((fc) => (fc.value === EMPTY_FOOT ? Text('') : footerValueNode(cols[fc.ci] as TableColumnSpec, fc.value, data, src))) : [],
  };
}

/** makeTableCells가 만든 노드 (트리 밖 노드: SVG 래스터·폰트 스캔 대상) */
export function tableCellRoots(made: TableCellNodes): PdfNode[] {
  return [...made.head, ...made.body.flatMap((r) => r.map((cell) => cell.node)), ...made.foot];
}

/** 묶음 머리글(`group`) 글자 노드. 측정 때 새로 만들므로 폰트 스캔용으로만 쓴다 */
export function tableGroupNodes(node: PdfNode, src: ThemeSource): PdfNode[] {
  const t = node as PdfNode<TableProps>;
  const cols = columnsOf(t);
  if (cols.length === 0) return [];
  return headLayout(cols).groups.map((g) => groupNode(g.text, g.vertical, t.props, src));
}

function padsOf(col: TableColumnSpec): { padX: number; padY: number } {
  // px/py 기본값은 p가 없을 때만 넣는다. 항상 넣으면 normalizeSpacing에서 px/py가 p를 덮어 열의 p가 무시된다.
  const sp = normalizeSpacing({ p: col.p, px: col.px ?? col.p ?? DEFAULT_PAD_X, py: col.py ?? col.p ?? DEFAULT_PAD_Y });
  return { padX: sp.left, padY: sp.top };
}

/** 칸 하나를 잰다. 회전 칸은 줄바꿈 없이 재고, 차지하는 크기는 (글자 높이, 글자 폭)이다. */
function makeCell(node: PdfNode, bg: string | undefined, col: TableColumnSpec, innerW: number, vertical: boolean, valign: TextVAlign, ctx: PdfRenderContext, c: LayoutConstraints): Cell {
  const { padX, padY } = padsOf(col);
  let size = vertical
    ? measureNode(node, ctx, { maxW: UNBOUNDED_W, maxH: c.maxH, stretchW: false })
    : measureNode(node, ctx, { maxW: Math.max(0, innerW), maxH: c.maxH, stretchW: true });
  // 고유 폭이 없는 노드(w 없는 Custom 등)는 받은 상한을 그대로 폭으로 돌려준다. 그 폭이 회전 칸의 높이가 되면 행이 100만 px이 된다.
  // 그런 노드는 칸 안쪽 폭으로 다시 잰다
  if (vertical && size.w >= UNBOUNDED_W) size = measureNode(node, ctx, { maxW: Math.max(0, innerW), maxH: c.maxH, stretchW: false });
  return { node, size, bg, padX, padY, valign, vertical };
}

/** 칸이 차지하는 높이 (안쪽 여백 포함) */
function footprintH(cell: Cell): number {
  return (cell.vertical ? cell.size.w : cell.size.h) + cell.padY * 2;
}

function spanW(widths: number[], c0: number, c1: number): number {
  return trackOffset(widths, 0, c1) - trackOffset(widths, 0, c0);
}

function sumRange(xs: number[], from: number, to: number): number {
  let s = 0;
  for (let i = from; i < to; i++) s += xs[i] as number;
  return s;
}

/** 단계 높이: 한 단계짜리 칸으로 먼저 정하고, 여러 단계 칸이 걸친 합보다 크면 그 칸의 맨 아래 단계를 늘린다. */
function stageHeights(cells: SpanCell[], mins: number[]): number[] {
  const hs = mins.slice();
  for (const s of cells) if (s.r1 - s.r0 === 1) hs[s.r0] = Math.max(hs[s.r0] as number, footprintH(s.cell));
  const multi = cells.filter((s) => s.r1 - s.r0 > 1).sort((a, b) => a.r1 - a.r0 - (b.r1 - b.r0));
  for (const s of multi) {
    const need = footprintH(s.cell);
    const have = sumRange(hs, s.r0, s.r1);
    if (need > have) hs[s.r1 - 1] = (hs[s.r1 - 1] as number) + (need - have);
  }
  return hs;
}

interface GroupEl {
  text: string;
  vertical: boolean;
}

function groupPath(col: TableColumnSpec): GroupEl[] {
  if (col.group === undefined) return [];
  const arr = Array.isArray(col.group) ? col.group : [col.group];
  return arr.map((g) => (typeof g === 'string' ? { text: g, vertical: false } : { text: g.text, vertical: g.vertical === true }));
}

/** 헤더 칸 목록 (규칙 1~3). 노드는 아직 재지 않은 채로 돌려준다. */
function headLayout(cols: TableColumnSpec[]): { stages: number; groups: Array<{ c0: number; c1: number; r0: number; r1: number; text: string; vertical: boolean }>; labels: Array<{ ci: number; r0: number }> } {
  const paths = cols.map(groupPath);
  const G = Math.max(0, ...paths.map((p) => p.length));
  const groups: Array<{ c0: number; c1: number; r0: number; r1: number; text: string; vertical: boolean }> = [];
  const samePrefix = (a: number, b: number, s: number) => {
    const pa = paths[a] as GroupEl[];
    const pb = paths[b] as GroupEl[];
    if (pa.length <= s || pb.length <= s) return false;
    for (let k = 0; k <= s; k++) if ((pa[k] as GroupEl).text !== (pb[k] as GroupEl).text) return false;
    return true;
  };
  let prev: typeof groups = [];
  for (let s = 0; s < G; s++) {
    const here: typeof groups = [];
    let ci = 0;
    while (ci < cols.length) {
      const p = paths[ci] as GroupEl[];
      if (p.length <= s) {
        ci++;
        continue;
      }
      let c1 = ci + 1;
      while (c1 < cols.length && samePrefix(ci, c1, s)) c1++;
      let vertical = false;
      for (let k = ci; k < c1; k++) if (((paths[k] as GroupEl[])[s] as GroupEl).vertical) vertical = true;
      const text = (p[s] as GroupEl).text;
      // 규칙 3: 같은 열 묶음에서 바로 위 단계 이름이 같으면 세로로 잇는다
      const above = prev.find((g) => g.c0 === ci && g.c1 === c1 && g.r1 === s && g.text === text);
      if (above) {
        above.r1 = s + 1;
        if (vertical) above.vertical = true;
        here.push(above);
      } else {
        const g = { c0: ci, c1, r0: s, r1: s + 1, text, vertical };
        groups.push(g);
        here.push(g);
      }
      ci = c1;
    }
    prev = here;
  }
  // 규칙 2: 머리글은 자기 경로 아래 남은 단계를 모두 차지
  const labels = paths.map((p, ci) => ({ ci, r0: p.length }));
  return { stages: G + 1, groups, labels };
}

/** footer가 없는 열·값 없는 칸: 지금처럼 꾸밈 없는 빈 Text('') */
const EMPTY_FOOT = Symbol('empty-footer');
type FootValue = TableFooterValue | typeof EMPTY_FOOT;
type FootEntry = FootValue | null | 'down';

/** 푸터 칸 배치 (규칙 6~8). 'down'은 위 칸이 이어 내려오는 자리. */
function footLayout(cols: TableColumnSpec[]): { stages: number; cells: Array<{ c0: number; c1: number; r0: number; r1: number; ci: number; value: FootValue }> } | null {
  if (!cols.some((col) => col.footer !== undefined)) return null;
  const arrs: Array<Array<FootValue | null>> = cols.map((col) => {
    if (col.footer === undefined) return [EMPTY_FOOT];
    return Array.isArray(col.footer) ? (col.footer.length > 0 ? col.footer : [EMPTY_FOOT]) : [col.footer];
  });
  const F = Math.max(1, ...arrs.map((a) => a.length));
  const grid: FootEntry[][] = [];
  // 배열의 빈 자리(undefined)는 null과 달리 합치지 않는 빈 칸이다
  for (let s = 0; s < F; s++) grid.push(arrs.map((a) => (s < a.length ? ((a[s] === undefined ? EMPTY_FOOT : a[s]) as FootValue | null) : 'down')));
  type FootCell = { c0: number; c1: number; r0: number; r1: number; ci: number; value: FootValue };
  const cells: FootCell[] = [];
  let prevOwner: Array<FootCell | null> = cols.map(() => null);
  for (let s = 0; s < F; s++) {
    const row = grid[s] as FootEntry[];
    const owner: Array<FootCell | null> = cols.map(() => null);
    // 'down': 위 칸이 이 열들만 덮고 있고 그 열들이 모두 'down'이면 위 칸을 늘린다. 아니면 빈 칸.
    for (let ci = 0; ci < cols.length; ci++) {
      if (row[ci] !== 'down' || owner[ci]) continue;
      const up = prevOwner[ci];
      let extend = false;
      if (up) {
        extend = true;
        for (let k = up.c0; k < up.c1; k++) if (row[k] !== 'down') extend = false;
      }
      if (up && extend) {
        up.r1 = s + 1;
        for (let k = up.c0; k < up.c1; k++) owner[k] = up;
      } else {
        const fc: FootCell = { c0: ci, c1: ci + 1, r0: s, r1: s + 1, ci, value: EMPTY_FOOT };
        cells.push(fc);
        owner[ci] = fc;
      }
    }
    // 'down'이 아닌 열들의 이어진 구간마다: null은 왼쪽 값 칸에, 맨 왼쪽부터 null이면 오른쪽 값 칸에 합친다
    let ci = 0;
    while (ci < cols.length) {
      if (row[ci] === 'down') {
        ci++;
        continue;
      }
      let end = ci;
      while (end < cols.length && row[end] !== 'down') end++;
      const segCells: FootCell[] = [];
      let leading = 0;
      for (let k = ci; k < end; k++) {
        const v = row[k] as FootValue | null;
        if (v !== null) {
          const fc: FootCell = { c0: k, c1: k + 1, r0: s, r1: s + 1, ci: k, value: v };
          segCells.push(fc);
        } else if (segCells.length > 0) {
          (segCells[segCells.length - 1] as FootCell).c1 = k + 1;
        } else {
          leading++;
        }
      }
      if (segCells.length === 0) {
        segCells.push({ c0: ci, c1: end, r0: s, r1: s + 1, ci, value: EMPTY_FOOT });
      } else if (leading > 0) {
        const first = segCells[0] as FootCell;
        first.c0 = ci;
      }
      for (const fc of segCells) {
        cells.push(fc);
        for (let k = fc.c0; k < fc.c1; k++) owner[k] = fc;
      }
      ci = end;
    }
    prevOwner = owner;
  }
  return { stages: F, cells };
}

/** merge 열의 세로 합치기 묶음 (규칙 4·5) */
function mergeRuns(cols: TableColumnSpec[], data: unknown[]): Array<{ col: number; from: number; to: number }> {
  const runs: Array<{ col: number; from: number; to: number }> = [];
  const n = data.length;
  if (n === 0) return runs;
  let b0 = 0;
  while (b0 < cols.length) {
    if (!(cols[b0] as TableColumnSpec).merge) {
      b0++;
      continue;
    }
    let b1 = b0;
    while (b1 < cols.length && (cols[b1] as TableColumnSpec).merge) b1++;
    // 바깥 단계 순서: 1열에 붙으면 왼쪽부터, 마지막 열에 붙으면 오른쪽부터, 아니면 왼쪽부터
    const order: number[] = [];
    if (b1 === cols.length && b0 !== 0) for (let k = b1 - 1; k >= b0; k--) order.push(k);
    else for (let k = b0; k < b1; k++) order.push(k);
    const outerBreak = new Array<boolean>(n).fill(false); // i행 앞에서 끊김
    for (const ci of order) {
      const col = cols[ci] as TableColumnSpec;
      const keys = data.map((row, i) => mergeKeyOf(col, row, i));
      const brk = new Array<boolean>(n).fill(false);
      let from = 0;
      for (let i = 1; i <= n; i++) {
        const cut = i === n || keys[i] !== keys[i - 1] || (outerBreak[i] as boolean);
        if (cut) {
          runs.push({ col: ci, from, to: i });
          if (i < n) brk[i] = true;
          from = i;
        }
      }
      for (let i = 0; i < n; i++) if (brk[i]) outerBreak[i] = true;
    }
    b0 = b1;
  }
  return runs;
}

const tableImpl: NodeImpl<TableProps> = {
  measure(node, ctx, c): Size {
    const props = node.props;
    const cols = columnsOf(node);
    if (cols.length === 0) throw new Error('behavon-jspdfex: <Table> needs columns (columns prop or <Column> children)');
    // 표 회전은 단일 단 <Flow>가 허용한 표만 한다 (docState.rotatedTableWidth). 거기 없는 `rotate` 표는 돌리지 않고 TABLE_ROTATE_IN_COLUMNS를 남긴다
    const rotW = ctx.docState.rotatedTableWidth.get(node);
    const rotated = props.rotate === true && rotW !== undefined;
    if (props.rotate === true && !rotated) ctx.diagnostics.report('TABLE_ROTATE_IN_COLUMNS', node, 0, 0);
    // 표 회전: 쪽 내용 높이가 표 폭 (Paint 전 재측정에서도 같은 폭을 쓴다)
    const w = rotated ? (rotW as number) : (props.w ?? c.maxW);
    const data = props.data ?? [];
    const mergeCols = cols.map((col) => col.merge === true);
    const hl = headLayout(cols);
    const fl = footLayout(cols);
    // 셀 노드는 문서당 한 번만 만든다: `cell`·푸터 함수가 돌려주는 노드가 측정마다 바뀌면 그 안의 각주가 매번 새 번호를 받는다
    // 트리 안의 표는 폰트 준비 전에 만들어 둔다(session.ts pregenerate). 여기서 만드는 것은 빌더가 쪽마다 새로 만드는 표(머리말 안 등)다
    let made = ctx.docState.tableCells.get(node) as TableCellNodes | undefined;
    if (!made) {
      made = makeTableCells(node, ctx);
      ctx.docState.tableCells.set(node, made);
      ctx.docState.detachedNodes.push(...tableCellRoots(made));
    }
    const headerNodes = made.head;
    const bodyNodes = made.body;
    const footNodes = made.foot;

    // Pass 1: 'auto' 열의 고유 폭 (머리글 + 모든 셀 + 한 열짜리 푸터 칸의 자연 폭, 1회). 회전 칸은 글자 높이가 폭이다.
    const tracks = cols.map((col) => trackOf(col.w));
    const intrinsic = new Array<number>(cols.length).fill(0);
    const natural = (n: PdfNode, vertical: boolean) => {
      const s = measureNode(n, ctx, { maxW: vertical ? UNBOUNDED_W : w, maxH: c.maxH, stretchW: false });
      return vertical ? s.h : s.w;
    };
    tracks.forEach((t, ci) => {
      if (t.kind !== 'auto') return;
      const col = cols[ci] as TableColumnSpec;
      const { padX } = padsOf(col);
      const take = (n: PdfNode, vertical: boolean) => {
        intrinsic[ci] = Math.max(intrinsic[ci] as number, natural(n, vertical) + padX * 2);
      };
      take(headerNodes[ci] as PdfNode, col.headerVertical === true);
      for (const r of bodyNodes) take((r[ci] as { node: PdfNode }).node, col.vertical === true);
      if (fl) fl.cells.forEach((fc, k) => {
        if (fc.c0 === ci && fc.c1 === ci + 1) take(footNodes[k] as PdfNode, false);
      });
    });
    const widths = resolveTracks(tracks, w, 0, intrinsic);
    // px 열 합이 표 너비보다 크면 열과 구분선이 표 상자(배경) 밖으로 그려진다. Row처럼 가로 넘침으로 알린다
    const colsW = widths.reduce((acc, x) => acc + x, 0);
    if (colsW > w + 0.5) ctx.diagnostics.report('HORIZONTAL_OVERFLOW', node, colsW, w);
    const innerOf = (c0: number, c1: number) => spanW(widths, c0, c1) - padsOf(cols[c0] as TableColumnSpec).padX * 2;

    // 헤더 칸
    const head: SpanCell[] = [];
    for (const g of hl.groups) {
      const col = cols[g.c0] as TableColumnSpec;
      head.push({ c0: g.c0, c1: g.c1, r0: g.r0, r1: g.r1, cell: makeCell(groupNode(g.text, g.vertical, props, ctx), undefined, col, innerOf(g.c0, g.c1), g.vertical, 'middle', ctx, c) });
    }
    for (const l of hl.labels) {
      const col = cols[l.ci] as TableColumnSpec;
      head.push({ c0: l.ci, c1: l.ci + 1, r0: l.r0, r1: hl.stages, cell: makeCell(headerNodes[l.ci] as PdfNode, undefined, col, innerOf(l.ci, l.ci + 1), col.headerVertical === true, col.valign ?? 'middle', ctx, c) });
    }
    const headMins = Array.from({ length: hl.stages }, (_, s) => (s === hl.stages - 1 ? (props.headerH ?? DEFAULT_HEADER_H) : DEFAULT_ROW_H));
    const headRowH = stageHeights(head, headMins);

    // Stage 1: 행별 최대 셀 높이 (merge 열 칸은 빼고 묶음으로 따로 잰다)
    const minRowH = props.minRowH ?? DEFAULT_ROW_H;
    const rows: Cell[][] = bodyNodes.map((r) =>
      r.map((n, ci) => {
        const col = cols[ci] as TableColumnSpec;
        return makeCell(n.node, n.bg, col, innerOf(ci, ci + 1), col.vertical === true, col.valign ?? 'middle', ctx, c);
      }),
    );
    const rowHeights = rows.map((r) => Math.max(minRowH, ...r.filter((_, ci) => !mergeCols[ci]).map(footprintH)));
    const runs: Run[] = mergeRuns(cols, data).map((m) => ({ ...m, cell: (rows[m.from] as Cell[])[m.col] as Cell }));
    for (const run of runs) {
      const need = footprintH(run.cell);
      const have = sumRange(rowHeights, run.from, run.to);
      if (need > have) rowHeights[run.to - 1] = (rowHeights[run.to - 1] as number) + (need - have);
    }

    // 푸터 칸
    let foot: SpanCell[] | null = null;
    let footRowH: number[] = [];
    if (fl) {
      foot = fl.cells.map((fc, k) => {
        const col = cols[fc.c0] as TableColumnSpec;
        // 배경(footerBg)은 그릴 때 띠 전체를 한 번 칠한다. 칸마다 또 칠하면 반투명 색이 두 번 겹친다
        return { c0: fc.c0, c1: fc.c1, r0: fc.r0, r1: fc.r1, cell: makeCell(footNodes[k] as PdfNode, undefined, col, innerOf(fc.c0, fc.c1), false, col.valign ?? 'middle', ctx, c) };
      });
      footRowH = stageHeights(foot, new Array<number>(fl.stages).fill(minRowH));
    }

    const headerH = headRowH.reduce((s, x) => s + x, 0);
    const footerH = footRowH.reduce((s, x) => s + x, 0);
    const data2: TableLayoutData = { widths, head, headRowH, headerH, rows, rowHeights, runs, mergeCols, foot, footRowH, footerH, cols, rotated, tableW: w };
    const h = headerH + rowHeights.reduce((s, x) => s + x, 0) + footerH;
    const size: Size = { w, h };
    ctx.layoutCache.set(node, { size, data: data2 });
    // 셀 노드는 트리에 없어 쪽 나눔이 그 안의 각주를 찾지 못한다. 표 노드 아래에 모아 둔다 (나뉜 표는 첫 쪽에 모인다: docs 15-footnote)
    const notes = new Map<PdfNode, number>();
    const gather = (n: PdfNode) => walkNodes(n, (x) => { for (const e of ctx.docState.footnotes.get(x) ?? []) notes.set(e.node, e.n); });
    headerNodes.forEach(gather);
    for (const r of bodyNodes) for (const cell of r) gather(cell.node);
    footNodes.forEach(gather);
    if (notes.size > 0) ctx.docState.footnotes.set(node, [...notes].map(([fn, n]) => ({ n, node: fn })).sort((a, b) => a.n - b.n));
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
    const showFooter = slice.isLast && d.foot !== null;
    if (!d.rotated) {
      paintTable(node, d, ctx, rect, slice, showHeader, showFooter);
      return;
    }
    // 표 회전: rect(쪽 내용 상자) 안에 돌려 그린다. 돌리기 전 좌표의 표 상자는 폭 = 표 폭, 높이 = 이 조각 높이.
    const sliceH = (showHeader ? d.headerH : 0) + sumRange(d.rowHeights, slice.from, slice.to) + (showFooter ? d.footerH : 0);
    withRotatedCcw(ctx, rect, (local) => paintTable(node, d, ctx, { x: local.x, y: local.y, w: d.tableW, h: sliceH }, slice, showHeader, showFooter));
  },
};

function paintCell(ctx: PdfRenderContext, cell: Cell, box: Rect): void {
  if (cell.bg) fillShape(ctx, box, parseColor(cell.bg, ctx.tokens));
  const inner: Rect = { x: box.x + cell.padX, y: box.y + cell.padY, w: box.w - cell.padX * 2, h: box.h - cell.padY * 2 };
  if (cell.vertical) {
    // 회전 칸: 글자는 칸 가운데에 한 줄로, 아래에서 위로 읽힌다
    withRotatedCcw(ctx, inner, (l) => {
      const tw = Math.min(cell.size.w, l.w);
      const th = Math.min(cell.size.h, l.h);
      paintNode(cell.node, ctx, { x: l.x + (l.w - tw) / 2, y: l.y + (l.h - th) / 2, w: tw, h: th });
    });
    return;
  }
  const ch = Math.min(cell.size.h, inner.h);
  const dy = cell.valign === 'middle' ? (inner.h - ch) / 2 : cell.valign === 'bottom' ? inner.h - ch : 0;
  paintNode(cell.node, ctx, { x: inner.x, y: inner.y + dy, w: inner.w, h: ch });
}

function paintTable(node: PdfNode<TableProps>, d: TableLayoutData, ctx: PdfRenderContext, rect: Rect, slice: { from: number; to: number }, showHeader: boolean, showFooter: boolean): void {
  const props = node.props;
  const { doc } = ctx;
  const colX = (ci: number) => rect.x + trackOffset(d.widths, 0, ci);
  const spanBox = (s: SpanCell, top: number, stageH: number[]): Rect => ({ x: colX(s.c0), y: top + sumRange(stageH, 0, s.r0), w: spanW(d.widths, s.c0, s.c1), h: sumRange(stageH, s.r0, s.r1) });
  /** 단계 경계 s(=s-1 단계 아래)에서 끝나는 칸 아래에만 선을 긋는다 */
  const stageLines = (cells: SpanCell[], top: number, stageH: number[], spec: string) => {
    for (let s = 1; s < stageH.length; s++) {
      const y = top + sumRange(stageH, 0, s);
      for (const cell of cells) if (cell.r1 === s) ctx.drawLine(colX(cell.c0), y, colX(cell.c1), y, spec);
    }
  };
  /** 열 경계 ci가 이 칸 목록의 단계 s에서 칸 안쪽(여러 열 칸이 가로지름)인지 */
  const crossed = (cells: SpanCell[], s: number, ci: number) => cells.some((cell) => cell.r0 <= s && s < cell.r1 && cell.c0 < ci && ci < cell.c1);

  const chrome: BoxChromeProps = { bg: props.bg, radius: props.radius, border: props.border, borderTop: props.borderTop, borderBottom: props.borderBottom, borderLeft: props.borderLeft, borderRight: props.borderRight };
  paintBoxChrome(chrome, ctx, rect, () => {
    let y = rect.y;
    const rowOffsets: number[] = [];
    const headTop = y;
    if (showHeader) {
      fillShape(ctx, { x: rect.x, y, w: rect.w, h: d.headerH }, parseColor(props.headerBg ?? '#E8ECF2', ctx.tokens));
      for (const s of d.head) paintCell(ctx, s.cell, spanBox(s, y, d.headRowH));
      const hd = props.headerDivider ?? props.rowDivider;
      if (hd) stageLines(d.head, y, d.headRowH, hd);
      y += d.headerH;
      if (hd) ctx.drawLine(rect.x, y, rect.x + rect.w, y, hd);
    }
    const bodyTop = y;
    const zebra = props.zebra === undefined || props.zebra === true ? '#FAFBFD' : typeof props.zebra === 'string' ? props.zebra : undefined;
    const zebraOf = (ri: number) => (zebra && ri % 2 === 1 ? zebra : undefined);
    const rowY: number[] = [];
    for (let ri = slice.from; ri < slice.to; ri++) {
      rowOffsets.push(y - rect.y);
      rowY[ri] = y;
      const h = d.rowHeights[ri] as number;
      const rowBg = zebraOf(ri);
      if (rowBg) fillShape(ctx, { x: rect.x, y, w: rect.w, h }, parseColor(rowBg, ctx.tokens));
      (d.rows[ri] as Cell[]).forEach((cell, ci) => {
        if (d.mergeCols[ci]) return;
        paintCell(ctx, cell, { x: colX(ci), y, w: d.widths[ci] as number, h });
      });
      y += h;
    }
    const bodyBottom = y;
    // 세로 합치기 칸: 이 조각과 겹치는 행 구간만큼 그리고, 묶음 중간에서 시작한 조각에도 값을 다시 적는다
    for (const run of d.runs) {
      const a = Math.max(run.from, slice.from);
      const b = Math.min(run.to, slice.to);
      if (a >= b) continue;
      const box: Rect = { x: colX(run.col), y: rowY[a] as number, w: d.widths[run.col] as number, h: sumRange(d.rowHeights, a, b) };
      // 칸 안에 줄무늬가 보이지 않게: 열 bg, 없으면 묶음 첫 행 배경, 그것도 없고 zebra가 켜져 있으면 표 배경(없으면 흰색)
      const bg = run.cell.bg ?? zebraOf(run.from) ?? (zebra ? (props.bg ?? '#FFFFFF') : undefined);
      paintCell(ctx, { ...run.cell, bg }, box);
    }
    if (props.rowDivider) {
      for (let ri = slice.from; ri < slice.to; ri++) {
        const last = ri === slice.to - 1;
        if (last && !showFooter) continue;
        const ly = (rowY[ri] as number) + (d.rowHeights[ri] as number);
        if (last) {
          ctx.drawLine(rect.x, ly, rect.x + rect.w, ly, props.rowDivider);
          continue;
        }
        // 묶음 안쪽 경계에서는 그 merge 열 구간을 건너뛴다
        let segStart: number | null = null;
        for (let ci = 0; ci <= d.widths.length; ci++) {
          const skip = ci < d.widths.length && d.runs.some((r) => r.col === ci && r.from <= ri && ri + 1 < r.to);
          const draw = ci < d.widths.length && !skip;
          if (draw && segStart === null) segStart = ci;
          if (!draw && segStart !== null) {
            ctx.drawLine(colX(segStart), ly, colX(ci), ly, props.rowDivider);
            segStart = null;
          }
        }
      }
    }
    rowOffsets.push(y - rect.y);
    const footTop = y;
    if (showFooter && d.foot) {
      fillShape(ctx, { x: rect.x, y, w: rect.w, h: d.footerH }, parseColor(props.footerBg ?? '#F1F5F9', ctx.tokens));
      for (const s of d.foot) paintCell(ctx, s.cell, spanBox(s, y, d.footRowH));
      if (props.rowDivider) stageLines(d.foot, y, d.footRowH, props.rowDivider);
      y += d.footerH;
    }
    if (props.colDivider) {
      for (let ci = 1; ci < d.widths.length; ci++) {
        const lx = colX(ci);
        // 실제 칸 경계인 구간만 이어 그린다 (그룹 칸·여러 열 푸터 칸 안쪽은 건너뜀)
        const spans: Array<[number, number]> = [];
        const add = (y1: number, y2: number) => {
          const lastSpan = spans[spans.length - 1];
          if (lastSpan && Math.abs(lastSpan[1] - y1) < 0.01) lastSpan[1] = y2;
          else spans.push([y1, y2]);
        };
        if (showHeader) {
          for (let s = 0; s < d.headRowH.length; s++) {
            if (!crossed(d.head, s, ci)) add(headTop + sumRange(d.headRowH, 0, s), headTop + sumRange(d.headRowH, 0, s + 1));
          }
        }
        if (bodyBottom > bodyTop) add(bodyTop, bodyBottom);
        if (showFooter && d.foot) {
          for (let s = 0; s < d.footRowH.length; s++) {
            if (!crossed(d.foot, s, ci)) add(footTop + sumRange(d.footRowH, 0, s), footTop + sumRange(d.footRowH, 0, s + 1));
          }
        }
        for (const [y1, y2] of spans) ctx.drawLine(lx, y1, lx, y2, props.colDivider);
      }
    }
    if (props.afterRender && !ctx.dryRun) {
      const colOffsets = d.widths.map((_, ci) => trackOffset(d.widths, 0, ci));
      colOffsets.push(rect.w);
      props.afterRender(doc, { bounds: { left: rect.x, top: rect.y, right: rect.x + rect.w, bottom: y }, colOffsets, rowOffsets, rowRange: [slice.from, slice.to], page: ctx.docState.currentPage, rotated: d.rotated }, ctx);
    }
  });
}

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
