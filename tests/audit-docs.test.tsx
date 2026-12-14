/**
 * Docs-vs-code audit. Every expectation below comes from a sentence in docs/ko (docs/en agrees),
 * README.md or llms.txt — never from current output. Tests prefixed "회귀:" guard mismatches the audit found and fixed
 * (doc or code) so they do not come back.
 */
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as lib from 'behavon-jspdfex';
import * as woff2 from 'behavon-jspdfex/woff2';
import * as vf from 'behavon-jspdfex/variable-font';
import {
  Anchor, CheckBox, Col, Column, Custom, Document, Flow, Footnote, Grid, Image, MultiCol, Page, PageBreak, ProgressBar, Row, Section,
  SelectField, Sparkline, Svg, Table, TableOfContents, Text, TextField, ZBox, t,
  FLAG_PRESETS, LayoutOverflowError, cleanTheme, compactTheme, createTheme, downloadPdf, measurePdf, renderPdf, renderPdfToBlob,
  renderPdfToBytes, reportTheme, type PdfNode,
} from 'behavon-jspdfex';
import { RAW, makeProbe } from './helpers';
import { inBrowser } from './isolated';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const quiet = { ...RAW, onOverflow: () => {} };
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8');

// ---------------------------------------------------------------------------
// 1. Documented exports exist
// ---------------------------------------------------------------------------
describe('documented exports exist', () => {
  // docs/ko 01–42 + README.md + llms.txt: every symbol imported from 'behavon-jspdfex' in a doc snippet
  const MAIN = [
    'Document', 'Page', 'Flow', 'PageBreak', 'Section', 'TableOfContents', 'Col', 'Row', 'Grid', 'ZBox', 'Anchor', 'MultiCol',
    'Text', 'Footnote', 't', 'Table', 'Column', 'Sparkline', 'ProgressBar', 'Image', 'Svg', 'Custom', 'TextField', 'CheckBox', 'SelectField',
    'renderPdf', 'renderPdfToBlob', 'renderPdfToBytes', 'downloadPdf', 'measurePdf',
    'createTheme', 'cleanTheme', 'reportTheme', 'compactTheme', 'LayoutOverflowError', 'disposeFontCache', 'isPdfNode', 'walkNodes',
    'FLAG_PRESETS', 'presetKo', 'Fragment', 'captureChartsSequentially',
  ];
  it.each(MAIN)("'behavon-jspdfex' exports %s", (name) => {
    expect((lib as Record<string, unknown>)[name], name).toBeDefined();
  });

  // docs/ko/27-woff2-addon.md 옵션 표: installWoff2(options?), unpackWoff2(bytes, options?)
  it.each(['installWoff2', 'unpackWoff2'])("'behavon-jspdfex/woff2' exports %s", (name) => {
    expect(typeof (woff2 as Record<string, unknown>)[name]).toBe('function');
  });

  // docs/ko/28-variable-font-addon.md 옵션 표
  it.each(['installVariableFont', 'instanceVariableFont', 'readVariationAxes'])("'behavon-jspdfex/variable-font' exports %s", (name) => {
    expect(typeof (vf as Record<string, unknown>)[name]).toBe('function');
  });
  it('WEIGHT_OF_STYLE is light 300, normal 400, medium 500, semibold 600, bold 700 (docs/ko/28)', () => {
    expect(vf.WEIGHT_OF_STYLE).toEqual({ light: 300, normal: 400, medium: 500, semibold: 600, bold: 700 });
  });
});

// ---------------------------------------------------------------------------
// 2. JSON node type names (docs/ko/38-json-templates.md 옵션 표 `type`)
// ---------------------------------------------------------------------------
describe('JSON type names match components (docs/ko/38)', () => {
  const cases: Array<[string, PdfNode]> = [
    ['document', Document({})],
    ['page', Page({})],
    ['flow', Flow({})],
    ['section', Section({})],
    ['col', Col({})],
    ['row', Row({})],
    ['grid', Grid({ cols: '1fr' })],
    ['zbox', ZBox({})],
    ['anchor', Anchor({ align: 'center' })],
    ['text', Text('x')],
    ['footnote', Footnote({})],
    ['image', Image({ src: new Uint8Array(0), w: 1, h: 1 })],
    ['svg', Svg({ src: '<svg/>', w: 1, h: 1 })],
    ['custom', Custom({ h: 1, paint: () => {} })],
    ['table', Table({ data: [], columns: [] })],
    ['column', Column({ header: 'h' })],
    ['sparkline', Sparkline({ data: [1], w: 10, h: 10 })],
    ['progressbar', ProgressBar({ segments: [] })],
    ['multicol', MultiCol({ cols: 2 })],
    ['textfield', TextField({ name: 'a', h: 10 })],
    ['checkbox', CheckBox({ name: 'b' })],
    ['selectfield', SelectField({ name: 'c', h: 10, options: [] })],
    ['pagebreak', PageBreak({})],
    ['toc', TableOfContents({})],
  ];
  it.each(cases)('"%s"', (type, node) => {
    expect(node.type).toBe(type);
  });
});

// ---------------------------------------------------------------------------
// 3. Theme values (docs/ko/30-theme-and-colors.md 토큰 표 + 옵션 표)
// ---------------------------------------------------------------------------
describe('theme presets (docs/ko/30)', () => {
  it('cleanTheme tokens and sizes', () => {
    expect(cleanTheme.colors).toMatchObject({
      primary: '#2E5DCC', good: '#1D82FF', caution: '#F59E0B', danger: '#E11D48', muted: '#666666', text: '#333333',
      surface: '#F6F7FB', border: '#D8D8D8', inverse: '#FFFFFF',
    });
    expect(cleanTheme.font).toEqual({ body: 14, small: 12, caption: 11, heading: 18, title: 28, lineHeight: 1.38 });
    expect(cleanTheme.spacing).toEqual({ gap: 12, pad: 16, radius: 8 });
  });
  it('reportTheme: 13 / 11 / 10 / 16 / 24, 1.45, 14 / 20 / 10 and navy tokens', () => {
    expect(reportTheme.colors).toMatchObject({ primary: '#1E3A8A', muted: '#6B7280', text: '#1F2937', surface: '#F8FAFC', border: '#CBD5E1', good: '#1D82FF', inverse: '#FFFFFF' });
    expect(reportTheme.font).toEqual({ body: 13, small: 11, caption: 10, heading: 16, title: 24, lineHeight: 1.45 });
    expect(reportTheme.spacing).toEqual({ gap: 14, pad: 20, radius: 10 });
  });
  it('compactTheme: 11.5 / 10 / 9 / 14 / 20, 1.3, 8 / 10 / 6; colors same as cleanTheme', () => {
    expect(compactTheme.font).toEqual({ body: 11.5, small: 10, caption: 9, heading: 14, title: 20, lineHeight: 1.3 });
    expect(compactTheme.spacing).toEqual({ gap: 8, pad: 10, radius: 6 });
    expect(compactTheme.colors).toEqual(cleanTheme.colors);
  });
  it('createTheme(overrides, base) merges colors and overrides font fields one by one', () => {
    const brand = createTheme({ name: 'brand', colors: { primary: '#7C3AED', accent: '#0EA5E9' }, font: { body: 13 } }, reportTheme);
    expect(brand.name).toBe('brand');
    expect(brand.colors.primary).toBe('#7C3AED');
    expect(brand.colors.accent).toBe('#0EA5E9');
    expect(brand.colors.muted).toBe('#6B7280');
    expect(brand.font).toEqual({ ...reportTheme.font, body: 13 });
  });
});

// ---------------------------------------------------------------------------
// 4. Flag presets (docs/ko/32-debug-flags.md 프리셋 표)
// ---------------------------------------------------------------------------
describe('FLAG_PRESETS (docs/ko/32)', () => {
  it('five presets with the documented border / bg / badge / placement', () => {
    expect(Object.keys(FLAG_PRESETS).sort()).toEqual(['leaf', 'overflow', 'print-guide', 'section', 'slot']);
    expect(FLAG_PRESETS.section).toMatchObject({ border: '1.5 solid #2563EB/80', showLabel: true, showSize: true, placement: 'overlay' });
    expect(FLAG_PRESETS.slot).toMatchObject({ border: '1 dashed #16A34A/85', bg: '#16A34A/6', showLabel: true, showSize: true, placement: 'overlay' });
    expect(FLAG_PRESETS.leaf).toMatchObject({ border: '0.75 dashed #7C3AED/80', placement: 'overlay' });
    expect(FLAG_PRESETS.leaf?.showLabel).toBeFalsy();
    expect(FLAG_PRESETS['print-guide']).toMatchObject({ border: '0.75 dashed #94A3B8', showLabel: true, placement: 'underlay' });
    expect(FLAG_PRESETS.overflow).toMatchObject({ border: '2 solid #DC2626', bg: '#DC2626/10', showLabel: true, showSize: true, onlyOnOverflow: true, placement: 'overlay' });
  });
});

// ---------------------------------------------------------------------------
// 5. Rendering API & diagnostics (docs/ko/31, 35)
// ---------------------------------------------------------------------------
const overflowTree = () => (
  <Document title="Overflow">
    <Page p={48}>
      <Col h={40} p={8} border="1 solid danger" label="kpi-card">
        <Text size={10} color="muted">Monthly active users</Text>
        <Text size={14} bold>12,480 (+8.2%)</Text>
        <Text size={10} color="muted">Up from last month, target 12,000 reached</Text>
      </Col>
    </Page>
  </Document>
);

describe('diagnostics and result shapes (docs/ko/31, 35)', () => {
  it('measurePdf returns { pageCount, totalPages, diagnostics, hasOverflow } and BOX_VERTICAL_OVERFLOW message format', async () => {
    const m = await measurePdf(overflowTree(), quiet);
    expect(Object.keys(m).sort()).toEqual(['diagnostics', 'hasOverflow', 'pageCount', 'totalPages']);
    expect(m.hasOverflow).toBe(true);
    expect(m.pageCount).toBe(1);
    const d = m.diagnostics[0]!;
    expect(d.code).toBe('BOX_VERTICAL_OVERFLOW');
    expect(d.nodePath).toBe('Document > Page[1] > Col(kpi-card)');
    expect(d.limitSize).toBe(40);
    expect(d.page).toBe(1);
    // "BOX_VERTICAL_OVERFLOW: Document > Page[1] > Col(kpi-card) height 63px exceeds 40px by +22.92px on page 1"
    // (+ " (file:line:col)" when the JSX dev runtime is active, as vitest does here — docs/ko/31 step 7)
    expect(d.message).toMatch(/^BOX_VERTICAL_OVERFLOW: Document > Page\[1\] > Col\(kpi-card\) height \d+px exceeds 40px by \+[\d.]+px on page 1( \(.+:\d+:\d+\))?$/);
    expect(d.source).toMatchObject({ fileName: expect.stringContaining('audit-docs.test.tsx') });
    expect(d.overflowPx).toBeCloseTo(d.measuredSize - d.limitSize, 2);
  });

  it('strictLayout throws LayoutOverflowError with .diagnostics and does not call onOverflow', async () => {
    const onOverflow = vi.fn();
    await expect(renderPdfToBytes(overflowTree(), { ...RAW, strictLayout: true, onOverflow })).rejects.toBeInstanceOf(LayoutOverflowError);
    expect(onOverflow).not.toHaveBeenCalled();
    try {
      await renderPdfToBytes(overflowTree(), { ...RAW, strictLayout: true });
    } catch (e) {
      expect((e as LayoutOverflowError).diagnostics).toHaveLength(1);
    }
  });

  it('onOverflow is called once with the array; default is console.warn', async () => {
    const onOverflow = vi.fn();
    await measurePdf(overflowTree(), { ...RAW, onOverflow });
    expect(onOverflow).toHaveBeenCalledTimes(1);
    expect(onOverflow.mock.calls[0]![0]).toHaveLength(1);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await measurePdf(overflowTree(), RAW);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('renderPdf adds blob (application/pdf); renderPdfToBlob → Blob; renderPdfToBytes → Uint8Array', async () => {
    const tree = <Document><Page><Text>Hello</Text></Page></Document>;
    const r = await renderPdf(tree, quiet);
    expect(Object.keys(r).sort()).toEqual(['blob', 'diagnostics', 'hasOverflow', 'pageCount', 'totalPages']);
    expect(r.blob.type).toBe('application/pdf');
    expect(await renderPdfToBlob(tree, quiet)).toBeInstanceOf(Blob);
    expect(await renderPdfToBytes(tree, quiet)).toBeInstanceOf(Uint8Array);
  });

  // 브라우저에서의 downloadPdf 동작은 tests/audit-core.test.tsx의 "브라우저: downloadPdf는 …" 테스트가 본다
  it.skipIf(inBrowser)('downloadPdf outside a browser throws "downloadPdf needs a browser"', async () => {
    await expect(downloadPdf(<Document><Page><Text>x</Text></Page></Document>, 'a.pdf', quiet)).rejects.toThrow(/downloadPdf needs a browser/);
  });

  it('measurePdf does not call Custom paint (docs/ko/21: ctx.dryRun)', async () => {
    const paint = vi.fn();
    await measurePdf(<Document><Page><Custom h={10} paint={paint} /></Page></Document>, quiet);
    expect(paint).not.toHaveBeenCalled();
    await renderPdfToBytes(<Document><Page><Custom h={10} paint={paint} /></Page></Document>, quiet);
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('pageCount is after the pages filter, totalPages before (docs/ko/33, 35)', async () => {
    const tree = (
      <Document>
        <Page><Text>1</Text></Page>
        <Page><Text>2</Text></Page>
        <Page><Text>3</Text></Page>
      </Document>
    );
    const m = await measurePdf(tree, { ...quiet, pages: [2] });
    expect(m).toMatchObject({ pageCount: 1, totalPages: 3 });
    const r = await renderPdf(tree, { ...quiet, pages: ['2-3'] });
    expect(r).toMatchObject({ pageCount: 2, totalPages: 3 });
  });
});

// ---------------------------------------------------------------------------
// 6. Documented defaults, probed with painted rects (A4 pt, designWidth 1200 → content width 1200px)
// ---------------------------------------------------------------------------
describe('documented defaults (probe)', () => {
  it('Flow: margin 40 on every side (docs/ko/03)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(<Document><Flow>{p.box('a')}</Flow></Document>, quiet);
    expect(p.rects.get('a')).toMatchObject({ x: 40, y: 40, w: 1120 });
  });

  it('Flow cols=2: colGap 24 (docs/ko/03); MultiCol cols=2: colGap 24 (docs/ko/07)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(<Document><Flow margin={0} cols={2}>{p.box('f')}</Flow></Document>, quiet);
    expect(p.rects.get('f')).toMatchObject({ x: 0, w: 588 });
    const q = makeProbe();
    await renderPdfToBytes(<Document><Page><MultiCol cols={2}>{q.box('m')}</MultiCol></Page></Document>, quiet);
    expect(q.rects.get('m')).toMatchObject({ x: 0, w: 588 });
  });

  it('Page: no padding by default; Col gap 0; Row gap 0 (docs/ko/02, 08)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page>
          <Col>
            {p.box('a', { h: 20 })}
            {p.box('b', { h: 20 })}
            <Row>
              {p.box('c', { w: 100 })}
              {p.box('d', { w: 100 })}
            </Row>
          </Col>
        </Page>
      </Document>,
      quiet,
    );
    expect(p.rects.get('a')).toMatchObject({ x: 0, y: 0, w: 1200 });
    expect(p.rects.get('b')).toMatchObject({ y: 20 });
    expect(p.rects.get('c')).toMatchObject({ x: 0, y: 40 });
    expect(p.rects.get('d')).toMatchObject({ x: 100, y: 40 });
  });

  it('Row flex shares the remaining width; Col flex only when the Col has a fixed h (docs/ko/08)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page>
          <Row>
            {p.box('fixed', { w: 200 })}
            {p.box('f1', { flex: 1 })}
            {p.box('f3', { flex: 3 })}
          </Row>
          <Col h={200}>
            {p.box('v', { flex: 1, h: 10 })}
          </Col>
          <Col>
            {p.box('nat', { flex: 1, h: 10 })}
          </Col>
        </Page>
      </Document>,
      quiet,
    );
    expect(p.rects.get('f1')).toMatchObject({ x: 200, w: 250 });
    expect(p.rects.get('f3')).toMatchObject({ x: 450, w: 750 });
    expect(p.rects.get('v')?.h).toBe(200);
    expect(p.rects.get('nat')?.h).toBe(10);
  });

  it('Grid: colGap and rowGap default to gap; its own flex works inside a Row (docs/ko/11 props table)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page>
          <Grid cols="1fr 1fr" gap={10}>
            {p.box('g1')}
            {p.box('g2')}
            {p.box('g3')}
          </Grid>
          <Row>
            {p.box('left', { w: 200 })}
            <Grid cols="1fr" flex={1}>{p.box('inGrid')}</Grid>
          </Row>
        </Page>
      </Document>,
      quiet,
    );
    expect(p.rects.get('g1')).toMatchObject({ x: 0, y: 0, w: 595 });
    expect(p.rects.get('g2')).toMatchObject({ x: 605, y: 0, w: 595 });
    expect(p.rects.get('g3')).toMatchObject({ x: 0, y: 30 });
    expect(p.rects.get('inGrid')).toMatchObject({ x: 200, w: 1000 });
  });

  it('회귀: docs/09 says "`Grid` has all but `flex`" but GridProps declares flex and docs/11 documents it', () => {
    // docs/ko/09-sizes-and-spacing.md:64 "상자(`Col`, `Row`, `ZBox`, `MultiCol`)의 크기·간격 속성(`Grid`는 `flex`를 빼고 모두, …)"
    // docs/en/09-sizes-and-spacing.md:64 "(`Col`, `Row`, `ZBox`, `MultiCol`; `Grid` has all but `flex`; …)"
    // src/nodes/grid.ts:25 `flex?: number;` and the probe above shows Grid flex={1} filling a Row.
    expect(read('docs/ko/09-sizes-and-spacing.md')).not.toContain('`Grid`는 `flex`를 빼고');
    expect(read('docs/en/09-sizes-and-spacing.md')).not.toContain('`Grid` has all but `flex`');
  });

  it('Text: default size 14 × lineHeight 1.38 = 19.32px line (docs/ko/13, 30)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page>
          <Text>Hello</Text>
          {p.box('after')}
        </Page>
      </Document>,
      quiet,
    );
    expect(p.rects.get('after')?.y).toBeCloseTo(14 * 1.38, 1);
  });

  it('CheckBox: w 18, h = w (docs/ko/23); ProgressBar: h 12 (docs/ko/18)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page>
          <Row>
            <CheckBox name="a" />
            {p.box('afterCheck', { h: 1 })}
          </Row>
          <Row>
            <CheckBox name="b" w={28} />
            {p.box('afterCheck28', { h: 1 })}
          </Row>
          <Col w={300}>
            <ProgressBar segments={[{ value: 1, color: 'primary' }]} />
            {p.box('afterBar', { h: 1 })}
          </Col>
        </Page>
      </Document>,
      quiet,
    );
    expect(p.rects.get('afterCheck')?.x).toBe(18);
    expect(p.rects.get('afterCheck')?.y).toBe(0);
    expect(p.rects.get('afterCheck28')?.y).toBe(18);
    expect(p.rects.get('afterCheck28')?.x).toBe(28);
    expect(p.rects.get('afterBar')?.y).toBe(18 + 28 + 12);
  });

  it('Table: headerH 38, minRowH 30, padX 8, valign middle (docs/ko/16)', async () => {
    const p = makeProbe();
    let i = 0;
    await renderPdfToBytes(
      <Document>
        <Page>
          <Table data={[{ a: 1 }, { a: 2 }]} columns={[{ header: 'A', cell: () => p.box(`r${i++}`, { h: 1 }) }]} />
        </Page>
      </Document>,
      quiet,
    );
    // a 1px cell in a 30px row, vertically centred: y = headerH + (minRowH - 1) / 2
    expect(p.rects.get('r0')).toMatchObject({ x: 8, y: 38 + 14.5 });
    expect(p.rects.get('r1')).toMatchObject({ x: 8, y: 38 + 30 + 14.5 });
  });

  it('hidden="placeholder" keeps the size and paints nothing; hidden / excludeTags collapse (docs/ko/33)', async () => {
    const tree = (p: ReturnType<typeof makeProbe>, hidden: 'placeholder' | 'collapse') => (
      <Document>
        <Page>
          <Row>
            {p.box('a', { w: 140 })}
            {p.box('b', { w: 140, hidden })}
            {p.box('c', { w: 140 })}
            {p.box('d', { w: 140, tag: 'internal' })}
            {p.box('e', { w: 140 })}
          </Row>
        </Page>
      </Document>
    );
    const p1 = makeProbe();
    await renderPdfToBytes(tree(p1, 'placeholder'), { ...quiet, excludeTags: ['internal'] });
    expect(p1.rects.has('b')).toBe(false);
    expect(p1.rects.get('c')?.x).toBe(280);
    expect(p1.rects.has('d')).toBe(false);
    expect(p1.rects.get('e')?.x).toBe(420);
    const p2 = makeProbe();
    await renderPdfToBytes(tree(p2, 'collapse'), { ...quiet, excludeTags: ['internal'], hideMode: 'placeholder' });
    expect(p2.rects.get('c')?.x).toBe(140);
    expect(p2.rects.has('d')).toBe(false);
    expect(p2.rects.get('e')?.x).toBe(420);
  });
});

// ---------------------------------------------------------------------------
// 7. Documented error messages
// ---------------------------------------------------------------------------
describe('documented errors', () => {
  it('root node must be <Document> (docs/ko/38)', async () => {
    await expect(measurePdf(<Page><Text>x</Text></Page>, quiet)).rejects.toThrow(/root node must be <Document>/);
  });
  it('unknown node type "Text" for JSX-cased JSON type (docs/ko/38)', async () => {
    const bad = { type: 'Text', props: {}, children: ['x'] } as unknown as PdfNode;
    await expect(measurePdf(<Document><Page>{bad}</Page></Document>, quiet)).rejects.toThrow(/unknown node type "Text"/);
  });
  it('raw strings directly under a container are ignored (docs/ko/38)', async () => {
    const col = { type: 'col', props: {}, children: ['raw text'] } as unknown as PdfNode;
    const m = await measurePdf(<Document><Page>{col}</Page></Document>, quiet);
    expect(m.pageCount).toBe(1);
    const pdf = new TextDecoder('latin1').decode(await renderPdfToBytes(<Document><Page>{col}</Page></Document>, quiet));
    expect(pdf).not.toContain('raw text');
    expect(pdf).not.toMatch(/ Tj\n/);
  });
  it('pages filter: no match → error; invalid spec → error (docs/ko/33)', async () => {
    const tree = <Document><Page><Text>x</Text></Page></Document>;
    await expect(renderPdfToBytes(tree, { ...quiet, pages: [5] })).rejects.toThrow(/`pages` filter selected no page/);
    await expect(renderPdfToBytes(tree, { ...quiet, pages: ['a-b' as unknown as number] })).rejects.toThrow(/invalid page spec/);
  });
  it('filter removing every page → "<Document> needs at least one <Page> or <Flow>" (docs/ko/33)', async () => {
    await expect(measurePdf(<Document><Page tag="draft"><Text>x</Text></Page></Document>, { ...quiet, includeTags: ['public'] })).rejects.toThrow(
      /<Document> needs at least one <Page> or <Flow>/,
    );
  });
  it('unknown color / invalid color alpha (docs/ko/10, 30)', async () => {
    // bg is parsed at paint time, so these surface when rendering (measurePdf paints nothing)
    await expect(renderPdfToBytes(<Document><Page><Col bg="red"><Text>x</Text></Col></Page></Document>, quiet)).rejects.toThrow(/unknown color "red"/);
    await expect(renderPdfToBytes(<Document><Page><Col bg="primary/0.5"><Text>x</Text></Col></Page></Document>, quiet)).rejects.toThrow(/invalid color alpha/);
    await expect(measurePdf(<Document><Page><Text color="red">x</Text></Page></Document>, quiet)).rejects.toThrow(/unknown color "red"/);
  });
  it('security with a paper factory → "pass encryption to your own jsPDF factory" (docs/ko/34)', async () => {
    const { jsPDF } = await import('jspdf');
    await expect(
      renderPdfToBytes(<Document><Page><Text>x</Text></Page></Document>, { ...quiet, paper: () => new jsPDF(), security: { userPassword: 'x' } }),
    ).rejects.toThrow(/pass encryption to your own jsPDF factory/);
  });
  it('Svg needs both w and h; Table needs columns (docs/ko/20, 16)', async () => {
    const svgNoH = Svg({ src: '<svg/>', w: 10 } as unknown as Parameters<typeof Svg>[0]);
    await expect(measurePdf(<Document><Page>{svgNoH}</Page></Document>, quiet)).rejects.toThrow(/requires both w and h/);
    await expect(measurePdf(<Document><Page><Table data={[]} /></Page></Document>, quiet)).rejects.toThrow(/needs columns/);
  });
});

// ---------------------------------------------------------------------------
// 8. DSL without JSX (docs/ko/39) and t template (docs/ko/14, 39)
// ---------------------------------------------------------------------------
describe('DSL (docs/ko/39)', () => {
  it('Text(text), Text(props, text), Text(text, props) build the same node', () => {
    const a = Text({ size: 12 }, 'hi');
    const b = Text('hi', { size: 12 });
    expect(a).toEqual(b);
    expect(Text('hi')).toEqual({ type: 'text', props: {}, children: ['hi'] });
  });
  it('containers accept (props?, ...children) or (child, ...children)', () => {
    const r = Row(Text('a'), Text('b'));
    expect(r.props).toEqual({});
    expect(r.children).toHaveLength(2);
    expect(Col({ gap: 4 }, Text('a')).props).toEqual({ gap: 4 });
  });
  it('false / null / undefined children are skipped; arrays flatten', () => {
    const n = Col({}, false, null, undefined, [Text('a'), [Text('b')]]);
    expect(n.children).toHaveLength(2);
  });
  it('t helpers: bold(size?, color?), muted(size?), color(color, size?), link(href, color = primary + underline), span(props)', () => {
    const node = t`${t.bold(28, 'good')('142')} ${t.muted(12)('ms')} ${t.color('good', 12)('-8')} ${t.link('https://x')('m')} ${t.span({ italic: true })('i')}`;
    expect(node.type).toBe('text');
    const spans = node.children.filter((c): c is PdfNode => typeof c !== 'string');
    expect(spans[0]!.props).toEqual({ bold: true, size: 28, color: 'good' });
    expect(spans[1]!.props).toEqual({ color: 'muted', size: 12 });
    expect(spans[2]!.props).toEqual({ color: 'good', size: 12 });
    expect(spans[3]!.props).toEqual({ link: 'https://x', underline: true, color: 'primary' });
    expect(spans[4]!.props).toEqual({ italic: true });
  });
  it('JSON round-trip renders the same (docs/ko/38)', async () => {
    const tree = Document({ title: 'T' }, Page({ p: 48, gap: 12 }, Text({ size: 24, bold: true }, 'Title'), Text({ size: 12 }, 'Body')));
    const parsed = JSON.parse(JSON.stringify(tree)) as PdfNode;
    expect(lib.isPdfNode(parsed)).toBe(true);
    expect(parsed).toEqual(tree);
    const a = await measurePdf(tree, quiet);
    const b = await measurePdf(parsed, quiet);
    expect(b).toEqual(a);
  });
});

// ---------------------------------------------------------------------------
// 9. Links: examples/output/index.html, docs → examples files
// ---------------------------------------------------------------------------
describe('links point at existing files', () => {
  // examples/output is generated by `npm run examples:render` (gitignored). The Node CI job renders it first;
  // the browser job does not, so these two checks of generated files run in Node only.
  it.skipIf(inBrowser)('every ./en|ko/*.pdf href in examples/output/index.html exists (run `npm run examples:render` first)', () => {
    const html = read('examples/output/index.html');
    const hrefs = [...html.matchAll(/href="(\.\/(?:en|ko)\/[^"]+\.pdf)"/g)].map((m) => m[1]!);
    expect(hrefs.length).toBeGreaterThan(0);
    const missing = hrefs.filter((h) => !existsSync(resolve(ROOT, 'examples/output', h)));
    expect(missing).toEqual([]);
  });
  it.skipIf(inBrowser)('every en pdf has a ko twin and vice versa', () => {
    const en = readdirSync(resolve(ROOT, 'examples/output/en')).filter((f) => f.endsWith('.pdf')).sort();
    const ko = readdirSync(resolve(ROOT, 'examples/output/ko')).filter((f) => f.endsWith('.pdf')).sort();
    expect(ko).toEqual(en);
  });
  it('every `](../../examples/...)` link in docs/ko and docs/en exists', () => {
    const missing: string[] = [];
    for (const lang of ['ko', 'en']) {
      const dir = resolve(ROOT, 'docs', lang);
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
        const md = readFileSync(resolve(dir, f), 'utf8');
        for (const m of md.matchAll(/\]\((\.\.\/\.\.\/examples\/[^)#]+)\)/g)) {
          if (!existsSync(resolve(dir, m[1]!))) missing.push(`${lang}/${f} → ${m[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
  it('docs chapters 01–42 exist in both languages with the same file names', () => {
    const ko = readdirSync(resolve(ROOT, 'docs/ko')).sort();
    const en = readdirSync(resolve(ROOT, 'docs/en')).sort();
    expect(en).toEqual(ko);
    for (let n = 1; n <= 42; n++) {
      const prefix = String(n).padStart(2, '0') + '-';
      expect(ko.some((f) => f.startsWith(prefix)), prefix).toBe(true);
    }
  });
});
