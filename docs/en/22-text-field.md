# TextField

> `TextField` places a box on the page that a reader can type into in a PDF viewer.

**You will learn**

- How to add an input box with a name, a height and a gray hint.
- How to pre-fill a value, allow several lines, limit the length and lock a field.
- How to change the box look and lay out a whole form with labels.

## What it is

A text field is a box in the PDF that a reader can click and type into, like an input on a web page. It is a real PDF form field: the typed text is saved with the file and can be read back by its name. behavon-jspdfex measures and places the field like any other node, draws its border and background as vector shapes, and the viewer draws the text the reader types.

Use it for forms people fill in after download: applications, checklists, order sheets. For text that never changes, use `Text` instead. Two more field kinds exist: [CheckBox](./23-check-box.md) for yes/no and [SelectField](./24-select-field.md) for a list to pick from.

## Minimal example

```tsx
import { Document, Page, Col, Text, TextField, downloadPdf } from 'behavon-jspdfex';

const Form = () => (
  <Document title="TextField">
    <Page p={48}>
      <Col gap={6} w={320}>
        <Text size={12} color="muted">Full name</Text>
        <TextField name="fullName" h={32} placeholder="Type your name" />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Form />, 'text-field.pdf');
```

You get one A4 page with a small label and, under it, a 320 px wide, 32 px tall rounded box with a thin gray border and a gray hint inside. Open the file in a PDF viewer and click the box: you can type. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it a name and a height.** `name` is the key the typed text is saved under; keep it unique in the document. `h` is the height in px and is required, because a field has no content to measure. The width is the space the parent gives, so the field above is 320 px wide because its `Col` is. Set `w` or `flex` to control it.

2. **Show a hint until the reader types.** `placeholder` is drawn by behavon-jspdfex as gray text inside the box and is shown only while `value` is empty. It is a picture, not a field property: in viewers that do not repaint the page, it may stay visible under the typed text.

3. **Pre-fill and align.** `value` is the text the field starts with. `align` places the text `left`, `center` or `right`, which suits numbers:

   ```tsx
   <TextField name="amount" h={32} value="1,250,000" align="right" />
   ```

4. **Allow several lines.** `multiline` lets the text wrap and scroll inside the box. Give it a taller `h`, for example 88 px for three or four lines.

5. **Limit and lock.** `maxLength` caps the number of characters. `required` marks the field as required in the form data. `readOnly` shows the field but the reader cannot change it. `fontSize` sets the size of the typed text in px; the default is the theme's body size.

   ```tsx
   <Row gap={10}>
     <TextField name="zip" h={32} w={110} maxLength={5} placeholder="ZIP" />
     <TextField name="email" h={32} flex={1} required placeholder="Email (required)" />
   </Row>
   ```

6. **Change the box.** `border` is a string of width, style and color, like a border on any box: `"1.5 solid primary"`. `"0"` draws no border. `bg` fills the box and `radius` rounds the corners (default 4). For the underline look of printed forms, draw no border and put the field in a `Col` with `borderBottom`:

   ```tsx
   <Col borderBottom="1 solid text" justify="end">
     <TextField name="signature" h={28} border="0" />
   </Col>
   ```

7. **Lay out a form.** A `Grid` with a fixed label column and a `1fr` field column keeps labels and fields aligned. Inside a `Row`, mix `w` and `flex` to split a line between several fields:

   ```tsx
   <Grid cols="110 1fr" gap={8} align="center">
     <Text size={12} color="muted">Name</Text>
     <TextField name="formName" h={30} />
     <Text size={12} color="muted">Address</Text>
     <Row gap={8}>
       <TextField name="formCity" h={30} flex={2} />
       <TextField name="formState" h={30} flex={1} />
       <TextField name="formZip" h={30} w={110} maxLength={5} />
     </Row>
   </Grid>
   ```

## Props

The first ten rows are shared by `TextField`, `CheckBox` and `SelectField`.

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `name` | `string` | required | Field name. The key the entered value is saved under. Keep it unique in the document. |
| `h` | `number` | required | Height in px. |
| `w` | `number` | available width | Width in px. Without it the field stretches to the width the parent gives. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `fontSize` | `number` | theme body size | Size in px of the typed text. |
| `readOnly` | `boolean` | `false` | The reader sees the field but cannot change it. |
| `required` | `boolean` | `false` | Marks the field as required in the form data. Some viewers highlight it. |
| `border` | `string` | `'1 solid border'` | Outline drawn by behavon-jspdfex: `'width style color'`. `'0'` draws none. |
| `bg` | `string` | none | Fill color drawn by behavon-jspdfex. Any hex color or color token, with an optional `/alpha`. |
| `radius` | `number` | `4` | Corner radius in px. |
| `value` | `string` | `''` | Text the field starts with. |
| `placeholder` | `string` | none | Gray hint drawn while `value` is empty, aligned like the value (`align`). Drawn at `fontSize`, or at the theme's small size when `fontSize` is not set. Characters the default font lacks are drawn with another family from `webFonts`. |
| `multiline` | `boolean` | `false` | Lets the text wrap onto several lines. |
| `maxLength` | `number` | none | Maximum number of characters. |
| `align` | `'left' \| 'center' \| 'right'` | viewer default | Horizontal position of the text in the box. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The field spans the whole page width.** It has no `w` and its parent is wide. Give it `w`, `flex`, or put it in a `Col` with a fixed `w`.
- **The box is drawn but nothing happens when you click it.** The viewer does not support PDF forms; browser thumbnails and image converters show the static box only. Open the file in Acrobat Reader, Chrome, Firefox or Preview.
- **Two fields always show the same text.** They share a `name`. Fields with one name are one field shown twice. Give each a different name, for example built from your data: `` name={`score_${row.id}`} ``.
- **The hint is still visible after typing.** The placeholder is a drawing, and that viewer does not repaint the page. Put the hint in a `Text` label next to the field instead.
- **The typed text is clipped.** `fontSize` is larger than `h` allows. Lower `fontSize` or raise `h`; 32 px of height fits the default size.
- **The PDF is much larger than the same page without fields.** A `TextField` or `SelectField` embeds its font whole, not only the glyphs on the page, so that characters the reader types in the viewer can be drawn. With the Korean preset font this adds about 1.3 MB for each font the fields use.
- **Error `unknown color`.** `border` or `bg` uses a CSS name such as `red`. Use a hex color or a color token: `"1 solid danger"`.

## Try it

- Example file: [examples/guide/22-text-field.tsx](../../examples/guide/22-text-field.tsx)
- Playground: run `npm run playground` and choose **22 · TextField** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-22-text-field.pdf` (or `ko/`).

## Related

- [CheckBox](./23-check-box.md): the yes/no form field.
- [SelectField](./24-select-field.md): the form field with a list to pick from.
- [Grid](./11-grid.md): how `cols="110 1fr"` aligns labels and fields.
- [Col and Row](./08-col-and-row.md): how `w`, `flex` and `gap` decide the space a field gets.
- [Background, border and radius](./10-background-border-radius.md): the border string and `color/alpha` form used by `border` and `bg`.
