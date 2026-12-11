/**
 * sfnt(TrueType) 바이너리 공용 유틸 — 애드온(behavon-jspdfex/woff2, behavon-jspdfex/variable-font)이 함께 쓴다.
 * 코어 번들에는 들어가지 않는다 (코어는 font-validator의 매직 바이트 검사만 쓴다).
 */

const fail = (msg: string): never => {
  throw new Error(`behavon-jspdfex/fonts: ${msg}`);
};

export class Reader {
  pos = 0;
  readonly dv: DataView;
  constructor(readonly buf: Uint8Array, pos = 0) {
    this.dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    this.pos = pos;
  }
  get remaining(): number {
    return this.buf.length - this.pos;
  }
  private need(n: number): void {
    if (this.pos + n > this.buf.length) fail('unexpected end of data');
  }
  u8(): number {
    this.need(1);
    return this.buf[this.pos++] as number;
  }
  i8(): number {
    this.need(1);
    return this.dv.getInt8(this.pos++);
  }
  u16(): number {
    this.need(2);
    const v = this.dv.getUint16(this.pos);
    this.pos += 2;
    return v;
  }
  i16(): number {
    this.need(2);
    const v = this.dv.getInt16(this.pos);
    this.pos += 2;
    return v;
  }
  u32(): number {
    this.need(4);
    const v = this.dv.getUint32(this.pos);
    this.pos += 4;
    return v;
  }
  i32(): number {
    this.need(4);
    const v = this.dv.getInt32(this.pos);
    this.pos += 4;
    return v;
  }
  /** F2Dot14 */
  f2dot14(): number {
    return this.i16() / 16384;
  }
  /** Fixed 16.16 */
  fixed(): number {
    return this.i32() / 65536;
  }
  tag(): string {
    this.need(4);
    const s = String.fromCharCode(this.buf[this.pos] as number, this.buf[this.pos + 1] as number, this.buf[this.pos + 2] as number, this.buf[this.pos + 3] as number);
    this.pos += 4;
    return s;
  }
  bytes(n: number): Uint8Array {
    this.need(n);
    const s = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return s;
  }
  /** WOFF2 UIntBase128: 7비트×최대 5바이트, MSB가 연속 플래그 */
  base128(): number {
    let acc = 0;
    for (let i = 0; i < 5; i++) {
      const b = this.u8();
      if (i === 0 && b === 0x80) fail('UIntBase128 leading zero');
      if (acc >= 0x2000000) fail('UIntBase128 overflow');
      acc = acc * 128 + (b & 0x7f);
      if ((b & 0x80) === 0) return acc;
    }
    return fail('UIntBase128 exceeds 5 bytes');
  }
  /** WOFF2 255UInt16 */
  u255(): number {
    const b0 = this.u8();
    if (b0 === 253) return this.u16();
    if (b0 === 255) return this.u8() + 253;
    if (b0 === 254) return this.u8() + 253 * 2;
    return b0;
  }
}

export class ByteWriter {
  private buf = new Uint8Array(1024);
  private dv = new DataView(this.buf.buffer);
  length = 0;
  private ensure(n: number): void {
    if (this.length + n <= this.buf.length) return;
    let cap = this.buf.length * 2;
    while (cap < this.length + n) cap *= 2;
    const next = new Uint8Array(cap);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
    this.dv = new DataView(next.buffer);
  }
  u8(v: number): void {
    this.ensure(1);
    this.buf[this.length++] = v & 0xff;
  }
  u16(v: number): void {
    this.ensure(2);
    this.dv.setUint16(this.length, v & 0xffff);
    this.length += 2;
  }
  i16(v: number): void {
    this.ensure(2);
    this.dv.setInt16(this.length, v);
    this.length += 2;
  }
  u32(v: number): void {
    this.ensure(4);
    this.dv.setUint32(this.length, v >>> 0);
    this.length += 4;
  }
  bytes(b: Uint8Array): void {
    this.ensure(b.length);
    this.buf.set(b, this.length);
    this.length += b.length;
  }
  pad4(): void {
    while (this.length & 3) this.u8(0);
  }
  result(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

export const tagCode = (tag: string): number =>
  ((tag.charCodeAt(0) << 24) | (tag.charCodeAt(1) << 16) | (tag.charCodeAt(2) << 8) | tag.charCodeAt(3)) >>> 0;

/** sfnt 테이블 디렉터리를 읽어 태그→바이트(subarray) 맵과 flavor를 돌려준다. */
export function readSfntTables(ttf: Uint8Array): { flavor: number; tables: Map<string, Uint8Array> } {
  const r = new Reader(ttf);
  const flavor = r.u32();
  const n = r.u16();
  r.u16();
  r.u16();
  r.u16();
  const tables = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const tag = r.tag();
    r.u32(); // checksum
    const off = r.u32();
    const len = r.u32();
    if (off + len > ttf.length) fail(`table ${tag} exceeds file`);
    tables.set(tag, ttf.subarray(off, off + len));
  }
  return { flavor, tables };
}

/** 폰트 바이트가 sfnt 테이블 디렉터리에 해당 태그를 갖는지 */
export function sfntHasTable(ttf: Uint8Array, tag: string): boolean {
  if (ttf.length < 12) return false;
  const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const n = dv.getUint16(4);
  const code = tagCode(tag);
  for (let i = 0; i < n && 12 + i * 16 + 4 <= ttf.length; i++) if (dv.getUint32(12 + i * 16) === code) return true;
  return false;
}

export function checksum(data: Uint8Array): number {
  let sum = 0;
  const n = data.length & ~3;
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let i = 0; i < n; i += 4) sum = (sum + dv.getUint32(i)) >>> 0;
  if (n < data.length) {
    let tail = 0;
    for (let i = n; i < n + 4; i++) tail = (tail << 8) | (i < data.length ? (data[i] as number) : 0);
    sum = (sum + (tail >>> 0)) >>> 0;
  }
  return sum;
}

/** 태그→데이터 맵을 표준 sfnt 바이트로 조립한다 (디렉터리 태그순, 4바이트 정렬, head.checkSumAdjustment 계산). */
export function assembleSfnt(flavor: number, tables: Map<string, Uint8Array>): Uint8Array {
  const tags = [...tables.keys()].sort();
  const numTables = tags.length;
  let entrySelector = 0;
  while (1 << (entrySelector + 1) <= numTables) entrySelector++;
  const searchRange = (1 << entrySelector) * 16;
  const pad4 = (n: number) => (n + 3) & ~3;
  let total = 12 + 16 * numTables;
  for (const t of tags) total += pad4((tables.get(t) as Uint8Array).length);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, flavor);
  dv.setUint16(4, numTables);
  dv.setUint16(6, searchRange);
  dv.setUint16(8, entrySelector);
  dv.setUint16(10, numTables * 16 - searchRange);
  let offset = 12 + 16 * numTables;
  let headOffset = -1;
  tags.forEach((tag, i) => {
    let data = tables.get(tag) as Uint8Array;
    if (tag === 'head') {
      headOffset = offset;
      if (data.length < 12) fail('head table is too short');
      data = data.slice();
      new DataView(data.buffer).setUint32(8, 0); // checkSumAdjustment는 전체 합산 뒤 쓴다
    }
    const d = 12 + i * 16;
    dv.setUint32(d, tagCode(tag));
    dv.setUint32(d + 4, checksum(data));
    dv.setUint32(d + 8, offset);
    dv.setUint32(d + 12, data.length);
    out.set(data, offset);
    offset += pad4(data.length);
  });
  if (headOffset >= 0) dv.setUint32(headOffset + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out;
}

/** 단순 글리프 좌표를 표준 glyf 플래그/x/y 배열로 쓴다 (반복 플래그 압축 없음). */
export function writeSimpleGlyphBody(w: ByteWriter, xs: ArrayLike<number>, ys: ArrayLike<number>, onCurve: ArrayLike<number>, overlap: boolean): void {
  const n = xs.length;
  const flags = new Uint8Array(n);
  const xb: number[] = [];
  const yb: number[] = [];
  let px = 0;
  let py = 0;
  for (let i = 0; i < n; i++) {
    const dx = (xs[i] as number) - px;
    const dy = (ys[i] as number) - py;
    px = xs[i] as number;
    py = ys[i] as number;
    let f = onCurve[i] ? 0x01 : 0x00;
    if (i === 0 && overlap) f |= 0x40;
    if (dx === 0) f |= 0x10;
    else if (dx > -256 && dx < 256) {
      f |= 0x02;
      if (dx > 0) f |= 0x10;
      xb.push(Math.abs(dx));
    } else xb.push((dx >> 8) & 0xff, dx & 0xff);
    if (dy === 0) f |= 0x20;
    else if (dy > -256 && dy < 256) {
      f |= 0x04;
      if (dy > 0) f |= 0x20;
      yb.push(Math.abs(dy));
    } else yb.push((dy >> 8) & 0xff, dy & 0xff);
    flags[i] = f;
  }
  w.bytes(flags);
  w.bytes(Uint8Array.from(xb));
  w.bytes(Uint8Array.from(yb));
}

export interface SimpleGlyph {
  kind: 'simple';
  bbox: [number, number, number, number];
  ends: number[];
  xs: number[];
  ys: number[];
  onCurve: number[];
  overlap: boolean;
  instructions: Uint8Array;
}
export interface GlyphComponent {
  flags: number;
  glyphIndex: number;
  /** ARGS_ARE_XY_VALUES면 오프셋, 아니면 점 번호 */
  arg1: number;
  arg2: number;
  /** 2×2 변환 [[a,b],[c,d]] (없으면 null) */
  transform: [number, number, number, number] | null;
}
export interface CompositeGlyph {
  kind: 'composite';
  bbox: [number, number, number, number];
  components: GlyphComponent[];
  instructions: Uint8Array | null;
}
export interface EmptyGlyph {
  kind: 'empty';
}
export type ParsedGlyph = SimpleGlyph | CompositeGlyph | EmptyGlyph;

/** glyf/loca에서 글리프 하나를 파싱한다. */
export function parseGlyph(glyf: Uint8Array, loca: Uint8Array, longLoca: boolean, gid: number): ParsedGlyph {
  const ldv = new DataView(loca.buffer, loca.byteOffset, loca.byteLength);
  if ((gid + 2) * (longLoca ? 4 : 2) > loca.byteLength) fail(`loca has no entry for glyph ${gid}`);
  const a = longLoca ? ldv.getUint32(gid * 4) : ldv.getUint16(gid * 2) * 2;
  const b = longLoca ? ldv.getUint32(gid * 4 + 4) : ldv.getUint16(gid * 2 + 2) * 2;
  if (b <= a) return { kind: 'empty' };
  const r = new Reader(glyf, a);
  const nc = r.i16();
  const bbox: [number, number, number, number] = [r.i16(), r.i16(), r.i16(), r.i16()];
  if (nc < 0) {
    const components: GlyphComponent[] = [];
    let haveInstr = false;
    for (;;) {
      const flags = r.u16();
      const glyphIndex = r.u16();
      let arg1: number;
      let arg2: number;
      const xy = (flags & 0x0002) !== 0;
      if (flags & 0x0001) {
        arg1 = xy ? r.i16() : r.u16();
        arg2 = xy ? r.i16() : r.u16();
      } else {
        arg1 = xy ? r.i8() : r.u8();
        arg2 = xy ? r.i8() : r.u8();
      }
      let transform: GlyphComponent['transform'] = null;
      if (flags & 0x0008) {
        const s = r.f2dot14();
        transform = [s, 0, 0, s];
      } else if (flags & 0x0040) {
        transform = [r.f2dot14(), 0, 0, r.f2dot14()];
      } else if (flags & 0x0080) {
        transform = [r.f2dot14(), r.f2dot14(), r.f2dot14(), r.f2dot14()];
      }
      if (flags & 0x0100) haveInstr = true;
      components.push({ flags, glyphIndex, arg1, arg2, transform });
      if ((flags & 0x0020) === 0) break;
    }
    let instructions: Uint8Array | null = null;
    if (haveInstr) {
      const n = r.u16();
      instructions = r.bytes(n);
    }
    return { kind: 'composite', bbox, components, instructions };
  }
  // 윤곽선 0개 글리프가 10바이트 헤더만으로 저장된 경우(일부 도구) 명령 길이를 읽으면 데이터가 끝난다 → 빈 글리프로 본다
  if (nc === 0) return { kind: 'empty' };
  const ends: number[] = [];
  for (let c = 0; c < nc; c++) ends.push(r.u16());
  const np = (ends[nc - 1] as number) + 1;
  const il = r.u16();
  const instructions = r.bytes(il);
  const flags: number[] = [];
  while (flags.length < np) {
    const f = r.u8();
    flags.push(f);
    if (f & 8) {
      let rep = r.u8();
      while (rep-- > 0 && flags.length < np) flags.push(f);
    }
  }
  const xs: number[] = [];
  let v = 0;
  for (const f of flags) {
    if (f & 2) {
      const d = r.u8();
      v += f & 16 ? d : -d;
    } else if (!(f & 16)) v += r.i16();
    xs.push(v);
  }
  const ys: number[] = [];
  v = 0;
  for (const f of flags) {
    if (f & 4) {
      const d = r.u8();
      v += f & 32 ? d : -d;
    } else if (!(f & 32)) v += r.i16();
    ys.push(v);
  }
  return { kind: 'simple', bbox, ends, xs, ys, onCurve: flags.map((f) => f & 1), overlap: ((flags[0] ?? 0) & 0x40) !== 0, instructions };
}
