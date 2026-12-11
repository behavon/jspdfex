/**
 * 단계 간 불변식(invariant) 테스트. 기능별 기대값 대신, 고정 시드 무작위 트리에서 단계(Measure·Break·Paint·적재) 사이의 일치를 단언한다.
 * 0.1.0의 결함 4건(Flow gap 중복, Table repeatHeader=false 머리글 높이, Row baseline 줄 높이, MultiCol PageBreak 무한 루프)은
 * 모두 한 단계의 계산이 다른 단계와 어긋난 경우였다.
 *  I1 측정 = 작도: 컨테이너가 측정한 폭·높이 안에 자손이 모두 그려지고, 서로 다른 잎끼리 겹치지 않는다.
 *  I2 조각 예약 = 작도: Flow에서 나뉜 조각(Table·Section)이 콘텐츠 영역 안에 그려지고, 다음 블록이 정확히 gap 뒤에서 시작한다.
 *  I3 인접 간격 = 지정값: Col/Row/Row wrap/MultiCol/Flow에서 인접 블록 간격이 gap(rowGap)과 같다.
 *  I4 진전: fillColumn/fillBand/balanceBand는 막힌 블록(PageBreak·span) 앞이 아니면 빈 단에서 항상 전진하고, 무작위 다단 문서 렌더가 끝난다.
 * 실패 메시지에 seed가 찍히므로 같은 seed로 트리를 다시 만들어 재현한다.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { Col, Document, Flow, Grid, MultiCol, Page, PageBreak, Row, Section, Table, Text, renderPdf } from 'behavon-jspdfex';
import type { PdfNode, Rect, TableSliceGeometry } from 'behavon-jspdfex';
import { balanceBand, fillBand, fillColumn, sliceHeight, type Cursor, type FlowBlock } from '../src/core/flow-engine.js';
import type { BreakParts } from '../src/core/compiler.js';
import { RAW, makePageProbe, makeProbe } from './helpers';
import { picker, rng } from './invariant-docs';
import { runIsolated } from './isolated';

const EPS = 0.02;
const QUIET = { ...RAW, onOverflow: () => {} };

// ─────────────────────────────── I1 측정 = 작도 ───────────────────────────────

const TEXT_SIZES = [8, 10, 14, 22, 30] as const;
/** Text 잎의 한 줄 높이(size별). 잎의 위끝은 꼬리 probe의 y에서 이 값을 빼서 얻는다. */
const textH = new Map<number, number>();

interface Gen {
  node: PdfNode;
  /** 이 노드가 차지할 수 있는 최대 폭 (부모 예산 계산용 상한) */
  w: number;
  leaves: string[];
  /** 그려진 범위: 잎은 그 rect, 컨테이너는 자식 범위의 합집합을 자기 padding만큼 넓힌 것 */
  ext: (leafExt: (name: string) => Rect | undefined) => Rect | undefined;
}

const union = (rs: Array<Rect | undefined>, pad: number): Rect | undefined => {
  if (rs.some((r) => !r)) return undefined;
  const x0 = Math.min(...rs.map((r) => (r as Rect).x)) - pad;
  const y0 = Math.min(...rs.map((r) => (r as Rect).y)) - pad;
  const x1 = Math.max(...rs.map((r) => (r as Rect).x + (r as Rect).w)) + pad;
  const y1 = Math.max(...rs.map((r) => (r as Rect).y + (r as Rect).h)) + pad;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** 무작위 Col/Row/Row wrap/Grid/Section 트리. 일부 컨테이너는 위·아래·왼·오른 0크기 probe로 감싸 측정 폭·높이를 기록한다. */
function makeTree(seed: number) {
  const r = rng(seed);
  const { int, pick, chance } = picker(r);
  const p = makeProbe();
  const sandwiches: Array<{ id: number; leaves: string[]; ext: Gen['ext'] }> = [];
  const textLeaves = new Map<string, number>();
  let n = 0;

  const leaf = (maxW: number): Gen => {
    const name = `L${n++}`;
    if (maxW >= 60 && chance(0.5)) {
      // Col의 baseline은 첫 자식(Text) 것이므로 baseline Row에서도 Text 기준선으로 정렬된다
      const size = pick(TEXT_SIZES);
      const w = int(60, Math.min(160, maxW));
      textLeaves.set(name, size);
      return { node: Col({ w, gap: 0 }, Text({ size }, 'Xg'), p.box(name, { w, h: int(2, 50) })), w, leaves: [name], ext: (le) => le(name) };
    }
    const w = int(8, Math.min(120, maxW));
    return { node: p.box(name, { w, h: int(4, 40) }), w, leaves: [name], ext: (le) => le(name) };
  };

  const sandwich = (g: Gen): Gen => {
    const id = sandwiches.length;
    sandwiches.push({ id, leaves: g.leaves, ext: g.ext });
    const z = (s: string) => p.box(`S${id}${s}`, { w: 0, h: 0 });
    return { node: Col({ gap: 0, align: 'start' }, z('top'), Row({ gap: 0, align: 'start' }, z('left'), g.node, z('right')), z('bottom')), w: g.w, leaves: g.leaves, ext: g.ext };
  };

  const gen = (depth: number, maxW: number): Gen => {
    if (depth === 0 || maxW < 40 || chance(0.25)) return leaf(maxW);
    const kind = pick(['col', 'row', 'row', 'grid', 'section'] as const);
    const pad = pick([0, 0, 6, 10]);
    const inner = maxW - 2 * pad;
    const gap = int(0, 12);
    let out: Gen;
    if (kind === 'grid') {
      const cols = int(1, 3);
      const colGap = int(0, 10);
      const track = Math.floor((inner - (cols - 1) * colGap) / cols);
      if (track < 12) return leaf(maxW);
      const kids = Array.from({ length: int(1, 5) }, () => gen(depth - 1, track));
      out = { node: Grid({ cols, colGap, rowGap: int(0, 10), w: maxW, p: pad, align: pick(['start', 'center', 'end', 'stretch'] as const) }, ...kids.map((k) => k.node)), w: maxW, leaves: kids.flatMap((k) => k.leaves), ext: (le) => union(kids.map((k) => k.ext(le)), pad) };
    } else if (kind === 'row') {
      const kids = Array.from({ length: int(1, 4) }, () => gen(depth - 1, inner));
      const sum = kids.reduce((s, k) => s + k.w, 0) + gap * (kids.length - 1);
      const widest = Math.max(...kids.map((k) => k.w));
      const align = pick(['start', 'center', 'end', 'stretch', 'baseline'] as const);
      let w = sum + 2 * pad;
      let node: PdfNode;
      if (sum > inner || chance(0.3)) {
        // 줄바꿈 Row: 폭을 고정하고 각 자식이 한 줄에 들어가도록 (자식 예산이 inner이므로 widest ≤ inner)
        w = sum > inner ? maxW : int(Math.min(widest + 2 * pad, maxW), maxW);
        node = Row({ w, wrap: true, gap, rowGap: int(0, 10), p: pad, align, justify: pick(['start', 'center', 'end', 'between'] as const) }, ...kids.map((k) => k.node));
      } else {
        node = Row({ gap, p: pad, align }, ...kids.map((k) => k.node));
      }
      out = { node, w, leaves: kids.flatMap((k) => k.leaves), ext: (le) => union(kids.map((k) => k.ext(le)), pad) };
    } else {
      const kids = Array.from({ length: int(1, 3) }, () => gen(depth - 1, inner));
      const C = kind === 'col' ? Col : Section;
      out = { node: C({ gap, p: pad, align: pick(['start', 'center', 'end', 'stretch'] as const) }, ...kids.map((k) => k.node)), w: Math.max(...kids.map((k) => k.w)) + 2 * pad, leaves: kids.flatMap((k) => k.leaves), ext: (le) => union(kids.map((k) => k.ext(le)), pad) };
    }
    return chance(0.5) ? sandwich(out) : out;
  };

  const root = sandwich(gen(3, 1000));
  return { root: root.node, p, sandwiches, textLeaves };
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
const fmt = (r: Rect) => `(${r.x},${r.y} ${r.w}x${r.h})`;

async function checkTree(seed: number): Promise<string[]> {
  const t = makeTree(seed);
  await renderPdf(Document({}, Page({ p: 0 }, t.root)), QUIET);
  const bad: string[] = [];
  const rect = (name: string): Rect | undefined => t.p.rects.get(name);
  const extent = (name: string): Rect | undefined => {
    const r0 = rect(name);
    if (!r0) return undefined;
    const size = t.textLeaves.get(name);
    if (size === undefined) return r0;
    const th = textH.get(size) as number;
    return { x: r0.x, y: r0.y - th, w: r0.w, h: r0.h + th };
  };
  for (const s of t.sandwiches) {
    const top = rect(`S${s.id}top`);
    const bottom = rect(`S${s.id}bottom`);
    const left = rect(`S${s.id}left`);
    const right = rect(`S${s.id}right`);
    if (!top || !bottom || !left || !right) {
      bad.push(`seed ${seed}: sandwich S${s.id} not painted`);
      continue;
    }
    for (const l of s.leaves) {
      const e = extent(l);
      if (!e) {
        bad.push(`seed ${seed}: leaf ${l} not painted`);
        continue;
      }
      if (e.y < top.y - EPS || e.y + e.h > bottom.y + EPS) bad.push(`seed ${seed}: ${l} ${fmt(e)} outside measured height of S${s.id} [${top.y}, ${bottom.y}]`);
      if (e.x < left.x - EPS || e.x + e.w > right.x + EPS) bad.push(`seed ${seed}: ${l} ${fmt(e)} outside measured width of S${s.id} [${left.x}, ${right.x}]`);
    }
    // 등식: 세로축에는 justify·고정 높이가 없으므로, 그려진 범위(자손 범위 + 각 단계 padding)의 위·아래 끝이 측정 높이의 위·아래 끝과 같다
    const e = s.ext(extent);
    if (e && (Math.abs(e.y - top.y) > EPS || Math.abs(e.y + e.h - bottom.y) > EPS)) {
      bad.push(`seed ${seed}: S${s.id} measured [${top.y}, ${bottom.y}] ≠ painted [${e.y}, ${e.y + e.h}]`);
    }
  }
  const all = [...t.textLeaves.keys(), ...[...t.p.rects.keys()].filter((k) => k.startsWith('L') && !t.textLeaves.has(k))];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = extent(all[i] as string);
      const b = extent(all[j] as string);
      if (a && b && overlap(a, b)) bad.push(`seed ${seed}: leaves ${all[i]} ${fmt(a)} and ${all[j]} ${fmt(b)} overlap`);
    }
  }
  return bad;
}

describe('I1 측정 = 작도 (무작위 Col/Row/Row wrap/Grid/Section 트리)', () => {
  beforeAll(async () => {
    for (const size of TEXT_SIZES) {
      const p = makeProbe();
      await renderPdf(Document({}, Page({ p: 0 }, Col({ gap: 0 }, p.box('a', { h: 0 }), Text({ size }, 'Xg'), p.box('b', { h: 0 })))), QUIET);
      textH.set(size, (p.rects.get('b') as Rect).y - (p.rects.get('a') as Rect).y);
    }
  });

  it('300개 트리: 자손은 측정 폭·높이 안에 그려지고, 측정 높이 = 잎이 그려진 높이, 잎끼리 겹치지 않는다', { timeout: 60_000 }, async () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= 300 && bad.length < 12; seed++) bad.push(...(await checkTree(seed)));
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────── I2·I3 Flow: 조각 예약 = 작도, gap ───────────────────────────

type FlowItem =
  | { kind: 'probe'; name: string }
  | { kind: 'table'; id: number; rows: number; slices: Array<TableSliceGeometry>; rotated: boolean }
  | { kind: 'section'; names: string[] }
  | { kind: 'break' };

interface Unit {
  page: number;
  x: number;
  top: number;
  bottom: number;
  label: string;
  afterBreak: boolean;
  /** 표 회전 조각: 좌표가 돌리기 전 표 좌표라 내용 영역·간격 대신 "쪽을 혼자 차지"만 본다 */
  rotated?: boolean;
}

function makeFlow(seed: number) {
  const r = rng(seed);
  const { int, pick, chance } = picker(r);
  const p = makePageProbe();
  const gap = pick([0, 6, 15]);
  const cols = pick([1, 1, 2]);
  const fill = pick(['sequential', 'balance'] as const);
  const hh = int(0, 60);
  const fh = int(0, 60);
  const items: FlowItem[] = [];
  const kids: PdfNode[] = [];
  let tables = 0;
  let names = 0;
  for (let i = 0, count = int(3, 14); i < count; i++) {
    const t = r();
    if (t < 0.35) {
      const name = `B${names++}`;
      items.push({ kind: 'probe', name });
      kids.push(p.box(name, { h: int(10, 400) }));
    } else if (t < 0.65) {
      const id = tables++;
      const rows = Array.from({ length: int(1, 40) }, (_, i) => ({ i, h: int(4, 60) }));
      // plan/archive/07: group·merge·배열 footer·headerVertical·rotate를 확률로 붙인다 (회전은 단일 단에서만 돈다)
      const rotate = cols === 1 && chance(0.15);
      const item: FlowItem = { kind: 'table', id, rows: rows.length, slices: [], rotated: rotate };
      items.push(item);
      const group = chance(0.4) ? pick([['G'], ['G', 'S'], ['G', 'G']]) : undefined;
      const footer = chance(0.5) ? (chance(0.5) ? { footer: 'Sum' } : { footer: ['Sum', null, 'All'] }) : {};
      kids.push(
        Table({
          data: rows,
          repeatHeader: chance(0.5),
          headerH: int(20, 50),
          minRowH: int(16, 40),
          headerSize: pick([10, 14, 24]),
          ...(rotate ? { rotate: true } : {}),
          columns: [
            { header: 'H', p: int(0, 14), cell: (row: { i: number; h: number }) => p.box(`T${id}r${row.i}`, { h: row.h }), ...(group ? { group } : {}) },
            { header: 'Two', w: 120, field: 'h', ...(group && chance(0.5) ? { group } : {}), ...(chance(0.3) ? { headerVertical: true } : {}), ...footer },
            ...(chance(0.4) ? [{ header: 'M', w: 60, field: (row: { i: number }) => String(Math.floor(row.i / int(1, 6))), merge: true }] : []),
          ],
          afterRender: (_doc, g) => item.slices.push(g),
        }),
      );
    } else if (t < 0.92) {
      const ns = Array.from({ length: int(1, 10) }, () => `C${names++}`);
      items.push({ kind: 'section', names: ns });
      kids.push(Section({ gap: int(0, 12) }, ...ns.map((name) => p.box(name, { h: int(10, 200) }))));
    } else {
      items.push({ kind: 'break' });
      kids.push(PageBreak({}));
    }
  }
  const tree = Document({}, Flow({ gap, cols, fill, margin: 40, header: () => p.box('hdr', { h: hh }), footer: () => p.box('ftr', { h: fh }) }, ...kids));
  return { tree, p, items, gap, cols };
}

async function checkFlow(seed: number): Promise<string[]> {
  const f = makeFlow(seed);
  await renderPdf(f.tree, QUIET);
  const bad: string[] = [];
  const top = new Map<number, number>();
  const bottom = new Map<number, number>();
  for (const h of f.p.hits.get('hdr') ?? []) top.set(h.page, h.rect.y + h.rect.h);
  for (const h of f.p.hits.get('ftr') ?? []) bottom.set(h.page, h.rect.y);
  const once = (name: string) => {
    const hs = f.p.hits.get(name) ?? [];
    if (hs.length !== 1) bad.push(`seed ${seed}: ${name} painted ${hs.length} times`);
    return hs[0];
  };

  // 문서 순서의 단위(블록 또는 조각) 목록
  const units: Unit[] = [];
  let afterBreak = false;
  for (const it of f.items) {
    if (it.kind === 'break') {
      afterBreak = true;
      continue;
    }
    const add = (u: Omit<Unit, 'afterBreak'>) => {
      units.push({ ...u, afterBreak });
      afterBreak = false;
    };
    if (it.kind === 'probe') {
      const h = once(it.name);
      if (h) add({ page: h.page, x: h.rect.x, top: h.rect.y, bottom: h.rect.y + h.rect.h, label: it.name });
    } else if (it.kind === 'table') {
      let next = 0;
      for (const g of it.slices) {
        if (g.rowRange[0] !== next) bad.push(`seed ${seed}: T${it.id} slice starts at row ${g.rowRange[0]}, expected ${next}`);
        next = g.rowRange[1];
        if (g.rotated !== it.rotated) bad.push(`seed ${seed}: T${it.id} rotated ${g.rotated}, expected ${it.rotated}`);
        add({ page: g.page, x: g.bounds.left, top: g.bounds.top, bottom: g.bounds.bottom, label: `T${it.id}[${g.rowRange.join('-')}]`, rotated: it.rotated });
        for (let ri = g.rowRange[0]; ri < g.rowRange[1]; ri++) {
          const h = once(`T${it.id}r${ri}`);
          if (h && (h.page !== g.page || h.rect.y < g.bounds.top - EPS || h.rect.y + h.rect.h > g.bounds.bottom + EPS)) bad.push(`seed ${seed}: T${it.id}r${ri} outside its slice bounds`);
        }
      }
      if (next !== it.rows) bad.push(`seed ${seed}: T${it.id} slices cover ${next}/${it.rows} rows`);
    } else {
      // Section(p=0): 같은 (페이지, 단)에 놓인 자식들의 위·아래 끝이 그 조각의 작도 영역
      let cur: Omit<Unit, 'afterBreak'> | null = null;
      for (const name of it.names) {
        const h = once(name);
        if (!h) continue;
        if (cur && cur.page === h.page && Math.abs(cur.x - h.rect.x) < EPS) cur.bottom = h.rect.y + h.rect.h;
        else {
          if (cur) add(cur);
          cur = { page: h.page, x: h.rect.x, top: h.rect.y, bottom: h.rect.y + h.rect.h, label: `${it.names[0]}..` };
        }
      }
      if (cur) add(cur);
    }
  }

  let prev: Unit | null = null;
  for (const u of units) {
    // 표 회전 조각은 쪽을 혼자 차지한다: 앞 단위와 같은 쪽이면 안 되고, 뒤 단위도 다음 쪽에서 시작한다
    if (u.rotated || prev?.rotated) {
      if (prev && u.page <= prev.page) bad.push(`seed ${seed}: ${u.label} shares page ${u.page} with ${prev.label} around a rotated table`);
      if (u.rotated) {
        prev = u;
        continue;
      }
      prev = null; // 회전 표 다음 단위는 새 쪽의 첫 단위로 본다
    }
    const ct = top.get(u.page);
    const cb = bottom.get(u.page);
    if (ct === undefined || cb === undefined) {
      bad.push(`seed ${seed}: page ${u.page} has no header/footer`);
      continue;
    }
    if (u.top < ct - EPS || u.bottom > cb + EPS) bad.push(`seed ${seed}: ${u.label} [${u.top}, ${u.bottom}] outside content area [${ct}, ${cb}] on page ${u.page}`);
    const sameColumn = prev && prev.page === u.page && Math.abs(prev.x - u.x) < EPS;
    if (prev && (u.page < prev.page || (u.page === prev.page && u.x < prev.x - EPS))) bad.push(`seed ${seed}: ${u.label} placed before ${prev.label}`);
    if (u.afterBreak && prev && u.page === prev.page) bad.push(`seed ${seed}: ${u.label} after PageBreak stayed on page ${u.page}`);
    if (sameColumn && prev) {
      const d = u.top - prev.bottom;
      if (Math.abs(d - f.gap) > EPS) bad.push(`seed ${seed}: ${prev.label} → ${u.label} spacing ${d.toFixed(2)} ≠ gap ${f.gap} (page ${u.page})`);
    } else if (Math.abs(u.top - ct) > EPS) bad.push(`seed ${seed}: ${u.label} starts a column at ${u.top}, content top is ${ct} (page ${u.page})`);
    prev = u;
  }
  return bad;
}

describe('I2·I3 Flow: 나뉜 조각의 예약 높이 = 작도 높이, 인접 간격 = gap (무작위 Table/Section/블록/PageBreak)', () => {
  it('200개 문서: 모든 조각이 콘텐츠 영역 안에 있고, 같은 단의 다음 단위는 정확히 gap 뒤, 단 첫 단위는 콘텐츠 위끝', { timeout: 120_000 }, async () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= 200 && bad.length < 12; seed++) bad.push(...(await checkFlow(seed)));
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────── I3 Col/Row/Row wrap/MultiCol: gap ───────────────────────────

async function checkStacks(seed: number): Promise<string[]> {
  const r = rng(seed);
  const { int, pick } = picker(r);
  const bad: string[] = [];
  const p = makeProbe();
  const gap = int(0, 20);
  const rowGap = int(0, 20);
  const n = int(2, 8);
  const hs = Array.from({ length: n }, () => int(1, 80));
  const ws = Array.from({ length: n }, () => int(1, 200));
  const rowW = int(Math.max(...ws), 700);
  await renderPdf(
    Document(
      {},
      Page(
        { p: 0 },
        Col({ gap: 0, align: 'start' }, Col({ gap }, ...hs.map((h, i) => p.box(`c${i}`, { h }))), Row({ gap, align: 'start' }, ...ws.map((w, i) => p.box(`r${i}`, { w, h: 10 }))), Row({ w: rowW, wrap: true, gap, rowGap, align: 'start', justify: pick(['start', 'center', 'end'] as const) }, ...ws.map((w, i) => p.box(`w${i}`, { w, h: hs[i] as number })))),
      ),
    ),
    QUIET,
  );
  const R = (s: string) => p.rects.get(s) as Rect;
  for (let i = 1; i < n; i++) {
    const a = R(`c${i - 1}`);
    const b = R(`c${i}`);
    if (Math.abs(b.y - (a.y + a.h) - gap) > EPS) bad.push(`seed ${seed}: Col c${i - 1}→c${i} spacing ${(b.y - a.y - a.h).toFixed(2)} ≠ gap ${gap}`);
    const ra = R(`r${i - 1}`);
    const rb = R(`r${i}`);
    if (Math.abs(rb.x - (ra.x + ra.w) - gap) > EPS) bad.push(`seed ${seed}: Row r${i - 1}→r${i} spacing ${(rb.x - ra.x - ra.w).toFixed(2)} ≠ gap ${gap}`);
  }
  // Row wrap: 같은 줄은 x 간격 = gap, 줄이 바뀌면 y = 앞 줄 위끝 + 앞 줄 높이 + rowGap
  let lineTop = R('w0').y;
  let lineH = R('w0').h;
  for (let i = 1; i < n; i++) {
    const a = R(`w${i - 1}`);
    const b = R(`w${i}`);
    if (Math.abs(b.y - lineTop) < EPS) {
      if (Math.abs(b.x - (a.x + a.w) - gap) > EPS) bad.push(`seed ${seed}: wrap w${i - 1}→w${i} spacing ${(b.x - a.x - a.w).toFixed(2)} ≠ gap ${gap}`);
      lineH = Math.max(lineH, b.h);
    } else {
      if (Math.abs(b.y - (lineTop + lineH + rowGap)) > EPS) bad.push(`seed ${seed}: wrap line at w${i} y=${b.y} ≠ ${lineTop} + ${lineH} + rowGap ${rowGap}`);
      lineTop = b.y;
      lineH = b.h;
    }
  }
  return bad;
}

/** MultiCol: 띠(band)마다 단의 첫 블록은 띠 위끝, 이후는 앞 블록 끝 + gap. span 블록과 다음 띠도 gap으로 이어진다. */
async function checkMultiCol(seed: number): Promise<string[]> {
  const r = rng(seed);
  const { int, pick, chance } = picker(r);
  const bad: string[] = [];
  const p = makeProbe();
  const gap = pick([0, 5, 12]);
  const cols = int(1, 3);
  const fill = pick(['balance', 'sequential'] as const);
  const n = int(2, 14);
  const specs = Array.from({ length: n }, (_, i) => ({ name: `m${i}`, h: int(5, 150), span: chance(0.15) }));
  const total = specs.reduce((s, b) => s + b.h + gap, 0);
  // sequential은 고정 높이가 있어야 단을 넘긴다. 다 들어가는 높이로 잡아 넘침 중단 없이 모든 블록을 검사한다.
  const fixedH = fill === 'sequential' ? total : undefined;
  await renderPdf(
    Document(
      {},
      Page(
        { p: 0 },
        Col(
          { gap: 0 },
          p.box('top', { h: 0 }),
          MultiCol({ cols, fill, gap, colGap: int(0, 30), ...(fixedH !== undefined ? { h: fixedH } : {}) }, ...specs.map((s) => (s.span ? Col({ span: 'all', gap: 0 }, p.box(s.name, { h: s.h })) : p.box(s.name, { h: s.h })))),
          p.box('bottom', { h: 0 }),
        ),
      ),
    ),
    QUIET,
  );
  const R = (s: string) => p.rects.get(s);
  const t0 = (R('top') as Rect).y;
  let bands = 0;
  let end = t0;
  let band: { top: number; cols: Map<number, number>; lastX: number } | null = null;
  const close = () => {
    if (!band) return;
    end = Math.max(band.top, ...band.cols.values());
    band = null;
  };
  for (const s of specs) {
    const u = R(s.name);
    if (!u) {
      bad.push(`seed ${seed}: ${s.name} not painted`);
      continue;
    }
    if (s.span) {
      close();
      const expectY = bands > 0 ? end + gap : t0;
      if (Math.abs(u.y - expectY) > EPS) bad.push(`seed ${seed}: span ${s.name} y=${u.y} ≠ ${expectY}`);
      bands++;
      end = u.y + u.h;
      continue;
    }
    if (!band) {
      band = { top: bands > 0 ? end + gap : t0, cols: new Map(), lastX: -Infinity };
      bands++;
    }
    const key = Math.round(u.x);
    const last = band.cols.get(key);
    if (last === undefined) {
      if (key < band.lastX) bad.push(`seed ${seed}: ${s.name} went back to an earlier column`);
      if (Math.abs(u.y - band.top) > EPS) bad.push(`seed ${seed}: ${s.name} starts a column at y=${u.y}, band top ${band.top}`);
      band.lastX = key;
    } else if (Math.abs(u.y - last - gap) > EPS) bad.push(`seed ${seed}: ${s.name} spacing ${(u.y - last).toFixed(2)} ≠ gap ${gap}`);
    band.cols.set(key, u.y + u.h);
  }
  close();
  const b = (R('bottom') as Rect).y;
  if (fixedH === undefined && Math.abs(b - end) > EPS) bad.push(`seed ${seed}: MultiCol measured bottom ${b} ≠ painted end ${end}`);
  if (fixedH !== undefined && end > b + EPS) bad.push(`seed ${seed}: MultiCol content end ${end} exceeds fixed bottom ${b}`);
  return bad;
}

describe('I3 인접 블록 간격 = 지정값 (Col/Row/Row wrap/MultiCol)', () => {
  it('300개 Col·Row·Row wrap: 간격 = gap, 줄 간격 = rowGap', { timeout: 60_000 }, async () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= 300 && bad.length < 12; seed++) bad.push(...(await checkStacks(seed)));
    expect(bad).toEqual([]);
  });

  it('300개 MultiCol(balance·sequential, span): 단 안 간격 = gap, 띠 사이·span 앞뒤 간격 = gap, 측정 높이 = 마지막 띠 끝', { timeout: 60_000 }, async () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= 300 && bad.length < 12; seed++) bad.push(...(await checkMultiCol(seed)));
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────── I4 적재 반복문 진전·종료 ───────────────────────────

const after = (a: Cursor, b: Cursor) => b.idx > a.idx || (b.idx === a.idx && b.from > a.from);

function randomBlocks(seed: number): FlowBlock[] {
  const r = rng(seed);
  const { int, pick, chance } = picker(r);
  return Array.from({ length: int(1, 12) }, (): FlowBlock => {
    const node = {} as PdfNode;
    const pageBreak = chance(0.1);
    const spanAll = !pageBreak && chance(0.2);
    if (!pageBreak && chance(0.5)) {
      const parts: BreakParts = { head: int(0, 40), items: Array.from({ length: int(1, 8) }, () => int(0, 120)), gap: int(0, 8), foot: int(0, 30), padTop: int(0, 10), padBottom: int(0, 10), cloneChrome: chance(0.3) };
      return { node, h: sliceHeight(parts, 0, parts.items.length, true, true), parts, policy: 'split', spanAll, pageBreak, footnotesH: 0 };
    }
    return { node, h: int(0, 300), parts: null, policy: pick(['keepTogether', 'avoidBreakAfter'] as const), spanAll, pageBreak, footnotesH: 0 };
  });
}

describe('I4 적재 반복문은 전진하거나 종료한다', () => {
  it('엔진 단위: 500개 블록 열 × 모든 cursor × avail{0..∞}: 막힌 블록이 아니면 fillColumn/fillBand/balanceBand가 전진하고, 예약 합계가 used와 같다', () => {
    const bad: string[] = [];
    const avails = [0, 0.5, 5, 30, 100, 1000, Number.POSITIVE_INFINITY];
    for (let seed = 1; seed <= 500 && bad.length < 12; seed++) {
      const blocks = randomBlocks(seed);
      blocks.forEach((b, idx) => {
        const froms = b.parts ? b.parts.items.map((_, k) => k) : [0];
        for (const from of froms) {
          const cur = { idx, from };
          for (const avail of avails) {
            for (const gap of [0, 7]) {
              for (const stopAtSpanAll of [false, true]) {
                const tag = `seed ${seed} cursor ${idx}/${from} avail ${avail} gap ${gap} stop ${stopAtSpanAll}`;
                const blocked = b.pageBreak || (b.spanAll && stopAtSpanAll);
                const col = fillColumn(blocks, cur, avail, { gap, stopAtSpanAll, freshStart: true });
                if (blocked ? after(cur, col.cursor) || !col.stoppedAtBand : !after(cur, col.cursor)) bad.push(`${tag}: fillColumn cursor ${JSON.stringify(col.cursor)} (blocked=${blocked})`);
                // 예약 합계: 각 조각 y = 앞 조각 끝 + gap, used = 마지막 조각 끝, 강제 배치가 없으면 used ≤ avail
                let y = 0;
                col.placed.forEach((pl, k) => {
                  const expectY = k === 0 ? 0 : y + gap;
                  if (Math.abs(pl.y - expectY) > 1e-9) bad.push(`${tag}: placed[${k}].y ${pl.y} ≠ ${expectY}`);
                  y = pl.y + pl.h;
                });
                if (Math.abs(col.used - y) > 1e-9) bad.push(`${tag}: used ${col.used} ≠ placed end ${y}`);
                if (col.forced === 0 && col.used > avail + 0.01) bad.push(`${tag}: used ${col.used} > avail ${avail} without forced placement`);
                const bandBlocked = b.pageBreak || b.spanAll;
                for (const colCount of [1, 2, 3]) {
                  const band = fillBand(blocks, cur, colCount, avail, { gap, stopAtSpanAll: true, freshStart: true });
                  if (!bandBlocked && !after(cur, band.cursor)) bad.push(`${tag}: fillBand(${colCount}) made no progress`);
                  if (Number.isFinite(avail)) {
                    const bal = balanceBand(blocks, cur, colCount, Math.max(avail, 1), { gap, stopAtSpanAll: true, freshStart: true });
                    if (!bandBlocked && !after(cur, bal.cursor)) bad.push(`${tag}: balanceBand(${colCount}) made no progress`);
                  }
                }
              }
            }
          }
        }
      });
    }
    expect(bad).toEqual([]);
  });

  it('문서 단위: 무작위 MultiCol/다단 Flow 150개(PageBreak·span·balance·sequential·고정 높이)가 격리 실행(Node 자식 프로세스, 브라우저 Web Worker)에서 40초 안에 모두 렌더된다', { timeout: 120_000 }, async () => {
    const r = await runIsolated({ kind: 'loop-docs', count: 150 }, 40_000);
    expect(r.ok, r.ok ? '' : r.error).toBe(true);
    expect(r.ok && r.out.done).toBe(150);
  });
});
