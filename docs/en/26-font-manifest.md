# Font manifest

> `webFonts: { families }` lists your own font files, as URLs or bytes, one family at a time, and behavon-jspdfex embeds only the weights the document uses.

**You will learn**

- How to list a family with one file per weight, or with a single file.
- Which weights are downloaded, how a missing weight is replaced, and how several families share one page.
- Which file formats work (`.ttf`, `.woff`), which need an add-on (`.woff2`, variable fonts), and which are rejected (`.otf`).

## What it is

The Korean preset is one fixed font. When you need a different one, a corporate font, a font you host yourself, or a font for another script, you tell behavon-jspdfex where the files are. That list is called a font manifest: an object under `webFonts` with a `families` map and, optionally, a cache name.

Each family is a name you will later use in `font="Name"`, plus its files. A file is a URL string or a `Uint8Array` of bytes. The first family in the map becomes the default font of the document. behavon-jspdfex downloads a file only when some text actually needs that family and weight, converts it to the form a PDF can embed, and keeps the result in memory for the next render.

## Minimal example

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Font manifest">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>Quarterly report</Text>
        <Text size={13}>Drawn with the fonts listed in webFonts.families.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'manifest.pdf', {
  webFonts: {
    cacheStorageName: 'my-app-fonts-v1',
    families: {
      Pretendard: {
        normal: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/Pretendard-Regular.woff',
        bold: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/Pretendard-Bold.woff',
      },
    },
  },
});
```

You get one A4 page with a bold title and a regular line, both in Pretendard, downloaded from the two URLs above and nowhere else. (px on this page means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **List a family with one file per weight.** The value of a family is an object whose keys are style names: `normal`, `bold`, `semibold`, `medium`, `light`, and their slanted forms `italic`, `bolditalic`, `semibolditalic`, `mediumitalic`, `lightitalic`. You may list only the ones you have.

   ```tsx
   families: {
     Inter: { normal: '/fonts/Inter-Regular.ttf', semibold: '/fonts/Inter-SemiBold.ttf', bold: '/fonts/Inter-Bold.ttf' },
   }
   ```

2. **Only the pairs you use are downloaded.** Before loading, behavon-jspdfex collects every (family, weight) pair that appears in the document: `bold` asks for `bold`, `semibold` for `semibold`, `weight="medium"` for `medium`, `weight={300}` for `light`, `italic` adds `italic`. A pair that is not in your list is replaced by the nearest one you do have, so `semibold` falls back to `bold`, then `medium`, then `normal`. A file that no text needs is never fetched. The pairs include text you do not write as `Text` children: table data, headers and footers, the nodes table `cell` and `footer` functions return, form values, placeholders and options, `ProgressBar` labels and `<text>` in vector SVG. They also include the nodes the `Flow` header, footer and watermark functions return. When some non-Latin characters have no glyph in the files loaded so far, the other families are fetched in order (the default family first, then the manifest order) in the same weight, until every such character has a glyph; families after that are not fetched. So a Latin default font with a Korean second family draws Korean text with the second family without any other setup.

3. **Give a single file for a one-weight family.** A string or a `Uint8Array` instead of an object means "this is the `normal` file". Bold text in that family is drawn with the normal file. If that single file is a variable font, the [Variable font add-on](./28-variable-font-addon.md) generates the other weights from it.

   ```tsx
   families: { Mono: '/fonts/JetBrainsMono-Regular.ttf' }
   ```

4. **Use several families.** Pick one per text with `font="Name"`. Text without `font` uses the first family in the map. A character that a family does not have, Korean in a Latin-only font for example, is drawn character by character with the first family that has it: the default family first, then the other families in the order of the map. So the order only matters when several families have the same character.

   ```tsx
   <Text font="Inter" size={18}>Acme Cloud 월간 요약</Text>  {/* Latin from Inter, Hangul from the first family */}
   ```

5. **Pass bytes instead of URLs.** In Node, read the file yourself; in the browser, fetch it or import it as an asset. The same `Uint8Array` object is converted once and reused.

   ```ts
   import { readFileSync } from 'node:fs';
   families: { Pretendard: { normal: new Uint8Array(readFileSync('fonts/Pretendard-Regular.ttf')) } }
   ```

6. **Name a cache.** `cacheStorageName` makes the browser keep downloaded files in CacheStorage under that name, so the next page load does not download again. Without it, files live only in memory for the current page. Change the name or the URL when you ship a different font file.

7. **Know the formats.** behavon-jspdfex looks at the file content, not the extension. TrueType (`.ttf`) and WOFF (`.woff`) work out of the box. `.woff2` needs the [woff2 add-on](./27-woff2-addon.md). CFF-based OpenType, which is what most `.otf` files are, is rejected with an error, because the PDF engine embeds TrueType outlines only. Use the `.ttf` or `.woff` build of the same font.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `families` | `Record<string, FamilySources>` | required | Family name → its files. The first key is the default font unless the theme sets `font.family`. |
| `families[name]` as an object | `Partial<Record<FontStyleKey, string \| Uint8Array>>` | – | One file per style key (`normal`, `bold`, `semibold`, `medium`, `light`, `italic`, `bolditalic`, `semibolditalic`, `mediumitalic`, `lightitalic`). |
| `families[name]` as a string | `string` | – | A URL. Loaded as `normal`; a variable font is instanced per weight with the add-on. |
| `families[name]` as bytes | `Uint8Array` | – | File content you loaded yourself. Same rules as a URL, no network. |
| `cacheStorageName` | `string` | none | Browser CacheStorage name for the downloaded files. Omitted: memory only. |
| `chunksOf` | `Record<string, string>` | none | Maps a subset family to its parent family so both load together. Filled in by [Fonts from the page](./29-fonts-from-page.md); you rarely write it. |

## Common mistakes

- **"CFF-based OpenType (OTTO) is not supported by jsPDF".** The file is an `.otf` with CFF outlines. Download the TrueType (`.ttf`) or `.woff` build of the font instead.
- **"unknown font format (expected TrueType or WOFF 1.0)".** The URL did not return a font. Often it is a 404 page or an HTML redirect. Open the URL in a browser tab and check what comes back.
- **"font download failed (403)" or a CORS error in the browser.** The server did not allow your origin to read the file. Host the font on your own origin, or on a CDN that sends `Access-Control-Allow-Origin` (jsDelivr does).
- **Bold text looks regular.** The family has no `bold` key, or you gave a single static file. Add the bold file, or give one variable font with the [Variable font add-on](./28-variable-font-addon.md).
- **Korean disappears in a `font="Inter"` text.** Inter has no Hangul, and no other family in `families` has it either. Add a family with Hangul to `families`; its position does not matter.
- **".woff2 needs the on-demand unpacker".** A file is `.woff2`. Add `import 'behavon-jspdfex/woff2'`; see the [woff2 add-on](./27-woff2-addon.md). In Node the core also tries to load the add-on by itself when the package is installed, but a bundled browser build cannot, so always write the import.

## Try it

- Example file: [examples/guide/26-font-manifest.tsx](../../examples/guide/26-font-manifest.tsx)
- Playground: run `npm run playground` and choose **26 · Font manifest** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-26-font-manifest.pdf` (or `ko/`). That render replaces the font settings with the Korean preset (`examples/render-all.ts`), so it shows the layout, not the manifest.

## Related

- [English practice exam](./csat-english.md): bundled static TTFs, explicit Korean/English families, browser URLs and Node byte sources.
- [Korean font preset](./25-korean-font-preset.md): what you get with no manifest at all.
- [woff2 add-on](./27-woff2-addon.md): when your files are `.woff2`.
- [Variable font add-on](./28-variable-font-addon.md): one file, every weight.
- [Fonts from the page](./29-fonts-from-page.md): let behavon-jspdfex build the manifest from your page's `@font-face`.
- [Node (SSR)](./37-node-ssr.md): reading font bytes from disk on the server.
