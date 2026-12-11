# Svg

> `Svg` draws an SVG markup string on the page, as PDF vector shapes when it can and as a picture when it must.

**You will learn**

- How to place SVG markup at a fixed size and keep it sharp at any zoom.
- Which SVG features become vectors, which are approximated, and when behavon-jspdfex falls back to a picture.
- How to render SVG text with your document font, and what raster mode needs in the browser and in Node.

## What it is

SVG is a text format for drawings: shapes, paths, and text described in markup. Chart libraries, icon sets, and design tools all export it. You give `Svg` the markup as a string, called `src`, plus a width and a height. behavon-jspdfex reads the markup and converts shapes, paths, transforms, and text into PDF drawing commands, so the result stays sharp when zoomed and the text stays selectable.

Some SVG features, such as blur filters or embedded pictures, have no PDF equivalent. For those, behavon-jspdfex can rasterize the SVG, that is, paint it to a picture and insert the picture. This needs a canvas, which browsers have and Node does not.

## Minimal example

```tsx
import { Document, Page, Svg, downloadPdf } from 'behavon-jspdfex';

const donut = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <circle cx="60" cy="60" r="44" fill="none" stroke="#E2E8F0" stroke-width="16"/>
  <circle cx="60" cy="60" r="44" fill="none" stroke="#2E5DCC" stroke-width="16" stroke-dasharray="180 276"/>
</svg>`;

const Report = () => (
  <Document title="Svg">
    <Page p={48}>
      <Svg src={donut} w={120} h={120} />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'svg.pdf');
```

You get one A4 page with a 120 px donut chart in the top-left corner of the content area: a light gray ring with a blue arc covering about two thirds of it, drawn as vector paths. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it markup and both sizes.** `src` must contain an `<svg>` element. `w` and `h` are both required, in px. The drawing's `viewBox` (or its `width`/`height` attributes) is scaled to fill exactly `w` × `h`, and anything outside that box is clipped. Write the markup as a template string; no library is needed.

2. **Let the mode decide, or force vectors.** `mode` is `'auto'` by default: the SVG becomes vectors unless the markup contains `<filter>`, any `<fe…>` element, `<image>`, `<pattern>`, `<mask>`, or `<foreignObject>`, in which case it is rasterized. `mode="vector"` always converts and skips what it cannot draw; use it when the SVG must render in Node. `mode="raster"` always rasterizes.

   ```tsx
   <Svg src={donut} w={120} h={120} mode="vector" />
   ```

3. **Know what vector mode draws.** Shapes `rect` (with `rx`/`ry`), `circle`, `ellipse`, `line`, `polyline`, `polygon`, and `path` with every command (`M L H V C S Q T A Z`); groups `g` with `transform` (`matrix`, `translate`, `scale`, `rotate`, `skewX`, `skewY`); `fill`, `stroke`, `stroke-width`, `opacity`, `fill-opacity`, `stroke-opacity`, `stroke-dasharray`, also inside `style=""`; colors as `#rgb`, `#rrggbb`, `rgb()`, `rgba()`, `none`, `currentColor`, and common names. An element with `display="none"` is not drawn, and neither are its children. `visibility="hidden"` hides the element; a child can show itself again with `visibility="visible"`. Not drawn: `<use>`, `<symbol>`, `<marker>`, CSS classes from `<style>`, `stroke-linecap`/`stroke-linejoin`. If your SVG needs them, flatten it or use `mode="raster"`.

4. **Expect two approximations.** A `linearGradient` or `radialGradient` referenced with `url(#id)` is painted with the color of its first `<stop>` only. A `clip-path` is applied only when its `<clipPath>` contains exactly one `<rect>`; other clip shapes are ignored. `opacity` is kept.

5. **Render text with a document font.** `<text>` with `x`, `y`, `font-size`, `font-weight`, `text-anchor` (`start`, `middle`, `end`), and `fill` becomes real PDF text. Its `font-family` is used only if that family is loaded in the document; otherwise the `fontFamily` prop, and then the document's default font. A `font-weight` of `bold` or 600 and up selects the bold style when the font has one. A `<tspan>` is drawn in source order and can have its own `font-weight` and `fill`. `x` and `y` on `<text>` or `<tspan>` start again at that position; `dx` and `dy` shift by that amount. With several values, as in `x="10 30 50"`, the nth value applies to the nth character, and a value on a `<tspan>` wins over one on the `<text>`. `text-anchor` is applied at each new start, using the full width of that chunk. `<textPath href="#id">` places the characters one by one along the `<path>` with that `id`. `startOffset` is a number or a `%` of the path length, and characters past the end of the path are not drawn.

   ```tsx
   <Svg src={chart} w={240} h={80} mode="vector" fontFamily="Pretendard" />
   ```

6. **Match the ratio of `w` and `h` to the `viewBox`.** The drawing is stretched separately in each direction, so a `viewBox="0 0 100 50"` at `w={200} h={50}` is squashed to half its height. Keep `w / h` equal to the viewBox ratio unless the stretch is what you want. If `w` is larger than the available width, `w` is reduced but `h` is not.

7. **Use raster mode where SVG can be decoded.** On the browser main thread, raster mode works with no setup; `pixelRatio` (default 2) sets how many pixels per px are painted. A Web Worker can render vector SVG on its own, but a raster SVG needs an SVG decoder the worker may not have: Chromium's `createImageBitmap` rejects SVG blobs and a worker has no `Image`. Pass an `svgAdapter` that asks the page to rasterize ([Web Worker](./36-web-worker.md)). In Node there is no canvas, so a raster SVG throws unless you pass an `svgAdapter` to the render call, an object with `rasterize({ svg, widthPx, heightPx, pixelRatio })` that returns PNG bytes and a `reset()` method:

   ```tsx
   import { Resvg } from '@resvg/resvg-js';

   const svgAdapter = {
     async rasterize({ svg, widthPx, pixelRatio }) {
       return new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(widthPx * pixelRatio) } }).render().asPng();
     },
     reset() {},
   };
   const bytes = await renderPdfToBytes(<Report />, { svgAdapter });
   ```

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `src` | `string` | required | SVG markup with an `<svg>` root. |
| `w` | `number` | required | Width in px. Reduced to the available width if larger. |
| `h` | `number` | required | Height in px. |
| `mode` | `'auto' \| 'vector' \| 'raster'` | `'auto'` | `'auto'`: vectors unless the markup has filters, `<image>`, `<pattern>`, `<mask>`, or `<foreignObject>`. `'vector'`: always vectors. `'raster'`: always a picture. |
| `pixelRatio` | `number` | `2` | Raster mode only: pixels painted per px. |
| `fontFamily` | `string` | document default font | Font for `<text>` whose own `font-family` is not loaded. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

`svgAdapter` is not a prop of `Svg`; it is an option of the render call, used only by raster mode.

Raster results are cached between renders (16 MB in total), separately for each `svgAdapter` object: the same SVG at the same size rendered with the same adapter object is not rasterized again, and a different adapter object never gets another adapter's picture. If the same adapter object starts producing different pictures (for example, you changed its options), call `clearSvgRasterCache()` or pass a new adapter object. The built-in adapter, used when you pass none, shares one cache. Requests that overlap on one built-in adapter (for example two renders running at once in the same worker) are drawn one after another.

## Common mistakes

- **Error: `<Svg> requires both w and h`.** One of the sizes is missing. `Svg` never reads its size from the markup; give both.
- **Error about a missing canvas, or `Svg was not rasterized`.** The SVG went down the raster path in Node. Use `mode="vector"`, remove the raster-only elements, or pass an `svgAdapter`.
- **The drawing is squashed.** `w / h` does not match the `viewBox` ratio. Change one of them.
- **A gradient comes out as a flat color.** Vector mode paints the first stop only. Accept it, replace the gradient with a solid color, or use `mode="raster"`.
- **Shapes are missing in vector mode.** They are drawn with `<use>`, come from a `<style>` sheet, or sit under an unsupported element. Flatten the SVG in the tool that made it, or use `mode="raster"`.
- **SVG text shows boxes or wrong glyphs.** The text uses characters the document font lacks, for example Korean with the standard Latin font. Load a web font and point `fontFamily` at it; see [Korean font preset](./25-korean-font-preset.md).

## Try it

- Example file: [examples/guide/20-svg.tsx](../../examples/guide/20-svg.tsx) (every card uses `mode="vector"`, so it also renders in Node)
- Playground: run `npm run playground` and choose **20 · Svg** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-20-svg.pdf` (or `ko/`).

## Related

- [Image](./19-image.md): when you have pixels, not markup.
- [Sparkline](./17-sparkline.md) and [ProgressBar](./18-progress-bar.md): built-in vector charts that need no SVG.
- [Custom](./21-custom.md): drawing directly with jsPDF when SVG is more than you need.
- [Node (SSR)](./37-node-ssr.md): what works without a canvas.
- [Korean font preset](./25-korean-font-preset.md): the fonts that SVG text can use.
