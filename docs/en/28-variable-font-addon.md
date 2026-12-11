# Variable font add-on

> `import 'behavon-jspdfex/variable-font'` lets one variable font file stand in for every weight: behavon-jspdfex generates a static font for each weight the document uses and embeds those.

**You will learn**

- What a variable font is and why a PDF cannot embed it as is.
- How to point a family at one variable file and which weights come out of it.
- What is embedded, what is cached, and where the add-on stops (`.woff2`, CFF2, other axes).

## What it is

A variable font is a single file whose letter shapes change continuously along one or more axes; the common one is weight, called `wght`, from thin to black. On the web one such file replaces a whole set of static files. A PDF viewer, however, cannot read those axes: a PDF embeds fixed TrueType outlines only.

The add-on closes that gap. When a family in your [Font manifest](./26-font-manifest.md) is given as a single file and that file is a variable font, the add-on computes a static font, called an instance, at the weight each text asks for. The document then embeds one ordinary font per weight used, so Light, Regular and Bold can all come from one download. Nothing is instanced for weights that do not appear on the page.

## Minimal example

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';
import 'behavon-jspdfex/variable-font';

const Report = () => (
  <Document title="Variable font add-on">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>One file, every weight</Text>
        <Text size={13} weight={300}>Light 300 and Bold 700, both from PretendardVariable.ttf.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'variable.pdf', {
  webFonts: {
    families: { Pretendard: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/public/variable/PretendardVariable.ttf' },
  },
});
```

You get one A4 page with a bold title and a thin line. The PDF contains two fonts, a 700 and a 300 instance, both generated from the single file above. (px on this page means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Import the add-on once, before the first render.** The import registers the instancer. It has no options and works the same in Node, in the browser and in a Web Worker, because it needs nothing from the runtime.

   ```ts
   import 'behavon-jspdfex/variable-font';
   ```

2. **Give the family as one file.** A string URL or a `Uint8Array`, not an object. behavon-jspdfex checks the file content for the variable-font table; if it is there, each weight the page uses is instanced. An object with style keys is never instanced, even when the file inside is variable.

   ```tsx
   families: { Pretendard: '/fonts/PretendardVariable.ttf' }   // instanced per weight
   families: { Pretendard: { normal: '/fonts/PretendardVariable.ttf' } }   // not instanced: normal only
   ```

3. **Know which weights come out.** Text props are first mapped to one of five style names, then to a `wght` value: `weight={300}` or less → `light` 300, plain → `normal` 400, `weight="medium"` → `medium` 500, `semibold` → `semibold` 600, `bold` or `weight={700}` and up → `bold` 700. `weight={350}` therefore gives 400, not 350. `italic` sets the `ital` axis to 1 when the font has one; otherwise the text stays upright. A value outside the font's axis range is clamped to the nearest end.

   ```tsx
   <Text weight={300}>Light 300</Text>
   <Text>Regular 400</Text>
   <Text weight="medium">Medium 500</Text>
   <Text semibold>SemiBold 600</Text>
   <Text bold>Bold 700</Text>
   ```

4. **What ends up in the PDF.** One static TrueType per (family, style) used, with the variation tables removed, so any viewer treats them as ordinary fonts. Each instance is computed once per file and style and reused by later renders in the same page or process; `disposeFontCache()` clears them.

5. **Variable fonts on your web page.** With [Fonts from the page](./29-fonts-from-page.md), a `@font-face` whose `font-weight` is a range such as `100 900` is treated as a variable source and handled by this add-on. If the page declares static faces for the same family too, the static ones win.

6. **A variable `.woff2` needs both add-ons.** The [woff2 add-on](./27-woff2-addon.md) unpacks the container, then this add-on instances the result. Import both.

7. **Choose between one variable file and several static files.** One file is one download and gives every weight, including Light, which the Korean preset lacks. Static files download less when you use one or two weights: Pretendard's variable `.ttf` is about 6.7 MB, a static `.woff` about 1.1 MB per weight.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `import 'behavon-jspdfex/variable-font'` | module import | – | Registers the instancer. No options. |
| `installVariableFont()` | `() => void` | called by the import | Registers the instancer again, if something replaced it. |
| `instanceVariableFont(ttf, location)` | `(ttf: Uint8Array, location: Record<string, number>) => Uint8Array` | – | Makes one static font yourself, for example `{ wght: 650 }`, to pass as bytes in a manifest. A file without variation tables is returned unchanged. |
| `readVariationAxes(ttf)` | `(ttf: Uint8Array) => { tag, min, def, max }[]` | – | Lists the axes a file has, with their ranges. |
| `WEIGHT_OF_STYLE` | `Record<string, number>` | `light 300, normal 400, medium 500, semibold 600, bold 700` | The style name → `wght` mapping used by the add-on. |

## Common mistakes

- **"variable font weights need the on-demand instancer: add `import 'behavon-jspdfex/variable-font'`".** The family is a single variable file and the import is missing. Add it at the top of the entry file that renders, or list static per-weight files instead. In Node the core also tries to load the add-on by itself when the package is installed, but a bundled browser build cannot, so always write the import.
- **Every weight looks the same.** The family is given as an object (`{ normal: 'Variable.ttf' }`), so it is loaded as `normal` only. Give the file as a plain string or bytes.
- **"missing glyf (CFF2 variable fonts are not supported)".** The variable font has CFF2 outlines. Use the TrueType build of the font.
- **`weight={350}` is not lighter than regular.** Weights are mapped to five names first; 350 maps to `normal` 400. Use `weight={300}` or less for Light.
- **The first render takes a few seconds.** A large variable file is downloaded and several instances are computed. Later renders reuse them. Use fewer weights, or static files, if the first render matters.
- **A variable `.woff2` fails with the woff2 message.** Both add-ons are needed; see the [woff2 add-on](./27-woff2-addon.md).

## Try it

- Example file: [examples/guide/28-variable-font-addon.tsx](../../examples/guide/28-variable-font-addon.tsx)
- Playground: run `npm run playground` and choose **28 · Variable font add-on** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-28-variable-font-addon.pdf` (or `ko/`). That render replaces the font settings with the Korean preset (`examples/render-all.ts`), so it shows the layout, not the variable file.

## Related

- [Font manifest](./26-font-manifest.md): the single-file family form this add-on acts on.
- [woff2 add-on](./27-woff2-addon.md): needed in addition for a variable `.woff2`.
- [Fonts from the page](./29-fonts-from-page.md): `font-weight: 100 900` rules on your page.
- [Korean font preset](./25-korean-font-preset.md): the preset has no Light; a variable font does.
- [Text](./13-text.md): the `weight`, `bold`, `semibold` and `italic` props that pick the instance.
