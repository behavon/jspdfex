/**
 * 블록 적재 엔진 (Phase 3): <Flow>·<MultiCol>이 공유한다.
 *  - 블록은 keepTogether(기본) / split(breakParts로 조각) / avoidBreakAfter(다음 블록과 함께 이동)
 *  - 단(column) 순차 채우기, span='all' 블록은 띠(band)를 끊고 전체 폭 배치
 *  - fill='balance': canFit(H) 단조성 기반 이진 탐색으로 단 높이 균등화 (O(log H))
 *  - 빈 단에도 들어가지 못하는 불가분 블록은 UNBREAKABLE_OVERFLOW를 기록하고 그대로 둔다
 * 모든 길이는 Virtual px.
 */

import type { BreakParts, NodeSlice, PdfRenderContext } from './compiler.js';
import type { PdfNode } from './vnode.js';

export interface FlowBlock {
  node: PdfNode;
  /** 블록 전체 높이 (측정 폭 기준) */
  h: number;
  parts: BreakParts | null;
  policy: 'keepTogether' | 'split' | 'avoidBreakAfter';
  spanAll: boolean;
  /** 강제 페이지 전환 (PageBreak) */
  pageBreak: boolean;
  /**
   * 이 블록 안 각주의 높이 (정보용). 채우기 엔진(fillColumn·fillBand)은 이 값을 읽지 않는다.
   * 각주 예약은 Flow 쪽 나누기(paginate)가 각주를 직접 모아서 한다.
   */
  footnotesH: number;
  /**
   * 표 회전(`<Table rotate>`, 단일 단 Flow 직속): 늘 빈 쪽에서 시작하고 조각 하나가 쪽 하나를 차지한다.
   * 조각 한도는 쪽 내용 높이가 아니라 FillOptions.rotatedAvail(쪽 내용 폭)이다.
   */
  rotated?: boolean;
}

export interface PlacedBlock {
  block: FlowBlock;
  slice: NodeSlice | null;
  /** 단 상단 기준 y */
  y: number;
  h: number;
}

export interface Cursor {
  idx: number;
  /** 분할 중인 블록의 다음 항목 인덱스 (0이면 새 블록) */
  from: number;
}

const EPS = 0.01;

/** 조각 높이: items[from, to) + 머리/꼬리/패딩 */
export function sliceHeight(p: BreakParts, from: number, to: number, isFirst: boolean, isLast: boolean): number {
  let h = p.head;
  for (let i = from; i < to; i++) h += p.items[i] as number;
  h += p.gap * Math.max(0, to - from - 1);
  if (isFirst || p.cloneChrome) h += p.padTop;
  if (isLast || p.cloneChrome) h += p.padBottom;
  if (isLast) h += p.foot;
  return h;
}

/** 블록의 최소 선두 높이 (avoidBreakAfter 판정용): 분할 가능하면 첫 항목까지, 아니면 전체 */
export function leadHeight(b: FlowBlock): number {
  if (b.parts && b.parts.items.length > 0) return sliceHeight(b.parts, 0, 1, true, b.parts.items.length === 1);
  return b.h;
}

export interface FillResult {
  placed: PlacedBlock[];
  cursor: Cursor;
  /** 사용 높이 */
  used: number;
  /** 빈 단에도 못 들어가 강제 배치된 블록 수 (balance canFit 판정용) */
  forced: number;
  /** span='all' 또는 pageBreak 블록을 만나 멈췄는지 */
  stoppedAtBand: boolean;
}

export interface FillOptions {
  /** 블록 사이 세로 간격 */
  gap: number;
  /** span='all' 블록을 이 단에 넣지 않고 멈춘다 (다단 띠 안) */
  stopAtSpanAll: boolean;
  /** 한 블록만 처리하고 멈춘다 (span='all' 단독 배치) */
  single?: boolean;
  /** 강제 배치 시 진단 기록 */
  onForced?: (block: FlowBlock, measured: number, limit: number) => void;
  /** false면 이 단이 비어 있어도 '빈 페이지'가 아니므로 불가분 블록을 강제 배치하지 않고 다음 단/페이지로 넘긴다 (기본 true) */
  freshStart?: boolean;
  /** 표 회전 블록의 조각 한도 (쪽 내용 폭). 없으면 남은 높이 */
  rotatedAvail?: number;
}

/** 단 하나를 채운다. cursor부터 시작해 avail 높이 안에 블록(또는 조각)을 넣는다. */
export function fillColumn(blocks: readonly FlowBlock[], start: Cursor, avail: number, opts: FillOptions): FillResult {
  const placed: PlacedBlock[] = [];
  const cur: Cursor = { ...start };
  let y = 0;
  let forced = 0;
  let stoppedAtBand = false;
  const gapBefore = () => (placed.length > 0 ? opts.gap : 0);

  while (cur.idx < blocks.length) {
    const b = blocks[cur.idx] as FlowBlock;
    if (b.pageBreak) {
      stoppedAtBand = true;
      break;
    }
    if (b.spanAll && opts.stopAtSpanAll) {
      stoppedAtBand = true;
      break;
    }
    // 간격은 반복마다 한 번만 계산한다. placed.push() 뒤에 다시 부르면 첫 블록 뒤의 y가 gap만큼 더 밀린다.
    const g = gapBefore();
    const remaining = avail - y - g;
    const fresh = placed.length === 0 && opts.freshStart !== false;

    if (b.rotated) {
      // 표 회전: 빈 쪽에서만 시작하고, 조각 하나를 놓으면 쪽을 끝낸다 (앞뒤 블록과 한 쪽에 섞이지 않는다)
      if (!fresh) break;
      const limit = opts.rotatedAvail ?? remaining;
      let slice: NodeSlice | null = null;
      const p = b.parts;
      if (p && p.items.length > 0) {
        const isFirst = cur.from === 0;
        let to = cur.from;
        for (let k = cur.from + 1; k <= p.items.length; k++) {
          if (sliceHeight(p, cur.from, k, isFirst, k === p.items.length) <= limit + EPS) to = k;
          else break;
        }
        if (to === cur.from) {
          to = cur.from + 1;
          forced++;
          opts.onForced?.(b, sliceHeight(p, cur.from, to, isFirst, to === p.items.length), limit);
        }
        const isLast = to === p.items.length;
        slice = { from: cur.from, to, isFirst, isLast };
        if (isLast) {
          cur.idx++;
          cur.from = 0;
        } else cur.from = to;
      } else {
        if (b.h > limit + EPS) {
          forced++;
          opts.onForced?.(b, b.h, limit);
        }
        cur.idx++;
        cur.from = 0;
      }
      placed.push({ block: b, slice, y: y + g, h: remaining });
      y = avail;
      break;
    }

    if (cur.from === 0) {
      // 새 블록
      let whole = b.h;
      if (b.policy === 'avoidBreakAfter') {
        const next = blocks[cur.idx + 1];
        if (next && !next.spanAll && !next.pageBreak && !next.rotated) whole = b.h + opts.gap + leadHeight(next);
      }
      if (whole <= remaining + EPS) {
        placed.push({ block: b, slice: null, y: y + g, h: b.h });
        y += g + b.h;
        cur.idx++;
        if (opts.single) break;
        continue;
      }
      if (b.h <= remaining + EPS && b.policy === 'avoidBreakAfter' && !fresh) break; // 다음 블록과 함께 다음 단으로
      if (b.h <= remaining + EPS && b.policy === 'avoidBreakAfter' && fresh) {
        // 빈 단에서도 다음 블록 선두가 안 들어가면 그냥 둔다
        placed.push({ block: b, slice: null, y: y + g, h: b.h });
        y += g + b.h;
        cur.idx++;
        if (opts.single) break;
        continue;
      }
      if (b.parts && b.parts.items.length > 0) {
        const p = b.parts;
        let to = 0;
        // 들어가는 만큼 항목을 담는다 (마지막 항목이면 꼬리 포함 판정)
        for (let k = 1; k <= p.items.length; k++) {
          const isLast = k === p.items.length;
          if (sliceHeight(p, 0, k, true, isLast) <= remaining + EPS) to = k;
          else break;
        }
        if (to === 0) {
          if (!fresh) break;
          // 빈 단에도 첫 항목이 못 들어감 → 강제 1항목
          to = 1;
          forced++;
          opts.onForced?.(b, sliceHeight(p, 0, 1, true, p.items.length === 1), remaining);
        }
        const isLast = to === p.items.length;
        const h = sliceHeight(p, 0, to, true, isLast);
        placed.push({ block: b, slice: { from: 0, to, isFirst: true, isLast }, y: y + g, h });
        y += g + h;
        if (isLast) {
          cur.idx++;
          cur.from = 0;
          if (opts.single) break;
          continue;
        }
        cur.from = to;
        break; // 단이 찼다
      }
      // 분할 불가
      if (!fresh) break;
      forced++;
      opts.onForced?.(b, b.h, remaining);
      placed.push({ block: b, slice: null, y: y + g, h: b.h });
      y += g + b.h;
      cur.idx++;
      break;
    }

    // 분할 중인 블록 이어서
    const p = b.parts as BreakParts;
    let to = cur.from;
    for (let k = cur.from + 1; k <= p.items.length; k++) {
      const isLast = k === p.items.length;
      if (sliceHeight(p, cur.from, k, false, isLast) <= remaining + EPS) to = k;
      else break;
    }
    if (to === cur.from) {
      if (!fresh) break;
      to = cur.from + 1;
      forced++;
      opts.onForced?.(b, sliceHeight(p, cur.from, to, false, to === p.items.length), remaining);
    }
    const isLast = to === p.items.length;
    const h = sliceHeight(p, cur.from, to, false, isLast);
    placed.push({ block: b, slice: { from: cur.from, to, isFirst: false, isLast }, y: y + g, h });
    y += g + h;
    if (isLast) {
      cur.idx++;
      cur.from = 0;
      if (opts.single) break;
      continue;
    }
    cur.from = to;
    break;
  }
  return { placed, cursor: cur, used: y, forced, stoppedAtBand };
}

export interface BandResult {
  columns: PlacedBlock[][];
  cursor: Cursor;
  /** 띠 높이 (가장 긴 단) */
  height: number;
  /** 모든 블록을 소진했는지 */
  exhausted: boolean;
  forced: number;
}

/** 다단 띠: 단을 차례로 채운다. */
export function fillBand(blocks: readonly FlowBlock[], start: Cursor, colCount: number, colAvail: number, opts: FillOptions): BandResult {
  const columns: PlacedBlock[][] = [];
  let cursor = start;
  let height = 0;
  let forced = 0;
  let stopped = false;
  for (let c = 0; c < colCount; c++) {
    const r = fillColumn(blocks, cursor, colAvail, { ...opts, stopAtSpanAll: true });
    columns.push(r.placed);
    cursor = r.cursor;
    height = Math.max(height, r.used);
    forced += r.forced;
    if (r.stoppedAtBand) {
      stopped = true;
      break;
    }
    if (cursor.idx >= blocks.length) break;
  }
  while (columns.length < colCount) columns.push([]);
  return { columns, cursor, height, exhausted: cursor.idx >= blocks.length && !stopped, forced };
}

/**
 * 균형 배분: start부터 (span='all'/pageBreak 전까지의) 블록을 colCount개 단에 담는 최소 높이 H를 이진 탐색한다.
 * canFit(H)는 H에 대해 단조 증가(들어가면 더 큰 H에도 들어감)이므로 ⌈log2(maxH/정밀도)⌉회로 끝난다.
 */
export function balanceBand(blocks: readonly FlowBlock[], start: Cursor, colCount: number, maxH: number, opts: FillOptions): BandResult {
  const seq = fillBand(blocks, start, colCount, maxH, opts);
  if (!seq.exhausted && !seq.columns.some((c) => c.length > 0)) return seq;
  // 목표: 띠가 끝나는 지점(seq.cursor)까지 같은 블록 집합을 담되 높이는 최소
  const target = seq.cursor;
  const fits = (H: number) => {
    const r = fillBand(blocks, start, colCount, H, { ...opts, onForced: undefined });
    return r.forced === 0 && r.cursor.idx === target.idx && r.cursor.from === target.from;
  };
  let lo = 0;
  let hi = Math.max(seq.height, 1);
  if (!fits(hi)) return seq;
  for (let i = 0; i < 40 && hi - lo > 0.25; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  const r = fillBand(blocks, start, colCount, hi, opts);
  return { ...r, height: Math.max(r.height, hi > seq.height ? seq.height : r.height) };
}

/** 노드의 블록 정책 */
export function policyOf(node: PdfNode): FlowBlock['policy'] {
  const p = (node.props as { breakPolicy?: unknown }).breakPolicy;
  if (p === 'split' || p === 'avoidBreakAfter' || p === 'keepTogether') return p;
  if (node.type === 'section' || node.type === 'table') return 'split';
  return 'keepTogether';
}

export function isSpanAll(node: PdfNode): boolean {
  return (node.props as { span?: unknown }).span === 'all';
}

/** 측정이 끝난 노드에서 FlowBlock을 만든다. */
export function makeBlock(node: PdfNode, h: number, parts: BreakParts | null, footnotesH: number, ctx: PdfRenderContext, rotated = false): FlowBlock {
  void ctx;
  const policy = policyOf(node);
  return {
    node,
    h,
    parts: policy === 'split' ? parts : null,
    policy,
    spanAll: isSpanAll(node),
    pageBreak: node.type === 'pagebreak',
    footnotesH,
    rotated,
  };
}
