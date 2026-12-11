# Background, border and radius

> `bg`, `border`, `radius`, and `overflow` decorate any box: a solid, translucent, or gradient background, a line on any side, rounded corners, and clipping of the children to those corners.

**You will learn**

- How to fill a box with a color, a `color/alpha` tint, or a gradient.
- How to draw a border on all sides or on one side, with a width, style, and color in one string.
- How to round corners, one value or per corner, and how to clip children to the rounded shape.

## What it is

Every container (`Col`, `Row`, `Grid`, `ZBox`, `MultiCol`, and `Page`) can be painted. `bg` fills the box behind its children. `border` strokes its edge. `radius` rounds the corners of both. `overflow="hidden"` cuts the children at the rounded edge, so an image or a colored header inside a rounded card does not poke out of the corners.

Colors are written the same way everywhere in behavon-jspdfex: a hex value (`#2E5DCC`, `#FFF`) or a color token from the theme (`primary`, `good`, `caution`, `danger`, `muted`, `text`, `surface`, `border`, `inverse`; see [Theme and colors](./30-theme-and-colors.md)), optionally followed by `/` and an opacity from 0 to 100. `primary/10` is the primary color at 10% opacity.

## Minimal example

```tsx
import { Document, Page, Col, Row, Text, downloadPdf } from 'behavon-jspdfex';

const Card = () => (
  <Document title="Decoration">
    <Page p={48} bg="#F8FAFC">
      <Col w={320} radius={12} border="1 solid border" overflow="hidden">
        <Row bg="linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)" p={14}>
          <Text size={14} bold color="inverse">Quarterly summary</Text>
        </Row>
        <Col p={14} gap={6} bg="#FFFFFF">
          <Text size={12}>Revenue grew 8%.</Text>
          <Col borderLeft="4 solid primary" bg="primary/8" pl={10} py={6}>
            <Text size={11} color="muted">Costs stayed flat.</Text>
          </Col>
        </Col>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Card />, 'decoration.pdf');
```

You get a light gray page with a 320 px wide card (px is behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)). The card has rounded corners and a thin border, a dark-blue gradient header whose top corners follow the card's radius, and a callout with a thick blue line on its left.

## Step by step

1. **Fill with a solid color.** `bg` takes a hex color or a theme token.

   ```tsx
   <Row bg="primary" p={8}><Text color="inverse">Blue</Text></Row>
   <Row bg="#0F172A" p={8}><Text color="inverse">Dark</Text></Row>
   <Row bg="surface" p={8}><Text>Light</Text></Row>
   ```

2. **Make it translucent with `color/alpha`.** Add `/` and a number from 0 to 100. `bg="primary/10"` is a light tint of the primary color, which is the usual way to color a card without hiding the text.

3. **Use a gradient.** `bg` also accepts `linear-gradient(...)` and `radial-gradient(...)` strings. For a linear gradient, start with an angle (`135deg`) or a direction (`to right`, `to bottom right`); without one, it runs from top to bottom. Then list two or more colors, each with an optional `%` position. A radial gradient goes from the center outwards.

   ```tsx
   <Row bg="linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)" />
   <Row bg="linear-gradient(to right, primary, good)" />
   <Row bg="radial-gradient(#FFFFFF, primary/40)" />
   ```

   Each color can have its own `/alpha`. `linear-gradient(to right, primary/100, primary/0)` fades out toward the right.

4. **Draw a border.** `border` is one string: width in px, a style (`solid`, `dashed`, `dotted`; default `solid`), and a color (default a dark gray). The line is drawn inside the box edge. `"0"` means no border.

   ```tsx
   <Row border="1 solid border" />
   <Row border="2 dashed primary" />
   <Row border="1 dotted danger" />
   <Row border="0.5 solid muted" />
   ```

5. **Draw one side only.** `borderTop`, `borderRight`, `borderBottom`, and `borderLeft` take the same string and override `border` for that side. A thick `borderLeft` makes a callout; a `borderBottom` underlines a list row.

   ```tsx
   <Col borderLeft="4 solid primary" pl={12}>…</Col>
   <Col borderBottom="1 solid border" pb={6}>…</Col>
   <Col borderTop="1 solid primary" borderBottom="1 solid primary" py={6}>…</Col>
   ```

6. **Round the corners with `radius`.** A number rounds all four corners. A two-value array `[a, b]` gives `a` to the top-left and bottom-right corners and `b` to the other two. A four-value array is `[topLeft, topRight, bottomRight, bottomLeft]`. A radius larger than the box allows is reduced to fit, so `radius={999}` on a short `Row` is a pill.

   ```tsx
   <Row radius={8} />
   <Row radius={[16, 4]} />
   <Row radius={[20, 0, 20, 0]} />
   <Row radius={999} />
   ```

7. **Clip children with `overflow="hidden"`.** By default children are drawn as they are, so a child with its own `bg` has square corners even inside a rounded parent. `overflow="hidden"` clips everything inside to the parent's rounded shape.

   ```tsx
   <Col radius={16} border="1 solid primary" overflow="hidden">
     <Row bg="primary" h={28} />
     <Row h={32} />
   </Col>
   ```

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `bg` | `string` | none | Background: hex or token, with optional `/alpha`; or a `linear-gradient(...)` / `radial-gradient(...)` string. |
| `border` | `string` | none | `"width style color"` for all four sides. Style `solid` (default), `dashed`, or `dotted`. `"0"` removes it. |
| `borderTop`, `borderRight`, `borderBottom`, `borderLeft` | `string` | `border` | The same string for one side. Overrides `border` on that side. |
| `radius` | `number \| [number, number] \| [number, number, number, number]` | `0` | Corner radius in px: all corners, diagonal pairs, or `[tl, tr, br, bl]`. Clamped to the box size. |
| `overflow` | `'visible' \| 'hidden'` | `'visible'` | `'hidden'` clips the children to the rounded box. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

`Page` accepts `bg` and the border props but not `radius` or `overflow`. `Table` has its own `border` and `radius`; see [Table](./16-table.md).

## Common mistakes

- **`bg` on a `Text` does nothing.** `Text` has no background or border. Wrap it in a `Row` or `Col` and put `bg` there.
- **"unknown color" error.** The color is not a hex value or a theme token. Use `#RRGGBB`, `#RGB`, or a token such as `primary`; CSS names like `red` are not accepted.
- **"invalid color alpha" error.** The part after `/` must be a number from 0 to 100, as in `primary/15`. Decimals like `/0.15` are not accepted.
- **The border looks thinner than expected or is cut off.** The border is drawn inside the box edge, and a parent with `overflow="hidden"` can clip it. Give the parent padding, or move the border to the parent.
- **A child's colored header pokes out of the rounded corners.** The parent has `radius` but not `overflow="hidden"`. Add it to the parent.
- **The gradient direction is wrong.** Without an angle it runs top to bottom. Add a direction such as `to right` or an angle such as `90deg` (both run left to right).

## Try it

- Example file: [examples/guide/10-background-border-radius.tsx](../../examples/guide/10-background-border-radius.tsx)
- Playground: run `npm run playground` and choose **10 · Background, border and radius** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-10-background-border-radius.pdf` (or `ko/`).

## Related

- [Theme and colors](./30-theme-and-colors.md): the color tokens you can use in `bg` and `border`.
- [Col and Row](./08-col-and-row.md): the boxes these props decorate, and `divider`, which uses the same border string.
- [Sizes and spacing](./09-sizes-and-spacing.md): the px unit for widths and radii.
- [Page break](./05-page-break.md): how `boxBreak` finishes `bg`, `border`, and `radius` when a box splits across pages.
