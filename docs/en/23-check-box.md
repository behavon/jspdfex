# CheckBox

> `CheckBox` places a small square on the page that a reader can tick and untick in a PDF viewer.

**You will learn**

- How to add a check box with a name and put a label next to it.
- How to start it ticked, change its size and shape, and lock it.
- How to build a group of boxes from an array with one name each.

## What it is

A check box is a square in the PDF that a reader can click to switch between on and off, like a check box on a web page. It is a real PDF form field: its state is saved with the file and can be read back by its name. behavon-jspdfex measures and places the box like any other node and draws its border and background as vector shapes; the viewer draws the check mark.

Use it for yes/no answers in forms people fill in after download: consent lines, checklists, option lists. For text the reader types, use [TextField](./22-text-field.md); for one choice out of a list, use [SelectField](./24-select-field.md).

## Minimal example

```tsx
import { Document, Page, Row, Text, CheckBox, downloadPdf } from 'behavon-jspdfex';

const Form = () => (
  <Document title="CheckBox">
    <Page p={48}>
      <Row gap={8} align="center">
        <CheckBox name="agree" />
        <Text size={12}>I agree to the terms</Text>
      </Row>
    </Page>
  </Document>
);

await downloadPdf(<Form />, 'check-box.pdf');
```

You get one A4 page with an 18 px square with a thin gray border and rounded corners, and a sentence to its right. Open the file in a PDF viewer and click the square: a check mark appears. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it a name and a label.** `name` is the key the on/off state is saved under; keep it unique in the document. A check box has no text of its own, so put a `Text` next to it in a `Row` with `align="center"`, as above. The square is 18 px on each side by default.

2. **Start it ticked.** `checked` sets the state the box has when the file opens. The reader can still change it.

   ```tsx
   <CheckBox name="newsletter" checked />
   ```

3. **Change the size and shape.** `w` sets the side length in px; `h` defaults to `w`, so you get a square from `w` alone. `radius` rounds the corners (default 3). A radius of half the side makes a circle:

   ```tsx
   <CheckBox name="small" w={12} />
   <CheckBox name="round" w={28} radius={14} />
   ```

4. **Change the look and the state.** `border` is a string of width, style and color, like a border on any box; `bg` fills the square. `readOnly` shows the box but the reader cannot change it. `required` marks it as required in the form data.

   ```tsx
   <CheckBox name="styled" checked border="1.5 solid primary" bg="primary/8" />
   <CheckBox name="locked" checked readOnly />
   ```

5. **Build a group from data.** Map over an array and give every box its own `name`, for example from a key in the data. Boxes that share a name are one field shown several times and tick together.

   ```tsx
   <Grid cols="repeat(2, 1fr)" gap={8}>
     {options.map((o) => (
       <Row gap={8} align="center">
         <CheckBox name={`opt_${o.key}`} checked={o.checked} />
         <Text size={12}>{o.label}</Text>
       </Row>
     ))}
   </Grid>
   ```

## Props

The first ten rows are shared by `TextField`, `CheckBox` and `SelectField`; the defaults in parentheses apply to `CheckBox`.

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `name` | `string` | required | Field name. The key the on/off state is saved under. Keep it unique in the document. |
| `h` | `number` | same as `w` | Height in px. Leave it out for a square. |
| `w` | `number` | `18` | Width in px, which is the side length of the square. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `fontSize` | `number` | theme body size | Size in px of the check mark drawn by the viewer. |
| `readOnly` | `boolean` | `false` | The reader sees the box but cannot change it. |
| `required` | `boolean` | `false` | Marks the field as required in the form data. Some viewers highlight it. |
| `border` | `string` | `'1 solid border'` | Outline drawn by behavon-jspdfex: `'width style color'`. `'0'` draws none. |
| `bg` | `string` | none | Fill color drawn by behavon-jspdfex. Any hex color or color token, with an optional `/alpha`. |
| `radius` | `number` | `3` | Corner radius in px. Half the side makes a circle. |
| `checked` | `boolean` | `false` | State of the box when the file opens. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The label sits under the box, not beside it.** The box and the `Text` are direct children of a `Col` or `Page`, which stack vertically. Put both in a `Row` with `align="center"`.
- **Several boxes tick and untick together.** They share a `name`. Give each box a different name, for example built from your data: `` name={`opt_${o.key}`} ``.
- **The box is a rectangle.** You set `h` to a value other than `w`. Leave `h` out; it defaults to `w`.
- **Clicking the box does nothing.** Either `readOnly` is set, or the viewer does not support PDF forms; browser thumbnails and image converters show the static square only. Open the file in Acrobat Reader, Chrome, Firefox or Preview.
- **Error `unknown color`.** `border` or `bg` uses a CSS name such as `red`. Use a hex color or a color token: `"1 solid danger"`.

## Try it

- Example file: [examples/guide/23-check-box.tsx](../../examples/guide/23-check-box.tsx)
- Playground: run `npm run playground` and choose **23 · CheckBox** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-23-check-box.pdf` (or `ko/`).

## Related

- [TextField](./22-text-field.md): the form field the reader types into.
- [SelectField](./24-select-field.md): the form field with a list to pick from.
- [Col and Row](./08-col-and-row.md): how `Row` with `align="center"` lines a box up with its label.
- [Grid](./11-grid.md): how to arrange a group of boxes in columns.
- [Background, border and radius](./10-background-border-radius.md): the border string and `color/alpha` form used by `border` and `bg`.
