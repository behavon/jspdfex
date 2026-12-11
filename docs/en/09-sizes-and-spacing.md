# Sizes and spacing

> Every number in behavon-jspdfex is a virtual px on a page that is `designWidth` (default 1200) wide; the page is scaled to the paper, and `w`, `h`, `p`, and `gap` set sizes and space inside it.

**You will learn**

- What a virtual px is, how `designWidth` sets the scale, and what that means for A4 and Letter.
- How `w` and `h` fix a size, and what a box does without them.
- How the padding shorthands `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` combine, and how to get space between boxes without margins.

## What it is

You design on a virtual page, like an artboard in a design tool. Its width is `designWidth`, 1200 px by default. Every size you type is in that unit: a `Col` with `w={600}` is half the page wide, a `Text` with `size={14}` is 14 px tall. When the PDF is rendered, the whole page is scaled so that 1200 px fills the paper width. On A4 portrait, 1 px becomes about 0.5 pt, the page is about 1697 px tall, and a 14 px font prints at about 7 pt. On Letter the page is about 1553 px tall and the scale is slightly larger. The layout does not change between papers; only the scale does.

Boxes have padding (space inside the border) and containers have `gap` (space between children). There are no margin props. To push a box away from its neighbors, use the parent's `gap`, or wrap the box in a `Col` with padding.

## Minimal example

```tsx
import { Document, Page, Col, Row, Text, downloadPdf } from 'behavon-jspdfex';

const Sheet = () => (
  <Document title="Sizes">
    <Page p={48} gap={12}>
      <Text size={22} bold>1200 px wide, whatever the paper</Text>
      <Row gap={8}>
        <Col w={200} h={60} bg="primary/15" radius={4} p={8}>
          <Text size={10}>w=200 h=60</Text>
        </Col>
        <Col flex={1} px={24} py={6} bg="good/15" radius={4}>
          <Text size={10}>px=24 py=6</Text>
        </Col>
      </Row>
    </Page>
  </Document>
);

await downloadPdf(<Sheet />, 'sizes.pdf');
```

You get one A4 page with 48 px of padding, a heading, and under it a fixed 200 × 60 box next to a box that takes the rest of the width, with more padding on its left and right than on its top and bottom.

## Step by step

1. **Think in virtual px.** The page is 1200 px wide by default. A `Page` with `p={48}` leaves 1104 px for content. Pick sizes as if you were designing a 1200 px wide screen, and they scale to any paper. To make everything larger on paper, lower `designWidth` in the render config (`{ designWidth: 800 }` makes a 14 px font print at about 10 pt on A4); to make everything smaller, raise it. A single `Page` or `Flow` can also set its own `designWidth`.

2. **Fix a size with `w` and `h`.** Both are in px. Without `w`, a box takes the full width of a `Col` parent and only its content width inside a `Row` (see [Col and Row](./08-col-and-row.md)). Without `h`, a box is as tall as its content. Content taller than a fixed `h` is still drawn and reported as an overflow (see [Overflow diagnostics](./31-overflow-diagnostics.md)).

3. **Pad with `p`, `px`, `py`.** `p` pads all four sides. `px` sets left and right, `py` top and bottom.

   ```tsx
   <Col p={16}>…</Col>
   <Col px={24} py={6}>…</Col>
   ```

4. **Override one side with `pt`, `pr`, `pb`, `pl`.** The more specific prop wins: `pt`/`pr`/`pb`/`pl` beat `px`/`py`, which beat `p`. So `p={20} pt={4} pr={48}` gives top 4, right 48, bottom 20, left 20.

5. **Bound the height with `minH` and `maxH`.** `minH` keeps a box at least that tall even when the content is short, which keeps cards in a row the same height. `maxH` caps the height; content beyond it is reported as an overflow. Neither has an effect when `h` is set.

6. **Use `gap` instead of margins.** Put the space between children on the parent with `gap`. For space around one box, wrap it in a `Col` with `p`. On a `Flow`, the space between the paper edge and the content is `margin` (a number, or `{ top, right, bottom, left, x, y }`; default 40); see [Flow](./03-flow.md).

## Options

Size and spacing props of `Col`, `Row`, `ZBox` and `MultiCol`. `Grid` has them too but ignores `flex` on its children. `Page` has only `gap` and padding (its other props are in [Document and Page](./02-document-and-page.md)).

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `w` | `number` | full width in a `Col`, content width in a `Row` | Fixed width in px. |
| `h` | `number` | content height | Fixed height in px. Taller content reports an overflow. |
| `minH` | `number` | – | Minimum height. Ignored when `h` is set. |
| `maxH` | `number` | – | Maximum height. The box shrinks to it and reports an overflow. |
| `flex` | `number` | – | Share of the free space in a `Row`, or in a `Col` with fixed `h`. |
| `gap` | `number` | `0` | Space between children, in px. |
| `p` | `number` | `0` | Padding on all four sides. |
| `px`, `py` | `number` | `p` | Padding left and right, top and bottom. |
| `pt`, `pr`, `pb`, `pl` | `number` | `py` / `px` | Padding on one side. Wins over `px`, `py`, and `p`. |

Render config options that set the scale (see [Output options and security](./34-output-options-and-security.md) for the rest):

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `designWidth` | `number` | `1200` | Width of the virtual page in px. Everything scales so this width fills the paper. |
| `paper` | `'a4' \| 'letter' \| [w, h] \| …` | `'a4'` | Paper size. Changes the page height in px and the scale, not the layout. |
| `orientation` | `'portrait' \| 'landscape'` | `'portrait'` | Landscape makes the page shorter in px (about 849 px on A4). |

`Page` and `Flow` accept `paper`, `orientation`, and `designWidth` for a single page or section; see [Document and Page](./02-document-and-page.md).

## Common mistakes

- **Text looks tiny on paper.** 14 px prints at about 7 pt on A4 because the page is 1200 px wide. Use larger `size` values, or lower `designWidth` to about 800 to make everything bigger.
- **A cover designed for A4 overflows on Letter.** Letter is about 1553 px tall, A4 about 1697 px. Keep fixed pages shorter than the smaller paper, or put the content in a `Flow`.
- **`m`, `margin`, or `mt` is not a prop.** There are no margin props on boxes. Use the parent's `gap`, or wrap the box in a `Col` with `p`. Only `Flow` has `margin`, for the paper edge.
- **`p={20} px={0}` still has top and bottom padding.** `px` only replaces left and right. That is the intended result; use `p={0}` or set each side.
- **`minH` is ignored.** The box also has `h`. `h` fixes the height and `minH`/`maxH` do nothing.
- **A box inside a `Row` ignores `w`.** The box also has `flex`, and `flex` decides the width in a `Row`. Remove one of them.

## Try it

- Example file: [examples/guide/09-sizes-and-spacing.tsx](../../examples/guide/09-sizes-and-spacing.tsx)
- Playground: run `npm run playground` and choose **09 · Sizes and spacing** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-09-sizes-and-spacing.pdf` (or `ko/`).

## Related

- [Col and Row](./08-col-and-row.md): how `w`, `flex`, and `gap` place children.
- [Document and Page](./02-document-and-page.md): `paper`, `orientation`, and `designWidth` on one page.
- [Flow](./03-flow.md): `margin` between the paper edge and the content.
- [Overflow diagnostics](./31-overflow-diagnostics.md): what you see when content is taller than `h` or the page.
