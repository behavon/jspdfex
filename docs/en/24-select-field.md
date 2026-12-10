# SelectField

> `SelectField` places a box on the page that opens a list of choices in a PDF viewer, so the reader can pick one.

**You will learn**

- How to add a drop-down with a name, a height and a list of options.
- How to preselect an option and let the reader type a value of their own.
- How to change the box look, lock it, and lay out a form with labels.

## What it is

A select field is a box in the PDF that shows one value and, when clicked, opens a list to pick from, like a `<select>` on a web page. It is a real PDF form field: the chosen value is saved with the file and can be read back by its name. behavon-jspdfex measures and places the field like any other node, draws its border, background and a small gray triangle at the right edge as vector shapes, and the viewer draws the list and the chosen text.

Use it when the answer must be one of a fixed set: a plan, a region, a department. For free text, use [TextField](./22-text-field.md); for yes/no, use [CheckBox](./23-check-box.md).

## Minimal example

```tsx
import { Document, Page, Col, Text, SelectField, downloadPdf } from 'behavon-jspdfex';

const Form = () => (
  <Document title="SelectField">
    <Page p={48}>
      <Col gap={6} w={320}>
        <Text size={12} color="muted">Plan</Text>
        <SelectField name="plan" h={32} options={['Basic', 'Pro', 'Enterprise']} />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Form />, 'select-field.pdf');
```

You get one A4 page with a small label and, under it, a 320 px wide, 32 px tall rounded box with a thin gray border and a small gray triangle at its right end. Open the file in a PDF viewer and click the box: the three options appear. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it a name, a height and options.** `name` is the key the chosen value is saved under; keep it unique in the document. `h` is the height in px and is required. `options` is an array of strings shown in that order. The width is the space the parent gives, so the field above is 320 px wide because its `Col` is. Set `w` or `flex` to control it.

2. **Preselect an option.** `value` is the option shown when the file opens. Write it exactly as it appears in `options`.

   ```tsx
   <SelectField name="region" h={32} options={['Seoul', 'Busan', 'Daejeon']} value="Busan" />
   ```

3. **Allow a value that is not in the list.** With `editable`, the reader can also type into the box instead of picking.

   ```tsx
   <SelectField name="city" h={32} options={['Gangnam', 'Mapo', 'Songpa']} editable />
   ```

4. **Change the look and the state.** `fontSize` sets the size of the shown text in px; the default is the theme's body size. `border` is a string of width, style and color, like a border on any box; `bg` fills the box; `radius` rounds the corners (default 4). `readOnly` shows the field but the reader cannot change it. `required` marks it as required in the form data.

   ```tsx
   <SelectField name="styled" h={32} options={plans} value="Pro" border="1.5 solid primary" bg="primary/6" radius={8} />
   <SelectField name="locked" h={32} options={plans} value="Enterprise" readOnly />
   ```

5. **Lay out a form.** A `Grid` with a fixed label column and a `1fr` field column keeps labels and fields aligned. Inside a `Row`, mix `w` and `flex` to put several fields on one line:

   ```tsx
   <Grid cols="110 1fr" gap={8} align="center">
     <Text size={12} color="muted">Department</Text>
     <SelectField name="formDept" h={30} options={departments} />
     <Text size={12} color="muted">Period</Text>
     <Row gap={8}>
       <SelectField name="formYear" h={30} w={140} options={years} value="2026" />
       <SelectField name="formQuarter" h={30} flex={1} options={quarters} />
     </Row>
   </Grid>
   ```

## Props

The first ten rows are shared by `TextField`, `CheckBox` and `SelectField`.

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `name` | `string` | required | Field name. The key the chosen value is saved under. Keep it unique in the document. |
| `h` | `number` | required | Height in px. |
| `w` | `number` | available width | Width in px. Without it the field stretches to the width the parent gives. |
| `flex` | `number` | – | Share of the free space in a `Row` or `Col`, like `flex` on any box. |
| `fontSize` | `number` | theme body size | Size in px of the shown text. |
| `readOnly` | `boolean` | `false` | The reader sees the field but cannot change it. |
| `required` | `boolean` | `false` | Marks the field as required in the form data. Some viewers highlight it. |
| `border` | `string` | `'1 solid border'` | Outline drawn by behavon-jspdfex: `'width style color'`. `'0'` draws none. |
| `bg` | `string` | none | Fill color drawn by behavon-jspdfex. Any hex color or color token, with an optional `/alpha`. |
| `radius` | `number` | `4` | Corner radius in px. |
| `options` | `string[]` | required | The choices, shown in this order. |
| `value` | `string` | none | The option shown when the file opens. Must match one entry of `options` exactly. |
| `editable` | `boolean` | `false` | Lets the reader type a value instead of picking one. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The box is empty although `value` is set.** `value` does not match an option exactly, for example `"pro"` against `"Pro"`. Copy the string from `options`.
- **The field spans the whole page width.** It has no `w` and its parent is wide. Give it `w`, `flex`, or put it in a `Col` with a fixed `w`.
- **Clicking the box opens nothing.** The viewer does not support PDF forms; browser thumbnails and image converters show the static box only. Open the file in Acrobat Reader, Chrome, Firefox or Preview.
- **The reader cannot type their own answer.** `editable` is missing. Add it, or add the missing value to `options`.
- **Two fields always show the same choice.** They share a `name`. Fields with one name are one field shown twice. Give each a different name.
- **The PDF is much larger than the same page without fields.** A `TextField` or `SelectField` embeds its font whole, not only the glyphs on the page, so that characters the reader types in the viewer can be drawn. With the Korean preset font this adds about 1.3 MB for each font the fields use.
- **Error `unknown color`.** `border` or `bg` uses a CSS name such as `red`. Use a hex color or a color token: `"1 solid danger"`.

## Try it

- Example file: [examples/guide/24-select-field.tsx](../../examples/guide/24-select-field.tsx)
- Playground: run `npm run playground` and choose **24 · SelectField** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-24-select-field.pdf` (or `ko/`).

## Related

- [TextField](./22-text-field.md): the form field the reader types into.
- [CheckBox](./23-check-box.md): the yes/no form field.
- [Grid](./11-grid.md): how `cols="110 1fr"` aligns labels and fields.
- [Col and Row](./08-col-and-row.md): how `w`, `flex` and `gap` decide the space a field gets.
- [Background, border and radius](./10-background-border-radius.md): the border string and `color/alpha` form used by `border` and `bg`.
