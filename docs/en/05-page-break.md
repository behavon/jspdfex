# Page break

> `PageBreak` ends the current page of a `Flow`; `breakPolicy` says whether a block may be cut at a page edge, and `boxBreak` says how a cut card is finished.

**You will learn**

- How to force a new page and change the section title shown in the header.
- How to decide, per block, whether it moves whole, is cut, or stays with the block after it.
- How a card with a background and border looks when it is cut in two.

## What it is

A `Flow` places its blocks one after another and starts a new page when the next block does not fit. Three tools let you steer that.

`PageBreak` is a block with no size that ends the page where it stands; the next block starts at the top of a fresh page. It can also set a new `sectionTitle`, the string that headers and footers receive, so the title changes with the chapter.

`breakPolicy` is a prop on any block and decides what happens when the block does not fit in the remaining space. `keepTogether` moves it whole to the next page. `split` cuts it and continues the rest on the next page. `avoidBreakAfter` keeps it on the same page as the block that follows, which is what a heading needs.

`boxBreak` matters only for a block that is cut and has `bg`, `border`, or `radius`. `slice` draws it as one card that opens at the page edge and continues; `clone` draws every part as a complete card.

## Minimal example

```tsx
import { Document, Flow, Section, PageBreak, Text, downloadPdf } from 'behavon-jspdfex';

const Report = ({ rows }: { rows: string[] }) => (
  <Document title="Page break">
    <Flow margin={48} gap={12} sectionTitle="1. Summary" header={({ sectionTitle }) => <Text size={10} color="muted">{sectionTitle}</Text>}>
      <Text size={20} bold>1. Summary</Text>
      <Text size={12}>The first page.</Text>
      <PageBreak sectionTitle="2. Details" />
      <Text size={20} bold breakPolicy="avoidBreakAfter">2. Details</Text>
      <Section bg="surface" border="1 solid border" radius={10} p={14} gap={6}>
        {rows.map((r) => <Text size={12}>{r}</Text>)}
      </Section>
    </Flow>
  </Document>
);

await downloadPdf(<Report rows={rows} />, 'page-break.pdf');
```

You get a first page headed "1. Summary" with two lines, then a page headed "2. Details" whose heading is followed by a gray card. If the rows are long, the card continues on the next page with its corners open at the cut.

## Step by step

1. **End a page with `PageBreak`.** Put `<PageBreak />` between two blocks of a `Flow`. The space left on the page stays empty. Several `PageBreak`s in a row, or one at the very start of a flow, do not create blank pages.

2. **Change the section title at the same time.** `<PageBreak sectionTitle="2. Details" />` sets the `sectionTitle` that `header`, `footer`, and `watermark` receive from the next page on. Without `sectionTitle`, the current title is kept.

3. **Know the default: blocks move whole.** Every block has `breakPolicy="keepTogether"` unless it says otherwise. A card that does not fit jumps to the next page and leaves the rest of the current page empty. `Section` and `Table` are the exceptions; their default is `split`.

4. **Allow a cut with `breakPolicy="split"`.** A `Col` or `Section` with `split` is cut between its children; a `Text` with `split` is cut between lines; a `Table` is cut between rows. Other nodes such as `Row`, `Grid`, and `Image` cannot be cut, and `split` on them acts like `keepTogether`. The cut is one level deep: a table inside a section is one child of that section and is not cut by rows. Put long tables directly under the `Flow`.

   ```tsx
   <Col breakPolicy="split" gap={6}>
     {rows.map((r) => <Text size={12}>{r}</Text>)}
   </Col>
   ```

5. **Keep a heading with what follows it.** `breakPolicy="avoidBreakAfter"` on a heading means: stay on this page only if the start of the next block fits here too. Otherwise the heading moves to the next page with it. On an empty page the heading is placed anyway. If a heading still ends up separated from its content (for example, as the last child of a `Section` slice, or alone on an otherwise empty page with the content after it on the next page), a `HEADING_SEPARATED` warning (`severity: 'warning'`) is added to the diagnostics. Warnings do not count as failures for `strictLayout` or `hasOverflow`.

   ```tsx
   <Text size={18} bold breakPolicy="avoidBreakAfter">2. Details</Text>
   ```

6. **Cut a decorated card with `boxBreak="slice"`.** This is the default. The first part keeps the top border, top corners, and top padding; the last part keeps the bottom ones; the edge at the cut is straight and open, so the card reads as one shape that continues.

7. **Or close every part with `boxBreak="clone"`.** Each part gets all four borders, all corners, and top and bottom padding, so a reader sees several complete cards. Because padding is repeated, slightly fewer rows fit on each page.

   ```tsx
   <Section bg="#FFF7ED" border="1 solid caution" radius={14} p={16} gap={8} boxBreak="clone">
     {lines.map((l) => <Text size={12}>{l}</Text>)}
   </Section>
   ```

## Props

`PageBreak`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `sectionTitle` | `string` | keep current | New title passed to `header`, `footer`, and `watermark` from the next page on. |

Props on any block of a `Flow` (`Col`, `Section`, `Text`, `Table`, and the rest):

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `breakPolicy` | `'keepTogether' \| 'split' \| 'avoidBreakAfter'` | `'keepTogether'`; `'split'` for `Section` and `Table` | What happens when the block does not fit in the remaining space. |
| `boxBreak` | `'slice' \| 'clone'` | `'slice'` | How `bg`, `border`, `radius`, and padding are drawn on each part of a cut `Col` or `Section`. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **A `PageBreak` at the top of the flow does nothing.** That is by design: a leading or repeated `PageBreak` only updates `sectionTitle` and never leaves a blank page.
- **The header still shows the old title on the new page.** `sectionTitle` is set on the `PageBreak`, not on the heading `Text`. Only `Flow` and `PageBreak` have `sectionTitle`.
- **A card jumps to the next page and leaves half a page empty.** Its policy is `keepTogether`. Use a `Section`, or add `breakPolicy="split"` to the `Col`.
- **A cut card ignores `justify` and `reverse`.** Each part of a cut `Col` or `Section` stacks its children from the top in source order. Keep `justify` and `reverse` for boxes that stay in one piece.
- **`split` has no effect on a `Row` or an `Image`.** Only `Col`, `Section`, `Text`, and `Table` can be cut. Change the structure so the long content is a column of children directly under the `Flow`.
- **A table inside a section is not cut by rows.** The section is cut between its children and the table is one child. Move the table out of the section, directly under the `Flow`.
- **An `UNBREAKABLE_OVERFLOW` error appears in the diagnostics.** A block, or the first child of a splittable block, is taller than an empty page. It is placed anyway and spills past the margin. Make it smaller or split it into more children.

## Try it

- Example file: [examples/guide/05-page-break.tsx](../../examples/guide/05-page-break.tsx)
- Playground: run `npm run playground` and choose **05 · PageBreak** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-05-page-break.pdf` (or `ko/`).

## Related

- [Flow](./03-flow.md): the stream that these props act on, and `sectionTitle` in headers.
- [Section and bookmarks](./04-section-and-bookmarks.md): the block that splits by default.
- [Table](./16-table.md): how a table is cut by rows and repeats its header.
- [Overflow diagnostics](./31-overflow-diagnostics.md): what `UNBREAKABLE_OVERFLOW` and the other diagnostics mean, and `HEADING_SEPARATED` for a heading left alone.
- [Background, border and radius](./10-background-border-radius.md): the decorations that `boxBreak` finishes.
