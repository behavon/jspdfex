/**
 * behavon-jspdfex/variable-font — fvar/gvar 정적 인스턴서
 * 픽스처: tests/fixtures/pretendard-var-sub.ttf (PretendardVariable 115 글리프 서브셋, wght 45~930, 컴포지트 7개, IUP 필요 튜플 60개)
 * 참조값: tests/fixtures/pretendard-var-ref.json — fontTools 4.69 varLib.instancer가 wght 300/400/600/700에서 낸 advance·lsb·bbox
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Document, Page, Text, renderPdfToBytes, isVariableFont, detectFontFormat, hasSfntTable } from 'behavon-jspdfex';
import { instanceVariableFont, readVariationAxes, normalizeLocation, locationForStyle } from 'behavon-jspdfex/variable-font';
import { latin1 } from './helpers';

const fx = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const VAR = fx('pretendard-var-sub.ttf');
type Ref = Record<string, Record<string, { aw: number; lsb: number; bbox: [number, number, number, number] | null; gid: number }>>;
const REF = JSON.parse(readFileSync(new URL('./fixtures/pretendard-var-ref.json', import.meta.url), 'utf8')) as Ref;

interface Parsed {
  numGlyphs: number;
  aw(gid: number): number;
  lsb(gid: number): number;
  bbox(gid: number): [number, number, number, number] | null;
  cmap: Map<number, number>;
}
function parse(ttf: Uint8Array): Parsed {
  const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const n = dv.getUint16(4);
  const t = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const d = 12 + i * 16;
    t.set(String.fromCharCode(ttf[d]!, ttf[d + 1]!, ttf[d + 2]!, ttf[d + 3]!), ttf.subarray(dv.getUint32(d + 8), dv.getUint32(d + 8) + dv.getUint32(d + 12)));
  }
  const view = (tag: string) => {
    const b = t.get(tag)!;
    return new DataView(b.buffer, b.byteOffset, b.byteLength);
  };
  const numGlyphs = view('maxp').getUint16(4);
  const nh = view('hhea').getUint16(34);
  const hm = view('hmtx');
  const long = view('head').getInt16(50) === 1;
  const lo = view('loca');
  const gl = view('glyf');
  // cmap format 4 (BMP) + format 12
  const cm = view('cmap');
  const cmap = new Map<number, number>();
  const nt = cm.getUint16(2);
  for (let i = 0; i < nt; i++) {
    const off = cm.getUint32(4 + i * 8 + 4);
    const fmt = cm.getUint16(off);
    if (fmt === 4) {
      const segX2 = cm.getUint16(off + 6);
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cm.getUint16(off + 14 + s * 2);
        const start = cm.getUint16(off + 16 + segX2 + s * 2);
        const delta = cm.getInt16(off + 16 + segX2 * 2 + s * 2);
        const roBase = off + 16 + segX2 * 3 + s * 2;
        const ro = cm.getUint16(roBase);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number;
          if (ro === 0) g = (c + delta) & 0xffff;
          else {
            const gi = roBase + ro + (c - start) * 2;
            g = cm.getUint16(gi);
            if (g !== 0) g = (g + delta) & 0xffff;
          }
          if (g !== 0 && !cmap.has(c)) cmap.set(c, g);
        }
      }
    } else if (fmt === 12) {
      const groups = cm.getUint32(off + 12);
      for (let gi = 0; gi < groups; gi++) {
        const s = cm.getUint32(off + 16 + gi * 12);
        const e = cm.getUint32(off + 20 + gi * 12);
        const g0 = cm.getUint32(off + 24 + gi * 12);
        for (let c = s; c <= e; c++) if (!cmap.has(c)) cmap.set(c, g0 + (c - s));
      }
    }
  }
  return {
    numGlyphs,
    aw: (gid) => hm.getUint16(Math.min(gid, nh - 1) * 4),
    lsb: (gid) => (gid < nh ? hm.getInt16(gid * 4 + 2) : hm.getInt16(nh * 4 + (gid - nh) * 2)),
    bbox(gid) {
      const a = long ? lo.getUint32(gid * 4) : lo.getUint16(gid * 2) * 2;
      const b = long ? lo.getUint32(gid * 4 + 4) : lo.getUint16(gid * 2 + 2) * 2;
      if (b <= a) return null;
      return [gl.getInt16(a + 2), gl.getInt16(a + 4), gl.getInt16(a + 6), gl.getInt16(a + 8)];
    },
    cmap,
  };
}

describe('instanceVariableFont', () => {
  it('fvar 축과 정규화', () => {
    const axes = readVariationAxes(VAR);
    expect(axes).toEqual([{ tag: 'wght', min: 45, def: 400, max: 930 }]);
    expect(normalizeLocation(axes, { wght: 400 })).toEqual([0]);
    expect(normalizeLocation(axes, { wght: 930 })).toEqual([1]);
    expect(normalizeLocation(axes, { wght: 45 })).toEqual([-1]);
    // (700-400)/(930-400) = 0.56603… → F2Dot14 반올림
    expect(normalizeLocation(axes, { wght: 700 })[0]).toBeCloseTo(Math.round((300 / 530) * 16384) / 16384, 10);
    expect(normalizeLocation(axes, { wght: 2000 })).toEqual([1]); // clamp
    expect(locationForStyle('bold')).toEqual({ wght: 700 });
    expect(locationForStyle('semibolditalic')).toEqual({ wght: 600, ital: 1 });
  });

  it.each(['300', '400', '600', '700'])('wght %s — fontTools instancer와 advance·lsb·bbox 동일', (w) => {
    const out = instanceVariableFont(VAR, { wght: Number(w) });
    expect(detectFontFormat(out)).toBe('ttf');
    expect(hasSfntTable(out, 'fvar')).toBe(false);
    expect(hasSfntTable(out, 'gvar')).toBe(false);
    expect(hasSfntTable(out, 'STAT')).toBe(false);
    const p = parse(out);
    const ref = REF[w]!;
    const cps = Object.keys(ref);
    expect(cps.length).toBeGreaterThan(100);
    const mismatches: string[] = [];
    for (const cp of cps) {
      const r = ref[cp]!;
      const gid = p.cmap.get(Number(cp));
      if (gid === undefined) {
        mismatches.push(`U+${Number(cp).toString(16)} missing in cmap`);
        continue;
      }
      expect(gid).toBe(r.gid);
      const got = { aw: p.aw(gid), lsb: p.lsb(gid), bbox: p.bbox(gid) };
      if (got.aw !== r.aw || got.lsb !== r.lsb || JSON.stringify(got.bbox) !== JSON.stringify(r.bbox)) {
        mismatches.push(`U+${Number(cp).toString(16)} gid ${gid}: got ${JSON.stringify(got)} ref ${JSON.stringify(r)}`);
      }
    }
    expect(mismatches, mismatches.slice(0, 8).join('\n')).toEqual([]);
  });

  it('OS/2 usWeightClass가 요청 wght로 바뀐다', () => {
    const out = instanceVariableFont(VAR, { wght: 700 });
    const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
    const n = dv.getUint16(4);
    const weights: number[] = [];
    for (let i = 0; i < n; i++) {
      const d = 12 + i * 16;
      if (String.fromCharCode(out[d]!, out[d + 1]!, out[d + 2]!, out[d + 3]!) === 'OS/2') weights.push(dv.getUint16(dv.getUint32(d + 8) + 4));
    }
    expect(weights).toEqual([700]);
  });

  it('fvar가 없는 정적 폰트는 그대로 돌려준다', () => {
    const ttf = fx('pretendard-sub.ttf');
    expect(instanceVariableFont(ttf, { wght: 700 })).toBe(ttf);
  });
});

describe('WebFontManager 가변 폰트 자동 인스턴싱', () => {
  it('단일 가변 소스에서 normal/bold를 쓰면 bold가 인스턴싱되어 두 폰트가 임베드된다', async () => {
    expect(isVariableFont(VAR)).toBe(true);
    const bytes = await renderPdfToBytes(
      Document({
        children: [
          Page({ p: 40, children: [Text({ size: 18, children: ['가변 폰트 Regular 400'] }), Text({ size: 18, bold: true, children: ['가변 폰트 Bold 700'] })] }),
        ],
      }),
      { webFonts: { families: { Var: VAR } }, paper: { unit: 'pt', format: 'a4', compress: false } },
    );
    const s = latin1(bytes);
    expect((s.match(/\/FontFile2/g) ?? []).length).toBe(2);
    expect((s.match(/\/BaseFont \/Var/g) ?? []).length).toBe(4); // Type0 + CIDFontType2 × 2 스타일
    expect(s).not.toContain('fvar');
  });
});
