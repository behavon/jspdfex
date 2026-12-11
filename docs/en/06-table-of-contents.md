# Table of contents

> `TableOfContents` lists every bookmark in the document with its final page number, a dotted leader, and a click-to-jump link.

**You will learn**

- How to put a table of contents on a cover page before the content it describes.
- How bookmarks on `Section` nodes become the rows, and how nesting becomes indentation.
- How to change the size, spacing, leader, colors, and which entries are shown.

## What it is

A table of contents is a list of headings with the page each one starts on. In behavon-jspdfex you do not type the numbers. You give nodes a `bookmark` (the title that also appears in the PDF viewer's bookmark panel; see [Section and bookmarks](./04-section-and-bookmarks.md)), and `TableOfContents` prints one row per bookmark: the title on the left, the page number on the right, and a dotted line between them. Each row is also a link, so a click in the PDF jumps to that page.

The numbers are always right, even when the table sits on page 1 and the content comes later. behavon-jspdfex lays out the whole document first and paints afterwards, so every page number is known before the first page is drawn.

## Minimal example

```tsx
import { Document, Page, Flow, Section, Text, TableOfContents, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Report">
    <Page p={56} gap={24}>
      <Text size={28} bold>Contents</Text>
      <TableOfContents />
    </Page>
    <Flow margin={48} gap={14}>
      <Section bookmark="1. Overview" gap={10}>
        <Text size={22} bold>1. Overview</Text>
        <Text>Body text…</Text>
      </Section>
      <Section bookmark="2. Method" gap={10}>
        <Text size={22} bold>2. Method</Text>
        <Section bookmark="2.1 Data" gap={6}>
          <Text size={16} semibold>2.1 Data</Text>
          <Text>Body text…</Text>
        </Section>
      </Section>
    </Flow>
  </Document>
);

await downloadPdf(<Report />, 'report.pdf');
```

You get a cover page with a heading and three rows: "1. Overview", "2. Method", and an indented "2.1 Data", each followed by dots and the page number where that section starts in the `Flow`.

## Step by step

1. **Put the table on a `Page` and the content in a `Flow` after it.** The `Page` is a fixed cover. The `Flow` (the area that breaks into pages by itself; see [Flow](./03-flow.md)) holds the sections. `TableOfContents` takes the full width its parent gives it, so put it in a `Col` with `w` if you want it narrower.

2. **Mark headings with `bookmark`.** Any node can carry `bookmark="…"`, but `Section` is the usual choice because it also splits across pages cleanly. The bookmark text is the row title. A `Section` nested inside another `Section` is indented one level deeper. The depth comes from nesting, not from the text.

3. **Tune the row size.** `size` is the font size in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)) and defaults to the theme's body size. `rowGap` is the space between rows (default 8). `indent` is the extra left offset per nesting level (default 18).

   ```tsx
   <TableOfContents size={12} rowGap={6} indent={28} />
   ```

4. **Remove the leader or change colors.** `leader="none"` drops the dotted line. `color` sets the title color and `pageColor` the color of the page number and the dots. Both take a color token or hex, with an optional `/alpha`.

   ```tsx
   <TableOfContents leader="none" color="primary" pageColor="caution" />
   ```

5. **Hide entries with `exclude`.** `exclude` is a list of bookmark titles to leave out. Use it when the cover page itself has a `bookmark` (so it appears in the bookmark panel) but should not be a row in its own table.

   ```tsx
   <Page bookmark="Cover">
     <TableOfContents exclude={['Cover', 'Appendix']} />
   </Page>
   ```

6. **Know what is never listed.** The table skips its own `bookmark`, so you can bookmark the contents page without it listing itself. Nodes that an output filter or `hidden` removes are not in the document, so they have no row either.

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `size` | `number` | theme body size | Font size of every row, in px. Row height is `size` × the theme line height. |
| `rowGap` | `number` | `8` | Vertical space between rows, in px. |
| `indent` | `number` | `18` | Extra left offset per nesting level, in px. |
| `leader` | `'dotted' \| 'none'` | `'dotted'` | Draw a dotted line between the title and the page number. |
| `exclude` | `string[]` | `[]` | Bookmark titles to leave out. |
| `color` | `string` | `'text'` | Title color. Color token or hex, with optional `/alpha`. |
| `pageColor` | `string` | `'muted'` | Color of the page number and the leader. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The table is empty.** No node has a `bookmark`. `id` and the heading text do not count; add `bookmark="…"` to each `Section`.
- **An unwanted row such as "Cover" appears.** The cover `Page` or another node has its own `bookmark`. Add that title to `exclude`.
- **Every page number is 1 or the numbers look wrong.** The content sits on the same fixed `Page` as the table, or on other fixed `Page`s, so the bookmarks all land on those pages. Put the content in a `Flow` so it spreads across pages.
- **Rows are flat although sections are nested.** The indentation follows the node tree. Put the sub-`Section` inside the parent `Section`, not after it.
- **A long title runs into the page number.** Titles are not shortened. Use a shorter `bookmark` text, a smaller `size`, or a wider container.
- **A section is missing from the table.** It was removed by an output filter or `hidden`, or its title is in `exclude`. Keep the section in the output and check the `exclude` list.

## Try it

- Example file: [examples/guide/06-table-of-contents.tsx](../../examples/guide/06-table-of-contents.tsx)
- Playground: run `npm run playground` and choose **06 · TableOfContents** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-06-table-of-contents.pdf` (or `ko/`).

## Related

- [Section and bookmarks](./04-section-and-bookmarks.md): where the `bookmark` rows come from and how nesting works.
- [Flow](./03-flow.md): the auto-paginated area that gives each section its page number.
- [Document and Page](./02-document-and-page.md): the fixed cover page that holds the table.
- [Output filters](./33-output-filters.md): why a filtered section has no row.
