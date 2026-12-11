# ProgressBar

> `ProgressBar` draws a rounded horizontal bar filled with one or more colored segments, as pure vector shapes.

**You will learn**

- How to show a share of a whole, or several shares side by side, in one tag.
- How to leave part of the track empty, change its shape and colors, and print labels inside the segments.
- How to size a progress bar next to text or inside a table cell.

## What it is

A progress bar shows how much of a whole is done, used, or assigned. You pass it a list of parts, called `segments`, each with a value and a color. behavon-jspdfex draws a light track and fills it from the left with one segment after another, each as wide as its share of the total. The bar is drawn with PDF shape commands, so it stays sharp at any zoom and adds almost nothing to the file size, even in every row of a table.

By default the total is the sum of the segment values, so the segments fill the whole bar. Give `total` to leave the rest of the track empty.

## Minimal example

```tsx
import { Document, Page, Col, Text, ProgressBar, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="ProgressBar">
    <Page p={48}>
      <Col gap={6} w={240}>
        <Text size={11} color="muted">Budget used</Text>
        <ProgressBar h={14} total={100} segments={[{ value: 64, color: 'primary' }]} />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'progress-bar.pdf');
```

You get one A4 page with a caption and, under it, a pill-shaped track 240 px wide and 14 px tall, filled blue over the left 64%. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it segments and a height.** `segments` is an array of `{ value, color }`. Segments are painted from left to right in array order. `h` is the height in px (default 12). Without `total`, the values add up to the whole bar:

   ```tsx
   <ProgressBar h={14} segments={[{ value: 55, color: 'primary' }, { value: 25, color: 'good' }, { value: 20, color: 'caution' }]} />
   ```

2. **Leave part of the track empty.** `total` is the value that means "full". With `total={100}` and segments that add up to 72, the right 28% of the track stays empty. Segments with a value of 0 or less are skipped.

3. **Fix the width when the parent is wide.** Directly on a `Page` or inside a `Row`, a progress bar without `w` takes all the available width. Set `w` or `flex` to control it:

   ```tsx
   <Row gap={12} align="center">
     <Text size={22} bold>64%</Text>
     <ProgressBar h={10} w={160} total={100} segments={[{ value: 64, color: 'primary' }]} />
   </Row>
   ```

4. **Change the shape and the track color.** `radius` sets the corner radius in px; the default is half the height, which gives a pill. `bg` is the color of the empty track; the `color/alpha` form such as `primary/10` works here too. Segment colors can use it as well.

   ```tsx
   <ProgressBar h={20} radius={3} bg="primary/10" total={100} segments={[{ value: 40, color: 'primary' }, { value: 25, color: 'primary/50' }]} />
   ```

5. **Print labels inside the segments.** Give each segment a `label` and turn on `showLabels`. `labelSize` sets the text size in px and `labelColor` its color (default white). A label is centered in its segment; if the segment is too narrow for the text, that label is skipped, so the bar never overflows.

   ```tsx
   <ProgressBar h={22} total={100} showLabels labelSize={8} segments={[
     { value: 48, color: 'primary', label: 'Compute 48%' },
     { value: 22, color: 'good', label: 'Storage 22%' },
     { value: 3, color: 'danger', label: 'Other 3%' },   // too narrow: no label
   ]} />
   ```

6. **Use it inside a table.** In a table column, return a progress bar from the `cell` function. The cell's inner width becomes the bar width, so you do not need `w`. Add `py` so the bar sits away from the row edges:

   ```tsx
   <Table data={rows} columns={[
     { header: 'Team', field: 'team' },
     { header: 'Progress', w: '1fr', py: 8, cell: (r) => <ProgressBar h={10} total={100} segments={[{ value: r.done, color: 'good' }, { value: r.wip, color: 'caution' }]} /> },
   ]} />
   ```

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `segments` | `{ value: number; color: string; label?: string }[]` | required | Parts of the bar, painted left to right. A value of 0 or less is skipped. |
| `h` | `number` | `12` | Height in px. |
| `w` | `number` | available width | Width in px. Without it the bar stretches to the width the parent gives. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `total` | `number` | sum of values | The value that fills the whole bar. Smaller sums leave the right part of the track empty. |
| `radius` | `number` | `h / 2` | Corner radius in px. |
| `bg` | `string` | `'surface'` | Color of the empty track. Any hex color or color token, with an optional `/alpha`. |
| `showLabels` | `boolean` | `false` | Print each segment's `label` inside it when it fits. Characters the default font lacks are drawn with another family from `webFonts`. |
| `labelSize` | `number` | `min(10, h × 0.6)` | Label text size in px. |
| `labelColor` | `string` | `'inverse'` | Label text color. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The bar is always full, whatever the values.** There is no `total`, so the values are taken as the whole. Set `total` to the value that means 100%.
- **The bar spans the whole page width.** It has no `w` and its parent is wide. Give it `w`, `flex`, or put it in a `Col` with a fixed `w`.
- **No labels appear.** `showLabels` is off, the segments have no `label`, or every segment is too narrow for its text. Turn `showLabels` on, shorten the labels, lower `labelSize`, or make the bar wider.
- **A label is unreadable.** The segment color is light and `labelColor` is still white. Set `labelColor="text"` or pick a darker segment color.
- **Only the track is drawn.** `total` is 0 or negative, or every value is 0 or less. Check the numbers before you render.

## Try it

- Example file: [examples/guide/18-progress-bar.tsx](../../examples/guide/18-progress-bar.tsx)
- Playground: run `npm run playground` and choose **18 · ProgressBar** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-18-progress-bar.pdf` (or `ko/`).

## Related

- [Sparkline](./17-sparkline.md): the other built-in micro chart, for trends over time.
- [Table](./16-table.md): how `cell` renderers put a node in each row.
- [Col and Row](./08-col-and-row.md): how `w`, `flex`, and `gap` decide the space a bar gets.
- [Theme and colors](./30-theme-and-colors.md): the color tokens (`primary`, `good`, `surface`, `inverse`) and the `color/alpha` form.
