# ZBox and Anchor

> `ZBox` draws its children on top of each other in one area, and `Anchor` pins one child to one of nine points inside that area.

**You will learn**

- How to stack a background layer and a foreground layer.
- How to put a badge or a stamp at a corner, an edge or the center of a box.
- How to nudge an anchored child by a few px with `offsetX` and `offsetY`.

## What it is

In `Col` and `Row` every child gets its own place after the previous one. `ZBox` ("z" as in depth) gives all children the same place: the first child is painted at the bottom, each later child on top of it. A plain child sits at the top of the box and is stretched to the box width. A child wrapped in `Anchor` keeps its natural size and is pinned to one of nine points: `top-left`, `top-center`, `top-right`, `center-left`, `center`, `center-right`, `bottom-left`, `bottom-center` or `bottom-right`. `offsetX` and `offsetY` then move it by a number of px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)); positive values move right and down, negative values left and up.

Use `ZBox` for a banner with a badge in a corner, a "PAID" stamp over an invoice header, or text written over a colored block.

## Minimal example

```tsx
import { Document, Page, ZBox, Anchor, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="ZBox and Anchor">
    <Page p={48}>
      <ZBox h={90} p={16} bg="primary" radius={10}>
        <Text size={20} bold color="#FFFFFF">Monthly report</Text>
        <Anchor align="top-right" offsetX={-12} offsetY={12}>
          <Col px={8} py={3} bg="#FFFFFF" radius={4}>
            <Text size={9} bold color="primary">DRAFT</Text>
          </Col>
        </Anchor>
      </ZBox>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'zbox.pdf');
```

You get one A4 page with a blue rounded banner 90 px tall. The title sits at its top-left, and a small white "DRAFT" badge sits 12 px inside the top-right corner.

## Step by step

1. **Stack children in order.** Put two or more children in a `ZBox`. The first child is the bottom layer, the last child is on top. A plain child is placed at the top edge of the box and takes the full box width, so a `Col` with a background and a fixed `h` makes a good bottom layer, and a `Col` with padding and text makes a good top layer.

   ```tsx
   <ZBox radius={8} overflow="hidden">
     <Col h={80} bg="primary" />
     <Col p={14}><Text color="#FFFFFF" bold>Text over the block</Text></Col>
   </ZBox>
   ```

2. **Pin a child with `Anchor`.** Wrap the child in `<Anchor align="…">`. The child is measured at its own size and placed at the named point of the box's inner area (inside the padding). Nine values are allowed; `center` puts the child in the middle of the box.

3. **Nudge it with `offsetX` and `offsetY`.** The offsets are added after alignment. For a badge inside the top-right corner use a negative `offsetX` (move left) and a positive `offsetY` (move down): `offsetX={-12} offsetY={12}`.

4. **Give the box a size.** Without `w` and `h` the `ZBox` is as wide as its widest child and as tall as its tallest child, plus padding. Anchored children count too, so a `ZBox` that holds only a small badge is only as big as the badge. Set `h` (and `w` if needed) when the box should be bigger than its content.

5. **Decorate the box.** `bg`, `border`, `radius` and `overflow="hidden"` work as on `Col`. With `overflow="hidden"` a child that pokes out of a rounded corner is clipped.

6. **Overlay without changing the layout.** The normal content of a header stays a `Row` or `Col`; put it as the first child of a `ZBox` and add the `Anchor` after it. The `Row` is laid out exactly as before, and the anchored stamp floats over it.

   ```tsx
   <ZBox p={16} border="1 solid border" radius={8}>
     <Row justify="between" align="center">…</Row>
     <Anchor align="center-right" offsetX={-24}>
       <Row w={64} h={64} radius={32} border="2 solid danger" justify="center">
         <Text size={10} bold color="danger" valign="middle">PAID</Text>
       </Row>
     </Anchor>
   </ZBox>
   ```

## Props

`ZBox`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `children` | nodes | – | Layers, bottom first. Plain children stretch to the box width; `Anchor` children keep their size. |
| `w`, `h` | `number` | largest child | Fixed width and height in px. Without them the box is as big as its largest child plus padding. |
| `minH`, `maxH` | `number` | – | Lower and upper bound for the height. |
| `align` | `'stretch' \| 'start' \| 'center' \| 'end'` | `'stretch'` | Horizontal placement of plain children. `stretch` makes a child without `w` as wide as the box. |
| `flex` | `number` | – | Share of the free space when the box itself sits in a `Row` or `Col`. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | Padding. Anchors are placed inside it. See [Sizes and spacing](./09-sizes-and-spacing.md). |
| `bg`, `border`, `borderTop` …, `radius`, `overflow` | | | Background, border, corner rounding and clipping. See [Background, border and radius](./10-background-border-radius.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

`Anchor`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `align` | `'top-left' \| 'top-center' \| 'top-right' \| 'center-left' \| 'center' \| 'center-right' \| 'bottom-left' \| 'bottom-center' \| 'bottom-right'` | required | The point of the box the child is pinned to. |
| `offsetX` | `number` | `0` | Added to the x position after alignment. Negative moves left. |
| `offsetY` | `number` | `0` | Added to the y position after alignment. Negative moves up. |
| `children` | one node | – | The child to pin. Only the first child is drawn. |

`Anchor` has no `label`, `id`, `flag`, `tag` or `hidden`; set those on the child inside it.

## Common mistakes

- **The badge sits at the top-left instead of the corner you asked for.** It is a plain child, not wrapped in `Anchor`. Plain children all start at the top edge.
- **The box collapses to the size of the badge.** The `ZBox` has only anchored children and no `h`. Give it `h` (and `w`), or add a full-size bottom layer.
- **`Anchor` does nothing inside a `Col` or `Row`.** Only `ZBox` positions anchors. Anywhere else an `Anchor` draws its child where the parent put it.
- **The text is hidden behind the colored block.** The text child comes before the block child. Later children are painted on top; move the text after the block.
- **The badge pokes out of the rounded corner.** Add `overflow="hidden"` to clip it, or move it inward with `offsetX` and `offsetY`.
- **The anchored child is wider than you expected.** Anchored children are measured at their natural width. Give the child a `w`.

## Try it

- Example file: [examples/guide/12-zbox-and-anchor.tsx](../../examples/guide/12-zbox-and-anchor.tsx)
- Playground: run `npm run playground` and choose **12 · ZBox and Anchor** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-12-zbox-and-anchor.pdf` (or `ko/`).

## Related

- [Col and Row](./08-col-and-row.md): the containers that place children one after another.
- [Background, border and radius](./10-background-border-radius.md): gradients and clipping for the bottom layer.
- [Image](./19-image.md) and [Svg](./20-svg.md): common children for a stamp or a logo in an `Anchor`.
- [Flow](./03-flow.md): `watermark` draws behind every page without a `ZBox`.
