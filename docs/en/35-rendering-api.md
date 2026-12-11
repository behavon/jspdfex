# Rendering API

> Five functions turn a `Document` tree into a result: `downloadPdf`, `renderPdf`, `renderPdfToBlob`, `renderPdfToBytes`, and `measurePdf`. They take the same tree and the same config and differ only in what they return.

**You will learn**

- Which function to call in the browser, in a Web Worker, in Node, and in tests.
- What each function returns and which ones include the diagnostics.
- How the shared render config and the shared result object look.

## What it is

Every page of this manual ends its example with a render call. There are five of them because PDFs are used in different places. In a browser you usually want a download or a preview. In a Web Worker or in Node you want raw bytes to post or to write to disk. In a test you want to know whether the layout fits, without producing a file at all.

All five take the tree as the first argument and an optional config, described on the other pages of this manual, as the last argument. All five are `async`. The four that produce a PDF do the same work and return the same bytes; only the wrapper differs. `measurePdf` stops after layout and is much faster.

## Minimal example

```tsx
import { Document, Page, Text, renderPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Rendering API">
    <Page p={48}>
      <Text size={20} bold>Hello</Text>
    </Page>
  </Document>
);

const { blob, pageCount, diagnostics } = await renderPdf(<Report />);
document.querySelector('iframe')!.src = URL.createObjectURL(blob);
console.log(pageCount, diagnostics.length);   // 1 0
```

The PDF appears in an `iframe` on the page, and the console prints the page count and the number of overflow diagnostics.

## Step by step

1. **Download in the browser: `downloadPdf(tree, fileName, config?)`.** Renders, triggers a download under `fileName`, and resolves with `{ pageCount, totalPages, diagnostics, hasOverflow }`. It needs `document` and `URL`, so it throws outside a browser.

   ```tsx
   await downloadPdf(<Report />, 'report.pdf');
   ```

2. **Preview and inspect: `renderPdf(tree, config?)`.** Returns the same result object plus `blob`, a `Blob` of type `application/pdf`. Use it when you want to show the PDF and read the diagnostics in one call.

3. **Only the Blob: `renderPdfToBlob(tree, config?)`.** Returns the `Blob` and nothing else. Handy for uploads or `URL.createObjectURL` when you do not need the numbers.

4. **Only the bytes: `renderPdfToBytes(tree, config?)`.** Returns a `Uint8Array`. This is the function for Node, where you write it with `fs.writeFileSync`, and for Web Workers, where you post it back with `postMessage(bytes, [bytes.buffer])`. See [Node (SSR)](./37-node-ssr.md) and [Web Worker](./36-web-worker.md).

   ```ts
   const bytes = await renderPdfToBytes(tree, { webFonts: 'preset-ko' });
   writeFileSync('report.pdf', bytes);
   ```

5. **Check without a PDF: `measurePdf(tree, config?)`.** Runs filters, fonts, and layout, but draws nothing. Returns `{ pageCount, totalPages, diagnostics, hasOverflow }`. Use it in tests and CI; after the first call fonts stay loaded, so it takes milliseconds.

   ```tsx
   const m = await measurePdf(<Report rows={rows} />, { onOverflow: () => {} });
   expect(m.hasOverflow).toBe(false);
   ```

6. **Read the result.** `pageCount` is the number of pages in the output, after the `pages` filter. `totalPages` is the number of pages the layout produced before that filter. `diagnostics` is the list of overflows and warnings (see [Overflow diagnostics](./31-overflow-diagnostics.md)) and `hasOverflow` is `true` when it holds an overflow with `severity: 'error'`. With warnings (`HEADING_SEPARATED`) only, it is `false`. `renderPdf` adds `blob`.

7. **Use one config everywhere.** The config object is the same `RenderPdfConfig` for all five functions: `paper`, `webFonts`, `theme`, filters, flags, `onOverflow`, `security`, and so on. Build it once and pass it to `measurePdf` in tests and to `renderPdfToBytes` in production.

## Options

The five functions:

| Function | Returns | Makes a PDF | Where to use it |
| --- | --- | --- | --- |
| `downloadPdf(tree, fileName, config?)` | `Promise<MeasurePdfResult>` | yes, and downloads it | A "Save PDF" button in the browser. |
| `renderPdf(tree, config?)` | `Promise<RenderPdfResult>` | yes | Browser preview together with the diagnostics. |
| `renderPdfToBlob(tree, config?)` | `Promise<Blob>` | yes | When only a `Blob` is needed. |
| `renderPdfToBytes(tree, config?)` | `Promise<Uint8Array>` | yes | Node and Web Workers. |
| `measurePdf(tree, config?)` | `Promise<MeasurePdfResult>` | no | Tests and CI. |

Fields of the result objects:

| Field | Type | In | What it holds |
| --- | --- | --- | --- |
| `pageCount` | `number` | `MeasurePdfResult`, `RenderPdfResult` | Pages in the output, after the `pages` filter. |
| `totalPages` | `number` | `MeasurePdfResult`, `RenderPdfResult` | Pages the layout produced, before the `pages` filter. |
| `diagnostics` | `LayoutDiagnostic[]` | `MeasurePdfResult`, `RenderPdfResult` | Overflow (`error`) and warning (`warning`) diagnostics. Empty when everything fits and there is no warning. |
| `hasOverflow` | `boolean` | `MeasurePdfResult`, `RenderPdfResult` | `diagnostics.some((d) => d.severity === 'error')`. Warnings are not counted. |
| `blob` | `Blob` | `RenderPdfResult` | The PDF as `application/pdf`. |

The `config` argument is a `RenderPdfConfig`; its options are documented on the pages listed under Related.

## Common mistakes

- **`downloadPdf needs a browser; use renderPdfToBytes elsewhere`.** You called `downloadPdf` in Node or in a Worker. Use `renderPdfToBytes` there and send or save the bytes.
- **`renderPdfToBytes` does not tell me about overflows.** It returns only bytes. Pass `onOverflow` in the config, or call `measurePdf` first with the same config.
- **`pageCount` is smaller than the pages I see in the header.** The config has a `pages` filter. `totalPages` is the number before the filter and the one the header shows.
- **`measurePdf` is slow on the first call.** Fonts are downloaded and parsed once. Later calls reuse them. Pass font bytes in `webFonts` to avoid the download; see [Font manifest](./26-font-manifest.md).
- **`measurePdf` shows no flags and no images.** It draws nothing, so `flags`, image bytes, and SVG rasterization are not used. Render to see them.

## Try it

- Example file: [examples/guide/35-rendering-api.tsx](../../examples/guide/35-rendering-api.tsx)
- Playground: run `npm run playground` and choose **35 · Rendering API** in the example list. The **Render**, **Measure only**, and **Download** buttons call `renderPdf`, `measurePdf`, and `downloadPdf` on the same tree. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-35-rendering-api.pdf` (or `ko/`).

## Related

- [Overflow diagnostics](./31-overflow-diagnostics.md): the `diagnostics` array and `onOverflow`.
- [Output options and security](./34-output-options-and-security.md): the file name and the `security` and `imageCompression` options.
- [Web Worker](./36-web-worker.md): `renderPdfToBytes` in a module Worker.
- [Node (SSR)](./37-node-ssr.md): `renderPdfToBytes` on the server.
- [Getting started](./01-getting-started.md): the first `downloadPdf` call.
