# Text

> `Text` draws words that wrap inside the width they are given, with a size, weight, color, alignment and line limit.

**You will learn**

- How to set the size, weight and color of a piece of text.
- How to align text left, center, right or justified, and how to place it vertically.
- How to control the line height and cut long text after a number of lines.

## What it is

Every word in a behavon-jspdfex PDF is drawn by a `Text` node. Its children are strings (numbers are turned into strings). The text wraps automatically to the width its parent gives it, and its height is the number of lines times the line height. Without props it uses the theme defaults: size 14 px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)), the `text` color token and a line height of 1.38 times the size. Korean text works without setup; a Korean font is attached automatically (see [Korean font preset](./25-korean-font-preset.md)).

This page covers one `Text` with one style. To change a few words inside a sentence, see [Rich text](./14-rich-text.md).

## Minimal example

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Text">
    <Page p={48}>
      <Col gap={6} w={320}>
        <Text size={20} bold color="primary">Monthly summary</Text>
        <Text size={12} color="muted" lineHeight={1.5} maxLines={3}>
          Average p95 latency last month was 142 ms, down 18.4% from the month before.
          The Seoul region recorded 109 ms and the Virginia region 263 ms.
        </Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'text.pdf');
```

You get one A4 page with a blue bold heading and, under it, a gray paragraph 320 px wide that wraps onto at most three lines.

## Step by step

1. **Set the size and color.** `size` is the font size in px. `color` is a hex color like `#1D4ED8` or a color token like `muted`, `primary` or `danger` (see [Theme and colors](./30-theme-and-colors.md)).

2. **Choose a weight.** `bold` and `semibold` are shortcuts. `weight` takes a number or a word: `700` and above is bold, `600` is semibold, `500` is medium, `300` and below is light; the words `'normal'`, `'medium'`, `'semibold'` and `'bold'` work too. `bold` wins over `semibold`, and both win over `weight`. `italic` asks for the italic style of the font; if the font has no italic (the Korean preset has none), the text stays upright.

   ```tsx
   <Text bold>Bold</Text>
   <Text semibold>Semibold</Text>
   <Text weight={500}>Medium</Text>
   ```

3. **Align the lines.** `align` is `left` (default), `center`, `right` or `justify`. `justify` stretches every line except the last to the full width. Alignment happens inside the width the parent gives, so inside a `Col` a centered text is centered in the column. Set `w` to fix the width yourself.

4. **Place the text vertically.** `valign` is `top` (default), `middle` or `bottom`. It only matters when the parent gives the text more height than it needs: a `Row` with a fixed `h`, or a `Grid` cell. Inside a `Col` the text gets exactly its own height, so `valign` has no visible effect there.

   ```tsx
   <Row h={64} px={10} bg="surface">
     <Text valign="middle">Vertically centered</Text>
   </Row>
   ```

5. **Set the line height.** `lineHeight` is a multiplier of the size: `1.2` is tight, `1.8` is airy. The default comes from the theme (1.38). Each line is as tall as the largest size on that line times `lineHeight`.

6. **Limit the number of lines.** `maxLines={2}` keeps two lines and ends the second with an ellipsis. The default ellipsis is three dots `...`; `ellipsis="…"` uses the single character instead. Nothing changes when the text already fits.

7. **Turn off wrapping.** `wrap={false}` keeps the text on one line (a `\n` in the string still starts a new line). A line wider than the available width reports a `HORIZONTAL_OVERFLOW` diagnostic (see [Overflow diagnostics](./31-overflow-diagnostics.md)). With wrapping on, a line breaks at a space. It does not break at a no-break space (`\u00A0`). A span boundary is not a break point, so `ab<Text bold>cd</Text>` stays one word. Closing punctuation and footnote numbers stay on the line of the character before them, and an opening bracket stays with the character after it.

8. **Size it inside a `Row`.** In a `Row` a text is as wide as its content. Give it `w` for a fixed width or `flex` to share the free space with its siblings.

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `children` | strings, numbers | – | The text to draw. Nested `Text` nodes are spans; see [Rich text](./14-rich-text.md). |
| `size` | `number` | theme body size (14) | Font size in px. |
| `color` | `string` | `'text'` | Hex color or color token. |
| `bold` | `boolean` | `false` | Bold weight. Wins over `semibold` and `weight`. |
| `semibold` | `boolean` | `false` | Semibold weight. Wins over `weight`. |
| `weight` | `number \| 'normal' \| 'medium' \| 'semibold' \| 'bold'` | `'normal'` | Weight as a number (`700` bold, `600` semibold, `500` medium, `300` light) or a word. |
| `italic` | `boolean` | `false` | Italic style, when the font has one. |
| `font` | `string` | theme family | Font family name from `webFonts` or a font already registered. See [Font manifest](./26-font-manifest.md). |
| `align` | `'left' \| 'center' \| 'right' \| 'justify'` | `'left'` | Horizontal alignment of each line. |
| `valign` | `'top' \| 'middle' \| 'bottom'` | `'top'` | Vertical position inside a taller parent (`Row` with `h`, `Grid` cell). |
| `lineHeight` | `number` | theme line height (1.38) | Line height as a multiple of the size. |
| `maxLines` | `number` | unlimited | Maximum number of lines; the last kept line ends with the ellipsis. |
| `ellipsis` | `string` | `'...'` | Text appended when `maxLines` cuts the text. |
| `wrap` | `boolean` | `true` | `false` keeps one line per `\n`. |
| `underline`, `link` | | | Underline and clickable link. See [Rich text](./14-rich-text.md). |
| `w` | `number` | available width | Fixed width in px. |
| `flex` | `number` | – | Share of the free space inside a `Row`. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **`align="center"` seems to do nothing.** The text is in a `Row`, so it is only as wide as its words and there is no room to move. Give it `w` or `flex`, or put it in a `Col`.
- **`valign` has no effect.** The parent is a `Col`, which gives the text exactly its own height. Use a `Row` with a fixed `h`, or a `Grid` cell.
- **Bold looks the same as normal.** The font family has no bold file. With a `webFonts` manifest add the `bold` entry; the Korean preset already has one (see [Font manifest](./26-font-manifest.md)).
- **`italic` looks upright.** The font has no italic style, so the nearest upright style is used. Load a family that has one.
- **No ellipsis appears.** The text fits within `maxLines`, so nothing was cut. The ellipsis appears only when lines are dropped.
- **Lines are farther apart than expected.** One word on the line has a larger `size` (a span), and the whole line grows to that size times `lineHeight`.

## Try it

- Example file: [examples/guide/13-text.tsx](../../examples/guide/13-text.tsx)
- Playground: run `npm run playground` and choose **13 · Text** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-13-text.pdf` (or `ko/`).

## Related

- [Rich text](./14-rich-text.md): spans, underline and links inside one `Text`.
- [Footnote](./15-footnote.md): a superscript number in the text with its note at the page bottom.
- [Theme and colors](./30-theme-and-colors.md): the color tokens and the default size and line height.
- [Korean font preset](./25-korean-font-preset.md): why Korean text works without a font file.
- [Col and Row](./08-col-and-row.md): how the parent decides the width a text gets.
