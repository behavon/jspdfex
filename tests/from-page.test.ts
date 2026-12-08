/**
 * webFonts: 'from-page' — document.styleSheets @font-face 자동 추출 (Node: DOM 스텁 + fetch 스텁, 네트워크 없음)
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Document, Page, Text, renderPdfToBytes, fontManager, resolveWebFonts,
  parseUnicodeRange, parseFontFaceSrc, styleKeyOf, scanPageFontFaces, fromPageConfig, collectCodePoints,
  type DocumentLike, type StyleSheetLike, type CssRuleLike,
} from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';
import { latin1 } from './helpers';

const fx = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

function fontFace(decl: Record<string, string>): CssRuleLike {
  return { type: 5, cssText: '@font-face { … }', style: { getPropertyValue: (n) => decl[n] ?? '' } };
}
function sheet(href: string | null, rules: CssRuleLike[]): StyleSheetLike {
  return { href, cssRules: rules };
}
function blockedSheet(href: string): StyleSheetLike {
  return {
    href,
    get cssRules(): ArrayLike<CssRuleLike> {
      throw new DOMException('Failed to read the cssRules property', 'SecurityError');
    },
  };
}

const PAGE: DocumentLike = {
  baseURI: 'https://app.example.com/report/',
  styleSheets: [
    sheet('https://app.example.com/assets/fonts.css', [
      fontFace({ 'font-family': '"Sub"', 'font-weight': '400', src: "url(sub-latin.woff2) format('woff2'), url(sub-latin.woff) format('woff')", 'unicode-range': 'U+0000-00FF, U+0131' }),
      fontFace({ 'font-family': 'Sub', 'font-weight': 'normal', src: 'url("../fonts/sub-hangul.woff2") format("woff2")', 'unicode-range': 'U+AC00-D7A3' }),
      fontFace({ 'font-family': 'Sub', 'font-weight': '400', src: 'url(sub-greek.woff2)', 'unicode-range': 'U+0370-03FF' }),
      fontFace({ 'font-family': 'Sub', 'font-weight': '700', 'font-style': 'normal', src: 'url(sub-bold.ttf) format("truetype")' }),
      fontFace({ 'font-family': 'Fancy', 'font-weight': '400', src: 'url(fancy.otf) format("opentype"), url(fancy.eot)' }),
      { type: 1, cssText: 'body { color: red }' },
    ]),
    blockedSheet('https://fonts.example-cdn.com/other.css'),
    sheet(null, [fontFace({ 'font-family': 'Var', 'font-weight': '100 900', src: 'url(/fonts/var.ttf) format("truetype-variations")' })]),
  ],
};

const SERVED: Record<string, string> = {
  // .woff가 .woff2보다 우선 선택된다. 서빙 바이트는 woff2(바이트 서명으로 판별하므로 확장자와 달라도 복원된다)
  'https://app.example.com/assets/sub-latin.woff': 'pretendard-latin.woff2',
  'https://app.example.com/assets/sub-latin.woff2': 'pretendard-latin.woff2',
  'https://app.example.com/fonts/sub-hangul.woff2': 'pretendard-hangul.woff2',
  'https://app.example.com/assets/sub-greek.woff2': 'pretendard-sub-null.woff2',
  'https://app.example.com/assets/sub-bold.ttf': 'pretendard-sub.ttf',
  'https://app.example.com/fonts/var.ttf': 'pretendard-var-sub.ttf',
};

const realFetch = globalThis.fetch;
const realDocument = (globalThis as { document?: unknown }).document;
afterEach(() => {
  globalThis.fetch = realFetch;
  if (realDocument === undefined) delete (globalThis as { document?: unknown }).document;
  else (globalThis as { document?: unknown }).document = realDocument;
  fontManager.dispose();
});

describe('파서', () => {
  it('parseUnicodeRange', () => {
    expect(parseUnicodeRange('U+0-7F, U+AC00-D7A3, U+4??, u+20A9')).toEqual([[0, 0x7f], [0xac00, 0xd7a3], [0x400, 0x4ff], [0x20a9, 0x20a9]]);
  });
  it('parseFontFaceSrc — local() 제외, format 소문자', () => {
    expect(parseFontFaceSrc("local('Sub'), url(a.woff2) format('WOFF2'), url(\"b.ttf\")")).toEqual([
      { url: 'a.woff2', format: 'woff2' },
      { url: 'b.ttf', format: null },
    ]);
  });
  it('styleKeyOf', () => {
    expect(styleKeyOf('400', 'normal')).toBe('normal');
    expect(styleKeyOf('bold', 'italic')).toBe('bolditalic');
    expect(styleKeyOf('600', 'normal')).toBe('semibold');
    expect(styleKeyOf('500', 'oblique 10deg')).toBe('mediumitalic');
    expect(styleKeyOf('300', 'normal')).toBe('light');
    expect(styleKeyOf('100 900', 'normal')).toBe('variable');
  });
});

describe('scanPageFontFaces / fromPageConfig', () => {
  it('TrueType 계열만 고르고(.woff > .woff2), 상대 URL을 시트 기준으로 풀고, CORS 차단 시트를 기록한다', () => {
    const scan = scanPageFontFaces(PAGE);
    expect(scan.blockedSheets).toEqual(['https://fonts.example-cdn.com/other.css']);
    expect(scan.skippedFamilies).toEqual(['Fancy']);
    expect(scan.faces.map((f) => [f.family, f.style, f.url, f.format])).toEqual([
      ['Sub', 'normal', 'https://app.example.com/assets/sub-latin.woff', 'woff'],
      ['Sub', 'normal', 'https://app.example.com/fonts/sub-hangul.woff2', 'woff2'],
      ['Sub', 'normal', 'https://app.example.com/assets/sub-greek.woff2', 'woff2'],
      ['Sub', 'bold', 'https://app.example.com/assets/sub-bold.ttf', 'truetype'],
      ['Var', 'variable', 'https://app.example.com/fonts/var.ttf', 'truetype'],
    ]);
    expect(scan.faces[0]!.unicodeRange).toEqual([[0, 0xff], [0x131, 0x131]]);
  });

  it('문서 코드포인트와 교집합인 청크만 고르고 두 번째 청크는 chunksOf 보조 패밀리가 된다', () => {
    const tree = Document({ children: [Page({ children: [Text({ children: ['한글 Report'] })] })] });
    const cps = collectCodePoints(tree);
    expect(cps.has('한'.codePointAt(0)!)).toBe(true);
    expect(cps.has(0x41)).toBe(true); // ASCII 항상 포함
    const cfg = fromPageConfig(tree, scanPageFontFaces(PAGE))!;
    expect(Object.keys(cfg.families)).toEqual(['Sub', 'Sub#u1', 'Var']);
    expect(cfg.families['Sub']).toEqual({ normal: 'https://app.example.com/assets/sub-latin.woff', bold: 'https://app.example.com/assets/sub-bold.ttf' });
    expect(cfg.families['Sub#u1']).toEqual({ normal: 'https://app.example.com/fonts/sub-hangul.woff2' });
    expect(cfg.families['Var']).toBe('https://app.example.com/fonts/var.ttf'); // 가변 = 단일 소스
    expect(cfg.chunksOf).toEqual({ 'Sub#u1': 'Sub' });
  });

  it('그리스 문자만 있는 문서는 그리스 청크만 고른다', () => {
    const tree = Document({ children: [Page({ children: [Text({ children: ['αβγ'] })] })] });
    const cfg = fromPageConfig(tree, scanPageFontFaces(PAGE))!;
    expect(cfg.families['Sub']).toEqual({ normal: 'https://app.example.com/assets/sub-latin.woff', bold: 'https://app.example.com/assets/sub-bold.ttf' });
    expect(cfg.families['Sub#u1']).toEqual({ normal: 'https://app.example.com/assets/sub-greek.woff2' });
  });

  it('쓸 수 있는 @font-face가 없으면 null', () => {
    const only = { styleSheets: [sheet(null, [fontFace({ 'font-family': 'Fancy', src: 'url(f.otf) format("opentype")' })])] };
    expect(fromPageConfig(Document({ children: [Page({ children: [Text({ children: ['x'] })] })] }), scanPageFontFaces(only))).toBeNull();
  });

  it("DOM이 없으면 'from-page'는 명확한 오류", () => {
    delete (globalThis as { document?: unknown }).document;
    expect(() => resolveWebFonts('from-page', Document({ children: [Page({ children: [] })] }))).toThrow(/needs a DOM/);
  });
});

describe("렌더 — webFonts: 'from-page'", () => {
  it('교집합 청크(라틴 .woff→실제 woff2 바이트, 한글 .woff2)만 fetch하고 두 폰트를 임베드한다', async () => {
    const fetched: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      fetched.push(url);
      const file = SERVED[url];
      if (!file) return new Response(null, { status: 404 });
      return new Response(fx(file) as BodyInit, { status: 200 });
    }) as typeof fetch;
    (globalThis as { document?: unknown }).document = PAGE;

    const tree = Document({ children: [Page({ p: 40, children: [Text({ size: 18, children: ['한글 폰트 Report 2026'] })] })] });
    const bytes = await renderPdfToBytes(tree, { webFonts: 'from-page', paper: { unit: 'pt', format: 'a4', compress: false } });
    expect(fetched.sort()).toEqual(['https://app.example.com/assets/sub-latin.woff', 'https://app.example.com/fonts/sub-hangul.woff2']);
    expect(fontManager.loadedKeys.sort()).toEqual(['Sub#u1::normal', 'Sub::normal']);
    const s = latin1(bytes);
    expect((s.match(/\/FontFile2/g) ?? []).length).toBe(2);
    expect(s).toContain('/BaseFont /Sub');
    expect(s).toMatch(/\/BaseFont \/Sub#23u1/); // 한글은 cmap Run Splitter가 청크 패밀리로 넘겼다 ('#'은 PDF 이름에서 #23)
    expect(s).not.toContain('Helvetica');
  });
});
