# Flow

> `Flow` lays its children out in a stream and opens a new page whenever the current one is full, with the same header, footer, and watermark on every page.

**You will learn**

- How to let long content run onto as many pages as it needs.
- How to set the page margin and the space between blocks.
- How to print a header, a footer, and a watermark that know the page number and the section title.

## What it is

A `Page` is one sheet; when the content is longer, it overflows. A `Flow` is the other kind of page: an area that measures its children, fills one sheet, and continues on the next sheet until every child is placed. Each direct child of a `Flow` is called a block. A block that does not fit in the space left on a page moves to the top of the next page as a whole, unless its own rules say it may be cut; those rules are on [Page break](./05-page-break.md).

A `Flow` also repeats three things on every page it creates: a header at the top, a footer at the bottom, and a watermark behind the content. You write each of them as a function that receives the page number, the total number of pages, and the current section title, so a footer can say "3 / 12" without you counting pages.

## Minimal example

```tsx
import { Document, Flow, Text, downloadPdf } from 'behavon-jspdfex';

const Report = ({ paragraphs }: { paragraphs: string[] }) => (
  <Document title="Flow">
    <Flow
      margin={48}
      gap={12}
      footer={({ page, totalPages }) => <Text size={10} color="muted" align="right">{`${page} / ${totalPages}`}</Text>}
    >
      <Text size={24} bold>Report</Text>
      {paragraphs.map((p) => <Text size={12}>{p}</Text>)}
    </Flow>
  </Document>
);

await downloadPdf(<Report paragraphs={paragraphs} />, 'flow.pdf');
```

You get as many A4 pages as the paragraphs need. Every page has a 48 px margin (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)), 12 px between paragraphs, and "1 / N" in the bottom-right corner.

## Step by step

1. **Put the content in a `Flow` instead of a `Page`.** `Flow` goes directly under `Document`, in the same place a `Page` would. You do not say where pages end; the flow decides from the measured heights.

2. **Set the margin.** `margin` is the space between the paper edge and the content on every page. A number sets all four sides. An object sets sides one by one: `top`, `right`, `bottom`, `left`, or `x` (left and right) and `y` (top and bottom). The default is 40 px, and a side you leave out stays 40.

   ```tsx
   <Flow margin={{ x: 56, top: 48, bottom: 56 }}>
   ```

3. **Space the blocks.** `gap` is the vertical space between one block and the next. Its default is 0, so most documents set it.

4. **Add a header.** `header` is a function that returns a node. It is called for every page with a `PageStampInfo` object: `page` is the page number in the whole document, `totalPages` the final count, `flowPage` the page number inside this flow, and `sectionTitle` the current title. The header is drawn at the top margin, above the content, and its height is taken from the content area.

   ```tsx
   header={({ sectionTitle, flowPage }) => (
     <Row justify="between" borderBottom="1 solid border" pb={6}>
       <Text size={10} color="muted">{sectionTitle}</Text>
       <Text size={10} color="muted">{`Flow page ${flowPage}`}</Text>
     </Row>
   )}
   ```

   `sectionTitle` starts as the `sectionTitle` prop of the flow and changes with each `PageBreak sectionTitle`, described on [Page break](./05-page-break.md).

5. **Add a footer.** `footer` works the same way and is drawn above the bottom margin. `totalPages` is known before anything is drawn, so "1 / 12" is correct on the first page.

6. **Add a watermark.** `watermark` is a node, or a function of `PageStampInfo` that returns a node. It is measured at its natural size, centered on the page, and painted first, so the content sits on top of it.

   ```tsx
   watermark={<Text size={110} bold color="primary/6">DRAFT</Text>}
   ```

7. **Give the flow its own paper.** `paper`, `orientation`, and `designWidth` work as on a `Page` and apply to every page this flow creates. A landscape appendix is a second `Flow` with `orientation="landscape"`.

8. **Split the content into columns.** `cols`, `colGap`, `colDivider`, and `fill` turn the flow into a multi-column stream. They are covered on [Multi-column](./07-multi-column.md).

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `margin` | `number \| { top?, right?, bottom?, left?, x?, y? }` | `40` | Space between the paper edge and the content, in px. Omitted sides stay 40. |
| `gap` | `number` | `0` | Vertical space between blocks. |
| `sectionTitle` | `string` | – | Initial `sectionTitle` passed to header, footer, and watermark. |
| `header` | `(info: PageStampInfo) => node \| null` | – | Drawn at the top of every page, inside the margin. |
| `footer` | `(info: PageStampInfo) => node \| null` | – | Drawn at the bottom of every page, inside the margin. |
| `watermark` | `node \| (info: PageStampInfo) => node \| null` | – | Centered on every page, behind the content. |
| `paper` | `'a4' \| 'letter' \| 'a3' \| 'a5' \| 'legal' \| [number, number]` | render config | Paper of every page this flow creates. |
| `orientation` | `'portrait' \| 'landscape'` | render config | Orientation of every page this flow creates. |
| `designWidth` | `number` | `1200` | How many px span the paper width. |
| `cols`, `colGap`, `colDivider`, `fill` | | | Multi-column layout. See [Multi-column](./07-multi-column.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

`PageStampInfo`, the object passed to `header`, `footer`, and a function `watermark`:

| Field | Type | What it holds |
| --- | --- | --- |
| `page` | `number` | Page number in the whole document, starting at 1. Pages before this flow count. |
| `totalPages` | `number` | Number of pages in the whole document. Final when the page is drawn. |
| `flowPage` | `number` | Page number inside this flow, starting at 1. |
| `sectionTitle` | `string \| undefined` | The flow's `sectionTitle`, replaced by the latest `PageBreak sectionTitle`. |

These functions are called more than once per page: to measure, to draw, and once before layout with `{ page: 1, totalPages: 1, flowPage: 1 }` so that the fonts and Korean text they return are loaded. If a later page returns text in a font weight or family not seen on that first call, the font is loaded and the document is laid out again. Return the same node for the same `PageStampInfo` and keep the functions free of side effects.

## Common mistakes

- **The header overlaps the content on some pages.** The header's height is measured once, on the first page, and that height is reserved on every page. Return a node of the same height every time; do not return `null` on one page and a box on another.
- **Nothing sits between the paragraphs.** `gap` defaults to 0. Set `gap={12}` or similar.
- **The header prints "undefined" where the title should be.** Neither the flow nor a `PageBreak` sets `sectionTitle`, so the field is `undefined`. Set `sectionTitle` on the `Flow`, or write a fallback such as `sectionTitle ?? 'Report'`.
- **A long card jumps to the next page and leaves a gap.** Blocks are kept whole by default. Allow the card to be cut with `breakPolicy="split"`, described on [Page break](./05-page-break.md).
- **A block is taller than a whole page and an `UNBREAKABLE_OVERFLOW` error appears in the diagnostics.** The block cannot be cut and does not fit even on an empty page. Split it into smaller blocks or let it split.
- **The content starts a long way from the edge.** The default margin is 40 px, on top of any padding you set inside. Lower `margin` if you want less.

## Try it

- Example file: [examples/guide/03-flow.tsx](../../examples/guide/03-flow.tsx)
- Playground: run `npm run playground` and choose **03 · Flow** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-03-flow.pdf` (or `ko/`).

## Related

- [Document and Page](./02-document-and-page.md): the fixed page, for covers and one-page layouts.
- [Page break](./05-page-break.md): forcing a page end and deciding whether a block may be cut.
- [Section and bookmarks](./04-section-and-bookmarks.md): grouping a flow into chapters that show in the viewer.
- [Multi-column](./07-multi-column.md): `cols` and `fill` for text in columns.
- [Table of contents](./06-table-of-contents.md): a contents page whose numbers come from the flow.
