# Multi-column

> `MultiCol` flows its children through two or more columns inside a box; `cols` on a `Flow` does the same for whole pages. A `span="all"` child breaks the columns and takes the full width.

**You will learn**

- How to lay text out in columns with `MultiCol`, and how to make whole pages multi-column with `Flow cols`.
- How column widths, gaps, dividers, and the fill order work.
- How to put a full-width heading between column bands with `span="all"`.

## What it is

Columns, as in a newspaper, let short paragraphs use the page width without long lines. behavon-jspdfex gives you two ways to get them. `MultiCol` is a box: put it anywhere (on a `Page`, in a card, as one block of a `Flow`) and its children fill the first column top to bottom, then the second, and so on. `cols` on a `Flow` (the area that breaks into pages by itself; see [Flow](./03-flow.md)) makes every page of that `Flow` multi-column, and the text continues from the last column of one page to the first column of the next.

Each child of a `MultiCol` or `Flow` is a block. A block normally moves to the next column whole; `Section` and `Table` split by default, and `Text` splits by line when you give it `breakPolicy="split"` (see [Page break](./05-page-break.md)). A row of columns is called a band. A child with `span="all"` ends the current band, takes the full width, and the next band starts below it.

## Minimal example

```tsx
import { Document, Page, Text, MultiCol, downloadPdf } from 'behavon-jspdfex';

const para = 'Columns suit text with many short paragraphs. Text fills the left column first, then the right.';

const Sheet = () => (
  <Document title="Columns">
    <Page p={48} gap={16}>
      <Text size={22} bold>Two columns</Text>
      <MultiCol cols={2} colGap={24} gap={10}>
        <Text size={12}>{para}</Text>
        <Text size={12}>{para}</Text>
        <Text size={12}>{para}</Text>
        <Text size={12}>{para}</Text>
      </MultiCol>
    </Page>
  </Document>
);

await downloadPdf(<Sheet />, 'columns.pdf');
```

You get one A4 page with a heading and four paragraphs in two equal columns, 24 px apart (px is behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)). Both columns end at about the same height.

## Step by step

1. **Set the columns with `cols`.** `cols={2}` makes two equal columns. The same track syntax as `Grid` is accepted: `"1fr 1fr 1fr"`, `"repeat(3, 1fr)"`, or an array. `auto` tracks count as `1fr`. Prefer equal tracks for text. With unequal tracks, the layout is planned at the narrowest column's width, and a whole block placed in a wider column is measured again at that column's width before it is drawn. A wider column can end with empty space at the bottom, but columns never overlap.

2. **Space the columns.** `colGap` is the horizontal space between columns (default 24). `gap` is the vertical space between blocks inside a column (default 0). `colDivider` draws a line in the middle of every column gap, using the border string form from [Background, border and radius](./10-background-border-radius.md):

   ```tsx
   <MultiCol cols={3} colGap={20} colDivider="0.5 solid border" gap={8}>…</MultiCol>
   ```

3. **Add a full-width block with `span="all"`.** Any child can carry `span="all"`. It is placed alone across all columns, and the children after it start a new band of columns.

   ```tsx
   <MultiCol cols={2} gap={8}>
     <Text>…</Text>
     <Text>…</Text>
     <Col span="all" py={6} borderBottom="1 solid primary">
       <Text size={14} semibold>Full-width heading</Text>
     </Col>
     <Text>…</Text>
   </MultiCol>
   ```

4. **Choose the fill order.** Without `h`, a `MultiCol` balances: it finds the smallest band height at which all blocks fit and the columns end at about the same height (`fill="balance"`). With `h`, it fills the first column up to `h`, then the next (`fill="sequential"`). You can set `fill` explicitly either way. If `h` is too small for the content, the box reports an overflow diagnostic (see [Overflow diagnostics](./31-overflow-diagnostics.md)).

   ```tsx
   <MultiCol cols={2} h={80} fill="sequential" gap={6}>…</MultiCol>
   ```

5. **Make whole pages multi-column with `Flow cols`.** `Flow` takes the same `cols`, `colGap`, `colDivider`, and `fill`. Blocks flow through the columns and across pages, so this is the choice for long text. `fill` defaults to `sequential` here; `fill="balance"` evens out only the final band of the `Flow`, where the text ends. `span="all"` works the same way and is the usual place for a chapter heading.

   ```tsx
   <Flow margin={48} gap={10} cols={2} colGap={28} colDivider="0.5 solid border" fill="balance">
     <Section span="all" gap={6}><Text size={22} bold>Chapter</Text></Section>
     <Text size={12}>…</Text>
   </Flow>
   ```

## Props

`MultiCol` props:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `cols` | `number \| string \| array` | required | Column tracks. `2`, `"1fr 1fr"`, `"repeat(3, 1fr)"`, `['1fr', '1fr']`. `auto` counts as `1fr`. |
| `colGap` | `number` | `24` | Horizontal space between columns, in px. |
| `gap` | `number` | `0` | Vertical space between blocks in one column, in px. |
| `colDivider` | `string` | none | Border string drawn in the middle of each column gap. |
| `fill` | `'balance' \| 'sequential'` | `'balance'` without `h`, `'sequential'` with `h` | Balance column heights, or fill one column before the next. |
| `w`, `h`, `minH`, `maxH`, `flex` | `number` | – | Box size, like any `Col`. See [Sizes and spacing](./09-sizes-and-spacing.md). |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | Padding. See [Sizes and spacing](./09-sizes-and-spacing.md). |
| `bg`, `border`, `borderTop`…, `radius`, `overflow` | | – | Decoration. See [Background, border and radius](./10-background-border-radius.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

Props on a child of `MultiCol` or `Flow`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `span` | `1 \| 'all'` | `1` | `'all'` ends the band and places the child at full width. |
| `breakPolicy` | `'keepTogether' \| 'split' \| 'avoidBreakAfter'` | `'keepTogether'` (`Section`, `Table`: `'split'`) | Whether the block may be cut at a column boundary. See [Page break](./05-page-break.md). |

`Flow` props for columns (`cols`, `colGap`, `colDivider`, `fill`) have the same meaning; `fill` defaults to `'sequential'`. The other `Flow` props are on the [Flow](./03-flow.md) page.

## Common mistakes

- **All the text is in the first column.** The children are one tall `Text`, so there is only one block. Split it into one `Text` per paragraph, or give the `Text` `breakPolicy="split"` so it can break by line.
- **A `MultiCol` inside a `Flow` reports an overflow and runs off the page.** A `MultiCol` is one block that cannot be split across pages. For text longer than a page, use `cols` on the `Flow` instead.
- **`span="all"` does nothing.** There is only one column (`cols={1}` or no `cols` on the `Flow`). `span` only matters with two or more columns.
- **The right column is much shorter.** The `MultiCol` has `h`, so it fills sequentially. Remove `h` or set `fill="balance"`.
- **A wide column ends with empty space.** Tracks are unequal, such as `"2fr 1fr"`, so the layout was planned at the narrowest column's width. Use equal tracks for text.
- **The last page of a `Flow` has a full left column and an almost empty right one.** `Flow` fills sequentially by default. Add `fill="balance"`; it balances the final band, where the text ends.

## Try it

- Example file: [examples/guide/07-multi-column.tsx](../../examples/guide/07-multi-column.tsx)
- Playground: run `npm run playground` and choose **07 · Multi-column** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-07-multi-column.pdf` (or `ko/`).

## Related

- [Flow](./03-flow.md): margins, header and footer of the multi-column pages.
- [Page break](./05-page-break.md): `breakPolicy`, which decides whether a block can be cut between columns.
- [Grid](./11-grid.md): the same track syntax, for cells that do not flow.
- [Col and Row](./08-col-and-row.md): the box props `MultiCol` shares with every container.
