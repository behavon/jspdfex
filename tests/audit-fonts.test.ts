/**
 * 폰트 계층 감사 — sfnt / woff2 / variable-font / web-font-manager / font-validator / page-font-extractor.
 * 기대값은 라이브러리 출력을 베끼지 않고 (1) OpenType·WOFF2 사양, (2) 픽스처 바이트를 이 파일의 독립 리더로 읽은 값,
 * (3) tests/fixtures/pretendard-var-ref.json(fontTools 4.69 varLib.instancer 참조)에서 산출한다.
 */
import { readFileSync } from 'node:fs';
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import {
  Document, Page, Text, WebFontManager, unpackWoff, toTrueType, detectFontFormat, isVariableFont, registerWoff2Unpacker,
  styleKeyOf, parseUnicodeRange, parseFontFaceSrc, scanPageFontFaces, fromPageConfig,
  type DocumentLike, type StyleSheetLike, type CssRuleLike,
} from 'behavon-jspdfex';
import { unpackWoff2, assembleSfnt } from 'behavon-jspdfex/woff2';
import { instanceVariableFont, readVariationAxes, normalizeLocation } from 'behavon-jspdfex/variable-font';
import { parseGlyph } from '../src/fonts/sfnt.js';

const fx = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const TTF = fx('pretendard-sub.ttf');
const VAR = fx('pretendard-var-sub.ttf');
type RefEntry = { aw: number; lsb: number; bbox: [number, number, number, number] | null; gid: number };
const REF = JSON.parse(readFileSync(new URL('./fixtures/pretendard-var-ref.json', import.meta.url), 'utf8')) as Record<string, Record<string, RefEntry>>;
const brotli = (b: Uint8Array) => new Uint8Array(brotliDecompressSync(b));
const otRound = (v: number) => Math.floor(v + 0.5);
const F2 = (v: number) => Math.round(v * 16384) / 16384;
const be = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const eq = (a: Uint8Array, b: Uint8Array) => Buffer.from(a).equals(Buffer.from(b));

// ───────────────────────── 독립 sfnt 리더(테스트 전용) ─────────────────────────
interface DirEntry { tag: string; checksum: number; offset: number; length: number }
interface Sfnt { dir: DirEntry[]; table(tag: string): Uint8Array; view(tag: string): DataView; has(tag: string): boolean }
function sfnt(bytes: Uint8Array): Sfnt {
  const dv = be(bytes);
  const n = dv.getUint16(4);
  const dir: DirEntry[] = [];
  for (let i = 0; i < n; i++) {
    const d = 12 + i * 16;
    dir.push({ tag: String.fromCharCode(bytes[d]!, bytes[d + 1]!, bytes[d + 2]!, bytes[d + 3]!), checksum: dv.getUint32(d + 4), offset: dv.getUint32(d + 8), length: dv.getUint32(d + 12) });
  }
  const table = (tag: string): Uint8Array => {
    const e = dir.find((x) => x.tag === tag);
    if (!e) throw new Error(`no table ${tag}`);
    return bytes.subarray(e.offset, e.offset + e.length);
  };
  return { dir, table, view: (tag) => be(table(tag)), has: (tag) => dir.some((x) => x.tag === tag) };
}

/** OpenType 사양 체크섬: 길이를 4의 배수로 0 패딩한 뒤 32비트 합 */
function checksum32(data: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    let w = 0;
    for (let k = 0; k < 4; k++) w = (w << 8) | (i + k < data.length ? data[i + k]! : 0);
    sum = (sum + (w >>> 0)) >>> 0;
  }
  return sum;
}

interface Metrics { numGlyphs: number; nh: number; upem: number; aw(g: number): number; lsb(g: number): number; xMin(g: number): number }
function metrics(s: Sfnt): Metrics {
  const numGlyphs = s.view('maxp').getUint16(4);
  const nh = s.view('hhea').getUint16(34);
  const head = s.view('head');
  const upem = head.getUint16(18);
  const long = head.getInt16(50) === 1;
  const hm = s.view('hmtx');
  const lo = s.view('loca');
  const gl = s.view('glyf');
  return {
    numGlyphs, nh, upem,
    aw: (g) => hm.getUint16(Math.min(g, nh - 1) * 4),
    lsb: (g) => (g < nh ? hm.getInt16(g * 4 + 2) : hm.getInt16(nh * 4 + (g - nh) * 2)),
    xMin(g) {
      const a = long ? lo.getUint32(g * 4) : lo.getUint16(g * 2) * 2;
      const b = long ? lo.getUint32(g * 4 + 4) : lo.getUint16(g * 2 + 2) * 2;
      return b - a >= 10 ? gl.getInt16(a + 2) : 0;
    },
  };
}

/** cmap format 4 + 12 */
function cmapOf(s: Sfnt): Map<number, number> {
  const cm = s.view('cmap');
  const out = new Map<number, number>();
  const nt = cm.getUint16(2);
  for (let i = 0; i < nt; i++) {
    const off = cm.getUint32(4 + i * 8 + 4);
    const fmt = cm.getUint16(off);
    if (fmt === 4) {
      const segX2 = cm.getUint16(off + 6);
      for (let sg = 0; sg < segX2 / 2; sg++) {
        const end = cm.getUint16(off + 14 + sg * 2);
        const start = cm.getUint16(off + 16 + segX2 + sg * 2);
        const delta = cm.getInt16(off + 16 + segX2 * 2 + sg * 2);
        const roBase = off + 16 + segX2 * 3 + sg * 2;
        const ro = cm.getUint16(roBase);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number;
          if (ro === 0) g = (c + delta) & 0xffff;
          else {
            g = cm.getUint16(roBase + ro + (c - start) * 2);
            if (g !== 0) g = (g + delta) & 0xffff;
          }
          if (g !== 0 && !out.has(c)) out.set(c, g);
        }
      }
    } else if (fmt === 12) {
      const groups = cm.getUint32(off + 12);
      for (let gi = 0; gi < groups; gi++) {
        const a = cm.getUint32(off + 16 + gi * 12);
        const b = cm.getUint32(off + 20 + gi * 12);
        const g0 = cm.getUint32(off + 24 + gi * 12);
        for (let c = a; c <= b; c++) if (!out.has(c)) out.set(c, g0 + (c - a));
      }
    }
  }
  return out;
}

interface Comp { gid: number; xy: boolean; a1: number; a2: number; t: number[] }
type Glyph =
  | { kind: 'empty' }
  | { kind: 'simple'; bbox: number[]; ends: number[]; pts: Array<[number, number, number]>; instr: number[]; overlap: boolean }
  | { kind: 'composite'; bbox: number[]; comps: Comp[]; instr: number[] | null };
/** 표준 glyf 파서: 플래그 인코딩과 무관한 의미 값(절대 좌표·컴포넌트 인자)으로 푼다 */
function glyphOf(s: Sfnt, gid: number): Glyph {
  const long = s.view('head').getInt16(50) === 1;
  const lo = s.view('loca');
  const a = long ? lo.getUint32(gid * 4) : lo.getUint16(gid * 2) * 2;
  const b = long ? lo.getUint32(gid * 4 + 4) : lo.getUint16(gid * 2 + 2) * 2;
  if (b <= a) return { kind: 'empty' };
  const g = s.table('glyf');
  const dv = be(g);
  const nc = dv.getInt16(a);
  const bbox = [dv.getInt16(a + 2), dv.getInt16(a + 4), dv.getInt16(a + 6), dv.getInt16(a + 8)];
  let p = a + 10;
  if (nc < 0) {
    const comps: Comp[] = [];
    let more = true;
    let haveInstr = false;
    while (more) {
      const f = dv.getUint16(p);
      const gi = dv.getUint16(p + 2);
      p += 4;
      const xy = (f & 2) !== 0;
      let a1: number;
      let a2: number;
      if (f & 1) {
        a1 = xy ? dv.getInt16(p) : dv.getUint16(p);
        a2 = xy ? dv.getInt16(p + 2) : dv.getUint16(p + 2);
        p += 4;
      } else {
        a1 = xy ? dv.getInt8(p) : g[p]!;
        a2 = xy ? dv.getInt8(p + 1) : g[p + 1]!;
        p += 2;
      }
      const nt = f & 8 ? 1 : f & 0x40 ? 2 : f & 0x80 ? 4 : 0;
      const t: number[] = [];
      for (let k = 0; k < nt; k++, p += 2) t.push(dv.getInt16(p));
      if (f & 0x100) haveInstr = true;
      comps.push({ gid: gi, xy, a1, a2, t });
      more = (f & 0x20) !== 0;
    }
    let instr: number[] | null = null;
    if (haveInstr) {
      const il = dv.getUint16(p);
      instr = Array.from(g.subarray(p + 2, p + 2 + il));
    }
    return { kind: 'composite', bbox, comps, instr };
  }
  const ends: number[] = [];
  for (let c = 0; c < nc; c++, p += 2) ends.push(dv.getUint16(p));
  const np = nc === 0 ? 0 : ends[nc - 1]! + 1;
  const il = dv.getUint16(p);
  p += 2;
  const instr = Array.from(g.subarray(p, p + il));
  p += il;
  const flags: number[] = [];
  while (flags.length < np) {
    const f = g[p++]!;
    flags.push(f);
    if (f & 8) {
      let r = g[p++]!;
      while (r-- > 0) flags.push(f);
    }
  }
  const xs: number[] = [];
  let v = 0;
  for (const f of flags) {
    if (f & 2) {
      const d = g[p++]!;
      v += f & 16 ? d : -d;
    } else if (!(f & 16)) {
      v += dv.getInt16(p);
      p += 2;
    }
    xs.push(v);
  }
  const ys: number[] = [];
  v = 0;
  for (const f of flags) {
    if (f & 4) {
      const d = g[p++]!;
      v += f & 32 ? d : -d;
    } else if (!(f & 32)) {
      v += dv.getInt16(p);
      p += 2;
    }
    ys.push(v);
  }
  return { kind: 'simple', bbox, ends, pts: flags.map((f, k) => [xs[k]!, ys[k]!, f & 1]), instr, overlap: ((flags[0] ?? 0) & 0x40) !== 0 };
}

function fvarInstances(s: Sfnt): Array<{ nameID: number; coords: number[] }> {
  const dv = s.view('fvar');
  const axesOff = dv.getUint16(4);
  const axisCount = dv.getUint16(8);
  const axisSize = dv.getUint16(10);
  const instCount = dv.getUint16(12);
  const instSize = dv.getUint16(14);
  const out: Array<{ nameID: number; coords: number[] }> = [];
  for (let i = 0; i < instCount; i++) {
    const p = axesOff + axisCount * axisSize + i * instSize;
    const coords: number[] = [];
    for (let a = 0; a < axisCount; a++) coords.push(dv.getInt32(p + 4 + a * 4) / 65536);
    out.push({ nameID: dv.getUint16(p), coords });
  }
  return out;
}

// ───────────────────────── 바이트 빌더 ─────────────────────────
class W {
  bytes: number[] = [];
  u8(v: number): this { this.bytes.push(v & 0xff); return this; }
  i8(v: number): this { return this.u8(v & 0xff); }
  u16(v: number): this { return this.u8(v >> 8).u8(v); }
  i16(v: number): this { return this.u16(v & 0xffff); }
  u32(v: number): this { return this.u16(v >>> 16).u16(v & 0xffff); }
  out(): Uint8Array { return Uint8Array.from(this.bytes); }
}

function base128(n: number): number[] {
  const out: number[] = [];
  do { out.unshift(n & 0x7f); n = Math.floor(n / 128); } while (n > 0);
  for (let i = 0; i < out.length - 1; i++) out[i]! |= 0x80;
  return out;
}
/** WOFF2 §5.1 Known Table Tags */
const KNOWN: Record<string, number> = { cmap: 0, head: 1, hhea: 2, hmtx: 3, maxp: 4, name: 5, 'OS/2': 6, post: 7, glyf: 10, loca: 11 };
interface W2Entry { tag: string; version: number; orig: number; stored: Uint8Array; transformed: boolean }
/** WOFF2 컨테이너(헤더 48B + 디렉터리 + Brotli 스트림) — glyf/loca는 null transform(version 3) */
function buildWoff2(flavor: number, entries: W2Entry[]): Uint8Array {
  const dir: number[] = [];
  for (const e of entries) {
    dir.push(KNOWN[e.tag]! | (e.version << 6), ...base128(e.orig));
    if (e.transformed) dir.push(...base128(e.stored.length));
  }
  const plain = new Uint8Array(entries.reduce((a, e) => a + e.stored.length, 0));
  let o = 0;
  for (const e of entries) { plain.set(e.stored, o); o += e.stored.length; }
  const comp = new Uint8Array(brotliCompressSync(plain));
  const total = 48 + dir.length + comp.length;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x774f4632);
  dv.setUint32(4, flavor);
  dv.setUint32(8, total);
  dv.setUint16(12, entries.length);
  dv.setUint32(16, 12 + 16 * entries.length + entries.reduce((a, e) => a + ((e.orig + 3) & ~3), 0));
  dv.setUint32(20, comp.length);
  dv.setUint16(24, 1);
  out.set(dir, 48);
  out.set(comp, 48 + dir.length);
  return out;
}

function avarTable(maps: Array<Array<[number, number]>>): Uint8Array {
  const w = new W();
  w.u16(1).u16(0).u16(0).u16(maps.length);
  for (const m of maps) {
    w.u16(m.length);
    for (const [f, t] of m) w.i16(Math.round(f * 16384)).i16(Math.round(t * 16384));
  }
  return w.out();
}

/** HVAR: 직접 매핑(advanceWidthMapping 없음), 1 region (0,1,1), int8 델타 */
function hvarDirect(numGlyphs: number, delta: (g: number) => number): Uint8Array {
  const w = new W();
  w.u16(1).u16(0).u32(20).u32(0).u32(0).u32(0); // store @20
  w.u16(1).u32(12).u16(1).u32(22); // store: format, regionListOffset, dataCount, dataOffsets
  w.u16(1).u16(1).i16(0).i16(16384).i16(16384); // regionList @store+12
  w.u16(numGlyphs).u16(0).u16(1).u16(0); // data @store+22
  for (let g = 0; g < numGlyphs; g++) w.i8(delta(g));
  return w.out();
}
/** HVAR: 인덱스 맵(entryFormat 0x17, mapCount 60) + data0(word+int8, regions 0,1) + data1(int8, region 1) */
function hvarMapped(): Uint8Array {
  const data0Len = 2 + 2 + 2 + 4 + 30 * 3;
  const data1Len = 2 + 2 + 2 + 2 + 30 * 1;
  const storeLen = 32 + data0Len + data1Len;
  const w = new W();
  w.u16(1).u16(0).u32(20).u32(20 + storeLen).u32(0).u32(0);
  w.u16(1).u32(16).u16(2).u32(32).u32(32 + data0Len);
  w.u16(1).u16(2);
  w.i16(0).i16(16384).i16(16384); // region 0: wght+
  w.i16(-16384).i16(-16384).i16(0); // region 1: wght−
  w.u16(30).u16(1).u16(2).u16(0).u16(1);
  for (let i = 0; i < 30; i++) w.i16(200 + i * 10).i8(-(i + 1));
  w.u16(30).u16(0).u16(1).u16(1);
  for (let i = 0; i < 30; i++) w.i8(i - 15);
  w.u8(0).u8(0x17).u16(60);
  for (let i = 0; i < 60; i++) w.u16(((i % 2) << 8) | (i >> 1));
  return w.out();
}
const withHvar = (hvar: Uint8Array): Uint8Array => {
  const s = sfnt(VAR);
  const tables = new Map<string, Uint8Array>();
  for (const e of s.dir) tables.set(e.tag, s.table(e.tag));
  tables.set('HVAR', hvar);
  return assembleSfnt(0x00010000, tables);
};
/** gid 하나의 glyf 레코드를 바꾼 새 sfnt (짧은/긴 loca 모두; 짧은 loca를 위해 짝수 길이로 맞춘다) */
function withGlyph(srcBytes: Uint8Array, gid: number, record: Uint8Array): Uint8Array {
  const s = sfnt(srcBytes);
  const long = s.view('head').getInt16(50) === 1;
  const lo = s.view('loca');
  const glyf = s.table('glyf');
  const n = metrics(s).numGlyphs;
  const off = (i: number) => (long ? lo.getUint32(i * 4) : lo.getUint16(i * 2) * 2);
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  for (let g = 0; g < n; g++) {
    offsets.push(pos);
    let b = g === gid ? record : glyf.subarray(off(g), off(g + 1));
    if (b.length % 2 === 1) {
      const p = new Uint8Array(b.length + 1);
      p.set(b);
      b = p;
    }
    parts.push(b);
    pos += b.length;
  }
  offsets.push(pos);
  const newGlyf = new Uint8Array(pos);
  let o = 0;
  for (const p of parts) {
    newGlyf.set(p, o);
    o += p.length;
  }
  const newLoca = new Uint8Array((n + 1) * (long ? 4 : 2));
  const ldv = new DataView(newLoca.buffer);
  offsets.forEach((v, i) => (long ? ldv.setUint32(i * 4, v) : ldv.setUint16(i * 2, v / 2)));
  const tables = new Map<string, Uint8Array>();
  for (const e of s.dir) tables.set(e.tag, s.table(e.tag));
  tables.set('glyf', newGlyf);
  tables.set('loca', newLoca);
  return assembleSfnt(0x00010000, tables);
}

/** 컴포넌트 글리프 레코드에서 각 컴포넌트 flags의 바이트 위치 */
function compFlagOffsets(rec: Uint8Array): number[] {
  const dv = be(rec);
  const out: number[] = [];
  let p = 10;
  for (;;) {
    const f = dv.getUint16(p);
    out.push(p);
    p += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 0x40 ? 4 : f & 0x80 ? 8 : 0);
    if (!(f & 0x20)) return out;
  }
}
/** 컴포넌트 목록이 끝나는 위치 (명령 길이 필드 앞) */
function compEnd(rec: Uint8Array): number {
  const offs = compFlagOffsets(rec);
  const last = offs[offs.length - 1]!;
  const f = be(rec).getUint16(last);
  return last + 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 0x40 ? 4 : f & 0x80 ? 8 : 0);
}

/** fvar(45, 400, 930) 정규화 (F2Dot14 반올림) */
const normWght = (w: number): number => {
  const v = Math.min(930, Math.max(45, w));
  return F2(v < 400 ? (v - 400) / 355 : v > 400 ? (v - 400) / 530 : 0);
};

// ───────────────────────── (a) sfnt · 체크섬 ─────────────────────────
describe('(a) sfnt 디렉터리·체크섬·hmtx', () => {
  it('언패크 디렉터리 체크섬 = 사양 체크섬, 무변환 테이블은 fontTools 원본 체크섬과 같다, 헤더 필드 128/3/32', async () => {
    const out = await unpackWoff2(fx('pretendard-sub.woff2'), { decodeBrotli: brotli });
    const u = sfnt(out);
    const o = sfnt(TTF);
    const dv = be(out);
    expect(u.dir.length).toBe(10);
    expect([dv.getUint16(6), dv.getUint16(8), dv.getUint16(10)]).toEqual([128, 3, 32]);
    expect(u.dir.map((e) => e.tag)).toEqual([...u.dir.map((e) => e.tag)].sort());
    for (const e of u.dir) {
      let data = u.table(e.tag);
      if (e.tag === 'head') {
        data = data.slice();
        new DataView(data.buffer).setUint32(8, 0);
      }
      expect(e.checksum, e.tag).toBe(checksum32(data));
    }
    for (const tag of ['cmap', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post']) {
      expect(u.dir.find((e) => e.tag === tag)!.checksum, tag).toBe(o.dir.find((e) => e.tag === tag)!.checksum);
    }
    let sum = 0;
    for (let i = 0; i + 4 <= out.length; i += 4) sum = (sum + dv.getUint32(i)) >>> 0;
    expect(sum).toBe(0xb1b0afba);
  });

  it('cmap(A·space·한)·unitsPerEm·numGlyphs가 fontTools 참조 gid와 같다', () => {
    const s = sfnt(VAR);
    const cm = cmapOf(s);
    const m = metrics(s);
    expect(m.numGlyphs).toBe(115);
    expect(cm.get(0x41)).toBe(REF['400']!['65']!.gid);
    expect(cm.get(0x20)).toBe(REF['400']!['32']!.gid);
    expect(cm.get(0xd55c)).toBe(REF['400']!['54620']!.gid);
    expect(m.aw(2)).toBe(1322);
    expect(m.aw(1)).toBe(514);
    expect(m.aw(92)).toBe(1770);
    expect(metrics(sfnt(TTF)).upem).toBe(m.upem);
  });

  it('합성 WOFF2: numberOfHMetrics(100) < numGlyphs(114)인 hmtx 변환이 공유 advance·lsb=xMin으로 복원된다', async () => {
    const o = sfnt(TTF);
    const m = metrics(o);
    expect(m.nh).toBe(114);
    const nh = 100;
    const hhea = o.table('hhea').slice();
    new DataView(hhea.buffer).setUint16(34, nh);
    const tr = new W();
    tr.u8(3); // lsb 두 배열 모두 생략 → xMin 사용
    for (let g = 0; g < nh; g++) tr.u16(m.aw(g));
    const origLen = nh * 4 + (m.numGlyphs - nh) * 2; // 428
    const entries: W2Entry[] = [];
    for (const tag of ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'glyf', 'loca']) {
      if (tag === 'hmtx') entries.push({ tag, version: 1, orig: origLen, stored: tr.out(), transformed: true });
      else if (tag === 'hhea') entries.push({ tag, version: 0, orig: hhea.length, stored: hhea, transformed: false });
      else entries.push({ tag, version: tag === 'glyf' || tag === 'loca' ? 3 : 0, orig: o.table(tag).length, stored: o.table(tag), transformed: false });
    }
    const out = await unpackWoff2(buildWoff2(0x00010000, entries), { decodeBrotli: brotli });
    const u = sfnt(out);
    const expected = new Uint8Array(origLen);
    const edv = new DataView(expected.buffer);
    for (let g = 0; g < nh; g++) {
      edv.setUint16(g * 4, m.aw(g));
      edv.setInt16(g * 4 + 2, m.xMin(g));
    }
    for (let g = nh; g < m.numGlyphs; g++) edv.setInt16(nh * 4 + (g - nh) * 2, m.xMin(g));
    expect(u.table('hmtx').length).toBe(428);
    expect(eq(u.table('hmtx'), expected)).toBe(true);
    const mu = metrics(u);
    expect(mu.nh).toBe(100);
    expect(mu.aw(113)).toBe(m.aw(99)); // 공유 advance
    expect(mu.lsb(113)).toBe(m.xMin(113));
    expect(eq(u.table('glyf'), o.table('glyf'))).toBe(true);
    expect(eq(u.table('loca'), o.table('loca'))).toBe(true);
  });
});

// ───────────────────────── (b) 측정 ─────────────────────────
describe('(b) 폭 측정 (jsPDF 임베드 경로)', () => {
  it('"AV" 10pt 폭 = (adv(A)+adv(V))·10/unitsPerEm, 커닝 없음, 공백은 adv(space)', async () => {
    const mgr = new WebFontManager();
    const fonts = await mgr.load({ families: { Sub: TTF } }, [{ family: 'Sub', style: 'normal' }]);
    const doc = mgr.getMeasureDoc(fonts);
    doc.setFont('Sub', 'normal');
    doc.setFontSize(10);
    const s = sfnt(TTF);
    const cm = cmapOf(s);
    const m = metrics(s);
    const w = (cp: number) => (m.aw(cm.get(cp)!) * 10) / m.upem;
    expect(doc.getTextWidth('AV')).toBeCloseTo(w(0x41) + w(0x56), 6);
    expect(doc.getTextWidth('AV')).toBeCloseTo(doc.getTextWidth('A') + doc.getTextWidth('V'), 9);
    expect(doc.getTextWidth('A V')).toBeCloseTo(w(0x41) + w(0x20) + w(0x56), 6);
    if (cm.has(0xd55c)) expect(doc.getTextWidth('한')).toBeCloseTo(w(0xd55c), 6);
    mgr.dispose();
  });
});

// ───────────────────────── (c) WOFF2 ─────────────────────────
describe('(c) WOFF2 복원', () => {
  it('pretendard-sub.woff2 → loca 길이·단조증가·glyf 길이 일치, advance·lsb 원본과 동일', async () => {
    const u = sfnt(await unpackWoff2(fx('pretendard-sub.woff2'), { decodeBrotli: brotli }));
    const o = sfnt(TTF);
    const mu = metrics(u);
    const mo = metrics(o);
    expect(mu.numGlyphs).toBe(114);
    expect(mu.upem).toBe(mo.upem);
    const long = u.view('head').getInt16(50) === 1;
    expect(u.table('loca').length).toBe(115 * (long ? 4 : 2));
    const lo = u.view('loca');
    let prev = 0;
    for (let i = 0; i <= 114; i++) {
      const off = long ? lo.getUint32(i * 4) : lo.getUint16(i * 2) * 2;
      expect(off).toBeGreaterThanOrEqual(prev);
      prev = off;
    }
    expect(prev).toBe(u.table('glyf').length);
    for (let g = 0; g < 114; g++) {
      expect(mu.aw(g), `aw ${g}`).toBe(mo.aw(g));
      expect(mu.lsb(g), `lsb ${g}`).toBe(mo.lsb(g));
    }
  });
});

// ───────────────────────── (d) 가변 폰트 ─────────────────────────
describe('(d) 가변 폰트 인스턴서', () => {
  it('wght 400(기본) 인스턴스 = 원본 윤곽선·컴포넌트·advance·lsb와 완전히 동일', () => {
    const inst = sfnt(instanceVariableFont(VAR, { wght: 400 }));
    const orig = sfnt(VAR);
    const mi = metrics(inst);
    const mo = metrics(orig);
    expect(mi.numGlyphs).toBe(mo.numGlyphs);
    for (let g = 0; g < mo.numGlyphs; g++) {
      expect(glyphOf(inst, g), `glyph ${g}`).toEqual(glyphOf(orig, g));
      expect(mi.aw(g), `aw ${g}`).toBe(mo.aw(g));
      expect(mi.lsb(g), `lsb ${g}`).toBe(mo.lsb(g));
    }
    for (const tag of ['fvar', 'gvar', 'STAT']) expect(inst.has(tag), tag).toBe(false);
    for (const tag of ['cmap', 'name', 'post']) expect(eq(inst.table(tag), orig.table(tag)), tag).toBe(true);
    const os2i = inst.table('OS/2');
    const os2o = orig.table('OS/2');
    expect(eq(os2i.subarray(0, 4), os2o.subarray(0, 4))).toBe(true);
    expect(eq(os2i.subarray(6), os2o.subarray(6))).toBe(true);
    expect(be(os2i).getUint16(4)).toBe(400);
  });

  it('범위 밖 좌표는 축 끝으로 잘린다 (2000≡930, 0≡45), usWeightClass는 1000으로', () => {
    const hi = sfnt(instanceVariableFont(VAR, { wght: 2000 }));
    const max = sfnt(instanceVariableFont(VAR, { wght: 930 }));
    for (const tag of ['glyf', 'loca', 'hmtx', 'hhea']) expect(eq(hi.table(tag), max.table(tag)), tag).toBe(true);
    // head는 checkSumAdjustment(8..12)만 다를 수 있다: 파일 전체 체크섬이 OS/2 usWeightClass(1000 vs 930) 차이를 반영한다
    const headSansChecksum = (s: Sfnt) => { const h = s.table('head').slice(); h.fill(0, 8, 12); return h; };
    expect(eq(headSansChecksum(hi), headSansChecksum(max)), 'head').toBe(true);
    expect(be(hi.table('OS/2')).getUint16(4)).toBe(1000);
    expect(be(max.table('OS/2')).getUint16(4)).toBe(930);
    const lo = sfnt(instanceVariableFont(VAR, { wght: 0 }));
    const min = sfnt(instanceVariableFont(VAR, { wght: 45 }));
    for (const tag of ['glyf', 'loca', 'hmtx']) expect(eq(lo.table(tag), min.table(tag)), tag).toBe(true);
    expect(metrics(max).aw(2)).toBeGreaterThan(REF['700']!['65']!.aw); // 930 > 700 인스턴스보다 넓다
  });

  it('회귀: parseGlyph — glyf 끝의 윤곽선 0개 10바이트 레코드는 빈 글리프 (명령 길이를 읽다 데이터 끝 오류가 나지 않는다)', () => {
    const glyf = new Uint8Array(10); // numberOfContours 0 + bbox 0, 뒤에 아무것도 없음
    const shortLoca = Uint8Array.from([0, 0, 0, 5]); // 오프셋/2: 0, 10
    expect(parseGlyph(glyf, shortLoca, false, 0)).toEqual({ kind: 'empty' });
    const longLoca = Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 10]);
    expect(parseGlyph(glyf, longLoca, true, 0)).toEqual({ kind: 'empty' });
  });

  it('회귀: 윤곽선 0개 글리프가 10바이트 헤더만으로 저장돼도 빈 글리프로 인스턴싱한다 (다음 글리프 바이트를 명령으로 읽지 않는다)', () => {
    const font = withGlyph(VAR, 1, new Uint8Array(10)); // gid 1(space): numberOfContours 0 + bbox 0
    expect(glyphOf(sfnt(font), 1).kind).not.toBe('empty'); // 입력에는 10바이트 레코드가 있다
    for (const w of [400, 700]) {
      const inst = sfnt(instanceVariableFont(font, { wght: w }));
      const ref = sfnt(instanceVariableFont(VAR, { wght: w }));
      expect(glyphOf(inst, 1), `wght ${w}`).toEqual({ kind: 'empty' });
      expect(metrics(inst).aw(1), `wght ${w}`).toBe(metrics(ref).aw(1));
      expect(glyphOf(inst, 2), `wght ${w}`).toEqual(glyphOf(ref, 2));
    }
  });

  it('회귀: 컴포넌트 글리프의 WE_HAVE_INSTRUCTIONS(0x0100)는 마지막 컴포넌트에만 쓴다 (fontTools compileComponents)', () => {
    const src = sfnt(VAR);
    const long = src.view('head').getInt16(50) === 1;
    const lo = src.view('loca');
    const off = (i: number) => (long ? lo.getUint32(i * 4) : lo.getUint16(i * 2) * 2);
    const gid = 36; // 픽스처의 2-컴포넌트 글리프
    const orig = src.table('glyf').slice(off(gid), off(gid + 1));
    const flagsAt = compFlagOffsets(orig);
    expect(flagsAt).toHaveLength(2);
    // 마지막 컴포넌트에 명령 플래그를 세우고 명령 2바이트(PUSHB[0] 1)를 붙인다
    const end = compEnd(orig);
    const withInstr = new Uint8Array(end + 4);
    withInstr.set(orig.subarray(0, end));
    const dv = be(withInstr);
    const last = flagsAt[flagsAt.length - 1]!;
    dv.setUint16(last, dv.getUint16(last) | 0x0100);
    dv.setUint16(end, 2);
    withInstr.set([0xb0, 0x01], end + 2);
    const inst = sfnt(instanceVariableFont(withGlyph(VAR, gid, withInstr), { wght: 700 }));
    const ilo = inst.view('loca');
    const ioff = (i: number) => (long ? ilo.getUint32(i * 4) : ilo.getUint16(i * 2) * 2);
    const out = inst.table('glyf').slice(ioff(gid), ioff(gid + 1));
    const flags = compFlagOffsets(out).map((o) => be(out).getUint16(o) & 0x0100);
    expect(flags).toEqual([0, 0x0100]);
    const g = glyphOf(inst, gid);
    expect(g.kind === 'composite' ? g.instr : null).toEqual([0xb0, 0x01]);
  });

  it('인스턴스의 head bbox·hhea 메트릭이 재계산된다 (fontTools instancer 동작; jsPDF /FontBBox 근원)', () => {
    const inst = sfnt(instanceVariableFont(VAR, { wght: 700 }));
    const m = metrics(inst);
    let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity, awMax = 0;
    for (let g = 0; g < m.numGlyphs; g++) {
      awMax = Math.max(awMax, m.aw(g));
      const gl = glyphOf(inst, g);
      if (gl.kind === 'empty') continue;
      xMin = Math.min(xMin, gl.bbox[0]!); yMin = Math.min(yMin, gl.bbox[1]!); xMax = Math.max(xMax, gl.bbox[2]!); yMax = Math.max(yMax, gl.bbox[3]!);
    }
    const head = inst.view('head');
    expect([head.getInt16(36), head.getInt16(38), head.getInt16(40), head.getInt16(42)]).toEqual([xMin, yMin, xMax, yMax]);
    expect(inst.view('hhea').getUint16(10)).toBe(awMax); // advanceWidthMax
    // 400 기본 인스턴스와 700 인스턴스의 bbox는 다르다 (글리프 폭이 달라지므로 원본 값을 그대로 베끼면 틀린다)
    const head400 = sfnt(instanceVariableFont(VAR, { wght: 400 })).view('head');
    expect(head.getInt16(40)).not.toBe(head400.getInt16(40));
  });

  it('avar 세그먼트 맵: wght 665→0.25, 700→5719/16384, 300→−4615/16384', () => {
    const axes = readVariationAxes(VAR);
    expect(axes).toEqual([{ tag: 'wght', min: 45, def: 400, max: 930 }]);
    const avar = avarTable([[[-1, -1], [0, 0], [0.5, 0.25], [1, 1]]]);
    expect(normalizeLocation(axes, { wght: 700 })).toEqual([9274 / 16384]);
    expect(normalizeLocation(axes, { wght: 665 }, avar)).toEqual([0.25]);
    expect(normalizeLocation(axes, { wght: 700 }, avar)).toEqual([5719 / 16384]);
    expect(normalizeLocation(axes, { wght: 300 }, avar)).toEqual([-4615 / 16384]);
    expect(normalizeLocation(axes, { wght: 930 }, avar)).toEqual([1]);
  });

  it('HVAR 직접 매핑(int8, 1 region): advance = otRound(aw0 + scalar·δ), 930→δ, 700→0.56604·δ', () => {
    const d = (g: number) => ((g * 7) % 61) - 30;
    const font = withHvar(hvarDirect(115, d));
    const base = metrics(sfnt(VAR));
    for (const [w, s] of [[930, 1], [700, 9274 / 16384], [400, 0]] as Array<[number, number]>) {
      const m = metrics(sfnt(instanceVariableFont(font, { wght: w })));
      for (let g = 0; g < 115; g++) expect(m.aw(g), `wght ${w} gid ${g}`).toBe(Math.max(0, otRound(base.aw(g) + s * d(g))));
    }
    expect(metrics(sfnt(instanceVariableFont(font, { wght: 930 }))).aw(2)).toBe(1306);
    expect(metrics(sfnt(instanceVariableFont(font, { wght: 700 }))).aw(2)).toBe(1313);
  });

  it('HVAR 인덱스 맵 + 2 ItemVariationData + word 델타 + 음수 영역 + mapCount<numGlyphs 클램프', () => {
    const font = withHvar(hvarMapped());
    const base = metrics(sfnt(VAR));
    const expected = (g: number, wght: number) => {
      const n = normWght(wght);
      const s0 = n <= 0 ? 0 : n; // region (0,1,1)
      const s1 = n >= 0 ? 0 : -n; // region (-1,-1,0)
      const i = Math.min(g, 59);
      const outer = i % 2;
      const inner = i >> 1;
      const delta = outer === 0 ? s0 * (200 + inner * 10) + s1 * -(inner + 1) : s1 * (inner - 15);
      return Math.max(0, otRound(base.aw(g) + delta));
    };
    for (const w of [930, 45, 300, 700, 400]) {
      const m = metrics(sfnt(instanceVariableFont(font, { wght: w })));
      for (let g = 0; g < 115; g++) expect(m.aw(g), `wght ${w} gid ${g}`).toBe(expected(g, w));
    }
  });

  it('fvar 이름 있는 인스턴스 좌표의 인스턴스가 fontTools 참조와 같다 (A)', () => {
    const insts = fvarInstances(sfnt(VAR));
    expect(insts.length).toBeGreaterThan(0);
    let matched = 0;
    for (const inst of insts) {
      const w = inst.coords[0]!;
      expect(w).toBeGreaterThanOrEqual(45);
      expect(w).toBeLessThanOrEqual(930);
      const ref = REF[String(w)]?.['65'];
      if (!ref) continue;
      matched++;
      const s = sfnt(instanceVariableFont(VAR, { wght: w }));
      const m = metrics(s);
      expect(m.aw(ref.gid), `wght ${w}`).toBe(ref.aw);
      expect(m.lsb(ref.gid), `wght ${w}`).toBe(ref.lsb);
      const g = glyphOf(s, ref.gid);
      expect(g.kind === 'empty' ? null : g.bbox, `wght ${w}`).toEqual(ref.bbox);
    }
    expect(matched).toBeGreaterThanOrEqual(1);
  });
});

// ───────────────────────── (e) WebFontManager 폴백 ─────────────────────────
describe('(e) WebFontManager 스타일 폴백', () => {
  it('500(medium)·italic 요청에 normal/bold만 있으면 normal (문서 25·26); 없는 패밀리는 경고 1회', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const mgr = new WebFontManager();
      const fonts = await mgr.load({ families: { Syn: { normal: TTF, bold: TTF.slice() } } }, [
        { family: 'Syn', style: 'medium' },
        { family: 'Syn', style: 'italic' },
        { family: 'Missing', style: 'normal' },
        { family: 'Missing', style: 'bold' },
      ]);
      expect(fonts.map((f) => `${f.family}::${f.style}`)).toEqual(['Syn::normal']);
      const missingWarns = warn.mock.calls.filter((c) => String(c[0]).includes('font="Missing"'));
      expect(missingWarns).toHaveLength(1);
      mgr.dispose();
      // jsPDF 내장 표준 폰트는 설정에 없어도 그대로 그려지므로 경고하지 않는다 (문서 25: font="helvetica"는 내장 폰트)
      warn.mockClear();
      const std = new WebFontManager();
      await std.load({ families: { Syn: TTF } }, [{ family: 'helvetica', style: 'normal' }, { family: 'Times', style: 'bold' }, { family: 'courier', style: 'normal' }]);
      expect(warn.mock.calls.filter((c) => String(c[0]).includes('is not in the font config'))).toEqual([]);
      std.dispose();
    } finally {
      warn.mockRestore();
    }
  });

  it('light 요청, {bold, semibold}만 있으면 객체 키 순서와 무관하게 가장 가까운 semibold', async () => {
    const bold = TTF.slice();
    const semibold = TTF.slice();
    const a = new WebFontManager();
    const fa = await a.load({ families: { Syn: { bold, semibold } } }, [{ family: 'Syn', style: 'light' }]);
    a.dispose();
    const b = new WebFontManager();
    const fb = await b.load({ families: { Syn: { semibold, bold } } }, [{ family: 'Syn', style: 'light' }]);
    b.dispose();
    expect(fb.map((f) => f.style)).toEqual(['semibold']);
    expect(fa.map((f) => f.style)).toEqual(['semibold']);
  });

  it('폰트 형식이 아닌 200 응답은 CacheStorage에 넣지 않는다 (BUG-003)', async () => {
    const store = new Map<string, Response>();
    const cache = { match: async (u: string) => store.get(u)?.clone(), put: async (u: string, r: Response) => void store.set(u, r) };
    let body: Uint8Array = new TextEncoder().encode('<html><body>temporarily unavailable</body></html>');
    vi.stubGlobal('caches', { open: async () => cache });
    vi.stubGlobal('fetch', async () => new Response(body as BodyInit, { status: 200 }));
    try {
      const cfg = { families: { Syn: 'https://fonts.invalid/syn.ttf' }, cacheStorageName: 'audit-bug-003' };
      const mgr = new WebFontManager();
      await expect(mgr.load(cfg, [{ family: 'Syn', style: 'normal' }])).rejects.toThrow(/unknown font format/);
      expect(store.size).toBe(0);
      // 서버가 고쳐지면 같은 URL이 바로 된다
      body = TTF;
      const fonts = await mgr.load(cfg, [{ family: 'Syn', style: 'normal' }]);
      expect(fonts.map((f) => f.style)).toEqual(['normal']);
      expect(store.size).toBe(1);
      mgr.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Uint8Array 소스의 글꼴은 관리자가 강하게 잡지 않는다: 같은 객체는 재사용하고, 새 객체가 와도 쌓이지 않는다 (BUG-018)', async () => {
    const mgr = new WebFontManager();
    const use = [{ family: 'Syn', style: 'normal' }];
    const a = TTF.slice();
    const [fa1] = await mgr.load({ families: { Syn: a } }, use);
    const [fa2] = await mgr.load({ families: { Syn: a } }, use);
    expect(fa2).toBe(fa1);
    // 요청마다 새 Uint8Array를 만드는 서버: 글꼴은 그 바이트 객체에만 묶이고 관리자의 Map에는 남지 않는다
    for (let i = 0; i < 5; i++) await mgr.load({ families: { Syn: TTF.slice() } }, use);
    const strong = (mgr as unknown as { loaded: Map<string, unknown> }).loaded;
    expect(strong.size).toBe(0);
    expect(mgr.loadedKeys).toEqual(['Syn::normal']);
    // dispose는 바이트 소스 캐시도 비운다: 같은 객체로 다시 부르면 새로 만든다
    mgr.dispose();
    expect(mgr.loadedKeys).toEqual([]);
    const [fa3] = await mgr.load({ families: { Syn: a } }, use);
    expect(fa3).not.toBe(fa1);
    mgr.dispose();
  });

  it('Uint8Array 소스의 실패는 캐시하지 않는다: 언패커를 꽂은 뒤 같은 객체로 다시 된다 (BUG-019)', async () => {
    const woff2 = fx('pretendard-sub.woff2');
    const cfg = { families: { Syn: woff2 } };
    const mgr = new WebFontManager();
    registerWoff2Unpacker(null);
    try {
      await expect(mgr.load(cfg, [{ family: 'Syn', style: 'normal' }])).rejects.toThrow();
    } finally {
      registerWoff2Unpacker((b) => unpackWoff2(b, { decodeBrotli: brotli }));
    }
    const fonts = await mgr.load(cfg, [{ family: 'Syn', style: 'normal' }]);
    expect(fonts.map((f) => f.style)).toEqual(['normal']);
    mgr.dispose();
  });
});

// ───────────────────────── (f) font-validator ─────────────────────────
describe('(f) font-validator', () => {
  it('정상 픽스처는 검증을 통과한다', async () => {
    expect(detectFontFormat(TTF)).toBe('ttf');
    expect(detectFontFormat(VAR)).toBe('ttf');
    expect(detectFontFormat(fx('pretendard-sub.woff2'))).toBe('woff2');
    expect(isVariableFont(VAR)).toBe(true);
    expect(isVariableFont(TTF)).toBe(false);
    expect(await toTrueType(TTF)).toBe(TTF);
  });

  it('잘린 WOFF는 내부 RangeError가 아니라 behavon-jspdfex 오류로 거부한다', async () => {
    const trunc = new Uint8Array(50);
    trunc.set([0x77, 0x4f, 0x46, 0x46], 0); // wOFF
    new DataView(trunc.buffer).setUint32(4, 0x00010000);
    new DataView(trunc.buffer).setUint16(12, 3); // numTables=3 → 디렉터리 44+60B 필요
    await expect(unpackWoff(trunc)).rejects.toThrow(/behavon-jspdfex/);
    const outside = new Uint8Array(64);
    outside.set([0x77, 0x4f, 0x46, 0x46], 0);
    new DataView(outside.buffer).setUint32(4, 0x00010000);
    new DataView(outside.buffer).setUint16(12, 1);
    new DataView(outside.buffer).setUint32(44 + 4, 60); // offset 60
    new DataView(outside.buffer).setUint32(44 + 8, 100); // compLength 100 → 파일 밖
    new DataView(outside.buffer).setUint32(44 + 12, 100);
    await expect(unpackWoff(outside)).rejects.toThrow(/behavon-jspdfex/);
  });
});

// ───────────────────────── (g) page-font-extractor ─────────────────────────
function fontFace(decl: Record<string, string>): CssRuleLike {
  return { type: 5, cssText: '@font-face { … }', style: { getPropertyValue: (n) => decl[n] ?? '' } };
}
const sheet = (href: string | null, rules: CssRuleLike[]): StyleSheetLike => ({ href, cssRules: rules });
const tree = () => Document({}, Page({}, Text('x')));

describe('(g) page-font-extractor', () => {
  it('unicode-range·src 파서 값', () => {
    expect(parseUnicodeRange('U+4E00-9FFF, U+??, u+1F600-1F64F')).toEqual([[0x4e00, 0x9fff], [0, 0xff], [0x1f600, 0x1f64f]]);
    expect(parseFontFaceSrc('url("a b.woff2?v=3#x") format("woff2") tech("variations"), url(c.ttf), local("X")')).toEqual([
      { url: 'a b.woff2?v=3#x', format: 'woff2' },
      { url: 'c.ttf', format: null },
    ]);
    expect(styleKeyOf('400', 'normal')).toBe('normal');
    expect(styleKeyOf('500', 'normal')).toBe('medium');
    expect(styleKeyOf('600', 'normal')).toBe('semibold');
    expect(styleKeyOf('700', 'normal')).toBe('bold');
    expect(styleKeyOf('300', 'italic')).toBe('lightitalic');
    expect(styleKeyOf('100 900', 'normal')).toBe('variable');
    expect(styleKeyOf('100 900', 'italic')).toBe('variableitalic');
  });

  it('상대 url()은 시트 href·인라인은 baseURI 기준, @import 재귀, 포맷 우선순위 ttf>woff>woff2', () => {
    const doc: DocumentLike = {
      baseURI: 'https://app.example.com/report/index.html',
      styleSheets: [
        sheet('https://cdn.example.com/css/fonts.css', [
          fontFace({ 'font-family': 'Pick', 'font-weight': '400', src: 'url(../f/a.woff2) format("woff2"), url(../f/a.woff) format("woff"), url(../f/a.ttf) format("truetype")' }),
        ]),
        sheet(null, [
          fontFace({ 'font-family': '"Inline"', 'font-weight': '700', src: 'url(/fonts/b.woff2)' }),
          { type: 3, styleSheet: sheet('https://cdn.example.com/deep/import.css', [fontFace({ 'font-family': 'Imported', src: 'url(c.ttf)' })]) },
        ]),
      ],
    };
    const scan = scanPageFontFaces(doc);
    expect(scan.faces.map((f) => [f.family, f.style, f.url, f.format])).toEqual([
      ['Pick', 'normal', 'https://cdn.example.com/f/a.ttf', 'truetype'],
      ['Inline', 'bold', 'https://app.example.com/fonts/b.woff2', 'woff2'],
      ['Imported', 'normal', 'https://cdn.example.com/deep/c.ttf', 'truetype'],
    ]);
  });

  it('font-weight 350 → requestedStyle(weight=350)과 같은 normal (350·500 face가 한 키에 충돌하지 않는다)', () => {
    expect(styleKeyOf('350', 'normal')).toBe('normal');
    expect(styleKeyOf('450', 'normal')).toBe('normal');
    const doc: DocumentLike = {
      styleSheets: [sheet(null, [
        fontFace({ 'font-family': 'W', 'font-weight': '350', src: 'url(w350.ttf)' }),
        fontFace({ 'font-family': 'W', 'font-weight': '500', src: 'url(w500.ttf)' }),
      ])],
    };
    const cfg = fromPageConfig(tree(), scanPageFontFaces(doc))!;
    expect(Object.keys(cfg.families['W'] as object).length).toBe(2);
  });

  it('가변 italic face(font-weight 100 900 + font-style italic)는 unicode-range 청크(Fam#u1)가 되지 않는다', () => {
    const doc: DocumentLike = {
      baseURI: 'https://a.example/',
      styleSheets: [sheet(null, [
        fontFace({ 'font-family': 'Fam', 'font-weight': '100 900', 'font-style': 'normal', src: 'url(up.ttf)' }),
        fontFace({ 'font-family': 'Fam', 'font-weight': '100 900', 'font-style': 'italic', src: 'url(it.ttf)' }),
      ])],
    };
    const cfg = fromPageConfig(tree(), scanPageFontFaces(doc))!;
    expect(cfg.chunksOf).toBeUndefined();
    expect(Object.keys(cfg.families)).toEqual(['Fam']);
    expect(cfg.families['Fam']).toBe('https://a.example/up.ttf');
  });
});
