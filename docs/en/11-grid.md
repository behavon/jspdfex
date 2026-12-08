# Grid

> `Grid` places its children into fixed columns, left to right and then onto the next row, so every column stays aligned across rows.

**You will learn**

- How to make equal columns with one number, and mixed columns with a track string.
- How to set the space between columns and between rows separately.
- How to draw divider lines between columns and rows.

## What it is

A grid is a table-like layout without the table. You declare the columns once, and the children fill the cells in order: the first row from left to right, then the next row. Each column is described by a "track", a rule for how wide that column is. A track can be a fixed width in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)), a share of the free space (`1fr`), or the width of its content (`auto`). Row heights are not declared; each row is as tall as its tallest cell.

Reach for `Grid` when items must line up in columns across several rows: KPI cards, a label/value sheet, a week strip. For a single row or a single column use `Row` or `Col`; for data rows with a header use `Table`.

## Minimal example

```tsx
import { Document, Page, Grid, Col, Text, downloadPdf } from 'behavon-jspdfex';

const kpis = [
  { label: 'Requests', value: '1.2M' },
  { label: 'Errors', value: '0.4%' },
  { label: 'p95', value: '142 ms' },
];

const Report = () => (
  <Document title="Grid">
    <Page p={48}>
      <Grid cols={3} gap={12}>
        {kpis.map((k) => (
          <Col p={12} gap={2} bg="primary/10" radius={6}>
            <Text size={10} color="muted">{k.label}</Text>
            <Text size={18} bold>{k.value}</Text>
          </Col>
        ))}
      </Grid>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'grid.pdf');
```

You get one A4 page with three cards of equal width side by side, 12 px apart, each with a small label and a large value.

## Step by step

1. **Declare the columns with `cols`.** A number makes that many equal columns. Children fill the first row from left to right, then start the next row. Six children in `cols={3}` make two rows of three.

2. **Mix fixed, flexible and content-sized columns.** Write `cols` as a string of tracks separated by spaces. A bare number is a width in px. `1fr` is one share of the space that is left after the px and `auto` tracks are placed; `2fr` is two shares. `auto` is as wide as the widest cell in that column.

   ```tsx
   <Grid cols="120 1fr auto" gap={8}>
     <Text>120 px wide</Text>
     <Text>takes the rest</Text>
     <Text>as wide as this</Text>
   </Grid>
   ```

3. **Repeat a track with `repeat()`.** `"repeat(4, 1fr) 80"` means four equal columns followed by an 80 px column. The same tracks can be given as an array: `cols={[120, '1fr', 'auto']}`.

4. **Space the cells.** `gap` is the distance between columns and between rows. `colGap` and `rowGap` override it for one direction each, so `colGap={24} rowGap={6}` gives wide columns and tight rows.

5. **Draw dividers.** `colDivider` draws a vertical line in the middle of every column gap, from the top of the first row to the bottom of the last. `rowDivider` draws a horizontal line in the middle of every row gap. Both take a border string: width, style and color, as in `"1 dashed border"` (see [Background, border and radius](./10-background-border-radius.md)). Give the grid a `gap` so the lines do not touch the content.

   ```tsx
   <Grid cols="repeat(4, 1fr)" gap={16} colDivider="1 dashed border" rowDivider="1 solid border">
     …
   </Grid>
   ```

6. **Align cells of different height.** By default (`align="stretch"`) a cell without its own `h` is stretched to the height of its row, so a cell background fills the row. `align="center"`, `"start"` or `"end"` keep each cell at its natural height and move it inside the row.

7. **Skip a cell.** There is no cell spanning and no explicit placement: the n-th child always lands in the n-th cell. To leave a cell empty, put an empty `<Col />` there. A child's `flex` is ignored inside a grid; widths come from the tracks only.

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `cols` | `number \| string \| Array<number \| '<n>fr' \| 'auto'>` | required | The column tracks. A number is that many equal columns. A string is tracks separated by spaces: a bare number is px, `<n>fr` is a share of the free space, `auto` is the content width, `repeat(n, …)` repeats. |
| `gap` | `number` | `0` | Space in px between columns and between rows. |
| `colGap` | `number` | `gap` | Space between columns only. |
| `rowGap` | `number` | `gap` | Space between rows only. |
| `colDivider` | `string` | none | Border string for a vertical line in the middle of every column gap. |
| `rowDivider` | `string` | none | Border string for a horizontal line in the middle of every row gap. |
| `align` | `'stretch' \| 'start' \| 'center' \| 'end'` | `'stretch'` | Vertical placement of a cell inside its row. `stretch` makes cells without `h` as tall as the row. |
| `w`, `h`, `minH`, `maxH` | `number` | content size | Fixed width or height of the whole grid in px. Without `w` the grid takes the width the parent gives. |
| `flex` | `number` | – | Share of the free space when the grid itself sits in a `Row`. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | Padding inside the grid border. See [Sizes and spacing](./09-sizes-and-spacing.md). |
| `bg`, `border`, `borderTop` …, `radius`, `overflow` | | | Background, border and corner rounding, the same as on `Col`. See [Background, border and radius](./10-background-border-radius.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **Error "invalid track".** A track has a unit or a space in it, such as `100px` or `1 fr`. Write px as a bare number (`100`) and keep `fr` attached to its number (`1fr`).
- **The `auto` column takes all the free space.** There is no `fr` track, so the `auto` tracks share everything that is left. Add a `1fr` track or give the column a px width.
- **Content is cut off or a `HORIZONTAL_OVERFLOW` diagnostic appears.** The px tracks plus the gaps are wider than the grid. Reduce the fixed widths or change some of them to `fr`.
- **A child's `flex` does nothing.** Grids size cells by tracks only. Change `cols` instead.
- **A later cell is in the wrong column.** A child is missing, so the following children moved one cell to the left. Insert an empty `<Col />` where the gap should be.
- **The divider lines touch the text.** `gap` is `0`, so the lines are drawn at the cell edges. Set `gap`, `colGap` or `rowGap`.

## Try it

- Example file: [examples/guide/11-grid.tsx](../../examples/guide/11-grid.tsx)
- Playground: run `npm run playground` and choose **11 · Grid** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-11-grid.pdf` (or `ko/`).

## Related

- [Col and Row](./08-col-and-row.md): the one-direction containers, and what `gap`, `align` and `flex` mean there.
- [Table](./16-table.md): rows of data with a header; its column widths use the same `auto`, px and `fr` words.
- [Sizes and spacing](./09-sizes-and-spacing.md): what px means and how padding props work.
- [Background, border and radius](./10-background-border-radius.md): the border string used by `colDivider` and `rowDivider`.
