# Sparkline

> `Sparkline` draws a small line chart from an array of numbers, with no axes or labels, as pure vector lines.

**You will learn**

- How to draw a trend line from a list of numbers in one tag.
- How to add a filled area, a shaded "normal" band, and a fixed value range.
- How to size a sparkline inside a card, a row of text, or a table cell.

## What it is

A sparkline is a tiny chart that shows the shape of a trend, not exact values. You pass it an array of numbers and a height. behavon-jspdfex connects the points with a line and, by default, marks the last point with a dot. The chart is drawn with PDF line commands, so it stays sharp at any zoom and adds only a few bytes to the file, even if you put one in every row of a table.

A sparkline has no axes, ticks, or text. If you need those, put `Text` nodes next to it.

## Minimal example

```tsx
import { Document, Page, Col, Text, Sparkline, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Sparkline">
    <Page p={48}>
      <Col gap={6} w={240}>
        <Text size={11} color="muted">p95 latency, last 12 weeks</Text>
        <Sparkline data={[120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164]} h={36} />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'sparkline.pdf');
```

You get one A4 page with a caption and, under it, a blue line 240 px wide and 36 px tall that rises from left to right and ends with a dot. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it data and a height.** `data` is an array of numbers in time order. `h` is the height in px and is required. The width is the space the parent gives, so the sparkline above is 240 px wide because its `Col` is.

2. **Fix the width when the parent is wide.** Directly on a `Page` or inside a `Row`, a sparkline without `w` takes all the available width. Set `w` or `flex` to control it:

   ```tsx
   <Row gap={12} align="center">
     <Text size={22} bold>142 ms</Text>
     <Sparkline data={trend} h={28} w={120} />
   </Row>
   ```

3. **Fill the area under the line.** `fill` takes any color, including the `color/alpha` form. `fill="primary/10"` is the same blue as the line at 10% opacity.

4. **Shade a normal range.** `band={[min, max]}` paints a horizontal strip between two values behind the line, so a reader sees at once when the line leaves the range. `bandColor` defaults to a light green.

   ```tsx
   <Sparkline data={latency} h={30} band={[0, 150]} bandColor="good/15" stroke="danger" />
   ```

5. **Compare several sparklines on the same scale.** By default the chart scales to its own minimum and maximum, so two sparklines with different data are not comparable. Set `min` and `max` on all of them to share one scale.

6. **Change the line.** `stroke` sets the line color, `strokeWidth` the thickness in px (default 1.5), and `endDot={false}` removes the dot on the last point.

7. **Use it inside a table.** In a table column, return a sparkline from the `cell` function. The cell's inner width becomes the chart width, so you do not need `w`:

   ```tsx
   <Table data={rows} columns={[
     { header: 'Region', field: 'region' },
     { header: 'Trend', w: 120, py: 6, cell: (r) => <Sparkline data={r.trend} h={20} /> },
   ]} />
   ```

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `data` | `number[]` | required | Values in order from left to right. Values that are not finite numbers are skipped. |
| `h` | `number` | required | Height in px. |
| `w` | `number` | available width | Width in px. Without it the sparkline stretches to the width the parent gives. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `stroke` | `string` | `'primary'` | Line color. Any hex color or color token, with an optional `/alpha`. |
| `strokeWidth` | `number` | `1.5` | Line thickness in px. |
| `fill` | `string` | none | Color of the area between the line and the bottom edge. |
| `band` | `[number, number]` | none | Two values. A horizontal strip between them is painted behind the line. |
| `bandColor` | `string` | `'good/12'` | Color of the band. |
| `endDot` | `boolean` | `true` | Draw a dot on the last point. |
| `min`, `max` | `number` | from data and band | Fix the value range. Values outside it are drawn outside the box. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The sparkline spans the whole page width.** It has no `w` and its parent is wide. Give it `w`, `flex`, or put it in a `Col` with a fixed `w`.
- **Nothing is drawn.** `data` is empty, or every value is `NaN`. Check the array before you render; an empty sparkline keeps its space but draws nothing.
- **A flat line sits in the middle, not at the bottom.** All values are equal, so behavon-jspdfex pads the range by 1 above and below. Set `min` to place the line where you want it.
- **Two sparklines look alike although the numbers differ a lot.** Each one scales to its own data. Set the same `min` and `max` on both.
- **The band is not visible.** Its values lie outside the data range and you also set `min`/`max` that exclude them. Widen `min`/`max` or drop them; by default the range includes the band.

## Try it

- Example file: [examples/guide/17-sparkline.tsx](../../examples/guide/17-sparkline.tsx)
- Playground: run `npm run playground` and choose **17 · Sparkline** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-17-sparkline.pdf` (or `ko/`).

## Related

- [ProgressBar](./18-progress-bar.md): the other built-in micro chart, for parts of a whole.
- [Table](./16-table.md): how `cell` renderers put a node in each row.
- [Col and Row](./08-col-and-row.md): how `w`, `flex`, and `gap` decide the space a sparkline gets.
- [Svg](./20-svg.md): when you need axes, labels, or any chart shape beyond a line.
