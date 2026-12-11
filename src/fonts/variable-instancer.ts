/**
 * TrueType 가변 폰트 정적 인스턴서 (서브패스 `behavon-jspdfex/variable-font` 전용).
 *
 * jsPDF 내장 TTFFont는 가변 축 델타를 해석하지 못하므로, 요청 좌표(예: { wght: 700 })의 정적 `glyf`/`loca`/`hmtx`를 가진
 * TrueType을 만들어 준다.
 *  - `fvar` 축 → 사용자 좌표 정규화(F2Dot14), `avar` 세그먼트 맵 적용
 *  - `gvar` 튜플 변동 스토어: 공유/내장 피크, 중간 영역, 공유/개별 포인트 번호, 패킹 델타, 미지정 점 IUP 보간
 *    (단순 글리프 윤곽선 제어점 + 4개 팬텀 포인트, 컴포지트 글리프의 컴포넌트 오프셋)
 *  - 자폭: `HVAR`가 있으면 아이템 변동 스토어 델타, 없으면 팬텀 포인트(leftSideX/rightSideX)에서 advance·lsb 산출
 *  - 결과에서 fvar/gvar/avar/HVAR/VVAR/MVAR/STAT/cvar를 제거하고 OS/2 usWeightClass를 요청 wght로 맞춘다
 * 반올림 규칙은 fontTools `varLib.instancer`와 같다 (델타는 float 누적 후 좌표마다 otRound).
 */
import { ByteWriter, Reader, assembleSfnt, parseGlyph, readSfntTables, writeSimpleGlyphBody, type CompositeGlyph, type ParsedGlyph } from './sfnt.js';

export interface VariationAxis {
  tag: string;
  min: number;
  def: number;
  max: number;
}

export { WEIGHT_OF_STYLE, locationForStyle } from './font-validator.js';

const fail = (msg: string): never => {
  throw new Error(`behavon-jspdfex/variable-font: ${msg}`);
};

const otRound = (v: number): number => Math.floor(v + 0.5);
const f2dot14 = (v: number): number => Math.round(v * 16384) / 16384;

// ---------------------------------------------------------------------------
// fvar · avar
// ---------------------------------------------------------------------------

export function readVariationAxes(ttf: Uint8Array): VariationAxis[] {
  const fvar = readSfntTables(ttf).tables.get('fvar');
  if (!fvar) return [];
  return parseFvar(fvar);
}

function parseFvar(fvar: Uint8Array): VariationAxis[] {
  const r = new Reader(fvar);
  r.u16();
  r.u16();
  const axesOffset = r.u16();
  r.u16();
  const axisCount = r.u16();
  const axisSize = r.u16();
  const axes: VariationAxis[] = [];
  for (let i = 0; i < axisCount; i++) {
    const a = new Reader(fvar, axesOffset + i * axisSize);
    axes.push({ tag: a.tag(), min: a.fixed(), def: a.fixed(), max: a.fixed() });
  }
  return axes;
}

function parseAvar(avar: Uint8Array, axisCount: number): Array<Array<[number, number]>> {
  const r = new Reader(avar);
  r.u16();
  r.u16();
  r.u16();
  const n = r.u16();
  if (n !== axisCount) fail('avar axis count mismatch');
  const maps: Array<Array<[number, number]>> = [];
  for (let i = 0; i < n; i++) {
    const count = r.u16();
    const pairs: Array<[number, number]> = [];
    for (let k = 0; k < count; k++) pairs.push([r.f2dot14(), r.f2dot14()]);
    maps.push(pairs);
  }
  return maps;
}

function applyAvar(v: number, map: Array<[number, number]>): number {
  if (map.length === 0) return v;
  for (let i = 0; i < map.length; i++) {
    const [from, to] = map[i] as [number, number];
    if (v === from) return to;
    if (v < from) {
      if (i === 0) return to;
      const [pf, pt] = map[i - 1] as [number, number];
      return pt + ((v - pf) / (from - pf)) * (to - pt);
    }
  }
  return (map[map.length - 1] as [number, number])[1];
}

/** 사용자 좌표를 축별 정규화 좌표(-1..1, F2Dot14)로 바꾼다. 요청에 없는 축은 기본값(0). */
export function normalizeLocation(axes: readonly VariationAxis[], location: Record<string, number>, avar?: Uint8Array): number[] {
  const maps = avar ? parseAvar(avar, axes.length) : null;
  return axes.map((axis, i) => {
    const raw = location[axis.tag];
    if (raw === undefined) return 0;
    const v = Math.min(axis.max, Math.max(axis.min, raw));
    let n = 0;
    if (v < axis.def) n = axis.def === axis.min ? 0 : (v - axis.def) / (axis.def - axis.min);
    else if (v > axis.def) n = axis.max === axis.def ? 0 : (v - axis.def) / (axis.max - axis.def);
    n = f2dot14(n);
    if (maps) n = f2dot14(applyAvar(n, maps[i] as Array<[number, number]>));
    return n;
  });
}

/** OpenType 변동 영역 스칼라 (fontTools supportScalar와 같은 의미) */
function regionScalar(norm: readonly number[], starts: readonly number[], peaks: readonly number[], ends: readonly number[]): number {
  let scalar = 1;
  for (let i = 0; i < peaks.length; i++) {
    const peak = peaks[i] as number;
    if (peak === 0) continue;
    const lower = starts[i] as number;
    const upper = ends[i] as number;
    if (lower > peak || peak > upper) continue;
    if (lower < 0 && upper > 0) continue;
    const v = norm[i] as number;
    if (v === peak) continue;
    if (v <= lower || upper <= v) return 0;
    scalar *= v < peak ? (v - lower) / (peak - lower) : (upper - v) / (upper - peak);
  }
  return scalar;
}

// ---------------------------------------------------------------------------
// gvar
// ---------------------------------------------------------------------------

interface Gvar {
  axisCount: number;
  sharedTuples: number[][];
  glyphData: (gid: number) => Uint8Array | null;
}

function parseGvar(gvar: Uint8Array, numGlyphs: number): Gvar {
  const r = new Reader(gvar);
  const major = r.u16();
  if (major !== 1) fail(`unsupported gvar version ${major}`);
  r.u16();
  const axisCount = r.u16();
  const sharedTupleCount = r.u16();
  const sharedTuplesOffset = r.u32();
  const glyphCount = r.u16();
  const flags = r.u16();
  const dataArrayOffset = r.u32();
  const offsets = new Uint32Array(glyphCount + 1);
  for (let i = 0; i <= glyphCount; i++) offsets[i] = flags & 1 ? r.u32() : r.u16() * 2;
  const st = new Reader(gvar, sharedTuplesOffset);
  const sharedTuples: number[][] = [];
  for (let i = 0; i < sharedTupleCount; i++) {
    const t: number[] = [];
    for (let a = 0; a < axisCount; a++) t.push(st.f2dot14());
    sharedTuples.push(t);
  }
  return {
    axisCount,
    sharedTuples,
    glyphData(gid) {
      if (gid >= glyphCount || gid >= numGlyphs) return null;
      const a = dataArrayOffset + (offsets[gid] as number);
      const b = dataArrayOffset + (offsets[gid + 1] as number);
      return b > a ? gvar.subarray(a, b) : null;
    },
  };
}

function readPackedPoints(r: Reader): number[] | null {
  let count = r.u8();
  if (count === 0) return null;
  if (count & 0x80) count = ((count & 0x7f) << 8) | r.u8();
  const pts: number[] = [];
  let v = 0;
  while (pts.length < count) {
    const c = r.u8();
    const run = (c & 0x7f) + 1;
    for (let i = 0; i < run && pts.length < count; i++) {
      v += c & 0x80 ? r.u16() : r.u8();
      pts.push(v);
    }
  }
  return pts;
}

function readPackedDeltas(r: Reader, n: number): number[] {
  const out: number[] = [];
  while (out.length < n) {
    const c = r.u8();
    const run = (c & 0x3f) + 1;
    for (let i = 0; i < run && out.length < n; i++) {
      if (c & 0x80) out.push(0);
      else if (c & 0x40) out.push(r.i16());
      else out.push(r.i8());
    }
  }
  return out;
}

/** 한 윤곽선(또는 1점 팬텀)의 미지정 델타를 IUP로 보간한다 (fontTools iup_contour). */
function iupContour(deltas: Array<[number, number] | null>, coords: Array<[number, number]>): Array<[number, number]> {
  const n = deltas.length;
  const refs: number[] = [];
  for (let i = 0; i < n; i++) if (deltas[i] !== null) refs.push(i);
  if (refs.length === 0) return deltas.map(() => [0, 0]);
  if (refs.length === n) return deltas as Array<[number, number]>;
  const out: Array<[number, number]> = new Array(n);
  const segment = (i1: number, i2: number, wrap: boolean) => {
    const d1 = deltas[i1] as [number, number];
    const d2 = deltas[i2] as [number, number];
    const c1 = coords[i1] as [number, number];
    const c2 = coords[i2] as [number, number];
    const interp = (c: number, a1: number, a2: number, da: number, db: number): number => {
      if (a1 === a2) return da === db ? da : 0;
      let lo = a1;
      let hi = a2;
      let dlo = da;
      let dhi = db;
      if (lo > hi) {
        lo = a2;
        hi = a1;
        dlo = db;
        dhi = da;
      }
      if (c <= lo) return dlo;
      if (c >= hi) return dhi;
      return dlo + ((c - lo) / (hi - lo)) * (dhi - dlo);
    };
    const fill = (i: number) => {
      const c = coords[i] as [number, number];
      out[i] = [interp(c[0], c1[0], c2[0], d1[0], d2[0]), interp(c[1], c1[1], c2[1], d1[1], d2[1])];
    };
    if (!wrap) for (let i = i1 + 1; i < i2; i++) fill(i);
    else {
      for (let i = i1 + 1; i < n; i++) fill(i);
      for (let i = 0; i < i2; i++) fill(i);
    }
  };
  for (let k = 0; k < refs.length; k++) {
    const i1 = refs[k] as number;
    out[i1] = deltas[i1] as [number, number];
    if (k + 1 < refs.length) segment(i1, refs[k + 1] as number, false);
    else segment(i1, refs[0] as number, true);
  }
  return out;
}

interface GlyphPoints {
  /** 윤곽선 점 + 팬텀 4점 */
  coords: Array<[number, number]>;
  /** 윤곽선 끝 인덱스(팬텀 제외) */
  ends: number[];
}

/** 글리프의 gvar 델타를 정규화 좌표에서 합산한다 (float). */
function glyphDeltas(data: Uint8Array, gv: Gvar, norm: readonly number[], pts: GlyphPoints): Array<[number, number]> {
  const nPts = pts.coords.length;
  const total: Array<[number, number]> = pts.coords.map(() => [0, 0]);
  const r = new Reader(data);
  const tupleCount = r.u16();
  const count = tupleCount & 0x0fff;
  const dataOffset = r.u16();
  const headers: Array<{ size: number; scalar: number; privatePoints: boolean }> = [];
  for (let i = 0; i < count; i++) {
    const size = r.u16();
    const idx = r.u16();
    let peaks: number[];
    if (idx & 0x8000) {
      peaks = [];
      for (let a = 0; a < gv.axisCount; a++) peaks.push(r.f2dot14());
    } else peaks = gv.sharedTuples[idx & 0x0fff] ?? fail('shared tuple index out of range');
    let starts: number[];
    let ends: number[];
    if (idx & 0x4000) {
      starts = [];
      ends = [];
      for (let a = 0; a < gv.axisCount; a++) starts.push(r.f2dot14());
      for (let a = 0; a < gv.axisCount; a++) ends.push(r.f2dot14());
    } else {
      starts = peaks.map((p) => Math.min(0, p));
      ends = peaks.map((p) => Math.max(0, p));
    }
    headers.push({ size, scalar: regionScalar(norm, starts, peaks, ends), privatePoints: (idx & 0x2000) !== 0 });
  }
  let pos = dataOffset;
  let sharedPoints: number[] | null = null;
  if (tupleCount & 0x8000) {
    const sr = new Reader(data, pos);
    sharedPoints = readPackedPoints(sr);
    pos = sr.pos;
  }
  const allEnds = [...pts.ends, nPts - 4, nPts - 3, nPts - 2, nPts - 1];
  for (const h of headers) {
    const sr = new Reader(data.subarray(pos, pos + h.size));
    pos += h.size;
    if (h.scalar === 0) continue;
    const points = h.privatePoints ? readPackedPoints(sr) : sharedPoints;
    const n = points ? points.length : nPts;
    const dx = readPackedDeltas(sr, n);
    const dy = readPackedDeltas(sr, n);
    if (!points) {
      for (let i = 0; i < nPts; i++) {
        (total[i] as [number, number])[0] += h.scalar * (dx[i] as number);
        (total[i] as [number, number])[1] += h.scalar * (dy[i] as number);
      }
      continue;
    }
    const sparse: Array<[number, number] | null> = new Array(nPts).fill(null);
    points.forEach((p, k) => {
      if (p < nPts) sparse[p] = [dx[k] as number, dy[k] as number];
    });
    // 윤곽선별 IUP (팬텀 포인트는 각각 1점 윤곽선)
    let start = 0;
    for (const end of allEnds) {
      const seg = iupContour(sparse.slice(start, end + 1), pts.coords.slice(start, end + 1));
      seg.forEach((d, k) => {
        (total[start + k] as [number, number])[0] += h.scalar * d[0];
        (total[start + k] as [number, number])[1] += h.scalar * d[1];
      });
      start = end + 1;
    }
  }
  return total;
}

// ---------------------------------------------------------------------------
// HVAR (아이템 변동 스토어)
// ---------------------------------------------------------------------------

interface ItemStore {
  regions: Array<{ starts: number[]; peaks: number[]; ends: number[] }>;
  data: Array<{ regionIndexes: number[]; rows: number[][] }>;
}

function parseItemStore(buf: Uint8Array, base: number): ItemStore {
  const r = new Reader(buf, base);
  if (r.u16() !== 1) fail('unsupported ItemVariationStore format');
  const regionListOffset = r.u32();
  const dataCount = r.u16();
  const dataOffsets: number[] = [];
  for (let i = 0; i < dataCount; i++) dataOffsets.push(r.u32());
  const rl = new Reader(buf, base + regionListOffset);
  const axisCount = rl.u16();
  const regionCount = rl.u16();
  const regions: ItemStore['regions'] = [];
  for (let i = 0; i < regionCount; i++) {
    const starts: number[] = [];
    const peaks: number[] = [];
    const ends: number[] = [];
    for (let a = 0; a < axisCount; a++) {
      starts.push(rl.f2dot14());
      peaks.push(rl.f2dot14());
      ends.push(rl.f2dot14());
    }
    regions.push({ starts, peaks, ends });
  }
  const data: ItemStore['data'] = dataOffsets.map((off) => {
    const d = new Reader(buf, base + off);
    const itemCount = d.u16();
    const wordDeltaCount = d.u16();
    const long = (wordDeltaCount & 0x8000) !== 0;
    const wordCount = wordDeltaCount & 0x7fff;
    const regionIndexCount = d.u16();
    const regionIndexes: number[] = [];
    for (let i = 0; i < regionIndexCount; i++) regionIndexes.push(d.u16());
    const rows: number[][] = [];
    for (let i = 0; i < itemCount; i++) {
      const row: number[] = [];
      for (let k = 0; k < regionIndexCount; k++) {
        if (k < wordCount) row.push(long ? d.i32() : d.i16());
        else row.push(long ? d.i16() : d.i8());
      }
      rows.push(row);
    }
    return { regionIndexes, rows };
  });
  return { regions, data };
}

function parseIndexMap(buf: Uint8Array, base: number): Array<[number, number]> {
  const r = new Reader(buf, base);
  const format = r.u8();
  const entryFormat = r.u8();
  const mapCount = format === 1 ? r.u32() : r.u16();
  const innerBits = (entryFormat & 0x0f) + 1;
  const entrySize = ((entryFormat & 0x30) >> 4) + 1;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < mapCount; i++) {
    let v = 0;
    for (let b = 0; b < entrySize; b++) v = v * 256 + r.u8();
    out.push([Math.floor(v / 2 ** innerBits), v % 2 ** innerBits]);
  }
  return out;
}

function itemDelta(store: ItemStore, scalars: number[], outer: number, inner: number): number {
  const d = store.data[outer];
  const row = d?.rows[inner];
  if (!d || !row) return 0;
  let sum = 0;
  d.regionIndexes.forEach((ri, k) => {
    sum += (scalars[ri] ?? 0) * (row[k] as number);
  });
  return sum;
}

interface Hvar {
  advance(gid: number): number;
  lsb: ((gid: number) => number) | null;
}

function parseHvar(hvar: Uint8Array, norm: readonly number[]): Hvar {
  const r = new Reader(hvar);
  r.u16();
  r.u16();
  const storeOffset = r.u32();
  const advOffset = r.u32();
  const lsbOffset = r.u32();
  const store = parseItemStore(hvar, storeOffset);
  const scalars = store.regions.map((rg) => regionScalar(norm, rg.starts, rg.peaks, rg.ends));
  const mapped = (offset: number) => {
    if (offset === 0) return (gid: number) => itemDelta(store, scalars, 0, gid);
    const map = parseIndexMap(hvar, offset);
    return (gid: number) => {
      const e = map[Math.min(gid, map.length - 1)];
      return e ? itemDelta(store, scalars, e[0], e[1]) : 0;
    };
  };
  return { advance: mapped(advOffset), lsb: lsbOffset ? mapped(lsbOffset) : null };
}

// ---------------------------------------------------------------------------
// 인스턴싱
// ---------------------------------------------------------------------------

const DROP_TABLES = ['fvar', 'gvar', 'avar', 'HVAR', 'VVAR', 'MVAR', 'STAT', 'cvar'];

interface Instanced {
  glyph: ParsedGlyph;
  /** 인스턴싱된 절대 좌표(윤곽선 점만; 컴포지트는 펼친 점) — bbox 계산용 */
  points: Array<[number, number]>;
  bbox: [number, number, number, number];
  /** 팬텀 포인트 x: left, right */
  left: number;
  right: number;
}

/**
 * 가변 TrueType을 `location`(예: { wght: 700 })의 정적 TrueType으로 인스턴싱한다.
 * fvar가 없으면 입력을 그대로 돌려준다.
 */
export function instanceVariableFont(ttf: Uint8Array, location: Record<string, number>): Uint8Array {
  const { flavor, tables } = readSfntTables(ttf);
  const fvar = tables.get('fvar');
  if (!fvar) return ttf;
  const axes = parseFvar(fvar);
  const norm = normalizeLocation(axes, location, tables.get('avar'));

  const head = tables.get('head') ?? fail('missing head');
  const maxp = tables.get('maxp') ?? fail('missing maxp');
  const hhea = tables.get('hhea') ?? fail('missing hhea');
  const hmtx = tables.get('hmtx') ?? fail('missing hmtx');
  const glyf = tables.get('glyf') ?? fail('missing glyf (CFF2 variable fonts are not supported)');
  const loca = tables.get('loca') ?? fail('missing loca');
  if (head.length < 54 || maxp.length < 6 || hhea.length < 36) fail('head, maxp or hhea table is too short');
  const longLoca = new DataView(head.buffer, head.byteOffset, head.byteLength).getInt16(50) === 1;
  const numGlyphs = new DataView(maxp.buffer, maxp.byteOffset, maxp.byteLength).getUint16(4);
  const numHMetrics = new DataView(hhea.buffer, hhea.byteOffset, hhea.byteLength).getUint16(34);
  if (numHMetrics < 1) fail('hhea.numberOfHMetrics is 0');
  if (hmtx.length < numHMetrics * 4 + Math.max(0, numGlyphs - numHMetrics) * 2) fail('hmtx is shorter than hhea/maxp say');
  if (loca.length < (numGlyphs + 1) * (longLoca ? 4 : 2)) fail('loca is shorter than numGlyphs + 1 entries');
  const hdv = new DataView(hmtx.buffer, hmtx.byteOffset, hmtx.byteLength);
  const advanceOf = (gid: number) => hdv.getUint16(Math.min(gid, numHMetrics - 1) * 4);
  const lsbOf = (gid: number) => (gid < numHMetrics ? hdv.getInt16(gid * 4 + 2) : hdv.getInt16(numHMetrics * 4 + (gid - numHMetrics) * 2));

  const gvarTable = tables.get('gvar');
  const gv = gvarTable ? parseGvar(gvarTable, numGlyphs) : null;
  const hvarTable = tables.get('HVAR');
  const hv = hvarTable ? parseHvar(hvarTable, norm) : null;

  const parsed: ParsedGlyph[] = [];
  for (let g = 0; g < numGlyphs; g++) parsed.push(parseGlyph(glyf, loca, longLoca, g));

  const cache = new Map<number, Instanced>();
  const instance = (gid: number, depth = 0): Instanced => {
    const hit = cache.get(gid);
    if (hit) return hit;
    if (depth > 16) fail('composite glyph nesting too deep');
    const g = parsed[gid] as ParsedGlyph;
    const aw = advanceOf(gid);
    const lsb = lsbOf(gid);
    const xMin0 = g.kind === 'empty' ? 0 : g.bbox[0];
    const left0 = xMin0 - lsb;
    const right0 = left0 + aw;
    let base: Array<[number, number]>;
    let ends: number[];
    if (g.kind === 'simple') {
      base = g.xs.map((x, i) => [x, g.ys[i] as number]);
      ends = g.ends;
    } else if (g.kind === 'composite') {
      base = g.components.map((c) => ((c.flags & 0x0002) !== 0 ? [c.arg1, c.arg2] : [0, 0]));
      ends = base.map((_, i) => i); // 컴포넌트마다 1점 — IUP 없이 미지정 델타는 0
    } else {
      base = [];
      ends = [];
    }
    const coords: Array<[number, number]> = [...base, [left0, 0], [right0, 0], [0, 0], [0, 0]];
    const data = gv?.glyphData(gid) ?? null;
    const deltas = data && gv ? glyphDeltas(data, gv, norm, { coords, ends }) : null;
    const moved = coords.map((c, i) => (deltas ? [c[0] + (deltas[i] as [number, number])[0], c[1] + (deltas[i] as [number, number])[1]] : c)) as Array<[number, number]>;
    const n = base.length;
    const left = moved[n] as [number, number];
    const right = moved[n + 1] as [number, number];

    let result: Instanced;
    if (g.kind === 'simple') {
      const pts = moved.slice(0, n).map(([x, y]) => [otRound(x), otRound(y)] as [number, number]);
      const glyph: ParsedGlyph = { ...g, xs: pts.map((p) => p[0]), ys: pts.map((p) => p[1]), bbox: boundsOf(pts) };
      result = { glyph, points: pts, bbox: glyph.bbox, left: left[0], right: right[0] };
    } else if (g.kind === 'composite') {
      const comps = g.components.map((c, i) => {
        const m = moved[i] as [number, number];
        return (c.flags & 0x0002) !== 0 ? { ...c, arg1: otRound(m[0]), arg2: otRound(m[1]) } : c;
      });
      const flat: Array<[number, number]> = [];
      for (const c of comps) {
        if (c.glyphIndex >= numGlyphs) continue;
        const sub = instance(c.glyphIndex, depth + 1);
        const [dx, dy] = (c.flags & 0x0002) !== 0 ? [c.arg1, c.arg2] : [0, 0];
        for (const [x, y] of sub.points) {
          const t = c.transform;
          const tx = t ? x * t[0] + y * t[2] : x;
          const ty = t ? x * t[1] + y * t[3] : y;
          flat.push([tx + dx, ty + dy]);
        }
      }
      const bbox = boundsOf(flat.map(([x, y]) => [otRound(x), otRound(y)] as [number, number]));
      const glyph: CompositeGlyph = { ...g, components: comps, bbox };
      result = { glyph, points: flat, bbox, left: left[0], right: right[0] };
    } else {
      result = { glyph: g, points: [], bbox: [0, 0, 0, 0], left: left[0], right: right[0] };
    }
    cache.set(gid, result);
    return result;
  };

  // glyf / loca
  const w = new ByteWriter();
  const offsets = new Uint32Array(numGlyphs + 1);
  const metrics: Array<[number, number]> = [];
  // 인스턴스의 글꼴 전체 경계·수평 메트릭 (head xMin..yMax, hhea advanceWidthMax/minLSB/minRSB/xMaxExtent) — fontTools instancer의 recalcBBoxes와 같다
  const fontBox = { xMin: Infinity, yMin: Infinity, xMax: -Infinity, yMax: -Infinity, awMax: 0, minLsb: Infinity, minRsb: Infinity, xMaxExtent: -Infinity, any: false };
  for (let gid = 0; gid < numGlyphs; gid++) {
    offsets[gid] = w.length;
    const inst = instance(gid);
    writeGlyph(w, inst.glyph);
    w.pad4();
    const xMin = inst.bbox[0];
    let aw: number;
    let lsb: number;
    if (hv) {
      aw = otRound(advanceOf(gid) + hv.advance(gid));
      lsb = hv.lsb ? otRound(lsbOf(gid) + hv.lsb(gid)) : xMin;
    } else {
      aw = otRound(inst.right - inst.left);
      lsb = otRound(xMin - inst.left);
    }
    aw = Math.max(0, Math.min(0xffff, aw));
    metrics.push([aw, lsb]);
    fontBox.awMax = Math.max(fontBox.awMax, aw);
    if (inst.glyph.kind !== 'empty') {
      const [bx0, by0, bx1, by1] = inst.bbox;
      fontBox.any = true;
      fontBox.xMin = Math.min(fontBox.xMin, bx0);
      fontBox.yMin = Math.min(fontBox.yMin, by0);
      fontBox.xMax = Math.max(fontBox.xMax, bx1);
      fontBox.yMax = Math.max(fontBox.yMax, by1);
      fontBox.minLsb = Math.min(fontBox.minLsb, lsb);
      fontBox.minRsb = Math.min(fontBox.minRsb, aw - lsb - (bx1 - bx0));
      fontBox.xMaxExtent = Math.max(fontBox.xMaxExtent, lsb + (bx1 - bx0));
    }
  }
  offsets[numGlyphs] = w.length;
  const newGlyf = w.result();
  const useLong = newGlyf.length > 0x1fffe;
  const newLoca = new Uint8Array((numGlyphs + 1) * (useLong ? 4 : 2));
  const ldv = new DataView(newLoca.buffer);
  for (let i = 0; i <= numGlyphs; i++) {
    if (useLong) ldv.setUint32(i * 4, offsets[i] as number);
    else ldv.setUint16(i * 2, (offsets[i] as number) >> 1);
  }

  // hmtx (모든 글리프 long metrics) · hhea.numberOfHMetrics
  const newHmtx = new Uint8Array(numGlyphs * 4);
  const mdv = new DataView(newHmtx.buffer);
  metrics.forEach(([aw, lsb], i) => {
    mdv.setUint16(i * 4, aw);
    mdv.setInt16(i * 4 + 2, lsb);
  });
  const newHhea = hhea.slice();
  const hheaDv = new DataView(newHhea.buffer);
  hheaDv.setUint16(34, numGlyphs);
  const newHead = head.slice();
  const headDv = new DataView(newHead.buffer);
  headDv.setInt16(50, useLong ? 1 : 0);
  if (fontBox.any) {
    const i16 = (v: number) => Math.max(-32768, Math.min(32767, v));
    headDv.setInt16(36, i16(fontBox.xMin));
    headDv.setInt16(38, i16(fontBox.yMin));
    headDv.setInt16(40, i16(fontBox.xMax));
    headDv.setInt16(42, i16(fontBox.yMax));
    hheaDv.setUint16(10, fontBox.awMax);
    hheaDv.setInt16(12, i16(fontBox.minLsb));
    hheaDv.setInt16(14, i16(fontBox.minRsb));
    hheaDv.setInt16(16, i16(fontBox.xMaxExtent));
  }

  const out = new Map<string, Uint8Array>();
  for (const [tag, data] of tables) if (!DROP_TABLES.includes(tag)) out.set(tag, data);
  out.set('glyf', newGlyf);
  out.set('loca', newLoca);
  out.set('hmtx', newHmtx);
  out.set('hhea', newHhea);
  out.set('head', newHead);
  const os2 = tables.get('OS/2');
  if (os2 && os2.length >= 6 && typeof location['wght'] === 'number') {
    const copy = os2.slice();
    new DataView(copy.buffer).setUint16(4, Math.max(1, Math.min(1000, Math.round(location['wght']))));
    out.set('OS/2', copy);
  }
  return assembleSfnt(flavor, out);
}

function boundsOf(pts: ReadonlyArray<readonly [number, number]>): [number, number, number, number] {
  if (pts.length === 0) return [0, 0, 0, 0];
  let xMin = Infinity;
  let yMin = Infinity;
  let xMax = -Infinity;
  let yMax = -Infinity;
  for (const [x, y] of pts) {
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  return [xMin, yMin, xMax, yMax];
}

function writeGlyph(w: ByteWriter, g: ParsedGlyph): void {
  if (g.kind === 'empty') return;
  if (g.kind === 'simple') {
    if (g.ends.length === 0) return; // 점이 없는 글리프는 빈 글리프로 쓴다
    w.i16(g.ends.length);
    for (const v of g.bbox) w.i16(v);
    for (const e of g.ends) w.u16(e);
    w.u16(g.instructions.length);
    w.bytes(g.instructions);
    writeSimpleGlyphBody(w, g.xs, g.ys, g.onCurve, g.overlap);
    return;
  }
  w.i16(-1);
  for (const v of g.bbox) w.i16(v);
  g.components.forEach((c, i) => {
    const xy = (c.flags & 0x0002) !== 0;
    const fits8 = xy ? c.arg1 >= -128 && c.arg1 <= 127 && c.arg2 >= -128 && c.arg2 <= 127 : c.arg1 <= 255 && c.arg2 <= 255;
    let flags = c.flags & ~0x0001;
    if (!fits8) flags |= 0x0001;
    const last = i === g.components.length - 1;
    flags = last ? flags & ~0x0020 : flags | 0x0020;
    // WE_HAVE_INSTRUCTIONS는 마지막 컴포넌트에만 (fontTools compileComponents와 동일)
    if (g.instructions && last) flags |= 0x0100;
    else flags &= ~0x0100;
    w.u16(flags);
    w.u16(c.glyphIndex);
    if (fits8) {
      w.u8(c.arg1 & 0xff);
      w.u8(c.arg2 & 0xff);
    } else {
      w.i16(c.arg1);
      w.i16(c.arg2);
    }
    const t = c.transform;
    if (t) {
      const f = (v: number) => w.i16(Math.round(v * 16384));
      if (flags & 0x0008) f(t[0]);
      else if (flags & 0x0040) {
        f(t[0]);
        f(t[3]);
      } else if (flags & 0x0080) {
        f(t[0]);
        f(t[1]);
        f(t[2]);
        f(t[3]);
      }
    }
  });
  if (g.instructions) {
    w.u16(g.instructions.length);
    w.bytes(g.instructions);
  }
}
