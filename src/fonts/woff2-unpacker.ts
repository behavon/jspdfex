/**
 * WOFF2 → TrueType 복원기 (서브패스 `behavon-jspdfex/woff2` 전용, 코어 번들에 포함되지 않는다).
 *
 *  - 자체 구현: 헤더·UIntBase128 테이블 디렉터리, 변환된 `glyf`(nContour/nPoints/flag/glyph/composite/bbox/instruction
 *    7개 서브스트림과 triplet 좌표 인코딩)와 `loca` 재구성, 변환된 `hmtx`(lsb 생략) 복원, sfnt 디렉터리·체크섬 재조립.
 *  - 위임: Brotli 스트림 해제. 브라우저 DecompressionStream에는 Brotli가 없고 순수 TS 디코더는 122KB 사전이 필수라
 *    `decodeBrotli` 주입을 받는다. 생략하면 Node `node:zlib`를 시도한다 (DEVELOPMENT_PLAN.md 8절 결정 1).
 *  - 미지원: TrueType Collection(`ttcf`) 컨테이너, CFF(`OTTO`) 폰트(jsPDF가 받지 않는다).
 */

import { Reader, ByteWriter as Writer, assembleSfnt, writeSimpleGlyphBody } from './sfnt.js';

export { assembleSfnt, sfntHasTable } from './sfnt.js';

export type BrotliDecoder = (compressed: Uint8Array, uncompressedSize: number) => Uint8Array | Promise<Uint8Array>;

export interface Woff2UnpackOptions {
  /** Brotli 해제기. 생략 시 Node `node:zlib`, 브라우저에서는 오류 */
  decodeBrotli?: BrotliDecoder;
}

/** WOFF2 사양 5.1 "Known Table Tags" (인덱스 0~62, 63은 임의 태그) */
const KNOWN_TAGS: readonly string[] = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH',
  'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
  'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
];

const fail = (msg: string): never => {
  throw new Error(`behavon-jspdfex/woff2: ${msg}`);
};

// ---------------------------------------------------------------------------
// glyf / loca 복원
// ---------------------------------------------------------------------------

interface GlyfResult {
  glyf: Uint8Array;
  loca: Uint8Array;
  indexFormat: 0 | 1;
  numGlyphs: number;
  /** 글리프별 xMin (빈 글리프는 0) — 변환된 hmtx의 lsb 복원에 쓴다 */
  xMins: Int16Array;
}

const withSign = (flag: number, base: number): number => ((flag & 1) !== 0 ? base : -base);

/** WOFF2 5.2 triplet 인코딩 한 점 해제 (flag는 이미 0x7f 마스크) */
function readTriplet(flag: number, g: Reader): [number, number] {
  if (flag < 10) return [0, withSign(flag, ((flag & 14) << 7) + g.u8())];
  if (flag < 20) return [withSign(flag, (((flag - 10) & 14) << 7) + g.u8()), 0];
  if (flag < 84) {
    const b0 = flag - 20;
    const b1 = g.u8();
    return [withSign(flag, 1 + (b0 & 0x30) + (b1 >> 4)), withSign(flag >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f))];
  }
  if (flag < 120) {
    const b0 = flag - 84;
    return [withSign(flag, 1 + ((b0 / 12) << 8) + g.u8()), withSign(flag >> 1, 1 + (((b0 % 12) >> 2) << 8) + g.u8())];
  }
  if (flag < 124) {
    const b0 = g.u8();
    const b1 = g.u8();
    const b2 = g.u8();
    return [withSign(flag, (b0 << 4) + (b1 >> 4)), withSign(flag >> 1, ((b1 & 0x0f) << 8) + b2)];
  }
  const b0 = g.u8();
  const b1 = g.u8();
  const b2 = g.u8();
  const b3 = g.u8();
  return [withSign(flag, (b0 << 8) + b1), withSign(flag >> 1, (b2 << 8) + b3)];
}

function reconstructGlyf(data: Uint8Array): GlyfResult {
  const h = new Reader(data);
  h.u16(); // reserved
  const optionFlags = h.u16();
  const numGlyphs = h.u16();
  const indexFormat = h.u16();
  if (indexFormat !== 0 && indexFormat !== 1) fail(`glyf transform: bad indexFormat ${indexFormat}`);
  const sizes = [h.u32(), h.u32(), h.u32(), h.u32(), h.u32(), h.u32(), h.u32()];
  let off = h.pos;
  const streams = sizes.map((sz) => {
    if (off + sz > data.length) fail('glyf transform: substream exceeds table');
    const s = new Reader(data.subarray(off, off + sz));
    off += sz;
    return s;
  });
  const [contourR, pointsR, flagR, glyphR, compR, bboxR, instrR] = streams as [Reader, Reader, Reader, Reader, Reader, Reader, Reader];
  const bitmapLen = ((numGlyphs + 31) >> 5) << 2;
  const bboxBitmap = bboxR.bytes(bitmapLen);
  const hasBbox = (i: number) => ((bboxBitmap[i >> 3] as number) & (0x80 >> (i & 7))) !== 0;
  let overlapBitmap: Uint8Array | null = null;
  if (optionFlags & 1) {
    const n = (numGlyphs + 7) >> 3;
    if (off + n > data.length) fail('glyf transform: overlap bitmap exceeds table');
    overlapBitmap = data.subarray(off, off + n);
  }
  const overlapOf = (i: number) => overlapBitmap !== null && ((overlapBitmap[i >> 3] as number) & (0x80 >> (i & 7))) !== 0;

  const w = new Writer();
  const offsets = new Uint32Array(numGlyphs + 1);
  const xMins = new Int16Array(numGlyphs);
  for (let gi = 0; gi < numGlyphs; gi++) {
    offsets[gi] = w.length;
    const nContours = contourR.i16();
    if (nContours === 0) continue; // 빈 글리프
    if (nContours > 0) {
      const ends = new Uint16Array(nContours);
      let total = 0;
      for (let c = 0; c < nContours; c++) {
        total += pointsR.u255();
        if (total > 0xffff) fail('glyf transform: too many points');
        ends[c] = total - 1;
      }
      const xs = new Int32Array(total);
      const ys = new Int32Array(total);
      const onCurve = new Uint8Array(total);
      let x = 0;
      let y = 0;
      for (let p = 0; p < total; p++) {
        const raw = flagR.u8();
        onCurve[p] = (raw & 0x80) === 0 ? 1 : 0;
        const [dx, dy] = readTriplet(raw & 0x7f, glyphR);
        x += dx;
        y += dy;
        xs[p] = x;
        ys[p] = y;
      }
      const instrLen = glyphR.u255();
      const instr = instrR.bytes(instrLen);
      let xMin: number;
      let yMin: number;
      let xMax: number;
      let yMax: number;
      if (hasBbox(gi)) {
        xMin = bboxR.i16();
        yMin = bboxR.i16();
        xMax = bboxR.i16();
        yMax = bboxR.i16();
      } else if (total === 0) {
        xMin = yMin = xMax = yMax = 0;
      } else {
        xMin = xMax = xs[0] as number;
        yMin = yMax = ys[0] as number;
        for (let p = 1; p < total; p++) {
          const px = xs[p] as number;
          const py = ys[p] as number;
          if (px < xMin) xMin = px;
          if (px > xMax) xMax = px;
          if (py < yMin) yMin = py;
          if (py > yMax) yMax = py;
        }
      }
      xMins[gi] = xMin;
      w.i16(nContours);
      w.i16(xMin);
      w.i16(yMin);
      w.i16(xMax);
      w.i16(yMax);
      for (let c = 0; c < nContours; c++) w.u16(ends[c] as number);
      w.u16(instrLen);
      w.bytes(instr);
      writeSimpleGlyphBody(w, xs, ys, onCurve, overlapOf(gi));
    } else {
      if (nContours !== -1) fail(`glyf transform: bad contour count ${nContours}`);
      if (!hasBbox(gi)) fail('glyf transform: composite glyph without bbox');
      const xMin = bboxR.i16();
      const yMin = bboxR.i16();
      const xMax = bboxR.i16();
      const yMax = bboxR.i16();
      xMins[gi] = xMin;
      const start = compR.pos;
      let haveInstructions = false;
      for (;;) {
        const flags = compR.u16();
        compR.u16(); // glyphIndex
        let n = (flags & 0x0001) !== 0 ? 4 : 2;
        if (flags & 0x0008) n += 2;
        else if (flags & 0x0040) n += 4;
        else if (flags & 0x0080) n += 8;
        compR.bytes(n);
        if (flags & 0x0100) haveInstructions = true;
        if ((flags & 0x0020) === 0) break;
      }
      const components = compR.buf.subarray(start, compR.pos);
      w.i16(-1);
      w.i16(xMin);
      w.i16(yMin);
      w.i16(xMax);
      w.i16(yMax);
      w.bytes(components);
      if (haveInstructions) {
        const instrLen = glyphR.u255();
        w.u16(instrLen);
        w.bytes(instrR.bytes(instrLen));
      }
    }
    w.pad4();
  }
  offsets[numGlyphs] = w.length;
  const glyf = w.result();
  // short loca가 담지 못하면 long으로 승격하고 head.indexToLocFormat도 맞춘다
  const fmt: 0 | 1 = indexFormat === 0 && glyf.length <= 0x1fffe ? 0 : 1;
  const loca = new Uint8Array((numGlyphs + 1) * (fmt === 0 ? 2 : 4));
  const ldv = new DataView(loca.buffer);
  for (let i = 0; i <= numGlyphs; i++) {
    if (fmt === 0) ldv.setUint16(i * 2, (offsets[i] as number) >> 1);
    else ldv.setUint32(i * 4, offsets[i] as number);
  }
  return { glyf, loca, indexFormat: fmt, numGlyphs, xMins };
}

/** 변환되지 않은 glyf/loca에서 글리프별 xMin을 읽는다 (hmtx만 변환된 경우). */
function readXMins(glyf: Uint8Array, loca: Uint8Array, indexFormat: number, numGlyphs: number): Int16Array {
  const gdv = new DataView(glyf.buffer, glyf.byteOffset, glyf.byteLength);
  const ldv = new DataView(loca.buffer, loca.byteOffset, loca.byteLength);
  const out = new Int16Array(numGlyphs);
  if (loca.byteLength < (numGlyphs + 1) * (indexFormat === 0 ? 2 : 4)) fail('loca is shorter than numGlyphs + 1 entries');
  for (let i = 0; i < numGlyphs; i++) {
    const a = indexFormat === 0 ? ldv.getUint16(i * 2) * 2 : ldv.getUint32(i * 4);
    const b = indexFormat === 0 ? ldv.getUint16(i * 2 + 2) * 2 : ldv.getUint32(i * 4 + 4);
    if (b - a >= 10) {
      if (a + 4 > glyf.byteLength) fail('loca offset points past the end of glyf');
      out[i] = gdv.getInt16(a + 2);
    }
  }
  return out;
}

function reconstructHmtx(data: Uint8Array, numGlyphs: number, numHMetrics: number, xMins: Int16Array): Uint8Array {
  const r = new Reader(data);
  const flags = r.u8();
  if (numHMetrics > numGlyphs) fail('hmtx transform: numberOfHMetrics > numGlyphs');
  const aw = new Uint16Array(numHMetrics);
  for (let i = 0; i < numHMetrics; i++) aw[i] = r.u16();
  const lsb = new Int16Array(numGlyphs);
  if ((flags & 1) === 0) for (let i = 0; i < numHMetrics; i++) lsb[i] = r.i16();
  else for (let i = 0; i < numHMetrics; i++) lsb[i] = xMins[i] as number;
  if ((flags & 2) === 0) for (let i = numHMetrics; i < numGlyphs; i++) lsb[i] = r.i16();
  else for (let i = numHMetrics; i < numGlyphs; i++) lsb[i] = xMins[i] as number;
  const out = new Uint8Array(numHMetrics * 4 + (numGlyphs - numHMetrics) * 2);
  const dv = new DataView(out.buffer);
  for (let i = 0; i < numHMetrics; i++) {
    dv.setUint16(i * 4, aw[i] as number);
    dv.setInt16(i * 4 + 2, lsb[i] as number);
  }
  for (let i = numHMetrics; i < numGlyphs; i++) dv.setInt16(numHMetrics * 4 + (i - numHMetrics) * 2, lsb[i] as number);
  return out;
}

// ---------------------------------------------------------------------------
// WOFF2 컨테이너
// ---------------------------------------------------------------------------

interface DirEntry {
  tag: string;
  transformed: boolean;
  origLength: number;
  transformLength: number;
}

let nodeBrotli: BrotliDecoder | null = null;

/** 기본 Brotli 해제기: Node `node:zlib`. 브라우저에서는 `decodeBrotli`를 주입해야 한다. */
export async function defaultBrotliDecoder(): Promise<BrotliDecoder> {
  if (nodeBrotli) return nodeBrotli;
  const proc = (globalThis as { process?: { versions?: { node?: string } } }).process;
  if (!proc?.versions?.node) {
    throw new Error(
      "behavon-jspdfex/woff2: no Brotli decoder in this runtime. Pass installWoff2({ decodeBrotli }) with a decoder such as brotli-dec-wasm's decompress()",
    );
  }
  const spec = 'node:zlib';
  const zlib = (await import(/* @vite-ignore */ spec)) as { brotliDecompressSync(b: Uint8Array): Uint8Array & { buffer: ArrayBufferLike; byteOffset: number; length: number } };
  nodeBrotli = (data) => {
    const b = zlib.brotliDecompressSync(data);
    return new Uint8Array(b.buffer, b.byteOffset, b.length);
  };
  return nodeBrotli;
}

/** WOFF2 컨테이너를 표준 TrueType(sfnt) 바이트로 복원한다. */
export async function unpackWoff2(woff2: Uint8Array, options: Woff2UnpackOptions = {}): Promise<Uint8Array> {
  const r = new Reader(woff2);
  if (r.u32() !== 0x774f4632) fail('not a WOFF2 file (signature)');
  const flavor = r.u32();
  if (flavor === 0x74746366) fail('TrueType Collections (ttcf) are not supported');
  r.u32(); // length
  const numTables = r.u16();
  r.u16(); // reserved
  r.u32(); // totalSfntSize
  const totalCompressedSize = r.u32();
  r.u16();
  r.u16(); // major/minor version
  r.u32();
  r.u32();
  r.u32(); // meta offset/length/origLength
  r.u32();
  r.u32(); // priv offset/length

  const dir: DirEntry[] = [];
  for (let i = 0; i < numTables; i++) {
    const flags = r.u8();
    const idx = flags & 0x3f;
    const tag = idx === 63 ? String.fromCharCode(r.u8(), r.u8(), r.u8(), r.u8()) : (KNOWN_TAGS[idx] as string);
    const version = (flags >> 6) & 3;
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    const origLength = r.base128();
    const transformLength = transformed ? r.base128() : origLength;
    dir.push({ tag, transformed, origLength, transformLength });
  }
  const compressed = r.bytes(Math.min(totalCompressedSize, r.remaining));
  let expected = 0;
  for (const e of dir) expected += e.transformLength;
  const decode = options.decodeBrotli ?? (await defaultBrotliDecoder());
  const plain = await decode(compressed, expected);
  if (plain.length < expected) fail(`decompressed size ${plain.length} < expected ${expected}`);

  const raw = new Map<string, { entry: DirEntry; data: Uint8Array }>();
  let off = 0;
  for (const entry of dir) {
    raw.set(entry.tag, { entry, data: plain.subarray(off, off + entry.transformLength) });
    off += entry.transformLength;
  }

  const tables = new Map<string, Uint8Array>();
  for (const [tag, { entry, data }] of raw) {
    if (!entry.transformed) {
      if (data.length !== entry.origLength) fail(`table ${tag} length mismatch`);
      tables.set(tag, data);
    }
  }

  const glyfEntry = raw.get('glyf');
  const locaEntry = raw.get('loca');
  let xMins: Int16Array | null = null;
  let indexFormat: number | null = null;
  let numGlyphs = 0;
  const maxp = tables.get('maxp');
  if (maxp && maxp.length >= 6) numGlyphs = new DataView(maxp.buffer, maxp.byteOffset, maxp.byteLength).getUint16(4);

  if (glyfEntry?.entry.transformed) {
    if (!locaEntry?.entry.transformed) fail('glyf is transformed but loca is not');
    const g = reconstructGlyf(glyfEntry.data);
    tables.set('glyf', g.glyf);
    tables.set('loca', g.loca);
    xMins = g.xMins;
    indexFormat = g.indexFormat;
    numGlyphs = g.numGlyphs;
    const head = tables.get('head');
    if (head && head.length >= 54) {
      const copy = head.slice();
      new DataView(copy.buffer).setInt16(50, g.indexFormat);
      tables.set('head', copy);
    }
  } else if (locaEntry?.entry.transformed) {
    fail('loca is transformed but glyf is not');
  }

  const hmtxEntry = raw.get('hmtx');
  if (hmtxEntry?.entry.transformed) {
    const hhea = tables.get('hhea') ?? fail('hmtx transform needs hhea');
    if (hhea.length < 36) fail('hmtx transform: hhea too short');
    const numHMetrics = new DataView(hhea.buffer, hhea.byteOffset, hhea.byteLength).getUint16(34);
    if (!xMins) {
      const glyf = tables.get('glyf') ?? fail('hmtx transform needs glyf');
      const loca = tables.get('loca') ?? fail('hmtx transform needs loca');
      const head = tables.get('head') ?? fail('hmtx transform needs head');
      indexFormat = new DataView(head.buffer, head.byteOffset, head.byteLength).getInt16(50);
      xMins = readXMins(glyf, loca, indexFormat, numGlyphs);
    }
    tables.set('hmtx', reconstructHmtx(hmtxEntry.data, numGlyphs, numHMetrics, xMins));
  }

  return assembleSfnt(flavor, tables);
}
