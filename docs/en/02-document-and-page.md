# Document and Page

> `Document` is the PDF file with its title and author; `Page` is one fixed sheet of paper that stacks its children top to bottom.

**You will learn**

- How every PDF starts with one `Document` and one or more `Page`s.
- How to set the file's metadata, the page margin, the space between children, and the page background.
- How to pick paper, orientation, and scale for one page.

## What it is

A `Document` is the root of every tree. It draws nothing itself; it carries the metadata that a PDF viewer shows under "document properties", such as the title and the author, and it holds the pages. Its children can only be `Page` or `Flow`.

A `Page` is one fixed sheet. It is always exactly the size of the paper, and it stacks its children top to bottom with the same rules as a `Col` (a vertical box). Use it for a cover, a one-page invoice, or any page whose content you want to place by hand. When the content is taller than the sheet, a `Page` does not add a second page; it reports an overflow. For content that should run on as long as needed, use [Flow](./03-flow.md) instead.

## Minimal example

```tsx
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Cover = () => (
  <Document title="Quarterly report" author="Data team">
    <Page p={48} gap={14} bg="#F8FAFC">
      <Text size={24} bold>Quarterly report</Text>
      <Text size={12} color="muted">Q3 · prepared by the data team</Text>
    </Page>
  </Document>
);

await downloadPdf(<Cover />, 'cover.pdf');
```

You get one light-gray A4 page with a 48 px margin (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)), a heading, and a muted line 14 px below it. The viewer lists "Quarterly report" as the title and "Data team" as the author.

## Step by step

1. **Start with `Document` and give it a title.** The root node must be `Document`. `title` becomes the PDF title, which most viewers show in the window bar.

2. **Add the other metadata if you want it.** `author`, `subject`, `keywords`, and `creator` go into the same properties panel. All of them are optional strings.

3. **Set the page margin with padding.** A `Page` has no margin prop. Its padding, `p`, is the space between the paper edge and the content, so `p={48}` is a 48 px margin on all four sides. `px` and `py` set left/right and top/bottom; `pt`, `pr`, `pb`, `pl` set one side each.

4. **Space the children with `gap`.** `gap` is the vertical space between one child and the next. Without it children touch.

5. **Color the page and draw a border.** `bg` fills the whole sheet, edge to edge, with a color or a gradient. `border` draws a line along the paper edge; `borderTop` and the other sides draw one side only.

   ```tsx
   <Page p={48} bg="linear-gradient(180deg, #0F172A 0%, #1D4ED8 100%)">
   ```

6. **Pick paper and orientation for one page.** `paper` and `orientation` override the render config for this page only, so a landscape appendix can follow portrait pages:

   ```tsx
   <Page paper="a3" orientation="landscape" p={40}>…</Page>
   ```

   `paper` is `'a4'`, `'letter'`, `'a3'`, `'a5'`, `'legal'`, or `[width, height]` in the unit of the render config (points by default).

7. **Change the scale with `designWidth`.** All px values are measured against a design width that maps to the paper width. The default is 1200. A smaller `designWidth` makes everything on the page larger; a bigger one makes it smaller.

8. **Align the stack.** `justify` sets the vertical position of the child stack: `"end"` puts it at the bottom, `"between"` spreads the children over the full height. `align` sets the horizontal position of children that are narrower than the page; the default `"stretch"` makes them full width.

## Props

`Document`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `title` | `string` | – | PDF title. |
| `author` | `string` | – | PDF author. |
| `subject` | `string` | – | PDF subject. |
| `keywords` | `string` | – | PDF keywords, one string. |
| `creator` | `string` | – | PDF creator application. |
| `children` | `Page` or `Flow` nodes | – | The pages, in order. Any other node throws. |

`Page`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `paper` | `'a4' \| 'letter' \| 'a3' \| 'a5' \| 'legal' \| [number, number]` | render config | Paper of this page only. |
| `orientation` | `'portrait' \| 'landscape'` | render config | Orientation of this page only. |
| `designWidth` | `number` | `1200` | How many px span the paper width on this page. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | Padding in px. On a page this is the margin. |
| `gap` | `number` | `0` | Vertical space between children. |
| `rowGap` | `number` | `gap` | Reserved for wrapped rows; a page does not wrap, so it has no effect. |
| `justify` | `'start' \| 'center' \| 'end' \| 'between'` | `'start'` | Where the stack of children sits along the height. |
| `align` | `'start' \| 'center' \| 'end' \| 'stretch' \| 'baseline'` | `'stretch'` | Horizontal position of children that are narrower than the page. |
| `divider` | `string` | – | A line drawn in the middle of every `gap`, e.g. `"0.5 solid border"`. |
| `bg` | `string` | – | Background color or gradient for the whole sheet. See [Background, border and radius](./10-background-border-radius.md). |
| `border`, `borderTop`, `borderRight`, `borderBottom`, `borderLeft` | `string` | – | Border along the paper edge, e.g. `"1 solid border"`. |
| `breakPolicy`, `boxBreak`, `span` | | | Accepted but unused on a page; they matter inside a `Flow`. See [Page break](./05-page-break.md). |
| `bookmark`, `link` | `string` | – | A bookmark entry for this page; a link target for the whole page. See [Section and bookmarks](./04-section-and-bookmarks.md). |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **A `PAGE_VERTICAL_OVERFLOW` error appears in the diagnostics and the bottom of the content is cut off.** The children are taller than the sheet minus the padding. A `Page` never adds a page. Shorten the content, reduce `p`, or switch to a `Flow`.
- **`<Document> children must be <Page> or <Flow>`.** A `Col`, `Text`, or other node sits directly under `Document`. Wrap it in a `Page`.
- **The content touches the paper edge.** `p` is missing. A page has no default margin; set `p`.
- **A child with `flex` does not grow to fill the page.** `flex` only shares space inside a box with an explicit `h`, and a `Page` does not count as one even though it is paper-sized. Use `justify` on the page, or give the child an explicit `h`.
- **The layout fits A4 but overflows on Letter.** The design width maps to the paper width, so a shorter paper has less height in px. Check both papers with `measurePdf`, described on [Overflow diagnostics](./31-overflow-diagnostics.md).
- **A `[width, height]` paper comes out the wrong size.** The numbers are in the unit of the render config, points unless you changed it, not in px.

## Try it

- Example file: [examples/guide/02-document-and-page.tsx](../../examples/guide/02-document-and-page.tsx)
- Playground: run `npm run playground` and choose **02 · Document and Page** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-02-document-and-page.pdf` (or `ko/`).

## Related

- [Flow](./03-flow.md): the other kind of page, which adds sheets as the content grows.
- [Sizes and spacing](./09-sizes-and-spacing.md): what a px is and how `designWidth` scales it.
- [Background, border and radius](./10-background-border-radius.md): every form `bg` and `border` accept.
- [Col and Row](./08-col-and-row.md): the stacking rules a `Page` shares with `Col`.
- [Output options and security](./34-output-options-and-security.md): the render config that sets the default paper.
