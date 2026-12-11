/**
 * 폰트 준비가 트리 밖에서 만들어지는 노드와 Text 자식이 아닌 글자를 보는지 (BUG-025·026)
 *  - BUG-025: 한글이 표·폼·ProgressBar·벡터 SVG·Flow 빌더에만 있어도 webFonts 생략 시 한글 프리셋을 고른다
 *  - BUG-026: 생성 노드에만 있는 패밀리·굵기와, Latin 기본 글꼴 + 한글 폴백이 필요한 글자의 폴백 글꼴을 로드한다
 */
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import {
  Document, Page, Flow, Text, Table, TextField, SelectField, ProgressBar, Svg,
  renderPdfToBytes, measurePdf, disposeFontCache, fontManager, presetKo, PRESET_KO_FAMILY, type PdfNode,
} from 'behavon-jspdfex';

// URL은 글자 그대로 쓴다: Vite(브라우저 테스트)는 템플릿 문자열의 new URL(…, import.meta.url)을 다른 것으로 바꾼다
const font = (url: URL) => new Uint8Array(readFileSync(url));
const KO = font(new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url));
const KO_BOLD = font(new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Bold.ttf', import.meta.url));
const LATIN = font(new URL('../examples/assets/fonts/liberation-serif/LiberationSerif-Regular.ttf', import.meta.url));
const LATIN_BOLD = font(new URL('../examples/assets/fonts/liberation-serif/LiberationSerif-Bold.ttf', import.meta.url));

const realFetch = globalThis.fetch;
afterEach(async () => {
  globalThis.fetch = realFetch;
  disposeFontCache();
  // 브라우저: 가짜 프리셋 글꼴이 Cache API에 남아 다른 테스트 파일이 받지 않게 지운다
  if (typeof caches !== 'undefined') await caches.delete(presetKo.cacheStorageName as string);
});

/** 프리셋 글꼴을 로드했는지 (브라우저는 Cache API에서 꺼내 fetch를 부르지 않을 수 있어 로드 결과로 본다) */
const presetLoaded = () => fontManager.loadedKeys.some((k) => k.startsWith(`${PRESET_KO_FAMILY}::`));

/** 프리셋 CDN 요청을 한글 TTF로 돌려주고 요청 URL을 모은다 */
function stubPresetFetch(): string[] {
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return new Response(KO as BodyInit, { status: 200 });
  }) as typeof fetch;
  return urls;
}

/** doc.text 호출마다 (글자, 글꼴, 스타일)을 모은다 */
function captureText() {
  const calls: Array<{ text: string; font: string; style: string }> = [];
  const factory = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: false });
    const orig = doc.text.bind(doc);
    (doc as unknown as { text: unknown }).text = (text: string | string[], x: number, y: number, opts: Record<string, unknown>) => {
      const f = doc.getFont();
      calls.push({ text: Array.isArray(text) ? text.join('') : text, font: f.fontName, style: f.fontStyle });
      return orig(text, x, y, opts);
    };
    return doc;
  };
  return { calls, factory };
}

const page = (...kids: PdfNode[]) => Document({}, Page({ p: 20 }, ...kids));
const koSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><text x="0" y="15">한글</text></svg>';

describe('BUG-025: 한글이 Text 자식 문자열 밖에만 있어도 자동 프리셋을 고른다', () => {
  const cases: Array<[string, PdfNode]> = [
    ['표 data', page(Table({ data: [{ a: '가나' }], columns: [{ header: 'A', field: 'a' }] }))],
    ['표 header', page(Table({ data: [{ a: 'x' }], columns: [{ header: '이름', field: 'a' }] }))],
    ['표 group', page(Table({ data: [{ a: 'x' }], columns: [{ header: 'A', field: 'a', group: '묶음' }] }))],
    ['표 cell 함수', page(Table({ data: [{ a: 'x' }], columns: [{ header: 'A', cell: () => Text('셀') }] }))],
    ['표 footer 함수', page(Table({ data: [{ a: 'x' }], columns: [{ header: 'A', field: 'a', footer: () => '합계' }] }))],
    ['TextField value', page(TextField({ name: 'a', h: 40, value: '홍길동' }))],
    ['TextField placeholder', page(TextField({ name: 'a', h: 40, placeholder: '이름' }))],
    ['SelectField options', page(SelectField({ name: 's', h: 40, options: ['사과', 'b'] }))],
    ['ProgressBar 라벨', page(ProgressBar({ h: 20, showLabels: true, segments: [{ value: 1, color: '#000000', label: '완료' }] }))],
    ['벡터 SVG <text>', page(Svg({ src: koSvg, w: 100, h: 20, mode: 'vector' }))],
    ['Flow header 빌더', Document({}, Flow({ margin: 40, header: () => Text('머리말') }, Text('body')))],
    ['Flow watermark 빌더', Document({}, Flow({ margin: 40, watermark: () => Text('초안') }, Text('body')))],
  ];
  for (const [name, tree] of cases) {
    it(`${name}: webFonts 생략 → 프리셋 로드, 한글을 프리셋 글꼴로 그린다`, async () => {
      stubPresetFetch();
      const { calls, factory } = captureText();
      await renderPdfToBytes(tree, { paper: factory });
      expect(presetLoaded()).toBe(true);
      const ko = calls.filter((c) => /[가-힣]/.test(c.text));
      // 폼 값·SVG처럼 doc.text를 거치지 않는 것도 있으므로, 거친 것만 글꼴을 본다
      for (const c of ko) expect(c.font).toBe(PRESET_KO_FAMILY);
    });
  }

  it('webFonts:false면 한글이 표에만 있어도 아무것도 내려받지 않는다', async () => {
    const urls = stubPresetFetch();
    await renderPdfToBytes(page(Table({ data: [{ a: '가나' }], columns: [{ header: 'A', field: 'a' }] })), { webFonts: false });
    expect(urls).toEqual([]);
    expect(presetLoaded()).toBe(false);
  });

  it('measurePdf도 같은 판단을 한다', async () => {
    stubPresetFetch();
    await measurePdf(page(Table({ data: [{ a: '가나' }], columns: [{ header: 'A', field: 'a' }] })));
    expect(presetLoaded()).toBe(true);
  });

  it('표 cell 함수는 폰트 준비가 앞당겨져도 문서 한 번에 행마다 한 번만 불린다', async () => {
    stubPresetFetch();
    let calls = 0;
    await renderPdfToBytes(page(Table({ data: [{}, {}, {}], columns: [{ header: 'A', cell: () => (calls++, Text('셀')) }] })));
    expect(calls).toBe(3);
  });
});

describe('BUG-026: 생성 노드의 패밀리·굵기와 필요한 폴백 패밀리를 로드한다', () => {
  const families = { Lat: { normal: LATIN, bold: LATIN_BOLD }, Ko: { normal: KO, bold: KO_BOLD } };

  it('Latin 기본 글꼴의 한글 Text는 다른 Text 없이도 한글 폴백 패밀리로 그린다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(page(Text('Hello 안녕')), { paper: factory, webFonts: { families } });
    expect(calls.find((c) => c.text.includes('안녕'))?.font).toBe('Ko');
    expect(calls.find((c) => c.text.includes('Hello'))?.font).toBe('Lat');
  });

  it('한글 bold Text는 폴백 패밀리의 bold를 로드한다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(page(Text({ bold: true }, 'Bold 굵게')), { paper: factory, webFonts: { families } });
    expect(calls.find((c) => c.text.includes('굵게'))).toMatchObject({ font: 'Ko', style: 'bold' });
  });

  it('폼 value·options의 한글은 폴백 패밀리를 로드한다 (Latin 기본 글꼴)', async () => {
    await renderPdfToBytes(page(TextField({ name: 'n', h: 40, value: '홍길동' }), SelectField({ name: 's', h: 40, options: ['사과'] })), { webFonts: { families } });
    expect(fontManager.loadedKeys).toContain('Ko::normal');
  });

  it('표 cell·footer 함수와 Flow header 빌더에만 있는 패밀리·굵기를 로드한다', async () => {
    const { calls, factory } = captureText();
    const tree = Document(
      {},
      Flow(
        { margin: 40, header: (i) => Text({ font: 'Ko', bold: true }, `Head ${i.page}`) },
        Table({ data: [{ a: 1 }], columns: [{ header: 'A', cell: () => Text({ font: 'Ko' }, 'Cell'), footer: () => Text({ font: 'Lat', bold: true }, 'Foot') }] }),
      ),
    );
    await renderPdfToBytes(tree, { paper: factory, webFonts: { families } });
    expect(calls.find((c) => c.text === 'Cell')).toMatchObject({ font: 'Ko', style: 'normal' });
    expect(calls.find((c) => c.text === 'Foot')).toMatchObject({ font: 'Lat', style: 'bold' });
    expect(calls.find((c) => c.text.startsWith('Head'))).toMatchObject({ font: 'Ko', style: 'bold' });
  });

  it('첫 쪽 시험 호출에 없고 뒤 쪽 머리말에만 나오는 굵기도 레이아웃 뒤에 로드해 그린다', async () => {
    const { calls, factory } = captureText();
    // 쪽을 여럿 만들기 위해 높은 블록을 넣는다
    const tall = (s: string) => Text({ size: 400 }, s);
    await renderPdfToBytes(Document({}, Flow({ margin: 40, header: (i) => (i.page === 2 ? Text({ font: 'Ko', bold: true }, 'Second') : Text('First')) }, tall('A'), tall('B'), tall('C'))), { paper: factory, webFonts: { families } });
    expect(calls.find((c) => c.text === 'Second')).toMatchObject({ font: 'Ko', style: 'bold' });
  });

  it('쓰이지 않는 폴백 패밀리는 로드하지 않는다 (기본 글꼴에 글자가 있으면 멈춘다)', async () => {
    await renderPdfToBytes(page(Text('안녕')), { webFonts: { families: { Ko: { normal: KO }, Lat: { normal: LATIN } } } });
    expect(fontManager.loadedKeys).toEqual(['Ko::normal']);
  });
});
