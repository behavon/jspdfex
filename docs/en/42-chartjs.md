# Chart.js

> `captureChartsSequentially` draws Chart.js charts onto detached canvases one at a time, encodes each as PNG bytes, and hands them to `Image`.

**You will learn**

- Which Chart.js options are required so a detached canvas renders at the right size and is not blank.
- How to capture several charts sequentially, reuse one chart with `alias`, and free each chart instance automatically when `render` returns it.
- When to choose a raster canvas chart versus a vector `Sparkline`, `ProgressBar`, or `Svg`.

## What it is

Chart.js draws onto an HTML `<canvas>` rather than producing PDF vectors. To put a Chart.js chart in a PDF, you render it on a detached canvas in the browser, capture the pixels as PNG bytes (`Uint8Array`), and place those bytes with [Image](./19-image.md). `captureChartsSequentially` handles that lifecycle for you: it creates one canvas per chart, waits for browser fonts, encodes the PNG without Base64 overhead, calls `destroy()` on the chart you return, and releases the canvas memory before moving to the next chart.

Chart.js is not a dependency of behavon-jspdfex; install `chart.js` in your own application. Because Chart.js output is a raster bitmap, text inside the chart is not selectable and blurs when zoomed far in. For sharp vector graphics, use [Sparkline](./17-sparkline.md), [ProgressBar](./18-progress-bar.md), or an SVG chart library with [Svg](./20-svg.md).

## Minimal example

```tsx
import { Chart, BarController, BarElement, CategoryScale, LinearScale } from 'chart.js';
import { Document, Page, Image, captureChartsSequentially, downloadPdf } from 'behavon-jspdfex';

Chart.register(BarController, BarElement, CategoryScale, LinearScale);

const charts = await captureChartsSequentially({
  pixelRatio: 2,
  items: [
    {
      key: 'revenue',
      w: 560,
      h: 220,
      render: (canvas, pixelRatio) => {
        canvas.width = 560;
        canvas.height = 220;
        return new Chart(canvas, {
          type: 'bar',
          data: { labels: ['Q1', 'Q2', 'Q3', 'Q4'], datasets: [{ data: [42, 68, 55, 91] }] },
          options: { animation: false, responsive: false, devicePixelRatio: pixelRatio },
        });
      },
    },
  ],
});

const Report = () => (
  <Document title="Chart.js">
    <Page p={48}>
      <Image src={charts.revenue!} w={560} alias="revenue" />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'chartjs.pdf');
```

You get one A4 page with a crisp 2×-resolution bar chart, 560 px wide (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)), with the height computed from the captured PNG's aspect ratio.

## Step by step

1. **Turn off animation and responsive resizing.** Chart.js animates by default and resizes to a parent DOM element. On a detached canvas, animation captures frame 0 (an empty chart) and `responsive: true` can produce a `0×0` canvas. Always set `animation: false` and `responsive: false`.

2. **Reset logical size and match `devicePixelRatio` to `pixelRatio`.** `captureChartsSequentially` pre-sizes the canvas to `w × pixelRatio` for raw 2D callers and passes `pixelRatio` (default `2`) as the second argument of `render(canvas, pixelRatio)`. Chart.js reads `canvas.width`/`canvas.height` as the logical size and scales it again by `devicePixelRatio`, so set `canvas.width = w; canvas.height = h;` before `new Chart(...)` and pass `devicePixelRatio: pixelRatio`. Use integer `w` and `h` values so the PNG dimensions equal `w × pixelRatio` and `h × pixelRatio`.

3. **Return the `Chart` instance from `render`.** When `render` returns an object with a `destroy()` method, `captureChartsSequentially` calls `destroy()` after encoding the PNG (even if encoding fails) and resets the canvas to `0×0`. This prevents leaked instances when generating PDFs repeatedly.

4. **Capture several charts sequentially.** Add more entries to `items`, each with a unique `key`. Only one canvas exists in memory at a time, and the returned object maps each `key` to its PNG `Uint8Array`.

   ```tsx
   const charts = await captureChartsSequentially({
     pixelRatio: 2,
     items: [
       {
         key: 'bar',
         w: 560,
         h: 220,
         render: (cv, pr) => {
           cv.width = 560;
           cv.height = 220;
           return new Chart(cv, barConfig(pr));
         },
       },
       {
         key: 'donut',
         w: 220,
         h: 220,
         render: (cv, pr) => {
           cv.width = 220;
           cv.height = 220;
           return new Chart(cv, donutConfig(pr));
         },
       },
     ],
   });
   ```

5. **Place with `Image`, give only `w`, and reuse with `alias`.** Passing only `w` lets `Image` preserve the PNG's aspect ratio without stretching. If the same chart appears more than once (for example, a full chart and a thumbnail), give every copy the same `alias` so the PDF stores the PNG bytes once.

6. **Handle browser fonts, backgrounds, and non-DOM runtimes.** Chart.js renders text with the browser's CSS fonts, not behavon-jspdfex's `webFonts` preset; declare a custom chart font with `@font-face`, load it before capture with `await document.fonts.load('12px "Your Family"')`, and set the family with `Chart.defaults.font.family` (all charts) or on each element's `font` (for example `scales.x.ticks.font`, `plugins.legend.labels.font`); a chart-level `options.font` is ignored. `syncBrowserFonts` only awaits `document.fonts.ready`, which does not load an `@font-face` that no DOM element uses yet. Chart.js canvases are transparent by default; place them on a white container or fill the background in a plugin if needed. `captureChartsSequentially` requires a browser `document` and throws without one; in Node or a Web Worker, skip capture or show a placeholder of the same height.

## Options

Options for `captureChartsSequentially(options)`:

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `items` | `CaptureItem[]` | required | Charts to capture in order. Each item has `key`, integer `w` and `h` (logical px), and `render(canvas, pixelRatio)`. |
| `pixelRatio` | `number` | `2` | Resolution multiplier for the captured PNG (`w × pixelRatio` by `h × pixelRatio`). Passed as the second argument to `render`. |
| `syncBrowserFonts` | `boolean` | `true` | Waits for `document.fonts.ready` before drawing so page `@font-face` fonts are ready on the canvas. |
| `createCanvas` | `() => HTMLCanvasElement` | `document.createElement('canvas')` | Custom canvas factory for tests. |

## Common mistakes

- **The chart is blank or shows only axes.** `animation: false` is missing, so capture ran on frame 0. Set `animation: false` (or `animations: false`).
- **Capture throws `PNG encoding failed` or the chart is 300×150.** `responsive: false` is missing on a detached canvas. Set `responsive: false` (and `maintainAspectRatio: false` if the chart ignores your canvas height).
- **The chart is double-sized (`w × pixelRatio²`) with tiny labels.** `captureChartsSequentially` sets `canvas.width` to `w × pixelRatio`, and Chart.js scales it again by `devicePixelRatio`. Set `canvas.width = w; canvas.height = h;` before `new Chart(...)` and pass `devicePixelRatio: pixelRatio`.
- **The chart looks blurry on non-Retina displays or in CI.** `options.devicePixelRatio` was omitted, so Chart.js used `window.devicePixelRatio` (`1`). Pass `devicePixelRatio: pixelRatio` from the second argument of `render`.
- **Memory grows when rendering many PDFs.** `render` created `new Chart(...)` without returning it, so `destroy()` was never called. Return the `Chart` instance from `render`.
- **Chart.js throws in Node or a Web Worker.** `captureChartsSequentially` needs a browser `document`. Guard capture with `typeof document !== 'undefined'` and render a fallback in Node or Worker environments.
- **Chart labels do not use the Korean PDF font preset.** `preset-ko` only loads into the PDF engine, not into browser `<canvas>` fonts. Declare the font with CSS `@font-face`, load it with `await document.fonts.load('12px "Your Family"')` before capture, and set `Chart.defaults.font.family` or each element's `font`. A chart-level `options.font.family` has no effect.

## Try it

- Example file: [examples/guide/42-chartjs.tsx](../../examples/guide/42-chartjs.tsx)
- Playground: run `npm run playground` and choose **42 · Chart.js** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-42-chartjs.pdf` (or `ko/`). Because Node has no browser DOM canvas, the static PDF shows placeholders; open the playground to see the live Chart.js capture.

## Related

- [Image](./19-image.md): placing PNG bytes, aspect ratio, `alias` deduplication, and `imageCompression`.
- [Sparkline](./17-sparkline.md): pure-vector inline trend lines with no canvas dependency.
- [ProgressBar](./18-progress-bar.md): pure-vector segmented bars.
- [Svg](./20-svg.md): converting vector SVG charts directly into PDF paths.
