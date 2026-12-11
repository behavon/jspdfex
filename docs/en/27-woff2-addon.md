# woff2 add-on

> `import 'behavon-jspdfex/woff2'` lets behavon-jspdfex read `.woff2` font files; Node needs nothing more, while the browser also needs a Brotli decoder passed to `installWoff2`.

**You will learn**

- Why `.woff2` needs an add-on while `.ttf` and `.woff` do not.
- The one import that is enough in Node, and the extra `installWoff2({ decodeBrotli })` call in the browser.
- Where `.woff2` files show up (your manifest, the page's `@font-face`) and what the add-on cannot open.

## What it is

`.woff2` is the smallest web font format. It compresses a font with Brotli, a compression method that browsers can decode for downloads but do not expose to scripts. behavon-jspdfex's core has no Brotli decoder, so that the core stays small and free of dependencies. The code that unpacks `.woff2` lives in a separate entry point, called an add-on: `behavon-jspdfex/woff2`.

Importing the add-on once registers it with the font loader. From then on every `.woff2` file in a [Font manifest](./26-font-manifest.md), or found by [Fonts from the page](./29-fonts-from-page.md), is unpacked to TrueType and embedded like any other font. In Node the add-on decodes Brotli with the built-in `node:zlib`. In the browser you pass a decoder of your choice.

## Minimal example

```tsx
import { writeFileSync } from 'node:fs';
import { Document, Page, Col, Text, renderPdfToBytes } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';

const Report = () => (
  <Document title="woff2 add-on">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>WOFF2 fonts</Text>
        <Text size={13}>Both weights on this page come from .woff2 files.</Text>
      </Col>
    </Page>
  </Document>
);

const bytes = await renderPdfToBytes(<Report />, {
  webFonts: {
    families: {
      Pretendard: {
        normal: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff2/Pretendard-Regular.woff2',
        bold: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff2/Pretendard-Bold.woff2',
      },
    },
  },
});
writeFileSync('woff2.pdf', bytes);
```

Run in Node, this writes one A4 page whose title and body line are Pretendard, taken from two `.woff2` files that are about 30% smaller than the `.woff` versions. (px on this page means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Import the add-on once, before the first render.** The import has a side effect: it registers the unpacker. Put it at the top of the file that renders, next to the `behavon-jspdfex` import. Nothing else changes in your code. In Node you are done.

   ```ts
   import 'behavon-jspdfex/woff2';
   ```

2. **In the browser, pass a Brotli decoder.** The browser's built-in decompression has no Brotli, so a `.woff2` met in the browser fails with "no Brotli decoder in this runtime". Call `installWoff2` with a `decodeBrotli` function. It receives the compressed bytes and the expected size and returns the decompressed bytes, or a Promise of them. Any Brotli decoder works; the `brotli-dec-wasm` package is one choice.

   ```ts
   import { installWoff2 } from 'behavon-jspdfex/woff2';
   import { decompress } from 'brotli-dec-wasm'; // any Brotli decoder; follow that package's own setup

   installWoff2({ decodeBrotli: (bytes) => decompress(bytes) });
   ```

3. **Use `.woff2` where you use any font.** Put `.woff2` URLs or bytes in a manifest, as in the minimal example. With `webFonts: 'from-page'`, a `@font-face` that offers only a `.woff2` source is unpacked by the add-on too; when a rule offers several formats, behavon-jspdfex prefers `.ttf`, then `.woff`, then `.woff2`.

4. **Load the add-on only where it is needed.** It is a separate module, so pages that never render a `.woff2` do not pay for it. You can also import it lazily right before rendering:

   ```ts
   const { installWoff2 } = await import('behavon-jspdfex/woff2');
   installWoff2({ decodeBrotli });
   ```

5. **Workers have their own module graph.** If you render in a Web Worker, import the add-on, and install the decoder, inside the worker script. An import in the main thread does not reach the worker.

6. **Know what it cannot open.** A `.woff2` that wraps a TrueType Collection (`ttcf`) is rejected. A `.woff2` that wraps CFF outlines, which is how many `.otf`-based fonts are packaged, unpacks but cannot be embedded, because the PDF engine embeds TrueType outlines only. Plain `.woff` (version 1) never needs this add-on.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `import 'behavon-jspdfex/woff2'` | module import | – | Registers the `.woff2` unpacker. In Node it is ready to use. |
| `installWoff2(options?)` | `(options?: Woff2UnpackOptions) => void` | called by the import | Registers the unpacker again with your options. Call it in the browser to supply a decoder. |
| `options.decodeBrotli` | `(compressed: Uint8Array, uncompressedSize: number) => Uint8Array \| Promise<Uint8Array>` | `node:zlib` in Node, none in the browser | The Brotli decoder used for every `.woff2`. |
| `unpackWoff2(bytes, options?)` | `(woff2: Uint8Array, options?) => Promise<Uint8Array>` | – | Unpacks one `.woff2` to TrueType bytes yourself, for example to pass them as bytes in a manifest. |

## Common mistakes

- **".woff2 needs the on-demand unpacker: add `import 'behavon-jspdfex/woff2'`".** The import is missing, or it sits in a file that runs after the render started. Add it at the top of the entry file that renders. In Node the core also tries to load the add-on by itself when the package is installed, but a bundled browser build cannot, so always write the import.
- **"no Brotli decoder in this runtime" in the browser.** The add-on is imported but has no decoder. Call `installWoff2({ decodeBrotli })` before rendering.
- **Works on the main page, fails inside a Web Worker.** The worker did not import the add-on. Import it, and install the decoder, in the worker script.
- **".woff2 unpack failed: TrueType Collections (ttcf) are not supported".** The file holds several fonts. Use a `.woff2` or `.ttf` that holds one font.
- **A `.woff2` made from an `.otf` unpacks but fails while the PDF is written.** The file wraps CFF outlines, which the PDF engine cannot embed. Use the TrueType build of that font.

## Try it

- Example file: [examples/guide/27-woff2-addon.tsx](../../examples/guide/27-woff2-addon.tsx)
- Playground: run `npm run playground` and choose **27 · woff2 add-on** in the example list. Switch **Language** to compare English and Korean. In the browser the page draws only after a Brotli decoder has been installed, as in step 2. The playground does not install one, so there this example shows the unpacker error; open the rendered PDF below to see the result.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-27-woff2-addon.pdf` (or `ko/`). That render replaces the font settings with the Korean preset (`examples/render-all.ts`), so it shows the layout, not the `.woff2` files.

## Related

- [Font manifest](./26-font-manifest.md): where the `.woff2` URLs or bytes go.
- [Variable font add-on](./28-variable-font-addon.md): the other add-on; a variable `.woff2` needs both.
- [Fonts from the page](./29-fonts-from-page.md): `.woff2` sources found in your page's `@font-face`.
- [Web Worker](./36-web-worker.md): importing add-ons inside a worker.
- [Node (SSR)](./37-node-ssr.md): the import alone is enough on the server.
