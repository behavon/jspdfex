# Output filters

> Output filters leave parts of a document out of the PDF without changing the tree: whole pages by number, nodes by `tag` or type, or single nodes with `hidden`.

**You will learn**

- How to hide one node with `hidden`, and how to keep its space with `hidden="placeholder"`.
- How to tag nodes and drop or keep them per render with `excludeTags` and `includeTags`.
- How to print only some pages with `pages`, and what `hideMode`, `excludeTypes`, and `filterNode` add.

## What it is

Often one tree should produce several PDFs: a full version and a customer version without the internal notes, an image-free draft, or only pages 3 to 5 for a reprint. Output filters do this at render time. You describe the full document once, mark the parts that may go, and choose what to drop in the render config.

Filtering happens before measuring, on a copy of the tree; your tree is never changed. A dropped node can disappear in two ways. `collapse`, the default, removes it and the nodes after it move up. `placeholder` keeps the node's size but paints nothing, so the layout stays exactly the same. The `pages` filter is different: it runs after layout, so page numbers in headers and the table of contents keep the numbers of the full document.

## Minimal example

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Output filters">
    <Page p={48} gap={12}>
      <Text size={20} bold>Quarterly summary</Text>
      <Text>Revenue grew 8% quarter over quarter.</Text>
      <Col p={12} bg="danger/10" radius={6} tag="internal">
        <Text size={10}>Internal note: the Q3 figure still includes the returned batch.</Text>
      </Col>
      <Text>Next quarter we expect a similar trend.</Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'summary-full.pdf');
await downloadPdf(<Report />, 'summary-customer.pdf', { excludeTags: ['internal'] });
```

The first PDF has the red note between the two sentences. In the second PDF the note is gone and the last sentence moves up to where the note was.

## Step by step

1. **Hide one node.** `hidden` (or `hidden="collapse"`) on any node removes it before measuring. Its siblings move up or left as if it were not there. Use it when the decision is made where the tree is built, such as `hidden={!showChart}`.

2. **Keep the space.** `hidden="placeholder"` keeps the node's size in the layout but paints nothing. Nothing moves, and the viewer sees a blank area. Use it when a redacted version must line up with the full version.

   ```tsx
   <Row gap={12}>
     <Col w={140} h={40} bg="primary/10" />
     <Col w={140} h={40} bg="caution/15" hidden="placeholder" />   {/* blank, but still 140 px wide */}
     <Col w={140} h={40} bg="primary/10" />
   </Row>
   ```

3. **Tag nodes and drop them per render.** `tag="internal"` (or several tags, `tag={['internal', 'draft']}`) names a node. `excludeTags: ['internal']` in the render config drops every node with that tag. The tree stays the same; only the config decides.

4. **Keep only some tags.** `includeTags: ['public']` drops every tagged node whose tags are not in the list. Nodes without a `tag` are always kept, so you only need to tag the optional parts.

5. **Choose how config filters hide.** Nodes dropped by `excludeTags`, `includeTags`, `excludeTypes`, or `filterNode` collapse by default. Set `hideMode: 'placeholder'` to make all of them keep their space instead. A node's own `hidden` value is not affected.

6. **Drop a whole node type.** `excludeTypes: ['image', 'svg']` removes every node of those types, for example to make a small text-only draft. Type names are the lower-case node names: `image`, `svg`, `table`, `sparkline`, and so on.

7. **Print only some pages.** `pages: [1, '3-5', '9+']` keeps output page 1, pages 3 to 5, and page 9 to the end. Pages are counted after `Flow` has split the content, so they are the numbers you see in the viewer. Headers that show `page / totalPages` keep the full document's numbers. When no page matches, rendering and `measurePdf` both throw.

   ```tsx
   await renderPdfToBytes(<Report />, { pages: ['4+'] });     // appendix only
   ```

8. **Decide in code.** `filterNode: (node) => boolean | 'collapse' | 'placeholder'` is called for every node. Return `false` to drop it with `hideMode`, or return a mode to choose per node. `node.type` and `node.props` are available.

## Options

Props on any node:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `tag` | `string \| string[]` | – | Names that `includeTags` and `excludeTags` match against. |
| `hidden` | `boolean \| 'collapse' \| 'placeholder'` | – | `true` or `'collapse'` removes the node; `'placeholder'` keeps its size and paints nothing. |

Render options:

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `pages` | `(number \| 'a-b' \| 'a+')[]` | all | Output pages to keep, counted from 1 after pagination. Throws when nothing matches. |
| `includeTags` | `string[]` | – | Keep tagged nodes only when one of their tags is listed. Untagged nodes are kept. |
| `excludeTags` | `string[]` | – | Drop nodes that have one of the listed tags. |
| `excludeTypes` | `string[]` | – | Drop nodes of the listed types, such as `'image'`. |
| `hideMode` | `'collapse' \| 'placeholder'` | `'collapse'` | How nodes dropped by `includeTags`, `excludeTags`, `excludeTypes` and `filterNode` disappear. |
| `filterNode` | `(node) => boolean \| 'collapse' \| 'placeholder'` | – | Custom decision per node. `false` uses `hideMode`; a mode overrides it. |

## Common mistakes

- **The render throws `<Document> needs at least one <Page> or <Flow>`.** Your filter removed every page, for example an `includeTags` list that does not match the tag on the `Page`. Keep pages untagged, or include their tag.
- **Rendering or `measurePdf` throws `the document produced no page`.** The layout produced no page at all: a `Flow` with no content, a `Flow` holding only `PageBreak`s, or a `Flow` whose children a filter removed. Make sure at least one child of the `Flow` stays after filtering.
- **`pages: [2]` prints a different page from the second `Page` I wrote.** `pages` counts output pages: a `Flow` before it may have produced several pages. Count pages as the viewer shows them.
- **The header still says `2 / 10` although I printed only two pages.** By design: `pages` runs after layout and the numbers of the full document are kept.
- **A placeholder leaves a blank hole in a table.** That is what `placeholder` does. Use `collapse` for table rows and other content that should close up.
- **Tagged nodes disappear although I only set `includeTags`.** `includeTags` drops every tagged node that is not in the list. Add the tag to the list or remove the tag from the node.
- **The Korean font is still loaded although the Korean footer is excluded.** This happens only when the footer is hidden as a placeholder: placeholder nodes are measured, so their fonts load. Collapsed nodes do not load fonts.

## Try it

- Example file: [examples/guide/33-output-filters.tsx](../../examples/guide/33-output-filters.tsx)
- Playground: run `npm run playground` and choose **33 · Output filters** in the example list. The **hideMode**, **excludeTypes**, and **pages** controls apply to this example too. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-33-output-filters.pdf` (or `ko/`).

## Related

- [Flow](./03-flow.md): how output pages are produced, which is what `pages` counts.
- [Debug flags](./32-debug-flags.md): `flag` and `label`, the other props every node shares.
- [Rendering API](./35-rendering-api.md): `pageCount` after the `pages` filter versus `totalPages` before it.
- [Section and bookmarks](./04-section-and-bookmarks.md): bookmarks and links that point to dropped pages are skipped.
