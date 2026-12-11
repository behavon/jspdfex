# behavon-jspdfex manual

behavon-jspdfex turns a tree of nodes, written in JSX or in plain function calls, into a vector PDF. This manual is written for people who have never used it. Every page covers one feature, starts with the smallest working example, and has a matching example file under [`examples/guide/`](../../examples/guide/) that you can open in the playground.

Language: **English** · [한국어](../ko/README.md)

Start with [01 · Getting started](./01-getting-started.md). After that, read pages in any order; each one stands on its own.

## Pages

### Document structure

| # | Page | What you learn |
| --- | --- | --- |
| 01 | [Getting started](./01-getting-started.md) | Install, set up JSX, make your first one-page PDF |
| 02 | [Document and Page](./02-document-and-page.md) | The root node, PDF metadata, a fixed page with paper size and padding |
| 03 | [Flow](./03-flow.md) | Content that breaks into as many pages as it needs, with headers, footers and watermarks |
| 04 | [Section and bookmarks](./04-section-and-bookmarks.md) | The bookmark panel of the PDF viewer and links inside the document |
| 05 | [Page break](./05-page-break.md) | Forcing a break, keeping things together, and splitting cards across pages |
| 06 | [Table of contents](./06-table-of-contents.md) | A contents page whose page numbers are filled in for you |
| 07 | [Multi-column](./07-multi-column.md) | Newspaper-style columns and full-width blocks inside them |

### Layout

| # | Page | What you learn |
| --- | --- | --- |
| 08 | [Col and Row](./08-col-and-row.md) | Stacking children vertically or horizontally, spacing, alignment, flexible sizes |
| 09 | [Sizes and spacing](./09-sizes-and-spacing.md) | What "px" means in behavon-jspdfex, how it maps to paper, width, height and padding shorthands |
| 10 | [Background, border and radius](./10-background-border-radius.md) | Colors, gradients, borders, rounded corners and clipping |
| 11 | [Grid](./11-grid.md) | Fixed, automatic and fractional columns in one container |
| 12 | [ZBox and Anchor](./12-zbox-and-anchor.md) | Layering children on top of each other and pinning them to a corner |

### Text

| # | Page | What you learn |
| --- | --- | --- |
| 13 | [Text](./13-text.md) | Size, weight, color, alignment, line height and truncation |
| 14 | [Rich text](./14-rich-text.md) | Mixed styles in one paragraph, underline, links, the `t` template |
| 15 | [Footnote](./15-footnote.md) | Numbered notes collected at the bottom of the page |

### Tables and charts

| # | Page | What you learn |
| --- | --- | --- |
| 16 | [Table](./16-table.md) | Columns, widths, zebra rows, header repeat, footer, conditional colors, cells with any node |
| 17 | [Sparkline](./17-sparkline.md) | A tiny trend line from an array of numbers |
| 18 | [ProgressBar](./18-progress-bar.md) | A bar split into colored segments, with optional labels |
| 42 | [Chart.js](./42-chartjs.md) | Capturing Chart.js canvases into PNG bytes for `Image` |

### Media and custom drawing

| # | Page | What you learn |
| --- | --- | --- |
| 19 | [Image](./19-image.md) | PNG and JPEG from bytes or a URL |
| 20 | [Svg](./20-svg.md) | SVG markup drawn as vectors, and when it falls back to a bitmap |
| 21 | [Custom](./21-custom.md) | Drawing directly with jsPDF inside the layout |

### Forms

| # | Page | What you learn |
| --- | --- | --- |
| 22 | [TextField](./22-text-field.md) | A box the reader can type into in the PDF viewer |
| 23 | [CheckBox](./23-check-box.md) | A box the reader can tick |
| 24 | [SelectField](./24-select-field.md) | A drop-down list |

### Fonts

| # | Page | What you learn |
| --- | --- | --- |
| 25 | [Korean font preset](./25-korean-font-preset.md) | Why Korean text works with no configuration, and how to ask for it explicitly |
| 26 | [Font manifest](./26-font-manifest.md) | Using your own `.ttf` / `.woff` files or URLs |
| 27 | [woff2 add-on](./27-woff2-addon.md) | Enabling `.woff2` fonts |
| 28 | [Variable font add-on](./28-variable-font-addon.md) | One variable font file for every weight |
| 29 | [Fonts from the page](./29-fonts-from-page.md) | Reusing the web page's `@font-face` rules |

### Configuration and output

| # | Page | What you learn |
| --- | --- | --- |
| 30 | [Theme and colors](./30-theme-and-colors.md) | Color tokens, the `color/alpha` form, preset themes, your own theme |
| 31 | [Overflow diagnostics](./31-overflow-diagnostics.md) | Finding out what did not fit, and where |
| 32 | [Debug flags](./32-debug-flags.md) | Wireframe overlays that show every box |
| 33 | [Output filters](./33-output-filters.md) | Rendering only some pages or hiding tagged nodes |
| 34 | [Output options and security](./34-output-options-and-security.md) | Metadata, passwords and permissions, compression |
| 35 | [Rendering API](./35-rendering-api.md) | Which render function to call, and what each returns |

### Runtimes and other ways to write documents

| # | Page | What you learn |
| --- | --- | --- |
| 36 | [Web Worker](./36-web-worker.md) | Rendering off the main thread |
| 37 | [Node (SSR)](./37-node-ssr.md) | Rendering on a server without a browser |
| 38 | [JSON templates](./38-json-templates.md) | Storing a document as data and filling it in later |
| 39 | [DSL without JSX](./39-dsl-without-jsx.md) | Writing the same documents in plain `.ts` files |

### Behavon and React

These two pages use React for the screen and [behavon](https://github.com/behavon/behavon) for state; neither is a dependency of behavon-jspdfex. Their examples live in [`examples/react-behavon/`](../../examples/react-behavon/) and run with `npm run examples:react`.

| # | Page | What you learn |
| --- | --- | --- |
| 40 | [Behavon + React playground](./40-react-behavon-playground.md) | A React screen whose state lives in a behavon Model; every change re-renders the PDF and cancels the previous render |
| 41 | [Worker render and 50× bench with behavon](./41-react-behavon-worker-bench.md) | A Web Worker owned by a behavon Resource, one render or fifty in a row, with a Stop button |

### Appendix

- [English practice exam with open fonts](./csat-english.md): a three-page A3 sample with bundled fonts and a focused Node render command.
- [Examples catalog](./examples-catalog.md): the larger feature sheets, showcases and sample documents under `examples/`.
- [Manual style guide](../STYLE-GUIDE.md): for people who edit these pages.

## Running the examples

- `npm run playground` opens the browser playground. Every registered guide example (all except 36, 37, 40 and 41) is in the list under its number. Switch **Language** between English and Korean.
- `npm run examples:render` renders every example in Node into `examples/output/en/` and `examples/output/ko/`, with an index in `examples/output/README.md`.
- Without installing anything: the rendered PDFs and both playgrounds are online at [behavon.github.io/jspdfex](https://behavon.github.io/jspdfex/).
- `npm run examples:react` opens the Behavon + React examples (pages 40 and 41) on port 5174.
