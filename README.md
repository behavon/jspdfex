# behavon-jspdfex

**English** · [한국어](./README.ko.md)

Declarative layout engine on top of [jsPDF](https://github.com/parallax/jsPDF) 4.x. Describe a document as a tree of pure-data
nodes — a functional DSL in `.ts` or Zero-React JSX in `.tsx` — and compile it to a print-grade **vector** PDF in the browser,
in a Web Worker, or in Node (SSR). Figma-style 1200px design coordinates, automatic pagination, tables, rich text with
Korean/Latin glyph fallback, vector SVG charts, AcroForm fields, and on-demand `.woff2` / variable-font add-ons that keep the core at zero dependencies.

```bash
npm i behavon-jspdfex jspdf
```

## Quick start (JSX)

```tsx
/** @jsxImportSource behavon-jspdfex */
import { Document, Page, Flow, Section, Col, Row, Text, Table, Sparkline, downloadPdf } from 'behavon-jspdfex';

type SlaRow = { region: string; p95: number };
const rows: SlaRow[] = [{ region: 'Seoul', p95: 142 }, { region: 'Tokyo', p95: 155 }];

const Report = ({ rows }: { rows: SlaRow[] }) => (
  <Document title="Monthly report">
    <Page p={64} bg="#0F172A">
      <Text size={40} bold color="#FFFFFF">Monthly SLA Report</Text>
    </Page>
    <Flow
      margin={48}
      gap={16}
      header={({ page, totalPages, sectionTitle }) => <Text size={10} color="muted">{sectionTitle} · {page}/{totalPages}</Text>}
    >
      <Section bookmark="1. Summary" gap={10}>
        <Text size={22} bold breakPolicy="avoidBreakAfter">1. Summary</Text>
        <Row gap={12}>
          <Col flex={1} p={16} border="1 solid border" radius={10} gap={8}>
            <Text size={11} color="muted">p95 latency</Text>
            <Text size={26} bold>142 ms</Text>
            <Sparkline data={[120, 131, 128, 142, 139]} h={34} />
          </Col>
        </Row>
      </Section>
      <Table data={rows} autoPageBreak zebra columns={[{ header: 'Region', field: 'region', w: 'auto' }, { header: 'p95', field: 'p95', w: '1fr', align: 'right' }]} />
    </Flow>
  </Document>
);

await downloadPdf(<Report rows={rows} />, 'report.pdf', { paper: { format: 'a4', unit: 'pt' } });
```

The same document in the DSL (no JSX, no build step):

```ts
import { Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';
const bytes = await renderPdfToBytes(Document({ title: 'x' }, Page({ p: 40 }, Text({ size: 24, bold: true }, 'Hello'))));
```

Korean text just works: when the tree contains non-Latin characters and `webFonts` is omitted, the OFL Pretendard preset is
loaded from jsDelivr (and cached in CacheStorage in the browser).

## Documentation

The manual lives in [`docs/en`](./docs/en/README.md) (English, primary) and [`docs/ko`](./docs/ko/README.md) (Korean). It is written for first-time users: one page per feature, each starting with the smallest working example, and each with a matching example file in [`examples/guide`](./examples/guide) that you can open in the playground.

| Group | Pages |
| --- | --- |
| Document structure | [Getting started](./docs/en/01-getting-started.md) · [Document and Page](./docs/en/02-document-and-page.md) · [Flow](./docs/en/03-flow.md) · [Section and bookmarks](./docs/en/04-section-and-bookmarks.md) · [Page break](./docs/en/05-page-break.md) · [Table of contents](./docs/en/06-table-of-contents.md) · [Multi-column](./docs/en/07-multi-column.md) |
| Layout | [Col and Row](./docs/en/08-col-and-row.md) · [Sizes and spacing](./docs/en/09-sizes-and-spacing.md) · [Background, border and radius](./docs/en/10-background-border-radius.md) · [Grid](./docs/en/11-grid.md) · [ZBox and Anchor](./docs/en/12-zbox-and-anchor.md) |
| Text | [Text](./docs/en/13-text.md) · [Rich text](./docs/en/14-rich-text.md) · [Footnote](./docs/en/15-footnote.md) |
| Tables and charts | [Table](./docs/en/16-table.md) · [Sparkline](./docs/en/17-sparkline.md) · [ProgressBar](./docs/en/18-progress-bar.md) · [Chart.js](./docs/en/42-chartjs.md) |
| Media and custom drawing | [Image](./docs/en/19-image.md) · [Svg](./docs/en/20-svg.md) · [Custom](./docs/en/21-custom.md) |
| Forms | [TextField](./docs/en/22-text-field.md) · [CheckBox](./docs/en/23-check-box.md) · [SelectField](./docs/en/24-select-field.md) |
| Fonts | [Korean font preset](./docs/en/25-korean-font-preset.md) · [Font manifest](./docs/en/26-font-manifest.md) · [woff2 add-on](./docs/en/27-woff2-addon.md) · [Variable font add-on](./docs/en/28-variable-font-addon.md) · [Fonts from the page](./docs/en/29-fonts-from-page.md) |
| Configuration and output | [Theme and colors](./docs/en/30-theme-and-colors.md) · [Overflow diagnostics](./docs/en/31-overflow-diagnostics.md) · [Debug flags](./docs/en/32-debug-flags.md) · [Output filters](./docs/en/33-output-filters.md) · [Output options and security](./docs/en/34-output-options-and-security.md) · [Rendering API](./docs/en/35-rendering-api.md) |
| Runtimes and other ways to write | [Web Worker](./docs/en/36-web-worker.md) · [Node (SSR)](./docs/en/37-node-ssr.md) · [JSON templates](./docs/en/38-json-templates.md) · [DSL without JSX](./docs/en/39-dsl-without-jsx.md) |
| Behavon and React (not dependencies of behavon-jspdfex) | [Behavon + React playground](./docs/en/40-react-behavon-playground.md) · [Worker render and 50× bench with behavon](./docs/en/41-react-behavon-worker-bench.md) |

[`llms.txt`](./llms.txt) at the package root is a one-page summary of the node vocabulary for AI coding agents.

## Features

| Area | What you get |
| --- | --- |
| Layout | `Col` / `Row` flexbox (gap, padding, flex, justify/align), `Grid` tracks (`1fr`, `auto`, px, `repeat()`), `ZBox` + `Anchor` overlays, multi-column prose |
| Pagination | `<Flow>` auto page breaks with `header`/`footer`/`watermark` render functions, `1/N` stamping known before paint, `Section` bookmarks (`/Outlines`), `TableOfContents`, `#id` links, `breakPolicy`, decorated cards `boxBreak="slice"` |
| Tables | 2-stage row height, `auto`/px/`fr` columns, zebra, dividers, header repeat on every page fragment, footer row, conditional colors, cells with any node (sparklines, bars, form fields) |
| Text | Nested spans, `` t`…` `` tagged template, justify, underline/links, `<Footnote>`, cmap-based glyph fallback between families |
| Charts | Pure-vector `Sparkline` / `ProgressBar`; `<Svg mode="vector">` converts SVG markup (paths, arcs, transforms, text) to PDF vectors; `captureChartsSequentially` captures canvas charts such as Chart.js into PNG bytes for `<Image>` |
| Media & forms | `<Image>` PNG/JPEG bytes or data URLs, `<Custom paint>` raw jsPDF drawing, AcroForm `TextField` / `CheckBox` / `SelectField` |
| Fonts | TTF / WOFF out of the box; `behavon-jspdfex/woff2` add-on for `.woff2`; `behavon-jspdfex/variable-font` add-on instances `wght` axes; `webFonts: 'from-page'` reuses the page's `@font-face` by `unicode-range` |
| Diagnostics | Overflows are reported (not thrown) with page, px amount, node path and JSX source location; debug flag layers; `measurePdf` dry run |
| Runtimes | Browser main thread, module Web Worker (vector SVG on its own; raster SVG through a page bridge `svgAdapter`), Node ≥ 18 SSR (no DOM needed) |

## Examples

All examples are bilingual: every example builds in English (default) or Korean from one layout (`build(variant, lang)`).

- `npm run playground` — Vite playground with an example list, paper/unit/orientation/theme, filters, debug flags, a **Language** selector, a 50× heap bench and a Worker render.
- `npm run examples:render` — renders every example in Node into `examples/output/en/` and `examples/output/ko/` with an index (`examples/output/README.md`). The folder is git-ignored; regenerate it locally.
- **Online**: every rendered PDF and both playgrounds are published by GitHub Pages at [behavon.github.io/jspdfex](https://behavon.github.io/jspdfex/) — [playground](https://behavon.github.io/jspdfex/playground/), [Behavon + React](https://behavon.github.io/jspdfex/react/).
- `npm run examples:react` — the Behavon + React examples (manual pages 40 and 41): a React playground whose state lives in a behavon Model, and a Worker render / 50× bench owned by a behavon Resource. Behavon and React are dev dependencies of this repository only.

| Group | Folder | What it shows |
| --- | --- | --- |
| Guide examples 01–39, 42 | [`examples/guide`](./examples/guide) | one small page per manual page: the same number as the page it belongs to |
| Behavon + React 40–41 | [`examples/react-behavon`](./examples/react-behavon) | React screen + behavon state + behavon-jspdfex render: playground with cancelled renders, Worker render and 50× bench with Stop |
| Feature sheets 01–05 | [`examples/features`](./examples/features) | coordinates/grid/zbox, typography & web fonts, dynamic tables & micro charts, page flow & bookmarks & stamping, hybrid SVG & charts |
| Showcase A | [`examples/showcases/saas-executive-report`](./examples/showcases/saas-executive-report) | executive SaaS report: 8-column meta grid, KPI cards, vector time-series/donut charts, 15-column latency table |
| Showcase B | [`examples/showcases/enterprise-invoice-statement`](./examples/showcases/enterprise-invoice-statement) | B2B invoice with 5/18/120 items, seal overlay, JSON template |
| Showcase C | [`examples/showcases/memory-stress-and-worker-bench`](./examples/showcases/memory-stress-and-worker-bench) | 10-page stress report, heap bench, module Worker |
| Samples 01–12 | [`examples/samples`](./examples/samples) | real-world document layouts rebuilt with fictional content and code-generated images: trademark guideline, rider-charter poster, research brief, supply-chain report, priority checklist form, legislative report, medical certification form, 11×17 poster, minimal invoice, recipe card, résumé, A3 English practice exam with bundled open fonts |

See [docs/en/examples-catalog.md](./docs/en/examples-catalog.md) for the full catalog.

The [English practice exam](./docs/en/csat-english.md) uses local Nanum Myeongjo and Liberation Serif fonts, includes their licenses, and has a command to render just its three A3 pages in both languages.

## Fonts

```ts
// 1. Zero config: Korean preset when non-Latin text is present
await downloadPdf(tree, 'a.pdf');

// 2. Reuse the web page's @font-face rules (same-origin or CORS stylesheets, TrueType-flavoured sources)
await downloadPdf(tree, 'a.pdf', { webFonts: 'from-page' });

// 3. Explicit manifest (.ttf / .woff / .woff2 / variable font). Only the (family, weight) pairs used by the tree are loaded.
import 'behavon-jspdfex/woff2';          // on-demand: enables .woff2 (Node: node:zlib Brotli; browser: installWoff2({ decodeBrotli }))
import 'behavon-jspdfex/variable-font';  // on-demand: a single variable font URL yields the weights the tree uses (300/400/500/600/700)
await downloadPdf(tree, 'a.pdf', {
  webFonts: {
    cacheStorageName: 'acme-pdf-fonts-v1',
    families: {
      Inter: { normal: '/fonts/Inter-Regular.woff2', bold: '/fonts/Inter-Bold.woff2' },
      Pretendard: '/fonts/PretendardVariable.ttf',
    },
  },
});
```

Notes
- jsPDF embeds TrueType (`glyf`) fonts only. CFF-based `.otf` is rejected with a clear error.
- `'from-page'` needs `document.styleSheets`, so it is for the browser main thread. Stylesheets without CORS access are skipped with a
  `console.warn`. `.woff2` sources found on the page require the `behavon-jspdfex/woff2` add-on to be imported.
- The browser has no Brotli in `DecompressionStream`; pass your own decoder: `installWoff2({ decodeBrotli: (bytes) => decompress(bytes) })`.
- Font bytes are kept between renders for speed; call `disposeFontCache()` to free them.

## Web Worker / Node

```ts
// worker.ts (module worker)
import { renderPdfToBytes } from 'behavon-jspdfex';
self.onmessage = async (e) => {
  const bytes = await renderPdfToBytes(buildTree(e.data), { webFonts: 'preset-ko' });
  self.postMessage(bytes, [bytes.buffer]);
};
```

```ts
// node (SSR)
import { readFileSync, writeFileSync } from 'node:fs';
import { renderPdfToBytes } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';
// One file registers the normal weight only; bold text falls back to it. Pass { normal, bold } bytes for real bold.
const bytes = await renderPdfToBytes(tree, { webFonts: { families: { Pretendard: new Uint8Array(readFileSync('Pretendard-Regular.ttf')) } } });
writeFileSync('out.pdf', bytes);
```

## Cookbook

- **Cover + table of contents**: a fixed `<Page>` with `<TableOfContents/>` before the `<Flow>`; bookmark page numbers are resolved in the layout pass.
- **Cards that may split**: put them directly under `<Flow>` and give them `breakPolicy="split"` (a `Col` stays in one piece by default; only `Section` and `Table` split by default). `boxBreak="slice"` keeps the frame open at the cut, `"clone"` closes every fragment.
- **Conditional cell colors**: `color: (v) => (v > 200 ? 'danger' : v > 160 ? 'caution' : 'text')`, `bg: (v) => 'danger/12'`.
- **JSON templates**: nodes are plain `{ type, props, children }`; bind `{{fields}}` in a JSON string, `JSON.parse`, render.
- **Heap-stable batch generation**: render in a loop; every render disposes its jsPDF instance and layout cache. See
  `examples/showcases/memory-stress-and-worker-bench` (50× heap bench, Worker fps check).
- **Overflow QA**: `measurePdf(tree)` in tests; assert `diagnostics.length === 0`. (`flags` only affect painting, so they do nothing in `measurePdf`; use `flags: ['overflow']` with `renderPdf` to see the overflowing nodes highlighted.)

## Development

```bash
npm run typecheck        # tsc
npm test                 # vitest
npm run build            # dist/
npm run playground       # Vite playground
npm run examples:render  # examples/output/{en,ko}
```

## License

MIT. The Pretendard preset is distributed under the SIL Open Font License by its author and fetched from jsDelivr at runtime.

## Maintenance policy

This project is maintained in my personal spare time.
Issues and PRs are welcome, but there is no guaranteed response time or fix schedule.
Not every feature request will be accepted; decisions are based on the project's direction and maintainability.
