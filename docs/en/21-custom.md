# Custom

> `Custom` reserves a box in the layout and hands you the jsPDF document to draw anything you like inside it.

**You will learn**

- How to draw lines, shapes, and text directly with jsPDF inside a box that the layout places for you.
- How to convert the box's px coordinates into the units jsPDF expects, with `ctx`.
- How to use the document's font and theme colors from your drawing code.

## What it is

behavon-jspdfex builds pages from nodes, but sometimes you need a shape it does not have: a gauge, a stamp, a custom ruler. `Custom` is the escape hatch. It takes a height, an optional width, and a function called `paint`. The layout gives the node a rectangle like any other box, and at paint time calls your function with three arguments: `doc`, the underlying jsPDF document; `rect`, the box in px; and `ctx`, a set of helpers for units, fonts, and colors.

jsPDF measures in document units, usually points, while `rect` is in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)). Every number you pass to jsPDF must go through `ctx.tx()` first. Whatever you set on `doc` inside `paint`, such as colors and line widths, is reset afterwards, so your drawing cannot affect the rest of the page.

## Minimal example

```tsx
import { Document, Page, Custom, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Custom">
    <Page p={48}>
      <Custom
        h={40}
        paint={(doc, rect, ctx) => {
          doc.setDrawColor('#64748B');
          doc.setLineWidth(ctx.tx(0.75));
          doc.line(ctx.tx(rect.x), ctx.tx(rect.y + rect.h), ctx.tx(rect.x + rect.w), ctx.tx(rect.y + rect.h));
          for (let x = 0; x <= rect.w; x += 50) {
            const tick = x % 100 === 0 ? rect.h : rect.h / 2;
            doc.line(ctx.tx(rect.x + x), ctx.tx(rect.y + rect.h - tick), ctx.tx(rect.x + x), ctx.tx(rect.y + rect.h));
          }
        }}
      />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'custom.pdf');
```

You get one A4 page with a ruler across the content width: a base line 40 px below the top margin and a tick every 50 px, tall ticks every 100 px.

## Step by step

1. **Give it a height and a paint function.** `h` is required; the layout reserves exactly that height and never measures what you draw. `paint(doc, rect, ctx)` runs once for each page the node appears on. `rect` has `x`, `y`, `w`, `h` in px, measured from the top-left corner of the page.

2. **Convert every length with `ctx.tx()`.** `ctx.tx(px)` turns a px value into the document unit, for x, y, widths, heights, radii, and line widths alike. `ctx.ty(px)` is the same function under another name, for readability with vertical values; both work for any length. The usual pattern is to compute in px and convert at the jsPDF call:

   ```tsx
   const r = ctx.tx(rect.h / 2);
   doc.roundedRect(ctx.tx(rect.x), ctx.tx(rect.y), ctx.tx(rect.w * 0.7), ctx.tx(rect.h), r, r, 'F');
   ```

3. **Size it like any box.** Without `w`, the node takes the available width, so `rect.w` is the content width of its parent. Inside a `Row`, give `w` or `flex`; the function reads the final width from `rect.w`, so one paint function serves both.

   ```tsx
   <Row gap={12} align="center">
     <Custom w={120} h={12} paint={gauge} />
     <Custom flex={1} h={12} paint={gauge} />
   </Row>
   ```

4. **Draw text with the document font.** `ctx.applyFont({ family, style, sizePx })` sets the font on `doc` the way `Text` does; `ctx.defaultFontFamily` is the document's font and `style` is `'normal'` or `'bold'`. `ctx.measureText(str)` returns the width in px, so you can center it against `rect`. `ctx.fontMetrics(font).ascent` gives the ascent as a fraction of the size, for vertical centering. If you set the size yourself, use `ctx.coords.fontPt(px)` for `doc.setFontSize`.

   ```tsx
   const font = { family: ctx.defaultFontFamily, style: 'bold', sizePx: 20 };
   ctx.applyFont(font);
   const w = ctx.measureText('42 ms');
   const asc = ctx.fontMetrics(font).ascent;
   doc.setTextColor('#FFFFFF');
   doc.text('42 ms', ctx.tx(rect.x + (rect.w - w) / 2), ctx.tx(rect.y + rect.h / 2 + (20 * asc) / 2), { baseline: 'alphabetic' });
   ```

5. **Use theme colors and the line shorthand.** `ctx.tokens` holds the theme colors by name, so `ctx.tokens.primary` is the same blue every other node uses. `ctx.drawLine(x1, y1, x2, y2, '1 dashed #2E5DCC')` draws a line from px coordinates with the same string form as the `border` prop; color tokens such as `border` work too:

   ```tsx
   ctx.drawLine(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, `1 dashed ${ctx.tokens.primary}`);
   ctx.drawLine(rect.x, rect.y + rect.h / 2, rect.x + rect.w, rect.y + rect.h / 2, '0.5 solid border');
   ```

6. **Convert back when jsPDF gives you a number.** Values that come from `doc`, such as `doc.getTextWidth()`, are in document units. `ctx.coords.fromUnit(u)` turns them into px so you can compare them with `rect`.

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `paint` | `(doc, rect, ctx) => void` | required | Your drawing function. `doc` is the jsPDF document, `rect` the box in px, `ctx` the helpers below. |
| `h` | `number` | required | Height in px. |
| `w` | `number` | available width | Width in px. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

Helpers on `ctx` that `paint` uses most:

| Member | What it does |
| --- | --- |
| `ctx.tx(px)`, `ctx.ty(px)` | px to document unit, for every number you pass to `doc`. |
| `ctx.coords.fontPt(px)` | px text size to points, for `doc.setFontSize`. |
| `ctx.coords.fromUnit(u)` | Document unit back to px. |
| `ctx.applyFont({ family, style, sizePx })` | Set the font on `doc` like `Text` does. |
| `ctx.measureText(str)` | Width of `str` in px with the current font. |
| `ctx.fontMetrics(font)` | `ascent` and `descent` of a font as fractions of its size. |
| `ctx.drawLine(x1, y1, x2, y2, shorthand)` | Line from px coordinates with the `'1 dashed color'` form. |
| `ctx.tokens`, `ctx.theme` | Theme colors by name, and the whole theme. |
| `ctx.defaultFontFamily` | The document's font family. |

## Common mistakes

- **The drawing is tiny, huge, or in the wrong place.** A px value reached jsPDF without `ctx.tx()`. Convert every coordinate and length.
- **Text is far too large.** `doc.setFontSize` got a px value. Use `ctx.coords.fontPt(px)`, or let `ctx.applyFont` set the size.
- **Korean or other non-Latin text shows as boxes.** The standard fonts have Latin glyphs only. Call `ctx.applyFont` with `ctx.defaultFontFamily` and make sure a web font is loaded; see [Korean font preset](./25-korean-font-preset.md).
- **The drawing overlaps the next node.** `paint` drew outside `rect.h`. The layout trusts `h`; keep the drawing inside the box or raise `h`.
- **The node is empty in `measurePdf`.** That is expected: measuring does not paint. Render with `renderPdf` or `downloadPdf` to see it.
- **A line looks blurry or too thick.** The line width was passed in px. Use `doc.setLineWidth(ctx.tx(0.75))`.

## Try it

- Example file: [examples/guide/21-custom.tsx](../../examples/guide/21-custom.tsx)
- Playground: run `npm run playground` and choose **21 · Custom** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-21-custom.pdf` (or `ko/`).

## Related

- [Sizes and spacing](./09-sizes-and-spacing.md): what px is and how it maps to the paper.
- [Svg](./20-svg.md): drawings you can describe as markup instead of code.
- [Theme and colors](./30-theme-and-colors.md): the names available in `ctx.tokens`.
- [Korean font preset](./25-korean-font-preset.md): the fonts `ctx.applyFont` can use.
- [Rendering API](./35-rendering-api.md): which calls paint and which only measure.
