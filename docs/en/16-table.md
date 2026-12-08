# Table

> `Table` draws a table from an array of rows and a list of columns, with a header, optional footer, and automatic row heights.

**You will learn**

- How to turn an array of objects into a table with two props.
- How to set column widths, alignment, number formats, stripes, dividers, and a footer row.
- How to color cells by value, put any node in a cell, and let a long table continue on the next page.

## What it is

A table shows rows of data in aligned columns. You give `Table` the rows as an array of objects, called `data`, and describe each column once: its header text and which field of the row it shows. behavon-jspdfex measures every cell, makes each row as tall as its tallest cell, and paints the header, the rows, and an optional footer.

Every cell is an ordinary node. By default it is a `Text`, but a column can return any node for its cells, such as a sparkline or a progress bar. Inside a `Flow` (the area that breaks into pages by itself), a long table splits between rows and repeats its header on each new page.

## Minimal example

```tsx
import { Document, Page, Table, downloadPdf } from 'behavon-jspdfex';

const rows = [
  { name: 'Humidity sensor', qty: 12 },
  { name: 'Gateway', qty: 3 },
  { name: 'Cable 5 m', qty: 0 },
];

const Report = () => (
  <Document title="Table">
    <Page p={48}>
      <Table
        data={rows}
        columns={[
          { header: 'Item', field: 'name' },
          { header: 'Qty', field: 'qty' },
        ]}
      />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'table.pdf');
```

You get one A4 page with a table as wide as the page content: a gray header row with **Item** and **Qty**, three rows of 30 px each, and the second row lightly shaded. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it rows and columns.** `data` is an array; each element is one row. `columns` is an array of column descriptions. The two props you always need are `header`, the text in the header row, and `field`, the key of the row to show. `field` can also be a function `(row, index) => value` when the value is computed.

2. **Set column widths.** Each column has `w`. A number is a fixed width in px. `'auto'` makes the column as wide as its widest cell. `'1fr'`, `'2fr'`, … share the remaining width in proportion. Without `w` a column is `'1fr'`.

   ```tsx
   columns={[
     { header: 'Code', field: 'sku', w: 'auto' },
     { header: 'Qty', field: 'qty', w: 60 },
     { header: 'Item', field: 'name', w: '1fr' },
   ]}
   ```

3. **Align and format numbers.** `align: 'right'` right-aligns the header, the cells, and the footer of that column. `format` is a function `(value, row, index) => string` that turns the raw value into the text to show:

   ```tsx
   { header: 'Unit price', field: 'unit', w: 90, align: 'right', format: (v: number) => v.toLocaleString('en-US') }
   ```

4. **Write columns as children if you prefer JSX.** `<Column>` takes the same props as an entry of `columns` and gives the same result. `Column` is only valid as a direct child of `Table`. If both `columns` and children are present, `columns` wins.

   ```tsx
   <Table data={rows}>
     <Column header="Item" field="name" w="1fr" />
     <Column header="Qty" field="qty" w={60} align="right" />
   </Table>
   ```

5. **Change the look.** Stripes, called `zebra`, are on by default and shade every second row; pass a color to change it or `false` to turn it off. `rowDivider` and `colDivider` draw lines between rows and columns using the same `'0.5 solid border'` form as borders. `headerBg` and `headerColor` set the header row's background and text color; `border`, `radius`, and `bg` frame the whole table.

   ```tsx
   <Table data={rows} zebra="#F3F6FF" rowDivider="0.5 solid border" colDivider="0.5 solid border" headerBg="#1E293B" headerColor="inverse" columns={…} />
   ```

6. **Add a footer row.** Any column with `footer` adds one footer row to the table. `footer` is a string, a node, or a function that receives all rows and returns a string or node. Use the function form for totals:

   ```tsx
   { header: 'Qty', field: 'qty', w: 60, align: 'right', footer: (all) => String(all.reduce((s, r) => s + r.qty, 0)) }
   ```

7. **Color cells by value.** `color` and `bg` accept a color, or a function `(value, row, index)` that returns a color or `undefined` for the default. The function form is how you flag low stock in red or paint a status cell:

   ```tsx
   { header: 'Qty', field: 'qty', w: 60, align: 'right', bold: true, color: (v: number) => (v < 5 ? 'danger' : undefined) },
   { header: 'Stock', field: 'stock', w: 70, align: 'center', bg: (v) => (v === 'ok' ? 'good/15' : 'danger/15') },
   ```

8. **Put any node in a cell.** `cell` is a function `(row, index) => node`. The node is measured like any other, so a tall node makes its row taller. When `cell` is set, `field`, `format`, `color`, `bold`, `size`, and `maxLines` of that column are not used; style the node you return instead. Add `py` so the node does not touch the row edges.

   ```tsx
   { header: '12-week trend', w: '1fr', py: 6, cell: (r) => <Sparkline data={r.trend} h={18} /> }
   ```

9. **Let a long table continue on the next page.** Put the table inside a `Flow`. `autoPageBreak` (on by default) splits the table between rows when the page is full, and `repeatHeader` (on by default) paints the header again at the top of each new page. The footer appears once, after the last row. A `Page` is a fixed sheet and does not split; a table that is too tall for it is reported as overflow.

   ```tsx
   <Flow margin={48}>
     <Table data={parts} columns={…} />
   </Flow>
   ```

## Props

Props of `Table`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `data` | `T[]` | required | One element per row. |
| `columns` | `TableColumnSpec<T>[]` | – | Column descriptions (see the next table). Alternative to `<Column>` children. |
| `w` | `number` | available width | Table width in px. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `headerH` | `number` | `38` | Minimum height of the header row in px. |
| `minRowH` | `number` | `30` | Minimum height of each body row and the footer row in px. |
| `headerBg` | `string` | `'#E8ECF2'` | Header row background. |
| `headerColor` | `string` | `'text'` | Header text color. |
| `headerSize` | `number` | theme small size | Header text size in px. Header text is always bold. |
| `zebra` | `boolean \| string` | `true` | Shade every second row. `true` uses a light gray; a string sets the color; `false` turns it off. |
| `rowDivider` | `string` | none | Line between body rows, in the `'0.5 solid border'` form. |
| `colDivider` | `string` | none | Line between columns, same form. |
| `headerDivider` | `string` | `rowDivider` | Line under the header. |
| `footerBg` | `string` | `'#F1F5F9'` | Footer row background. |
| `autoPageBreak` | `boolean` | `true` | Inside a `Flow`, split between rows when the page is full. `false` keeps the table in one piece. |
| `repeatHeader` | `boolean` | `true` | Paint the header on every page the table continues on. |
| `afterRender` | `(doc, geometry, ctx) => void` | – | Called after each painted piece with the column and row offsets, for custom drawing on top of the table. |
| `border`, `borderTop`, `borderRight`, `borderBottom`, `borderLeft`, `radius`, `bg` | | – | Frame of the whole table, same as on `Col`. See [Background, border, radius](./10-background-border-radius.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

Props of a column (an entry of `columns` or a `<Column>`):

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `header` | `string \| node` | required | Header text, or any node. |
| `field` | `keyof T \| (row, index) => value` | – | Which value the cell shows. `null` and `undefined` show as empty text. |
| `w` | `number \| 'auto' \| '<n>fr'` | `'1fr'` | Column width: px, content width, or a share of the remaining width. |
| `align` | `'left' \| 'center' \| 'right' \| 'justify'` | `'left'` | Horizontal text alignment of header, cells, and footer. |
| `valign` | `'top' \| 'middle' \| 'bottom'` | `'middle'` | Vertical position of the cell content inside the row. |
| `p`, `px`, `py` | `number` | `px: 8`, `py: 4` | Cell padding in px. |
| `format` | `(value, row, index) => string` | `String(value)` | Text to show for a value. |
| `color` | `string \| (value, row, index) => string \| undefined` | theme text color | Cell text color, fixed or per cell. |
| `bg` | `string \| (value, row, index) => string \| undefined` | none | Cell background, fixed or per cell. |
| `bold` | `boolean` | `false` | Bold cell text. |
| `size` | `number` | theme small size | Cell and footer text size in px. |
| `wrap` | `boolean` | `true` | Allow line breaks inside the cell. |
| `maxLines` | `number` | – | Cut wrapped text after this many lines. |
| `cell` | `(row, index) => node` | – | Return any node for the cell instead of text. |
| `footer` | `string \| node \| (rows) => string \| node` | – | Footer cell. One `footer` on any column adds the footer row. |

## Common mistakes

- **Error: `<Table> needs columns`.** `columns` is missing or empty and there are no `<Column>` children. Add at least one column.
- **The table is cut off at the bottom of the page and an overflow diagnostic appears.** The table sits in a `Page`, which never splits. Put it in a `Flow`, or shorten the data.
- **Numbers wrap onto two lines.** The column has `'auto'` or `'1fr'` next to wide columns and got too narrow. Give number columns a fixed `w` such as `60`.
- **`color`, `format`, or `bold` has no effect on a column.** That column has `cell`. Put the styling on the node you return from `cell`.
- **The header text is invisible on a dark `headerBg`.** `headerColor` is still the default dark text. Set `headerColor="inverse"`.
- **Stripes appear although you only wanted divider lines.** `zebra` is on by default. Add `zebra={false}`.

## Try it

- Example file: [examples/guide/16-table.tsx](../../examples/guide/16-table.tsx)
- Playground: run `npm run playground` and choose **16 · Table** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-16-table.pdf` (or `ko/`).

## Related

- [Flow](./03-flow.md): the page-breaking area a long table needs.
- [Sparkline](./17-sparkline.md) and [ProgressBar](./18-progress-bar.md): small charts that fit in a `cell`.
- [Grid](./11-grid.md): the same `px` / `auto` / `fr` width rules, for layouts that are not tables.
- [Background, border, radius](./10-background-border-radius.md): the `border` and `'0.5 solid border'` forms used by dividers.
- [Theme and colors](./30-theme-and-colors.md): the color tokens (`danger`, `good/15`, `inverse`) used in cells.
