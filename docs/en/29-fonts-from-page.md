# Fonts from the page

> `webFonts: 'from-page'` reads the `@font-face` rules of the web page you are on and embeds those same fonts in the PDF, picking only the subset files whose characters the document uses.

**You will learn**

- How to make the PDF use the fonts your web app already loads, with no font files to prepare.
- Which `@font-face` rules, sources, weights and `unicode-range` subsets are picked.
- Where it does not work (Web Workers, Node, stylesheets without CORS) and what happens then.

## What it is

A web app usually declares its fonts once, in CSS, with `@font-face` rules: a family name, a weight, a file URL, and sometimes a `unicode-range` that says which characters that file covers. `webFonts: 'from-page'` reuses that work. Before rendering, behavon-jspdfex scans the page's stylesheets, collects the rules, and builds the same kind of list you would write by hand in a [Font manifest](./26-font-manifest.md).

It keeps only sources a PDF can embed (`.ttf`, `.woff`, `.woff2`), maps CSS weights to behavon-jspdfex styles, and, for fonts split into `unicode-range` subsets, downloads only the pieces that contain characters the document actually uses. The result: the PDF shows the same typeface as the screen, and a Korean document pulls in only the Korean pieces. This option needs the page's `document`, so it is for the browser main thread.

## Minimal example

```html
<!-- index.html: the fonts the page already uses (served from the same origin, or from a CDN that allows CORS) -->
<style>
  @font-face { font-family: 'Pretendard'; font-weight: 400; src: url('/fonts/Pretendard-Regular.woff') format('woff'); }
  @font-face { font-family: 'Pretendard'; font-weight: 700; src: url('/fonts/Pretendard-Bold.woff') format('woff'); }
</style>
```

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Fonts from the page">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>Same font on screen and in the PDF</Text>
        <Text size={13}>This page's @font-face rules were reused without a manifest.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'from-page.pdf', { webFonts: 'from-page' });
```

You get one A4 page whose title uses the page's 700 face and whose body uses the 400 face, both downloaded from the URLs in the CSS. (px on this page means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Set `webFonts: 'from-page'`.** behavon-jspdfex walks every stylesheet of the page, including sheets pulled in with `@import`, and collects the `@font-face` rules. Nothing else in your code changes.

2. **Which sources are picked.** From each rule's `src`, behavon-jspdfex keeps the `url()` entries whose `format()` is `truetype`, `woff` or `woff2`, or, without a `format()`, whose file ends in `.ttf`, `.woff` or `.woff2`. When several are offered it prefers `.ttf`, then `.woff`, then `.woff2`. `opentype` (`.otf`), `embedded-opentype`, `svg` and `local()` entries are ignored. A family left with no usable source is dropped. A `.woff2` source needs the [woff2 add-on](./27-woff2-addon.md).

3. **How weights are read.** `font-weight: 400` (or `normal`) → `normal`, `500` → `medium`, `600` → `semibold`, `700` (or `bold`) → `bold`, `300` or less → `light`; `font-style: italic` adds `italic`. A range such as `font-weight: 100 900` marks the file as a variable font, handled by the [Variable font add-on](./28-variable-font-addon.md). If a family has both static and variable rules, the static ones are used.

4. **Subsets are picked by the characters you use.** Fonts served in pieces carry a `unicode-range` per rule. behavon-jspdfex collects every character that appears in the document, in text, table data, form labels and options, and downloads only the pieces whose range contains at least one of them. The ASCII range is always included, for page numbers and the table of contents.

5. **The default family.** Text without a `font` prop uses the first family in stylesheet order. To pick another, name it with `font="Family"` on the text, or set it once in the theme:

   ```tsx
   import { createTheme } from 'behavon-jspdfex';
   const theme = createTheme({ font: { family: 'Pretendard' } });
   await downloadPdf(<Report />, 'a.pdf', { webFonts: 'from-page', theme });
   ```

6. **Stylesheets you cannot read are skipped.** A browser lets a script read the rules of a stylesheet only if it comes from the same origin or is served with CORS headers. Other sheets are skipped, and behavon-jspdfex prints one warning in the console naming them: `behavon-jspdfex: webFonts 'from-page' skipped N cross-origin stylesheet(s) without CORS access`. The fonts declared there are not used.

7. **Caching and fallbacks.** Downloaded files are stored in CacheStorage under `behavon-jspdfex-page-fonts-v1`. If the page has no usable `@font-face` at all, the behavior is the same as omitting `webFonts`: the [Korean font preset](./25-korean-font-preset.md) loads when the document has non-Latin text. Outside the browser main thread, in a Web Worker or in Node, there is no `document`, and the render fails with `webFonts 'from-page' needs a DOM`; use `'preset-ko'` or a manifest there. `npm run examples:render` does exactly that for this example.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `webFonts: 'from-page'` | `string` | – | Build the font list from the page's `@font-face` rules at render time. Browser main thread only. |
| `theme.font.family` | `string` | first family on the page | Which page family is the default font. Set through `createTheme({ font: { family } })`. |
| `import 'behavon-jspdfex/woff2'` | module import | – | Required when a picked source is `.woff2`. In the browser also call `installWoff2({ decodeBrotli })`. |
| `import 'behavon-jspdfex/variable-font'` | module import | – | Required when a picked rule has a `font-weight` range. |
| `disposeFontCache()` | `() => void` | – | Frees the fonts kept in memory between renders. The CacheStorage copy stays. |

## Common mistakes

- **"webFonts 'from-page' needs a DOM" in a Web Worker or in Node.** There is no `document` there. Pass `'preset-ko'` or a [Font manifest](./26-font-manifest.md) instead.
- **A console warning about skipped cross-origin stylesheets, and the PDF uses other fonts.** The sheet that declares your fonts is on another origin without CORS headers. Serve it from your origin, or from a CDN that sends `Access-Control-Allow-Origin` (jsDelivr does), or write the same URLs in a manifest.
- **Korean in a `Flow` header or footer is missing, while the body is fine.** Header and footer are functions that run during layout, so their characters are not scanned and the Korean subset piece is not downloaded. Put the same characters in the body, or use a manifest.
- **The PDF ignores the page font and shows Helvetica or the preset.** The rule offers only `.otf`/`opentype`, `.eot`, `svg` or `local()` sources. Add a `.ttf`, `.woff` or `.woff2` source to the rule.
- **Bold text is not bold.** The page declares only the 400 face. Add a `font-weight: 700` rule, or a variable face with a weight range.
- **You replaced a font file but the PDF still shows the old one.** CacheStorage is keyed by URL. Change the URL (for example add `?v=2`) when the file changes.

## Try it

- Example file: [examples/guide/29-fonts-from-page.tsx](../../examples/guide/29-fonts-from-page.tsx)
- Playground: run `npm run playground` and choose **29 · Fonts from the page** in the example list. The playground page declares Pretendard 400/500/600/700, so those four faces appear in the PDF. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-29-fonts-from-page.pdf` (or `ko/`). Node has no page, so this render uses the preset instead.

## Related

- [Font manifest](./26-font-manifest.md): the hand-written form of what `'from-page'` builds; also the fallback for Workers and Node.
- [Korean font preset](./25-korean-font-preset.md): what loads when the page has no usable `@font-face`.
- [woff2 add-on](./27-woff2-addon.md): for pages that serve `.woff2`.
- [Variable font add-on](./28-variable-font-addon.md): for pages that serve one variable file.
- [Web Worker](./36-web-worker.md): why `'from-page'` is not available there and what to use.
