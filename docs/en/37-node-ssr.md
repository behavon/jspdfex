# Node (SSR)

> Render a PDF on a server or in a script with Node, with no browser and no DOM, and write the bytes to a file.

**You will learn**

- How to render with `renderPdfToBytes` in Node and save the result.
- How to supply fonts without a web page: the Korean preset, or `.ttf` bytes read from disk.
- What Node cannot do (raster SVG, `downloadPdf`, `'from-page'`) and what to use instead.

## What it is

SSR here means rendering the PDF on the server side, in a Node process, instead of in the user's browser. Typical uses are a batch job that writes hundreds of invoices overnight, an API route that returns a PDF, or a test that checks that a report still fits on one page.

behavon-jspdfex renders with pure computation and never touches `document` or `window`, so the same tree that works in the browser works in Node 18 or newer. Three things differ. Fonts cannot come from the page's stylesheets, so you name them in the config. Raster images of SVG need a canvas, which Node does not have, so SVGs must stay vector. And there is no download: you write the bytes with `node:fs`.

## Minimal example

```ts
import { writeFileSync } from 'node:fs';
import { Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';

const tree = Document(
  { title: 'Node report' },
  Page({ p: 48, gap: 12 }, Text({ size: 24, bold: true }, 'Rendered in Node'), Text({ size: 12 }, '한국어도 그대로 나옵니다.')),
);

const bytes = await renderPdfToBytes(tree, { webFonts: 'preset-ko' });
writeFileSync('out.pdf', bytes);
```

You get `out.pdf` with one A4 page, a bold title and one line of body text, with the Korean preset font embedded. The snippet is a `.ts` file, so nodes are written in the function form (`Page({ p: 48 }, ...)`); in a `.tsx` file the same tree is JSX (see [DSL without JSX](./39-dsl-without-jsx.md)).

## Step by step

1. **Render to bytes and write the file.** `renderPdfToBytes(tree, config)` returns a `Uint8Array`. `writeFileSync` from `node:fs` saves it. There is no `downloadPdf` in Node; it needs a browser.

2. **Choose a font source.** With `webFonts: 'preset-ko'` the Pretendard preset is downloaded with Node's built-in `fetch` on the first render and kept in memory. If you omit `webFonts`, the preset is used only when the text contains non-Latin characters. For an offline server, read `.ttf` files and pass the bytes:

   ```ts
   import { readFileSync } from 'node:fs';
   const ttf = (p: string) => new Uint8Array(readFileSync(p));
   const config = { webFonts: { families: { Pretendard: { normal: ttf('Pretendard-Regular.ttf'), bold: ttf('Pretendard-Bold.ttf') } } } };
   ```

   A single `Uint8Array` instead of the `{ normal, bold }` object is registered as the regular weight, and bold text falls back to that same file. See [Font manifest](./26-font-manifest.md).

3. **Enable `.woff2` files with one import.** `import 'behavon-jspdfex/woff2'` registers the decoder. In Node it uses the built-in `node:zlib` Brotli, so no option is needed. The import is harmless when you only use `.ttf`, so the example keeps it.

4. **Keep SVGs vector.** `<Svg>` with `mode="vector"` (or the default `auto` on an SVG without filters or embedded images) becomes PDF paths and works in Node. An SVG that needs rasterizing throws, because Node has no canvas. If you cannot avoid one, pass a stub `svgAdapter` that returns a tiny PNG:

   ```ts
   import type { SvgAdapter } from 'behavon-jspdfex';
   const PNG_1x1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
   const noRaster: SvgAdapter = { async rasterize() { return PNG_1x1; }, reset() {} };
   ```

   PNG and JPEG `<Image>` nodes need nothing special.

5. **Check the layout before you ship.** `measurePdf(tree, config)` returns `pageCount` and `diagnostics` without producing bytes. In a CI test, assert `hasOverflow === false` (no overflow); assert `diagnostics.length === 0` to also rule out warnings (`HEADING_SEPARATED`). `strictLayout: true` makes the render throw instead when there is an overflow; warnings alone do not throw. By default overflow is printed with `console.warn`; pass `onOverflow: () => {}` to silence it when you read `measurePdf` yourself. See [Overflow diagnostics](./31-overflow-diagnostics.md).

6. **Free the font cache at the end.** Font bytes stay in memory between renders so a batch parses them once. When the job is done, call `disposeFontCache()`.

7. **Run the file.** Any TypeScript runner works. In this repository the example runs with `npx vite-node --config vitest.config.ts examples/guide/37-node-ssr.ts` and accepts `.ttf` paths as arguments.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `webFonts: 'preset-ko'` | config | automatic for non-Latin text | Downloads the Korean preset with `fetch`. In-memory cache only. |
| `webFonts: { families }` | config | – | URLs or `Uint8Array` bytes per family and weight. Bytes need no network. |
| `webFonts: 'from-page'` | config | – | Not available: throws, because there is no `document`. |
| `webFonts: false` | config | – | No web font; only the built-in Latin fonts. |
| `import 'behavon-jspdfex/woff2'` | import | – | Lets `.woff2` sources work. Uses `node:zlib` in Node, no options. |
| `import 'behavon-jspdfex/variable-font'` | import | – | Lets a variable `.ttf` supply several weights. See [Variable font add-on](./28-variable-font-addon.md). |
| `svgAdapter` | `SvgAdapter` | browser canvas adapter | Replace with a stub to survive raster SVGs. Vector SVGs never call it. |
| `paper`, `orientation` | config | A4, portrait | Same as in the browser. See [Document and Page](./02-document-and-page.md). |
| `onOverflow`, `strictLayout` | config | `console.warn`, `false` | How layout overflows and warnings are reported. `strictLayout` throws only for overflows (`error`). |
| `disposeFontCache()` | function | – | Frees the fonts kept between renders. |
| `downloadPdf` | function | – | Not available in Node; use `renderPdfToBytes` and `writeFileSync`. |

## Common mistakes

- **`downloadPdf needs a browser`.** The browser helper was called in Node. Use `renderPdfToBytes` and write the file yourself.
- **`webFonts 'from-page' needs a DOM`.** The config asks for the page's fonts. Use `'preset-ko'` or a manifest with URLs or bytes.
- **`no canvas available for SVG rasterization`.** An `<Svg>` needs rasterizing (it has a filter, an embedded image, or `mode="raster"`). Rewrite it as plain vector SVG, or pass a stub `svgAdapter`.
- **`font download failed` or a network timeout.** `'preset-ko'` fetches from a CDN and the server has no internet access. Ship `.ttf` files with the app and pass their bytes.
- **Korean text shows as boxes.** `webFonts: false` was set, or the font bytes passed do not contain Korean glyphs. Use the preset or a font that covers the script.
- **Memory grows across a long batch.** The font cache is kept on purpose. Call `disposeFontCache()` when the batch ends, not between renders.

## Try it

- Example file: [examples/guide/37-node-ssr.ts](../../examples/guide/37-node-ssr.ts)
- Run it: `npx vite-node --config vitest.config.ts examples/guide/37-node-ssr.ts` uses the preset font; add one or two `.ttf` paths (`… 37-node-ssr.ts Regular.ttf Bold.ttf`) to render from local bytes with no network.
- Rendered PDF: the script writes `examples/output/guide-37-node-ssr.pdf` and prints the page count and the number of diagnostics.

## Related

- [Rendering API](./35-rendering-api.md): the five render functions and what each returns.
- [Web Worker](./36-web-worker.md): the same no-DOM rules inside a browser worker.
- [Font manifest](./26-font-manifest.md): naming font files and weights in `webFonts`.
- [woff2 add-on](./27-woff2-addon.md): what `import 'behavon-jspdfex/woff2'` enables.
- [Svg](./20-svg.md): which SVG features stay vector and which force a raster fallback.
