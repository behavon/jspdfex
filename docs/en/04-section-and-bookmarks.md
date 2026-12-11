# Section and bookmarks

> `Section` groups one chapter of a flow, puts an entry in the PDF viewer's bookmark panel, and can be the target of a link from anywhere in the document.

**You will learn**

- How to wrap a chapter in a `Section` and name it with `bookmark`.
- How nested sections become a nested tree in the bookmark panel.
- How to jump inside the document with `id` and `link="#id"`.

## What it is

A `Section` is a vertical box, like a `Col`, meant to hold one chapter: a heading and the blocks that belong to it. It differs from `Col` in two ways. First, when a `Section` reaches the end of a page, it is cut between its children and continues on the next page, while a `Col` is moved whole. Second, it is where you usually put a bookmark.

A bookmark is an entry in the bookmark panel of a PDF viewer, the side panel that lists the chapters of a document and jumps to one when you click it. Any node can carry `bookmark`, but a `Section` per chapter keeps the tree tidy. A bookmark inside another bookmarked node becomes its child in the panel, so nesting sections gives you "1." with "1.1" and "1.2" under it. The same list feeds [Table of contents](./06-table-of-contents.md).

An internal link is a clickable area that jumps to another page of the same PDF. You give the target node an `id` and the source node `link="#id"`.

## Minimal example

```tsx
import { Document, Flow, Section, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Bookmarks">
    <Flow margin={48} gap={12}>
      <Section bookmark="1. Overview" gap={8}>
        <Text size={20} bold>1. Overview</Text>
        <Text size={12}>The first chapter.</Text>
        <Section bookmark="1.1 Scope" gap={6}>
          <Text size={15} bold>1.1 Scope</Text>
          <Text size={12}>A sub-chapter, nested one level in.</Text>
        </Section>
      </Section>
      <Section bookmark="2. Data" id="data" gap={8}>
        <Text size={20} bold>2. Data</Text>
        <Text size={12} color="primary" underline link="#data">This link jumps to the start of 2. Data.</Text>
      </Section>
    </Flow>
  </Document>
);

await downloadPdf(<Report />, 'bookmarks.pdf');
```

You get a one-page PDF whose bookmark panel shows "1. Overview" with "1.1 Scope" under it, then "2. Data". Clicking an entry jumps to its page; clicking the underlined line jumps to the page where "2. Data" starts.

## Step by step

1. **Wrap each chapter in a `Section`.** Put the heading and the chapter's blocks inside. A `Section` takes the same props as a `Col`: `gap`, padding, `bg`, `border`, and so on.

2. **Name it with `bookmark`.** The string is what the viewer shows in the panel. The entry points at the page where the section starts. If you leave `bookmark` out, the section is just a box.

3. **Nest sections for a tree.** A `Section` inside a `Section` becomes a child entry in the panel. There is no depth limit. Sections that follow each other at the same level stay siblings.

4. **Make a link target with `id` and jump to it with `link="#id"`.** `id` is any string, unique in the document; the page where that node lands becomes the target. `link` on a `Text` makes the whole text box clickable (one link area). Use `color="primary"` and `underline` so the reader can see it.

   ```tsx
   <Text size={13} color="primary" underline link="#data">Go to 2. Data</Text>
   ```

5. **Make a whole box clickable.** `link` works on any node. On a `Col` the whole rectangle of the card is the clickable area.

   ```tsx
   <Col p={14} border="1 solid primary/40" radius={8} link="#top">
     <Text size={14} bold color="primary">Back to top</Text>
   </Col>
   ```

6. **Let long sections flow.** A `Section` splits between its children at a page edge by default, so a long chapter continues on the next page without a gap. The bookmark points at the page of its first part. To keep a section on one page, or to control how a decorated section is cut, see [Page break](./05-page-break.md).

## Props

`Section` takes every prop of `Col`; the ones that matter here are listed first.

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `bookmark` | `string` | – | Entry in the viewer's bookmark panel and in `TableOfContents`. Nesting follows the tree. |
| `id` | `string` | – | Name for `link="#id"`. The first node with a given `id` wins. |
| `link` | `string` | – | `"#id"` jumps inside the document; `"https://…"` opens a URL. The whole box is clickable. |
| `breakPolicy` | `'keepTogether' \| 'split' \| 'avoidBreakAfter'` | `'split'` | Whether the section may be cut at a page edge. `Col` defaults to `'keepTogether'`. See [Page break](./05-page-break.md). |
| `boxBreak` | `'slice' \| 'clone'` | `'slice'` | How `bg`, `border`, and `radius` are finished when the section is cut. See [Page break](./05-page-break.md). |
| `gap` | `number` | `0` | Vertical space between children. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | Padding in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)). |
| `w`, `h`, `minH`, `maxH`, `flex` | `number` | – | Size, as on `Col`. See [Col and Row](./08-col-and-row.md). |
| `justify`, `align`, `wrap`, `reverse`, `divider`, `rowGap` | | | Stacking options, as on `Col`. See [Col and Row](./08-col-and-row.md). |
| `bg`, `border`, `borderTop`…, `radius`, `overflow` | | | Decoration, as on `Col`. See [Background, border and radius](./10-background-border-radius.md). |
| `span` | `1 \| 'all'` | `1` | Full-width block inside a multi-column flow. See [Multi-column](./07-multi-column.md). |
| `label`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **The bookmark panel is empty.** No node has `bookmark`, or the viewer hides the panel by default. Add `bookmark` to a `Section` and open the panel from the viewer's sidebar.
- **"1.1" shows at the same level as "1."** The two sections are siblings, not nested. Put the "1.1" `Section` inside the "1." `Section`.
- **The link does nothing.** The `#` is missing, or no node has that `id`, or the target's page was removed by a page filter. Check that `link="#data"` matches `id="data"` exactly.
- **The whole paragraph is clickable, not one word.** `link` on a `Text` covers the whole box of that text. Wrap the word in its own nested `Text` with `link`; see [Rich text](./14-rich-text.md).
- **A bookmarked card was cut in two and the bookmark points at the first half.** That is the default: a section splits between its children. Set `breakPolicy="keepTogether"` to move the card whole.
- **Two sections have the same `id` and the link goes to the wrong one.** The first node with the `id` wins. Make ids unique.

## Try it

- Example file: [examples/guide/04-section-and-bookmarks.tsx](../../examples/guide/04-section-and-bookmarks.tsx)
- Playground: run `npm run playground` and choose **04 · Section and bookmarks** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-04-section-and-bookmarks.pdf` (or `ko/`).

## Related

- [Table of contents](./06-table-of-contents.md): a printed list of the same bookmarks with page numbers.
- [Page break](./05-page-break.md): `breakPolicy` and `boxBreak`, which decide how a section is cut.
- [Flow](./03-flow.md): the stream a section lives in, and `sectionTitle` for headers.
- [Rich text](./14-rich-text.md): links on single words inside a paragraph.
- [Col and Row](./08-col-and-row.md): the box props a section shares with `Col`.
