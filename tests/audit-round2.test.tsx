/**
 * 2차 전수검사 회귀 (BUG-035~044, REV-008)
 */
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import {
  Document, Page, Flow, Col, Section, Text, Table, Column, TextField, Svg, TableOfContents,
  renderPdf, renderPdfToBytes, measurePdf, disposeFontCache, fromPageConfig, resolveWebFonts, layoutMath,
  type CssRuleLike, type StyleSheetLike, type DocumentLike, type PdfNode, type SvgAdapter,
} from 'behavon-jspdfex';
import { latin1, makeProbe, RAW } from './helpers';
import { inBrowser } from './isolated';

// URL은 글자 그대로 쓴다: Vite(브라우저 테스트)는 템플릿 문자열의 new URL(…, import.meta.url)을 다른 것으로 바꾼다
const font = (url: URL) => new Uint8Array(readFileSync(url));
const KO = font(new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url));
const LATIN = font(new URL('../examples/assets/fonts/liberation-serif/LiberationSerif-Regular.ttf', import.meta.url));

afterEach(() => disposeFontCache());

/** 압축하지 않은 PDF의 연산자 값 */
function ops(text: string, op: string): number[][] {
  const re = new RegExp(`(?:^|[\\s])((?:-?(?:\\d+\\.?\\d*|\\.\\d+)\\s+)+)${op}(?=\\s)`, 'g');
  const out: number[][] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out.push(m[1]!.trim().split(/\s+/).map(Number));
  return out;
}
const linkCount = (text: string) => (text.match(/\/Subtype \/Link/g) ?? []).length;

/** doc.text 호출마다 (글자, 글꼴, x)를 모은다 */
function captureText(unit: 'pt' | 'mm' = 'pt') {
  const calls: Array<{ text: string; font: string; x: number }> = [];
  const factory = () => {
    const doc = new jsPDF({ unit, format: 'a4', compress: false });
    const orig = doc.text.bind(doc);
    (doc as unknown as { text: unknown }).text = (text: string | string[], x: number, y: number, opts: Record<string, unknown>) => {
      calls.push({ text: Array.isArray(text) ? text.join('') : text, font: doc.getFont().fontName, x });
      return orig(text, x, y, opts);
    };
    return doc;
  };
  return { calls, factory };
}

describe('BUG-035: measurePdf는 용지 단위가 pt가 아니어도 renderPdf와 같은 쪽 수를 준다', () => {
  const long = Array.from({ length: 400 }, (_, i) => `Sentence number ${i} goes here.`).join(' ');
  const tree = () => (
    <Document>
      <Flow>
        <Text breakPolicy="split">{long}</Text>
      </Flow>
    </Document>
  );
  for (const unit of ['mm', 'in', 'px'] as const) {
    it(`unit '${unit}'`, async () => {
      const cfg = { paper: { format: 'a4', unit }, webFonts: false as const, onOverflow: () => {} };
      const m = await measurePdf(tree(), cfg);
      const r = await renderPdf(tree(), cfg);
      expect(m.pageCount).toBe(r.pageCount);
      expect(m.diagnostics).toEqual(r.diagnostics);
    });
  }
  it('mm 단위 jsPDF를 돌려주는 paper 함수', async () => {
    const cfg = { paper: () => new jsPDF({ unit: 'mm', format: 'a4' }), webFonts: false as const, onOverflow: () => {} };
    const m = await measurePdf(tree(), cfg);
    const r = await renderPdf(tree(), cfg);
    expect(m.pageCount).toBe(r.pageCount);
  });
});

describe('BUG-036: <Text link>는 링크 영역을 하나만 남긴다', () => {
  it('바깥 Text의 link: 노드 상자 하나', async () => {
    const text = latin1(await renderPdfToBytes(<Document><Page p={20}><Text link="https://a.test">one two three</Text></Page></Document>, RAW));
    expect(linkCount(text)).toBe(1);
  });
  it('스팬의 link: 그 스팬의 글자 조각에만 (바깥 노드에는 없다)', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={20}><Text>see <Text link="https://b.test">two words</Text> here</Text></Page></Document>,
        RAW,
      ),
    );
    // 같은 스타일의 연속 단어는 한 번에 찍히므로 조각 하나
    expect(linkCount(text)).toBe(1);
    expect(text).toContain('(https://b.test)');
  });
});

describe('BUG-037: 표 footerBg는 한 번만 칠한다', () => {
  it('불투명 빨강 footerBg: 빨강 채우기는 띠 하나', async () => {
    const rows = [{ a: 1, b: 2, c: 3 }];
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={20}>
          <Table data={rows} footerBg="#FF0000">
            <Column header="A" field="a" footer="Total" />
            <Column header="B" field="b" footer="2" />
            <Column header="C" field="c" footer="3" />
          </Table>
        </Page></Document>,
        RAW,
      ),
    );
    expect(ops(text, 'rg').filter((v) => v.length === 3 && v[0] === 1 && v[1] === 0 && v[2] === 0)).toHaveLength(1);
  });
});

describe('BUG-038: flagStyles.overflow를 바꿔도 전역 overflow 층은 진단이 있는 노드에만 그린다', () => {
  it('넘침이 없으면 빨간 테두리가 없다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={20}><Col w={200} h={50}><Text>ok</Text></Col></Page></Document>,
        { ...RAW, flags: ['overflow'], flagStyles: { overflow: { border: '1 solid #FF0000' } } },
      ),
    );
    expect(ops(text, 'RG').filter((v) => v[0] === 1 && v[1] === 0 && v[2] === 0)).toHaveLength(0);
  });
  it('넘친 노드에는 바꾼 스타일로 그린다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={20}><Col w={200} h={10}><Col h={40} /></Col></Page></Document>,
        { ...RAW, flags: ['overflow'], flagStyles: { overflow: { border: '1 solid #FF0000' } }, onOverflow: () => {} },
      ),
    );
    expect(ops(text, 'RG').filter((v) => v[0] === 1 && v[1] === 0 && v[2] === 0).length).toBeGreaterThan(0);
  });
});

describe('BUG-039: TableOfContents 제목은 글리프 폴백을 따른다', () => {
  it('Latin 패밀리가 먼저인 설정에서 한글 제목은 한글 글꼴로 그린다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(
      <Document>
        <Flow>
          <TableOfContents />
          <Section bookmark="Intro 소개"><Text>Body</Text></Section>
        </Flow>
      </Document>,
      { paper: factory, webFonts: { families: { Lat: LATIN, Ko: KO } } },
    );
    const intro = calls.filter((c) => c.text.includes('Intro'));
    const ko = calls.filter((c) => c.text.includes('소개'));
    expect(intro.length).toBeGreaterThan(0);
    expect(intro.every((c) => c.font === 'Lat')).toBe(true);
    expect(ko.length).toBeGreaterThan(0);
    expect(ko.every((c) => c.font === 'Ko')).toBe(true);
  });
});

describe("BUG-040: 'from-page'는 트리 밖에서 만들어지는 글자의 unicode-range 조각도 고른다", () => {
  const face = (decl: Record<string, string>): CssRuleLike => ({ type: 5, cssText: '@font-face { … }', style: { getPropertyValue: (n) => decl[n] ?? '' } });
  const sheet = (rules: CssRuleLike[]): StyleSheetLike => ({ href: null, cssRules: rules });
  const doc: DocumentLike = {
    baseURI: 'https://a.example/',
    styleSheets: [sheet([
      face({ 'font-family': 'Fam', src: 'url(lat.ttf)', 'unicode-range': 'U+0000-00FF' }),
      face({ 'font-family': 'Fam', src: 'url(ko.ttf)', 'unicode-range': 'U+AC00-D7A3' }),
    ])],
  };
  const tree = () => Document({}, Page({}, Text('x')));
  const urls = (cfg: unknown) => JSON.stringify(cfg);

  it('fromPageConfig: extraRoots의 한글이 한글 조각을 고른다', async () => {
    const { scanPageFontFaces } = await import('behavon-jspdfex');
    expect(urls(fromPageConfig(tree(), scanPageFontFaces(doc)))).not.toContain('ko.ttf');
    expect(urls(fromPageConfig(tree(), scanPageFontFaces(doc), [Text('합계')]))).toContain('ko.ttf');
  });

  it.skipIf(inBrowser)('resolveWebFonts가 extraRoots를 넘긴다', () => {
    const g = globalThis as { document?: unknown };
    const before = g.document;
    g.document = doc;
    try {
      expect(urls(resolveWebFonts('from-page', tree(), [Text('합계')]).config)).toContain('ko.ttf');
    } finally {
      g.document = before;
    }
  });
});

describe('BUG-041: 말줄임은 서로게이트 쌍을 가르지 않는다', () => {
  const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
  it('fitTextWithEllipsis', () => {
    // UTF-16 길이로 재는 측정기: 이모지 하나가 2, 홀수 폭이면 옛 구현은 쌍 가운데를 잘랐다
    for (let w = 3; w <= 9; w++) {
      const out = layoutMath.fitTextWithEllipsis((s) => s.length, '😀😀😀😀😀😀', w, '.');
      expect(out).not.toMatch(lone);
    }
  });
  it('Text maxLines + ellipsis: 줄 끝 단어 안에서 자를 때', async () => {
    // 첫 줄 끝 단어(이모지 묶음)가 말줄임 자리 때문에 잘리는 폭을 여럿 시험한다
    const { calls, factory } = captureText();
    for (let w = 40; w <= 160; w += 3) {
      await renderPdfToBytes(
        <Document><Page p={20}><Col w={w}><Text maxLines={1} ellipsis="...">{'ab 😀😀😀😀😀😀 cd ef gh ij kl'}</Text></Col></Page></Document>,
        { paper: factory, webFonts: false, onOverflow: () => {} },
      );
    }
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c.text).not.toMatch(lone);
  });
});

describe("BUG-042: 표 열 폭 '0fr'은 0이다 (Grid와 같다)", () => {
  it("'0fr' 열은 폭이 없고 '1fr' 열이 모두 갖는다", async () => {
    const probe = makeProbe();
    await renderPdfToBytes(
      <Document><Page p={0}>
        <Table data={[{ i: 0 }]} w={600}>
          <Column header="" w="0fr" px={0} cell={() => probe.box('zero')} />
          <Column header="" w="1fr" px={0} cell={() => probe.box('one')} />
        </Table>
      </Page></Document>,
      { ...RAW, onOverflow: () => {} },
    );
    expect(probe.rects.get('zero')!.w).toBeCloseTo(0, 5);
    expect(probe.rects.get('one')!.w).toBeCloseTo(600, 5);
  });
});

describe('BUG-043: TextField placeholder는 align을 따른다', () => {
  const at = async (align?: 'left' | 'center' | 'right') => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(
      <Document><Page p={0}><TextField name="f" w={600} h={30} placeholder="Hint" {...(align ? { align } : {})} /></Page></Document>,
      { paper: factory, webFonts: false },
    );
    return calls.find((c) => c.text === 'Hint')!.x;
  };
  it('left < center < right', async () => {
    const [l, c, r] = [await at(), await at('center'), await at('right')];
    expect(l).toBeLessThan(c);
    expect(c).toBeLessThan(r);
  });
});

describe('BUG-044: 벡터 SVG <text>는 fill-opacity·opacity를 따른다', () => {
  it('fill-opacity 0.3 → /ca 0.3', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><text x="0" y="15" fill-opacity="0.3">Hi</text></svg>';
    const text = latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={100} h={20} mode="vector" /></Page></Document>, { ...RAW, webFonts: false }));
    expect(text).toMatch(/\/ca 0\.3\b/);
  });
  it('opacity 0이면 그리지 않는다', async () => {
    const { calls, factory } = captureText();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><text x="0" y="15" opacity="0">Gone</text></svg>';
    await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={100} h={20} mode="vector" /></Page></Document>, { paper: factory, webFonts: false });
    expect(calls.some((c) => c.text.includes('Gone'))).toBe(false);
  });
});

describe('REV-008: hidden="placeholder" 아래의 Svg는 래스터화하지 않는다', () => {
  it('어댑터를 부르지 않는다', async () => {
    let n = 0;
    const adapter: SvgAdapter = {
      async rasterize() {
        n++;
        return new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
      },
      reset() {},
    };
    const raster = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><filter id="b"><feGaussianBlur stdDeviation="1"/></filter><rect width="10" height="10" filter="url(#b)"/></svg>';
    const tree: PdfNode = (
      <Document><Page p={0}><Col hidden="placeholder" h={40}><Svg src={raster} w={40} h={40} /></Col></Page></Document>
    );
    await renderPdfToBytes(tree, { ...RAW, svgAdapter: adapter });
    expect(n).toBe(0);
  });
});
