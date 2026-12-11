# Web Worker

> Render a PDF in a module Web Worker so a long document does not freeze the page, and send the bytes back to the main thread.

**You will learn**

- How to build and render the document inside a worker with `renderPdfToBytes`.
- How to pass the result to the page without copying it, and how to show or download it there.
- Which options do not work in a worker and what to use instead.

## What it is

A Web Worker is a script that the browser runs on a separate thread. Code on the main thread, where the page lives, keeps responding to clicks and scrolling while the worker is busy. Rendering a PDF is pure computation: layout, text measurement and font embedding. A report with many pages or a large table can take hundreds of milliseconds, and on the main thread that time shows as a frozen page.

behavon-jspdfex needs no DOM to render, so the whole render can move into a worker. The pattern has three parts: the page sends plain data, the worker builds the node tree and calls `renderPdfToBytes`, and the worker posts the resulting `Uint8Array` back. Only two things depend on the page and must change: the `downloadPdf` call and `webFonts: 'from-page'` (raster SVG also needs a page bridge; see below).

The worker is a "module worker" (`type: 'module'`), so it can `import` from `behavon-jspdfex` like any other file.

## Minimal example

```ts
// worker.ts — runs in the worker
import { Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';

self.onmessage = async (e: MessageEvent<{ title: string }>) => {
  const tree = Document({ title: e.data.title }, Page({ p: 48 }, Text({ size: 24, bold: true }, e.data.title)));
  const bytes = await renderPdfToBytes(tree, { webFonts: 'preset-ko' });
  self.postMessage(bytes, { transfer: [bytes.buffer] });
};
```

```ts
// main.ts — runs on the page
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
worker.onmessage = (e: MessageEvent<Uint8Array>) => {
  const url = URL.createObjectURL(new Blob([e.data as BlobPart], { type: 'application/pdf' }));
  (document.getElementById('preview') as HTMLIFrameElement).src = url;
};
worker.postMessage({ title: 'Latency report' });
```

You get one A4 page with the title in large bold text, shown in an `<iframe>` on the page. The page never stops responding while the worker renders. The worker file is a `.ts` file, so it writes nodes in the function form (`Page({ p: 48 }, ...)`); in a `.tsx` file the same tree is JSX (see [DSL without JSX](./39-dsl-without-jsx.md)).

## Step by step

1. **Create a module worker.** `new Worker(url, { type: 'module' })` lets the worker file use `import`. With Vite, `new URL('./worker.ts', import.meta.url)` finds and bundles the file. Create the worker once and reuse it; starting a worker costs more than one render.

2. **Send data, not nodes.** `postMessage` copies its argument with structured clone, which cannot copy functions. A tree with a `header` function, a table `cell` renderer or a `Custom` `paint` fails to send. Post the raw data (rows, titles, options) and build the tree inside the worker:

   ```ts
   worker.postMessage({ id: 1, title: 'Latency report', rows });
   ```

3. **Render with `renderPdfToBytes`.** It returns a `Uint8Array` and needs no `document`, `window` or `Blob` URL. If you also want the page count or the layout diagnostics, use `renderPdf` and read `blob.arrayBuffer()`; see [Rendering API](./35-rendering-api.md).

4. **Transfer the bytes.** The second argument of `postMessage` is a list of buffers to hand over instead of copying. After `postMessage(result, [bytes.buffer])` the worker's copy is empty, so do not read `bytes` afterwards:

   ```ts
   self.postMessage({ id, ok: true, bytes }, [bytes.buffer]);
   ```

5. **Show or download on the main thread.** `downloadPdf` needs the page and does not run in a worker. On the page, wrap the bytes in a `Blob`, make a URL with `URL.createObjectURL`, and set it as an `<iframe>` `src` or as the `href` of an `<a download>`. Call `URL.revokeObjectURL` on the previous URL before you create the next one.

6. **Pick a font source the worker can reach.** `webFonts: 'from-page'` reads the page's `@font-face` rules and throws in a worker. Use `'preset-ko'` (downloaded and cached in the worker's own CacheStorage), or a manifest with URLs or bytes ([Font manifest](./26-font-manifest.md)). Font bytes count as data and can be posted to the worker.

7. **Add an id to every request.** A worker answers in order, but a page can send two requests before the first answer arrives. Put an `id` in the request, echo it in the response, and match them on the page.

## Options

| Option | Where | Works in a worker | Notes |
| --- | --- | --- | --- |
| `renderPdfToBytes`, `renderPdf`, `renderPdfToBlob`, `measurePdf` | call in the worker | yes | Pure computation. `renderPdfToBytes` is the simplest to post back. |
| `downloadPdf` | main thread only | no | Needs `document`. Post the bytes and download on the page. |
| `webFonts: 'preset-ko'` or omitted | render config | yes | Downloads with `fetch` and caches with the worker's `caches`. |
| `webFonts: { families }` | render config | yes | URLs or `Uint8Array` bytes. Bytes can be posted from the page. |
| `webFonts: 'from-page'` | render config | no | Throws: needs the page's stylesheets. The example swaps it for `'preset-ko'`. |
| `import 'behavon-jspdfex/woff2'` | worker | with a decoder | Browsers have no Brotli; call `installWoff2({ decodeBrotli })` in the worker. See [woff2 add-on](./27-woff2-addon.md). |
| `<Svg>` raster fallback | render | not on its own | A worker has `OffscreenCanvas` but cannot decode SVG: Chromium's `createImageBitmap` rejects SVG blobs and there is no `Image`. Pass a `svgAdapter` that asks the page to rasterize and posts the PNG back, as the showcase worker does ([svg-raster-bridge.ts](../../examples/showcases/memory-stress-and-worker-bench/svg-raster-bridge.ts)). |
| `postMessage(msg, [bytes.buffer])` | worker | yes | Transfers the buffer without a copy. |
| `type: 'module'` | `new Worker` | required | Lets the worker `import`. With Vite also set `worker: { format: 'es' }`. |

## Common mistakes

- **`DataCloneError` when posting to the worker.** The message holds a node tree with a function prop (`header`, `cell`, `paint`). Post data and build the tree in the worker, or post a JSON template ([JSON templates](./38-json-templates.md)).
- **`webFonts 'from-page' needs a DOM`.** The render config asks for the page's fonts inside the worker. Use `'preset-ko'` or a font manifest.
- **`downloadPdf needs a browser`.** It was called in the worker. Post the bytes and download on the page with an `<a download>`.
- **The bytes arrive empty on the page.** The worker read or reused `bytes` after transferring `bytes.buffer`. Transfer last, and never touch the array again.
- **Vite build fails or the worker does not start.** The worker is bundled in the default IIFE format, which cannot split code for the font add-ons. Set `worker: { format: 'es' }` in `vite.config.ts`.
- **Two quick clicks show the wrong PDF.** Responses were matched by arrival order. Give every request an `id` and check it on the page.
- **`SVG rasterization needs createImageBitmap or Image support`.** A raster `<Svg>` (`mode="raster"`, or a `filter`, `image`, `pattern` or `mask` in auto mode) was rendered inside the worker, which cannot decode SVG. Pass a `svgAdapter` that rasterizes on the page, as in the row above.

## Try it

- Example files: [examples/guide/36-web-worker/worker.ts](../../examples/guide/36-web-worker/worker.ts) (worker) and [examples/guide/36-web-worker/main.ts](../../examples/guide/36-web-worker/main.ts) (page). Bundle them with a module-worker-capable bundler such as Vite; the main file expects a `#render` button, a `#status` span and a `#preview` iframe.
- Playground: run `npm run playground`, pick any example and press **Render in Worker**. The same pattern renders the example in a worker and reports the main-thread frame rate while it works.
- Rendered PDF: this page has no registered example, so `npm run examples:render` writes nothing for it. Use the playground button above to see the result.

## Related

- [Rendering API](./35-rendering-api.md): what `renderPdfToBytes` returns compared to `renderPdf` and `downloadPdf`.
- [Node (SSR)](./37-node-ssr.md): the same no-DOM rules on a server.
- [JSON templates](./38-json-templates.md): a way to post a whole document to a worker as data.
- [Font manifest](./26-font-manifest.md): font URLs or bytes that work without the page.
- [woff2 add-on](./27-woff2-addon.md): how to supply a Brotli decoder in the browser.
