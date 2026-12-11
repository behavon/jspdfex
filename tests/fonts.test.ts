/**
 * 폰트 검증기 · WOFF 1.0 언패커 · WebFontManager (네트워크 없이: 합성 WOFF + 로컬 TTF)
 */
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  Document, Page, Text, Col, renderPdfToBytes, measurePdf,
  detectFontFormat, unpackWoff, toTrueType, bytesToBinaryString,
  WebFontManager, scanFontUsage, needsNonLatinFont, resolveWebFonts, presetKo,
} from 'behavon-jspdfex';
import { latin1 } from './helpers';
import { inBrowser } from './isolated';

/** 한글 글리프가 든 저장소 안 TTF (examples/assets/fonts, OFL). 저장소 밖 경로를 읽으면 다른 PC·CI에서 이 테스트들이 건너뛰어진다 */
const KO_TTF = new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url);
const KO_BOLD = new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Bold.ttf', import.meta.url);

/** 합성 sfnt: 두 테이블(head 54B, glyf 7B)로 4바이트 정렬과 압축 분기를 모두 검사 */
function syntheticTtf(): Uint8Array {
  const tables = [
    { tag: 'head', data: Uint8Array.from({ length: 54 }, (_, i) => i) },
    { tag: 'glyf', data: Uint8Array.from({ length: 7 }, (_, i) => 200 + i) },
  ];
  const dirLen = 12 + 16 * tables.length;
  let total = dirLen;
  for (const t of tables) total += (t.data.length + 3) & ~3;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x00010000);
  dv.setUint16(4, tables.length);
  dv.setUint16(6, 32);
  dv.setUint16(8, 1);
  dv.setUint16(10, 0);
  let off = dirLen;
  tables.forEach((t, i) => {
    const d = 12 + i * 16;
    for (let k = 0; k < 4; k++) out[d + k] = t.tag.charCodeAt(k);
    dv.setUint32(d + 4, 0x11111111 * (i + 1));
    dv.setUint32(d + 8, off);
    dv.setUint32(d + 12, t.data.length);
    out.set(t.data, off);
    off += (t.data.length + 3) & ~3;
  });
  return out;
}

/** 위 sfnt를 WOFF 1.0으로 포장 (head는 deflate 압축, glyf는 압축이 더 커서 원본 저장) */
function wrapWoff(ttf: Uint8Array): Uint8Array {
  const dv = new DataView(ttf.buffer);
  const n = dv.getUint16(4);
  const entries: Array<{ tag: number; checksum: number; orig: Uint8Array; stored: Uint8Array }> = [];
  for (let i = 0; i < n; i++) {
    const d = 12 + i * 16;
    const orig = ttf.subarray(dv.getUint32(d + 8), dv.getUint32(d + 8) + dv.getUint32(d + 12));
    const comp = new Uint8Array(deflateSync(orig));
    entries.push({ tag: dv.getUint32(d), checksum: dv.getUint32(d + 4), orig, stored: comp.length < orig.length ? comp : orig });
  }
  let total = 44 + 20 * n;
  for (const e of entries) total += (e.stored.length + 3) & ~3;
  const out = new Uint8Array(total);
  const odv = new DataView(out.buffer);
  out.set([0x77, 0x4f, 0x46, 0x46], 0); // wOFF
  odv.setUint32(4, 0x00010000);
  odv.setUint32(8, total);
  odv.setUint16(12, n);
  odv.setUint32(16, ttf.length);
  let off = 44 + 20 * n;
  entries.forEach((e, i) => {
    const d = 44 + i * 20;
    odv.setUint32(d, e.tag);
    odv.setUint32(d + 4, off);
    odv.setUint32(d + 8, e.stored.length);
    odv.setUint32(d + 12, e.orig.length);
    odv.setUint32(d + 16, e.checksum);
    out.set(e.stored, off);
    off += (e.stored.length + 3) & ~3;
  });
  return out;
}

describe('font-validator', () => {
  it('매직 바이트로 형식을 판별한다', () => {
    expect(detectFontFormat(syntheticTtf())).toBe('ttf');
    expect(detectFontFormat(wrapWoff(syntheticTtf()))).toBe('woff');
    expect(detectFontFormat(new TextEncoder().encode('wOF2........'))).toBe('woff2');
    expect(detectFontFormat(new TextEncoder().encode('OTTO........'))).toBe('otf-cff');
    expect(detectFontFormat(new Uint8Array(3))).toBe('unknown');
  });

  it('WOFF 1.0 → TTF 라운드트립이 바이트 단위로 같다', async () => {
    const ttf = syntheticTtf();
    const woff = wrapWoff(ttf);
    expect(woff.length).not.toBe(ttf.length);
    const back = await unpackWoff(woff);
    expect(Array.from(back)).toEqual(Array.from(ttf));
    expect(Array.from(await toTrueType(woff))).toEqual(Array.from(ttf));
  });

  it('woff2 · OTTO · 알 수 없는 형식은 이유를 밝히며 거부한다', async () => {
    await expect(toTrueType(new TextEncoder().encode('wOF2........'))).rejects.toThrow(/woff2/);
    await expect(toTrueType(new TextEncoder().encode('OTTO........'))).rejects.toThrow(/CFF/);
    await expect(toTrueType(new Uint8Array(20))).rejects.toThrow(/unknown font format/);
  });

  it('bytesToBinaryString은 latin1 1:1 매핑이며 TTF 서명으로 시작한다', () => {
    const s = bytesToBinaryString(syntheticTtf());
    expect(s.startsWith('\x00\x01\x00\x00')).toBe(true);
    expect(s.length).toBe(syntheticTtf().length);
  });
});

describe('폰트 스캔 · 프리셋 결정', () => {
  it('Latin만 있으면 프리셋 없음, 한글이 있으면 자동 프리셋', () => {
    const latin = Document({}, Page({}, Text('Hello')));
    const ko = Document({}, Page({}, Text('안녕')));
    expect(needsNonLatinFont(latin)).toBe(false);
    expect(needsNonLatinFont(ko)).toBe(true);
    expect(resolveWebFonts(undefined, latin)).toEqual({ config: null, presetApplied: false });
    expect(resolveWebFonts(undefined, ko)).toEqual({ config: presetKo, presetApplied: true });
    expect(resolveWebFonts(false, ko).config).toBeNull();
    if (!inBrowser) expect(() => resolveWebFonts('from-page', ko)).toThrow(/needs a DOM/); // Node에는 document가 없다 (브라우저는 tests/from-page.test.ts가 실제 DOM으로 본다)
  });

  it('scanFontUsage는 쓰인 (패밀리, 스타일)만 모은다', () => {
    const tree = Document({}, Page({}, Text({ bold: true }, 'a'), Text({ semibold: true, font: 'Other' }, 'b'), Text('c'), Col({ hidden: true }, Text({ italic: true }, 'd'))));
    const usage = [...scanFontUsage(tree, 'Pretendard').values()];
    expect(usage).toContainEqual({ family: 'Pretendard', style: 'bold' });
    expect(usage).toContainEqual({ family: 'Other', style: 'semibold' });
    expect(usage).toContainEqual({ family: 'Pretendard', style: 'normal' });
    // "만": 쓰이지 않은 조합은 없다. hidden 노드는 이 스캔 전에 필터가 걷어 내므로(session.ts 0단계) 받은 트리는 그대로 센다
    const keys = usage.map((u) => `${u.family}::${u.style}`).sort();
    expect(keys).toEqual(['Other::semibold', 'Pretendard::bold', 'Pretendard::italic', 'Pretendard::normal']);
  });
});

describe('WebFontManager (바이트 소스, 네트워크 없음)', () => {
  it('없는 스타일은 가까운 웨이트로 폴백하고 같은 바이트는 한 번만 변환한다', async () => {
    const mgr = new WebFontManager();
    const ttf = syntheticTtf();
    const fonts = await mgr.load({ families: { Syn: { normal: ttf, bold: wrapWoff(ttf) } } }, [
      { family: 'Syn', style: 'normal' },
      { family: 'Syn', style: 'semibold' },
      { family: 'Syn', style: 'bold' },
      { family: 'Missing', style: 'normal' },
    ]);
    const keys = fonts.map((f) => `${f.family}::${f.style}`).sort();
    expect(keys).toEqual(['Syn::bold', 'Syn::normal']);
    expect(fonts.find((f) => f.style === 'bold')?.bytes.length).toBe(ttf.length);
    mgr.dispose();
  });

  /**
   * 같은 패밀리 이름에 다른 바이트를 주면 그 바이트를 써야 한다.
   * 결함(2026-12-10, 브라우저 테스트에서 발견): 로드 캐시와 측정 인스턴스가 family::style만 키로 써서
   * (web-font-manager.ts load·getMeasureDoc) 앞 렌더가 같은 이름으로 불러 둔 글꼴을 뒤 렌더가 그대로 썼다.
   */
  it('같은 패밀리 이름에 다른 바이트를 주면 새 바이트로 로드·측정·렌더한다', async () => {
    const mgr = new WebFontManager();
    const a = syntheticTtf();
    const b = syntheticTtf();
    expect((await mgr.load({ families: { Syn: a } }, [{ family: 'Syn', style: 'normal' }]))[0]!.bytes).toBe(a);
    expect((await mgr.load({ families: { Syn: b } }, [{ family: 'Syn', style: 'normal' }]))[0]!.bytes).toBe(b);
    expect((await mgr.load({ families: { Syn: a } }, [{ family: 'Syn', style: 'normal' }]))[0]!.bytes).toBe(a);
    mgr.dispose();

    const narrow = new Uint8Array(readFileSync(new URL('./fixtures/pretendard-sub.ttf', import.meta.url)));
    const wide = widenAdvances(narrow);
    // 10px 글자 6자: 원래 폭이면 한 줄(상자 안), 폭이 두 배면 두 줄로 꺾여 높이 18px 상자를 넘친다
    const tree = Document({}, Page({ p: 20 }, Col({ w: 90, h: 18 }, Text({ size: 10 }, '한라산차고서'))));
    const codes = async (ttf: Uint8Array) => {
      const cfg = { webFonts: { families: { Narrow: ttf } } } as const;
      const measured = (await measurePdf(tree, { ...cfg, onOverflow: () => {} })).diagnostics.map((d) => d.code);
      const rendered: string[] = [];
      await renderPdfToBytes(tree, { ...cfg, onOverflow: (d) => { rendered.push(...d.map((x) => x.code)); } });
      return { measured, rendered };
    };
    expect(await codes(narrow)).toEqual({ measured: [], rendered: [] });
    expect(await codes(wide)).toEqual({ measured: ['BOX_VERTICAL_OVERFLOW'], rendered: ['BOX_VERTICAL_OVERFLOW'] });
    expect(await codes(narrow)).toEqual({ measured: [], rendered: [] });
  });
});

describe('회귀(REV-004): 측정 인스턴스에 앞 호출의 글꼴이 남지 않는다', () => {
  it('앞 호출이 로드한 패밀리를 지금 호출(webFonts:false)이 참조해도 measurePdf와 렌더가 같은 글꼴로 잰다', async () => {
    const ko = new Uint8Array(readFileSync(new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url)));
    const tree = Document({}, Page({ p: 0 }, Col({ w: 300, h: 40 }, Text({ font: 'Ko', size: 20 }, 'WWWW mmmm '.repeat(60)))));
    const heights = (d: { measuredSize: number }[]) => d.map((x) => Math.round(x.measuredSize));
    const warn = console.warn;
    console.warn = () => {};
    try {
      const withKo = await measurePdf(tree, { webFonts: { families: { Ko: ko } }, onOverflow: () => {} });
      const measured = await measurePdf(tree, { webFonts: false, onOverflow: () => {} });
      const rendered: number[] = [];
      await renderPdfToBytes(tree, { webFonts: false, onOverflow: (d) => rendered.push(...heights(d)) });
      expect(heights(measured.diagnostics)).toEqual(rendered);
      // 대조: Ko로 잰 높이와는 다르다 (같으면 이 검사가 아무것도 보지 못한다)
      expect(heights(withKo.diagnostics)).not.toEqual(rendered);
    } finally {
      console.warn = warn;
    }
  });
});

/** TrueType 사본에서 hmtx의 모든 advanceWidth를 두 배로 만든다 (체크섬은 고치지 않는다: jsPDF가 보지 않는다) */
function widenAdvances(ttf: Uint8Array): Uint8Array {
  const out = Uint8Array.from(ttf);
  const dv = new DataView(out.buffer);
  const table = (tag: string) => {
    for (let i = 0; i < dv.getUint16(4); i++) {
      const rec = 12 + i * 16;
      if (String.fromCharCode(out[rec]!, out[rec + 1]!, out[rec + 2]!, out[rec + 3]!) === tag) return dv.getUint32(rec + 8);
    }
    throw new Error(`no ${tag}`);
  };
  const metrics = dv.getUint16(table('hhea') + 34);
  const hmtx = table('hmtx');
  for (let g = 0; g < metrics; g++) dv.setUint16(hmtx + g * 4, Math.min(0xffff, dv.getUint16(hmtx + g * 4) * 2));
  return out;
}

describe('WebFontManager + jsPDF (저장소 안 나눔명조 TTF)', () => {
  const regular = () => new Uint8Array(readFileSync(KO_TTF));
  const semibold = () => new Uint8Array(readFileSync(KO_BOLD));

  it('한글 Text가 /FontFile2 임베딩으로 출력되고 폭이 0보다 크다', async () => {
    const tree = Document({}, Page({ p: 0 }, Text({ size: 20 }, '안녕하세요 behavon-jspdfex'), Text({ semibold: true }, '세미볼드')));
    const bytes = await renderPdfToBytes(tree, {
      webFonts: { families: { NanumMyeongjo: { normal: regular(), semibold: semibold() } } },
      theme: undefined,
    });
    const text = latin1(bytes);
    expect(text).toContain('/FontFile2');
    expect(text).toMatch(/\/BaseFont \/NanumMyeongjo/);
    // 두 웨이트가 모두 임베딩된다
    expect((text.match(/\/FontFile2/g) ?? []).length).toBe(2);
  });

  it('measurePdf는 측정 전용 인스턴스를 재사용해 두 번째 호출이 빠르다', async () => {
    const cfg = { webFonts: { families: { NanumMyeongjo: regular() } } };
    const tree = Document({}, Page({ p: 0 }, Col({ h: 10 }, Text({ size: 30, w: 300 }, '긴 한글 문장이 여러 줄로 감싸져 높이를 넘깁니다 긴 한글 문장이 여러 줄로 감싸져 높이를 넘깁니다'))));
    const first = await measurePdf(tree, { ...cfg, onOverflow: () => {} });
    const t0 = performance.now();
    const second = await measurePdf(tree, { ...cfg, onOverflow: () => {} });
    const ms = performance.now() - t0;
    expect(second.diagnostics).toEqual(first.diagnostics);
    expect(first.diagnostics[0]?.measuredSize).toBeGreaterThan(10);
    expect(ms).toBeLessThan(200);
  });
});
