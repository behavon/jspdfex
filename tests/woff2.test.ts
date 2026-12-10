/**
 * behavon-jspdfex/woff2 — WOFF2 → TrueType 복원기 (픽스처: tests/fixtures/pretendard-sub*.woff2, fontTools 4.69로 생성한 114 글리프 서브셋)
 *  - glyf/loca 변환(기본), glyf+hmtx 변환, 무변환 3종을 원본 TTF와 글리프 단위로 비교한다
 *  - 코어 toTrueType이 .woff2를 보면 애드온을 동적 로드해 복원하고, 그 바이트로 jsPDF 렌더가 된다
 */
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Document, Page, Text, renderPdfToBytes, toTrueType, detectFontFormat, isVariableFont, hasSfntTable } from 'behavon-jspdfex';
import { unpackWoff2, installWoff2 } from 'behavon-jspdfex/woff2';
import { latin1 } from './helpers';
import { inBrowser } from './isolated';

const fx = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const TTF = fx('pretendard-sub.ttf');

interface Tables {
  tags: string[];
  get(tag: string): Uint8Array;
}
function tables(ttf: Uint8Array): Tables {
  const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const n = dv.getUint16(4);
  const map = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const d = 12 + i * 16;
    const tag = String.fromCharCode(ttf[d]!, ttf[d + 1]!, ttf[d + 2]!, ttf[d + 3]!);
    map.set(tag, ttf.subarray(dv.getUint32(d + 8), dv.getUint32(d + 8) + dv.getUint32(d + 12)));
  }
  return { tags: [...map.keys()].sort(), get: (t) => map.get(t)! };
}

interface Glyph {
  contours: number;
  bbox: [number, number, number, number];
  ends: number[];
  points: Array<[number, number, boolean]>;
  composite: Uint8Array | null;
}
/** 표준 glyf 파서(테스트 전용): 좌표·플래그를 절대값으로 푼다 */
function glyphs(t: Tables): Glyph[] {
  const head = t.get('head');
  const long = new DataView(head.buffer, head.byteOffset, head.byteLength).getInt16(50) === 1;
  const maxp = t.get('maxp');
  const n = new DataView(maxp.buffer, maxp.byteOffset, maxp.byteLength).getUint16(4);
  const loca = t.get('loca');
  const ldv = new DataView(loca.buffer, loca.byteOffset, loca.byteLength);
  const glyf = t.get('glyf');
  const gdv = new DataView(glyf.buffer, glyf.byteOffset, glyf.byteLength);
  const out: Glyph[] = [];
  for (let i = 0; i < n; i++) {
    const a = long ? ldv.getUint32(i * 4) : ldv.getUint16(i * 2) * 2;
    const b = long ? ldv.getUint32(i * 4 + 4) : ldv.getUint16(i * 2 + 2) * 2;
    if (b === a) {
      out.push({ contours: 0, bbox: [0, 0, 0, 0], ends: [], points: [], composite: null });
      continue;
    }
    const nc = gdv.getInt16(a);
    const bbox: [number, number, number, number] = [gdv.getInt16(a + 2), gdv.getInt16(a + 4), gdv.getInt16(a + 6), gdv.getInt16(a + 8)];
    if (nc < 0) {
      // 컴포넌트 레코드를 걷어 정확한 길이를 구한다 (뒤 패딩은 포맷마다 2/4바이트로 달라 비교에서 뺀다)
      let p = a + 10;
      for (;;) {
        const f = gdv.getUint16(p);
        p += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 0x40 ? 4 : f & 0x80 ? 8 : 0);
        if (!(f & 0x20)) break;
      }
      out.push({ contours: nc, bbox, ends: [], points: [], composite: glyf.subarray(a + 10, p) });
      continue;
    }
    let p = a + 10;
    const ends: number[] = [];
    for (let c = 0; c < nc; c++, p += 2) ends.push(gdv.getUint16(p));
    const np = nc === 0 ? 0 : ends[nc - 1]! + 1;
    const il = gdv.getUint16(p);
    p += 2 + il;
    const flags: number[] = [];
    while (flags.length < np) {
      const f = glyf[p++]!;
      flags.push(f);
      if (f & 8) {
        let r = glyf[p++]!;
        while (r-- > 0) flags.push(f);
      }
    }
    const xs: number[] = [];
    let v = 0;
    for (const f of flags) {
      if (f & 2) {
        const d = glyf[p++]!;
        v += f & 16 ? d : -d;
      } else if (!(f & 16)) {
        v += gdv.getInt16(p);
        p += 2;
      }
      xs.push(v);
    }
    const ys: number[] = [];
    v = 0;
    for (const f of flags) {
      if (f & 4) {
        const d = glyf[p++]!;
        v += f & 32 ? d : -d;
      } else if (!(f & 32)) {
        v += gdv.getInt16(p);
        p += 2;
      }
      ys.push(v);
    }
    out.push({ contours: nc, bbox, ends, points: flags.map((f, k) => [xs[k]!, ys[k]!, (f & 1) !== 0]), composite: null });
  }
  return out;
}

const brotli = (b: Uint8Array) => new Uint8Array(brotliDecompressSync(b));

describe('unpackWoff2', () => {
  const orig = tables(TTF);
  const origGlyphs = glyphs(orig);

  it.each(['pretendard-sub.woff2', 'pretendard-sub-hmtx.woff2', 'pretendard-sub-null.woff2'])('%s → 원본 TTF와 글리프·메트릭 동일', async (name) => {
    const ttf = await unpackWoff2(fx(name), { decodeBrotli: brotli });
    expect(detectFontFormat(ttf)).toBe('ttf');
    const t = tables(ttf);
    expect(t.tags).toEqual(orig.tags);
    // 변환되지 않는 테이블은 바이트 동일, hmtx는 변환 여부와 관계없이 복원 결과가 동일해야 한다
    for (const tag of ['cmap', 'hhea', 'maxp', 'name', 'OS/2', 'post', 'hmtx']) expect(Buffer.from(t.get(tag)).equals(Buffer.from(orig.get(tag))), tag).toBe(true);
    // head: checkSumAdjustment(8..12)와 flags 비트 11(fontTools WOFF2 writer가 "lossless transformed" 표시로 켠다)만 다를 수 있다
    const h1 = Buffer.from(t.get('head'));
    const h2 = Buffer.from(orig.get('head'));
    expect(h1.subarray(0, 8).equals(h2.subarray(0, 8))).toBe(true);
    expect(h1.subarray(12, 16).equals(h2.subarray(12, 16))).toBe(true);
    expect(h1.readUInt16BE(16) & ~0x800).toBe(h2.readUInt16BE(16) & ~0x800);
    expect(h1.subarray(18).equals(h2.subarray(18))).toBe(true);
    const g = glyphs(t);
    expect(g.length).toBe(origGlyphs.length);
    expect(g.length).toBe(114);
    g.forEach((gl, i) => {
      const o = origGlyphs[i]!;
      expect(gl.contours, `glyph ${i} contours`).toBe(o.contours);
      expect(gl.bbox, `glyph ${i} bbox`).toEqual(o.bbox);
      expect(gl.ends, `glyph ${i} ends`).toEqual(o.ends);
      expect(gl.points, `glyph ${i} points`).toEqual(o.points);
      if (o.composite) expect(Buffer.from(gl.composite!).equals(Buffer.from(o.composite)), `glyph ${i} composite`).toBe(true);
    });
    expect(origGlyphs.some((x) => x.contours < 0)).toBe(true); // 픽스처에 컴포지트가 있다
  });

  it('head.checkSumAdjustment가 전체 합 0xB1B0AFBA를 만족한다', async () => {
    const ttf = await unpackWoff2(fx('pretendard-sub.woff2'), { decodeBrotli: brotli });
    const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
    let sum = 0;
    for (let i = 0; i + 4 <= ttf.length; i += 4) sum = (sum + dv.getUint32(i)) >>> 0;
    expect(sum).toBe(0xb1b0afba);
  });

  it.skipIf(inBrowser)('Node 기본 Brotli(node:zlib)로도 복원된다', async () => {
    const ttf = await unpackWoff2(fx('pretendard-sub-hmtx.woff2'));
    expect(glyphs(tables(ttf)).length).toBe(114);
  });

  it.runIf(inBrowser)('브라우저: decodeBrotli를 주입하지 않으면 주입하라는 오류로 거부한다 (docs/ko/27)', async () => {
    await expect(unpackWoff2(fx('pretendard-sub-hmtx.woff2'))).rejects.toThrow(/no Brotli decoder in this runtime\. Pass installWoff2\(\{ decodeBrotli \}\)/);
  });

  it('서명이 아니거나 ttcf면 명확한 오류', async () => {
    await expect(unpackWoff2(TTF)).rejects.toThrow(/signature/);
    const ttc = fx('pretendard-sub.woff2').slice();
    ttc.set([0x74, 0x74, 0x63, 0x66], 4);
    await expect(unpackWoff2(ttc)).rejects.toThrow(/ttcf/);
  });

  it('isVariableFont / hasSfntTable', () => {
    expect(isVariableFont(TTF)).toBe(false);
    expect(isVariableFont(fx('pretendard-var-sub.ttf'))).toBe(true);
    expect(hasSfntTable(TTF, 'glyf')).toBe(true);
    expect(hasSfntTable(TTF, 'fvar')).toBe(false);
  });
});

describe('코어 toTrueType ↔ 애드온 연결', () => {
  it('import 된 애드온이 등록되어 .woff2를 복원한다', async () => {
    installWoff2({ decodeBrotli: brotli });
    const ttf = await toTrueType(fx('pretendard-sub.woff2'));
    expect(detectFontFormat(ttf)).toBe('ttf');
  });

  it('.woff2 바이트를 WebFontConfig로 넘기면 jsPDF가 그 폰트로 한글을 그린다', async () => {
    const bytes = await renderPdfToBytes(
      Document({ children: [Page({ p: 40, children: [Text({ size: 20, children: ['한글 폰트 테스트 Report 2026'] })] })] }),
      { webFonts: { families: { Sub: fx('pretendard-sub-hmtx.woff2') } } },
    );
    const s = latin1(bytes);
    expect(s).toContain('/FontFile2');
    expect(s).toMatch(/\/BaseFont \/Sub/);
    expect(s).toContain('/Subtype /CIDFontType2');
  });
});
