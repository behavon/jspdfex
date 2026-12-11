/**
 * 폰트 바이너리 검증과 무의존성 WOFF 1.0 → TrueType 언패커.
 * jsPDF TTFFont는 glyf/loca 기반 TrueType만 파싱하므로(CFF 'OTTO' 미지원) 입력을 여기서 걸러낸다.
 * WOFF 테이블은 zlib(RFC 1950)이며 브라우저/Node 내장 DecompressionStream('deflate')로 푼다.
 * .woff2(Brotli)는 온디맨드 서브패스 behavon-jspdfex/woff2로 위임한다 (DEVELOPMENT_PLAN.md 8절 결정 1):
 * `import 'behavon-jspdfex/woff2'`가 언패커를 등록하고, 등록이 없으면 동적 import를 한 번 시도한다.
 * 가변 폰트(fvar) 인스턴싱도 같은 방식으로 behavon-jspdfex/variable-font 애드온에 위임한다.
 */

export type FontFormat = 'ttf' | 'woff' | 'woff2' | 'otf-cff' | 'unknown';

const TAG = (b: Uint8Array, o: number) => String.fromCharCode(b[o] as number, b[o + 1] as number, b[o + 2] as number, b[o + 3] as number);

export function detectFontFormat(bytes: Uint8Array): FontFormat {
  if (bytes.length < 12) return 'unknown';
  if (bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) return 'ttf';
  const tag = TAG(bytes, 0);
  if (tag === 'true') return 'ttf';
  if (tag === 'wOFF') return 'woff';
  if (tag === 'wOF2') return 'woff2';
  if (tag === 'OTTO') return 'otf-cff';
  return 'unknown';
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('behavon-jspdfex: DecompressionStream is not available; cannot unpack .woff in this runtime');
  }
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  try {
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (e) {
    throw new Error(`behavon-jspdfex: corrupt zlib data in a .woff table (${e instanceof Error ? e.message : String(e)})`);
  }
}

/** WOFF 1.0 컨테이너를 표준 sfnt(TrueType) 바이트로 복원한다. */
export async function unpackWoff(woff: Uint8Array): Promise<Uint8Array> {
  if (detectFontFormat(woff) !== 'woff') throw new Error('behavon-jspdfex: not a WOFF 1.0 file');
  if (woff.length < 44) throw new Error(`behavon-jspdfex: WOFF file is truncated (${woff.length} bytes, header needs 44)`);
  const dv = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  const flavor = dv.getUint32(4);
  const numTables = dv.getUint16(12);
  if (woff.length < 44 + numTables * 20) throw new Error(`behavon-jspdfex: WOFF file is truncated (${woff.length} bytes, directory of ${numTables} tables needs ${44 + numTables * 20})`);
  const tables: Array<{ tag: number; checksum: number; data: Uint8Array }> = [];
  for (let i = 0; i < numTables; i++) {
    const o = 44 + i * 20;
    const tag = dv.getUint32(o);
    const offset = dv.getUint32(o + 4);
    const compLength = dv.getUint32(o + 8);
    const origLength = dv.getUint32(o + 12);
    const checksum = dv.getUint32(o + 16);
    if (offset + compLength > woff.length) throw new Error(`behavon-jspdfex: WOFF table ${TAG(woff, o)} lies outside the file (${offset}+${compLength} > ${woff.length})`);
    const raw = woff.subarray(offset, offset + compLength);
    const data = compLength < origLength ? await inflate(raw) : raw;
    if (data.length !== origLength) throw new Error(`behavon-jspdfex: WOFF table ${TAG(woff, o)} length mismatch (${data.length} != ${origLength})`);
    tables.push({ tag, checksum, data });
  }
  // sfnt 헤더 12 + 디렉터리 16×n, 테이블은 4바이트 정렬
  let entrySelector = 0;
  while (1 << (entrySelector + 1) <= numTables) entrySelector++;
  const searchRange = (1 << entrySelector) * 16;
  const rangeShift = numTables * 16 - searchRange;
  const pad4 = (n: number) => (n + 3) & ~3;
  let total = 12 + 16 * numTables;
  for (const t of tables) total += pad4(t.data.length);
  const out = new Uint8Array(total);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, flavor);
  odv.setUint16(4, numTables);
  odv.setUint16(6, searchRange);
  odv.setUint16(8, entrySelector);
  odv.setUint16(10, rangeShift);
  let offset = 12 + 16 * numTables;
  tables.forEach((t, i) => {
    const d = 12 + i * 16;
    odv.setUint32(d, t.tag);
    odv.setUint32(d + 4, t.checksum);
    odv.setUint32(d + 8, offset);
    odv.setUint32(d + 12, t.data.length);
    out.set(t.data, offset);
    offset += pad4(t.data.length);
  });
  return out;
}

/** 입력 바이트를 jsPDF가 받는 TrueType으로 정규화한다. */
export async function toTrueType(bytes: Uint8Array): Promise<Uint8Array> {
  switch (detectFontFormat(bytes)) {
    case 'ttf':
      return bytes;
    case 'woff':
      return unpackWoff(bytes);
    case 'woff2':
      return unpackWoff2ViaAddon(bytes);
    case 'otf-cff':
      throw new Error('behavon-jspdfex: CFF-based OpenType (OTTO) is not supported by jsPDF; use a TrueType (glyf) font');
    default:
      throw new Error('behavon-jspdfex: unknown font format (expected TrueType or WOFF 1.0)');
  }
}

// ---------------------------------------------------------------------------
// 애드온 레지스트리 (behavon-jspdfex/woff2 · behavon-jspdfex/variable-font)
// ---------------------------------------------------------------------------

export type Woff2Unpacker = (woff2: Uint8Array) => Promise<Uint8Array>;
/** 가변 폰트 바이트와 축 좌표(예: { wght: 700 })를 받아 정적 TrueType을 돌려준다 */
export type VariableInstancer = (ttf: Uint8Array, location: Record<string, number>) => Uint8Array | Promise<Uint8Array>;

let woff2Unpacker: Woff2Unpacker | null = null;
let variableInstancer: VariableInstancer | null = null;

/** `import 'behavon-jspdfex/woff2'`가 호출한다. 직접 다른 언패커를 꽂을 수도 있다. */
export function registerWoff2Unpacker(fn: Woff2Unpacker | null): void {
  woff2Unpacker = fn;
}

/** `import 'behavon-jspdfex/variable-font'`가 호출한다. */
export function registerVariableInstancer(fn: VariableInstancer | null): void {
  variableInstancer = fn;
}

async function loadAddon(spec: string): Promise<void> {
  try {
    // 변수 지정자: 번들러가 코어 번들에 애드온을 끌어오지 않게 한다 (초기 번들 0KB). 등록은 애드온 모듈의 부작용.
    await import(/* @vite-ignore */ spec);
  } catch {
    // 아래에서 등록 여부로 판정한다
  }
}

async function unpackWoff2ViaAddon(bytes: Uint8Array): Promise<Uint8Array> {
  if (!woff2Unpacker) await loadAddon('behavon-jspdfex/woff2');
  if (!woff2Unpacker) {
    throw new Error("behavon-jspdfex: .woff2 needs the on-demand unpacker: add `import 'behavon-jspdfex/woff2'` (browser: installWoff2({ decodeBrotli })) before rendering, or use a .woff/.ttf URL");
  }
  try {
    return await woff2Unpacker(bytes);
  } catch (e) {
    throw new Error(`behavon-jspdfex: .woff2 unpack failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** 가변 폰트를 요청 좌표의 정적 폰트로 인스턴싱한다. 애드온이 없으면 오류. */
export async function instanceViaAddon(ttf: Uint8Array, location: Record<string, number>): Promise<Uint8Array> {
  if (!variableInstancer) await loadAddon('behavon-jspdfex/variable-font');
  if (!variableInstancer) {
    throw new Error("behavon-jspdfex: variable font weights need the on-demand instancer: add `import 'behavon-jspdfex/variable-font'` before rendering, or provide static per-weight files");
  }
  return variableInstancer(ttf, location);
}

/** sfnt 테이블 디렉터리에 태그가 있는지 */
export function hasSfntTable(ttf: Uint8Array, tag: string): boolean {
  if (ttf.length < 12) return false;
  const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const n = dv.getUint16(4);
  for (let i = 0; i < n && 12 + i * 16 + 4 <= ttf.length; i++) if (TAG(ttf, 12 + i * 16) === tag) return true;
  return false;
}

/** 표준 스타일 키 → wght 좌표 (가변 폰트 자동 인스턴싱용) */
export const WEIGHT_OF_STYLE: Readonly<Record<string, number>> = { light: 300, normal: 400, medium: 500, semibold: 600, bold: 700 };

/** behavon-jspdfex 스타일 키(normal/bold/semibolditalic …)를 가변 축 좌표로 바꾼다. */
export function locationForStyle(style: string): Record<string, number> {
  const italic = style.endsWith('italic');
  const weight = italic ? style.slice(0, -'italic'.length) || 'normal' : style;
  const loc: Record<string, number> = { wght: WEIGHT_OF_STYLE[weight] ?? 400 };
  if (italic) loc['ital'] = 1;
  return loc;
}

/** TrueType 가변 폰트(fvar 테이블 보유)인지 */
export function isVariableFont(ttf: Uint8Array): boolean {
  return detectFontFormat(ttf) === 'ttf' && hasSfntTable(ttf, 'fvar');
}

/** Raw Binary String: jsPDF VFS가 `\x00\x01\x00\x00` 서명을 보고 atob을 생략한다. */
export function bytesToBinaryString(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 8192)));
  return s;
}

/**
 * 글꼴이 가진 유니코드 구간 [시작, 끝]. jsPDF와 같이 첫 (3,1) 또는 (0,*) format 4 cmap을 쓰고(jspdf.es.js:23219, :23441-23455),
 * 구간 안의 코드는 모두 codeMap에 오른다(:23273-23286). 그래서 fontSupports(src/core/session.ts)와 같은 판정이 된다.
 * 유니코드 cmap이 없으면 null.
 */
export function unicodeRanges(ttf: Uint8Array): Array<[number, number]> | null {
  const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  let cmap = -1;
  for (let i = 0; i < dv.getUint16(4); i++) {
    const rec = 12 + i * 16;
    if (dv.getUint32(rec) === 0x636d6170) cmap = dv.getUint32(rec + 8); // 'cmap'
  }
  if (cmap < 0) return null;
  for (let i = 0; i < dv.getUint16(cmap + 2); i++) {
    const rec = cmap + 4 + i * 8;
    const platform = dv.getUint16(rec);
    const sub = cmap + dv.getUint32(rec + 4);
    if (dv.getUint16(sub) !== 4 || !((platform === 3 && dv.getInt16(rec + 2) === 1) || platform === 0)) continue;
    const segs = dv.getUint16(sub + 6) / 2;
    const ranges: Array<[number, number]> = [];
    for (let k = 0; k < segs; k++) ranges.push([dv.getUint16(sub + 16 + segs * 2 + k * 2), dv.getUint16(sub + 14 + k * 2)]);
    return ranges;
  }
  return null;
}
/** 글꼴 바이트 → unicodeRanges 결과. 웹 폰트 관리자가 렌더 사이에 같은 바이트 객체를 다시 쓴다 */
const rangesByFont = new WeakMap<Uint8Array, Array<[number, number]> | null>();

/** unicodeRanges를 글꼴 바이트마다 한 번만 계산한다 */
export function cachedUnicodeRanges(ttf: Uint8Array): Array<[number, number]> | null {
  let r = rangesByFont.get(ttf);
  if (r === undefined) {
    r = unicodeRanges(ttf);
    rangesByFont.set(ttf, r);
  }
  return r;
}

/** 글꼴이 코드 포인트를 가지는지 (유니코드 cmap이 없으면 표준 폰트처럼 Latin-1만: session.ts fontSupports와 같다) */
export function fontCoversCodePoint(ttf: Uint8Array, cp: number): boolean {
  const ranges = cachedUnicodeRanges(ttf);
  if (ranges === null) return cp < 0x100;
  return ranges.some(([lo, hi]) => cp >= lo && cp <= hi);
}

