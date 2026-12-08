# Col and Row

> `Col` stacks its children top to bottom and `Row` left to right; `gap`, `flex`, `justify`, `align`, `wrap`, `reverse`, and `divider` decide how the children share the space.

**You will learn**

- How to stack boxes vertically or horizontally with a fixed space between them.
- How to give children fixed widths or shares of the free space with `w` and `flex`.
- How to position children along both axes, wrap them into lines, mirror the order, and draw lines between them.

## What it is

Almost every layout in behavon-jspdfex is a tree of `Col` and `Row`. A `Col` places its children one under the other; a `Row` places them side by side. The direction the children follow is the main axis (vertical for `Col`, horizontal for `Row`), and the other direction is the cross axis. The space between children, called `gap`, is a number in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)).

A child without `w` behaves differently in the two containers. Inside a `Col` it stretches to the full width of the `Col`. Inside a `Row` it is only as wide as its content, unless you give it `w` or `flex`. If you remember this one rule, most layouts fall into place.

## Minimal example

```tsx
import { Document, Page, Col, Row, Text, downloadPdf } from 'behavon-jspdfex';

const Card = () => (
  <Document title="Col and Row">
    <Page p={48}>
      <Col gap={8} p={16} border="1 solid border" radius={8}>
        <Row gap={12} justify="between" align="center">
          <Text size={16} bold>Monthly report</Text>
          <Text size={11} color="muted">2026-12</Text>
        </Row>
        <Text size={12}>Revenue grew 8% while costs stayed flat.</Text>
        <Row gap={8}>
          <Row flex={1} h={24} bg="primary/15" radius={4} />
          <Row flex={3} h={24} bg="good/15" radius={4} />
        </Row>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Card />, 'col-row.pdf');
```

You get a bordered card as wide as the page content. Inside it, a title sits on the left and a date on the right of the same line, a sentence follows, and two colored bars share the width one to three.

## Step by step

1. **Stack with `Col` and space with `gap`.** Children of a `Col` go top to bottom and stretch to the `Col`'s width. `gap` is the vertical space between them (default 0).

2. **Place side by side with `Row`, size with `w` and `flex`.** Children of a `Row` go left to right. Give a child `w` for a fixed width. Give it `flex` for a share of the free space: fixed children are measured first, then the space that is left, minus gaps, is split in proportion to `flex`. A child with neither is as wide as its content.

   ```tsx
   <Row gap={8}>
     <Row w={120} h={24} bg="primary/15" />
     <Row flex={1} h={24} bg="primary/15" />
     <Row flex={3} h={24} bg="good/15" />
   </Row>
   ```

   `flex` on children of a `Col` only works when the `Col` has a fixed `h`; otherwise every child keeps its natural height.

3. **Move the free space with `justify`.** When the children do not fill the main axis, `justify` says where the space goes: `start` (default) leaves it at the end, `center` splits it around the group, `end` puts it before the group, and `between` spreads it between the children.

4. **Position across the axis with `align`.** `align` places each child on the cross axis: `start`, `center`, `end`, or `stretch` (default). `stretch` gives a child the full cross size unless the child has its own `w` (in a `Col`) or `h` (in a `Row`). In a `Row`, `align="baseline"` lines up the first text line of each child, which is what you want for a big number next to a small label.

   ```tsx
   <Row gap={8} align="baseline">
     <Text size={26} bold>142 ms</Text>
     <Text size={12} color="muted">p95 latency</Text>
   </Row>
   ```

5. **Wrap a long `Row` into lines.** `wrap` lets a `Row` start a new line when the next child does not fit. `rowGap` is the vertical space between lines (default `gap`). `wrap="reverse"` paints the lines bottom to top. `Col` ignores `wrap`.

   ```tsx
   <Row wrap gap={6} rowGap={6}>
     {tags.map((tag) => <Row border="1 solid border" radius={10} px={8} py={3}><Text size={10}>{tag}</Text></Row>)}
   </Row>
   ```

6. **Mirror the order with `reverse`.** `reverse` flips the main axis: a `Row` lays out right to left, a `Col` bottom to top. The first child ends up at the right (or bottom) edge.

7. **Draw lines between children with `divider`.** `divider` takes a border string such as `"1 solid border"` (see [Background, border and radius](./10-background-border-radius.md)) and draws one line in the middle of every gap: vertical lines in a `Row`, horizontal lines in a `Col`.

   ```tsx
   <Row gap={16} divider="1 solid border">
     <Text flex={1}>First</Text>
     <Text flex={1}>Second</Text>
     <Text flex={1}>Third</Text>
   </Row>
   ```

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `gap` | `number` | `0` | Space between children along the main axis, in px. |
| `rowGap` | `number` | `gap` | Space between wrapped lines in a `Row` with `wrap`. |
| `w` | `number` | see rule above | Fixed width in px. Without it: full width in a `Col`, content width in a `Row`. |
| `h` | `number` | content height | Fixed height in px. Content taller than `h` reports an overflow diagnostic. |
| `minH` | `number` | – | Lower bound for the content height. Ignored when `h` is set. |
| `maxH` | `number` | – | Upper bound; the box shrinks to it and reports an overflow diagnostic. |
| `flex` | `number` | – | Share of the free main-axis space. In a `Col` only with a fixed `h`. |
| `justify` | `'start' \| 'center' \| 'end' \| 'between'` | `'start'` | Where the free main-axis space goes. |
| `align` | `'start' \| 'center' \| 'end' \| 'stretch' \| 'baseline'` | `'stretch'` | Cross-axis placement. `baseline` lines up text in a `Row`. |
| `wrap` | `boolean \| 'reverse'` | `false` | `Row` only. Break into lines when children do not fit. `'reverse'` paints lines bottom-up. |
| `reverse` | `boolean` | `false` | Mirror the main axis. |
| `divider` | `string` | none | Border string drawn in the middle of each gap. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | Padding. See [Sizes and spacing](./09-sizes-and-spacing.md). |
| `bg`, `border`, `borderTop`…, `radius`, `overflow` | | – | Decoration. See [Background, border and radius](./10-background-border-radius.md). |
| `breakPolicy`, `boxBreak`, `span`, `bookmark`, `link` | | – | Page breaks, columns, bookmarks, links. See [Page break](./05-page-break.md), [Multi-column](./07-multi-column.md), [Section and bookmarks](./04-section-and-bookmarks.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **A `Col` inside a `Row` is as narrow as its text.** That is the rule for children of a `Row`. Give the `Col` `flex={1}` or a `w`.
- **`justify="between"` does nothing.** The children already fill the `Row`, so there is no free space. Usually one child has `flex` or stretches; give it a `w` instead.
- **`flex` on children of a `Col` has no effect.** The `Col` has no fixed `h`. Set `h` on the `Col`, or let the children keep their natural heights.
- **Children of a `Row` all have the same height.** `align` defaults to `stretch`. Set `align="start"` or `"center"`, or give each child its own `h`.
- **The `Row` reports a horizontal overflow instead of wrapping.** `wrap` is not set. Add `wrap`, or reduce the children.
- **The divider lines are missing.** `gap` is 0, so there is no room for a line. Give the container a `gap`.

## Try it

- Example file: [examples/guide/08-col-and-row.tsx](../../examples/guide/08-col-and-row.tsx)
- Playground: run `npm run playground` and choose **08 · Col and Row** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-08-col-and-row.pdf` (or `ko/`).

## Related

- [Sizes and spacing](./09-sizes-and-spacing.md): what px means and how `w`, `h`, and padding are resolved.
- [Background, border and radius](./10-background-border-radius.md): the decoration props every box shares.
- [Grid](./11-grid.md): when you need columns that line up across rows.
- [ZBox and Anchor](./12-zbox-and-anchor.md): when children should overlap instead of stack.
