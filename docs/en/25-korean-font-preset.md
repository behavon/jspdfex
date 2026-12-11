# Korean font preset

> When your text contains Korean and you set nothing, behavon-jspdfex downloads the Pretendard font and embeds it, so the PDF shows Korean without any font setup.

**You will learn**

- Why Korean needs an embedded font and what behavon-jspdfex does about it when you set nothing.
- Which weights are downloaded, where they are cached, and how to force or turn off the preset.
- When a document uses the built-in Helvetica instead and downloads nothing.

## What it is

A PDF viewer guarantees only a handful of built-in fonts, and they cover Latin letters only. To show Korean, the PDF must carry a font that has Korean glyphs, called an embedded font. behavon-jspdfex ships a ready-made choice, called the Korean preset: Pretendard, an open-license font, in four weights (Regular, Medium, SemiBold, Bold), downloaded from the jsDelivr CDN as `.woff` files.

The rule is simple. If the option that controls fonts, called `webFonts`, is omitted and any text in the document has a character outside the Latin and common-symbol ranges, the preset loads and becomes the default font of the whole document. The scan covers more than `Text`: table data, form values, `ProgressBar` labels, `<text>` in vector SVG, and the nodes returned by table `cell` functions and by `Flow` header, footer and watermark functions. If every character is Latin, nothing is downloaded and the text is drawn with Helvetica, a font built into every viewer.

## Minimal example

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Korean font preset">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>월간 보고서</Text>
        <Text size={13}>이 문장은 설정 없이 Pretendard로 그려집니다. Latin text mixes in freely.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'korean.pdf');
```

You get one A4 page with a bold Korean title and a line of Korean and English, all in Pretendard, with no `webFonts` option in the code. (px on this page means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Write Korean and set nothing.** Before rendering, behavon-jspdfex scans every string in the document. One character outside the Latin ranges, Hangul for example, is enough: the preset loads and every `Text` without a `font` prop is drawn with Pretendard. Table headers, form fields, footnotes and the table of contents use the same default font.

2. **Only the weights you use are downloaded.** `bold` fetches Pretendard-Bold, `semibold` fetches SemiBold, `weight="medium"` fetches Medium, and plain text fetches Regular. A weight the preset does not have is replaced by the nearest one it has: `weight={300}` is drawn with Regular, and `italic` is drawn upright, because the preset has no Light or Italic files.

   ```tsx
   <Text bold>굵게 — Pretendard-Bold.woff</Text>
   <Text weight="medium">중간 — Pretendard-Medium.woff</Text>
   <Text>보통 — Pretendard-Regular.woff</Text>
   ```

3. **Latin-only documents download nothing.** Without a non-Latin character the document is drawn with Helvetica. You can also pick it on purpose with `font="helvetica"` in a Korean document, for a line that has only Latin characters:

   ```tsx
   <Text font="helvetica">Built-in Helvetica, no download</Text>
   ```

4. **Korean and English in one line need no care.** Pretendard has Latin glyphs too, so a mixed line is drawn with one font. When a text uses a font that lacks a character, that character is drawn by the default font instead, character by character.

5. **Force the preset.** `webFonts: 'preset-ko'` loads Pretendard even when the document has no Korean. Use it when a Latin-only page must look the same as the Korean pages next to it, or in a Web Worker, where the page's own fonts are not available.

   ```tsx
   await downloadPdf(<Report />, 'report.pdf', { webFonts: 'preset-ko' });
   ```

6. **The download happens once.** In the browser the `.woff` files are stored in CacheStorage under the name `behavon-jspdfex-fonts-v1`, so the next page load reads them from disk. Within one page or process the decoded fonts stay in memory, so a second render does not download or parse again. Call `disposeFontCache()` from `behavon-jspdfex` to free that memory when you are done producing PDFs.

7. **Turn web fonts off.** `webFonts: false` downloads nothing even when Korean is present. Korean characters then have no glyph source and will not show. Use this only for Latin-only output where you want to be sure no network request happens.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `webFonts` | `WebFontsOption` | omitted | The font setting of a render call (`downloadPdf`, `renderPdf`, `renderPdfToBytes`, `measurePdf`). The values below are all it accepts. |
| omitted | – | – | Korean preset when any character is outside the Latin ranges, otherwise Helvetica. |
| `'preset-ko'` | `string` | – | Always load the Pretendard preset (Regular, Medium, SemiBold, Bold from jsDelivr, cached as `behavon-jspdfex-fonts-v1`). |
| `false` | `boolean` | – | No web font at all. Non-Latin characters have no glyph source. |
| `'from-page'` | `string` | – | Reuse the web page's own `@font-face` fonts. See [Fonts from the page](./29-fonts-from-page.md). |
| `{ families, cacheStorageName }` | `WebFontConfig` | – | Your own font files. See [Font manifest](./26-font-manifest.md). |

## Common mistakes

- **Korean shows as blank or boxes.** `webFonts: false` is set, or Korean appears only in a `Text` with `font="helvetica"`. Remove the `false`, or drop the `font` prop so the default font draws it.
- **Korean in a `Flow` header or footer is missing, but the body is fine.** Header, footer and watermark text is scanned too: once with page-1 values before layout, and again for every page after layout. So the cause is the font choice, not the scan: the header text has `font="helvetica"`, or `webFonts` is a [Font manifest](./26-font-manifest.md) with no family that has Korean glyphs, which replaces the preset. A Latin-only body hides the problem. Drop the `font` prop, add a Korean family to the manifest, or set `webFonts: 'preset-ko'`.
- **The first render takes seconds.** Four `.woff` files are about 4.5 MB in total. The second render is fast because of the cache. If it matters, use fewer weights, or a smaller subset font through the [Font manifest](./26-font-manifest.md).
- **"font download failed" or a network error.** The page cannot reach jsDelivr (offline, a corporate proxy, or a Content-Security-Policy that blocks `cdn.jsdelivr.net`). Host the font yourself and pass it as a [Font manifest](./26-font-manifest.md).
- **`italic` looks upright and `weight={300}` looks regular.** The preset has no Italic or Light files, so the nearest weight is used. Supply those files in a manifest, or use one variable font through the [Variable font add-on](./28-variable-font-addon.md).

## Try it

- Example file: [examples/guide/25-korean-font-preset.tsx](../../examples/guide/25-korean-font-preset.tsx)
- Playground: run `npm run playground` and choose **25 · Korean font preset** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-25-korean-font-preset.pdf` (or `ko/`).

## Related

- [Font manifest](./26-font-manifest.md): use your own `.ttf`/`.woff` files instead of the preset.
- [Fonts from the page](./29-fonts-from-page.md): reuse the fonts your web page already loads.
- [Variable font add-on](./28-variable-font-addon.md): get Light and other weights from one file.
- [Text](./13-text.md): the `bold`, `semibold`, `weight` and `font` props that decide which weight is loaded.
- [Node (SSR)](./37-node-ssr.md): the preset works in Node too; CacheStorage does not exist there.
