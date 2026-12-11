# Overflow diagnostics

> When content does not fit its box or its page, behavon-jspdfex still draws it and reports a `LayoutDiagnostic` that says which node overflowed, where, and by how many px.

**You will learn**

- What an overflow looks like in the PDF and in the console.
- How to read a diagnostic: its code, node path, page, and px amount.
- How to handle diagnostics yourself with `onOverflow`, fail a build with `strictLayout`, and check a layout without a PDF with `measurePdf`.
- The difference between an overflow (`severity: 'error'`) and a warning (`severity: 'warning'`, such as `HEADING_SEPARATED` for a heading left alone at the end of a page).

## What it is

A layout overflow happens when the content of a box is taller or wider than the space the box has. A fixed-height card with one line of text too many, a page with too much content, or a row of fixed-width columns that is wider than its parent are all overflows. behavon-jspdfex never clips or shrinks the content on its own: it draws the content past the edge, so you can see the problem, and records a diagnostic.

A diagnostic is a small object. It names the node by its path from the root, says on which page it happened, and gives the measured size, the limit, and the difference in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)). By default all diagnostics of one render are printed with `console.warn`. You can take them over with a callback, turn them into an error, or ask for them without rendering any PDF.

## Minimal example

```tsx
import { Document, Page, Col, Text, measurePdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Overflow">
    <Page p={48}>
      <Col h={40} p={8} border="1 solid danger" label="kpi-card">
        <Text size={10} color="muted">Monthly active users</Text>
        <Text size={14} bold>12,480 (+8.2%)</Text>
        <Text size={10} color="muted">Up from last month, target of 12,000 reached</Text>
      </Col>
    </Page>
  </Document>
);

const { hasOverflow, diagnostics } = await measurePdf(<Report />);
console.log(hasOverflow, diagnostics[0]?.message);
// true  BOX_VERTICAL_OVERFLOW: Document > Page[1] > Col(kpi-card) height 63px exceeds 40px by +22.92px on page 1
```

No PDF is written. The three lines need about 63 px but the box is 40 px high, so you get one diagnostic. If you render the same tree with `downloadPdf`, the third line is drawn below the red border.

## Step by step

1. **See a vertical overflow.** A `Col`, `Row`, or `Grid` with a fixed `h` whose content is taller reports `BOX_VERTICAL_OVERFLOW`. The box keeps its `h` and the content is drawn past the bottom edge. The same code is reported when a box with `maxH` is shrunk to that limit. A fixed `Page` whose stacked content is taller than the paper reports `PAGE_VERTICAL_OVERFLOW` instead.

2. **See a horizontal overflow.** A `Row` whose children have fixed widths that add up to more than the row's width reports `HORIZONTAL_OVERFLOW`. The children are drawn past the right edge. A `Text` with `wrap={false}` that is wider than its box reports the same code, and so does a `Table` whose fixed-width (px) columns add up to more than the table width. The table background stops at the table width while the columns and dividers are drawn past it. `measuredSize` is the sum of the column widths and `limitSize` is the table width.

   ```tsx
   <Row gap={16} label="toolbar">   {/* 492 px wide */}
     <Col w={220}>…</Col><Col w={220}>…</Col><Col w={220}>…</Col>
   </Row>
   // HORIZONTAL_OVERFLOW: … > Row(toolbar) width 692px exceeds 492px by +200px on page 1
   ```

3. **Name your nodes.** The node path lists the node types from the root: `Document > Page[1] > Col > Col`. Give the boxes you care about a `label` or an `id`, and the path shows `Col(kpi-card)` or `Col#kpi-card` instead of a bare `Col`. Pages are numbered in source order: `Page[2]`.

4. **Read a diagnostic.** Every diagnostic has the same fields: `code`, `severity`, `page`, `overflowPx`, `measuredSize`, `limitSize`, `nodePath`, `message`, and sometimes `source`. `message` puts them all in one sentence, so logging `message` is usually enough. The full list is in the Options section below.

5. **Decide what happens when there is an overflow.** Without any option, one `console.warn` lists every message. Its first line counts overflows and warnings separately (`2 layout overflow(s), 1 layout warning(s)`), and each line starts with `[error]` or `[warning]`. Pass `onOverflow` to receive the array, warnings included, yourself; nothing is then printed. Pass `strictLayout: true` to throw a `LayoutOverflowError` instead when at least one diagnostic has `severity: 'error'`; its `diagnostics` property holds only the `error` diagnostics, and nothing is drawn. With warnings only, nothing is thrown and the render goes ahead.

   ```tsx
   await downloadPdf(<Report />, 'report.pdf', {
     onOverflow: (items) => items.forEach((d) => logger.warn(d.message)),
   });

   try {
     await renderPdfToBytes(<Report />, { strictLayout: true });
   } catch (e) {
     if (e instanceof LayoutOverflowError) console.error(e.diagnostics.length, 'overflow(s)');
   }
   ```

6. **Check a layout without making a PDF.** `measurePdf` runs the layout only and returns `{ pageCount, totalPages, diagnostics, hasOverflow }`. It is fast after the first call because fonts stay loaded. Use it in tests and in CI:

   ```tsx
   const m = await measurePdf(<Report rows={fixture} />, { onOverflow: () => {} });
   expect(m.hasOverflow).toBe(false); // no error diagnostic (warnings may still be in diagnostics)
   expect(m.pageCount).toBe(4);
   ```

7. **Get the file and line number.** When your bundler uses the JSX development runtime (Vite in dev mode, or `"jsx": "react-jsxdev"` in `tsconfig.json`), each diagnostic also carries `source: { fileName, lineNumber, columnNumber }` and the message ends with `(report.tsx:12:7)`. The production runtime does not add it.

8. **Inside a `Flow`.** A block that cannot be split and is taller than one whole page is placed at the top of a new page anyway and reports `UNBREAKABLE_OVERFLOW`. Give the block `breakPolicy="split"` or make it smaller. See [Page break](./05-page-break.md).

9. **See the warning for a heading left at the end of a page.** When a page of a `Flow` ends with a heading that has `breakPolicy="avoidBreakAfter"` and the content after it starts on the next page, `HEADING_SEPARATED` is reported with `severity: 'warning'`. This covers a heading block directly in the `Flow` and a heading that is the last child of a `Section` or `Col` slice. All content is still drawn inside the page; the heading and its content just sit on different pages, so `strictLayout` and `hasOverflow` do not count this warning. `measuredSize` is the height the first piece of the following content needs (gap included) and `limitSize` is the height left below the heading. When the next block is a `PageBreak`, the break is intended and nothing is reported.

   ```tsx
   // HEADING_SEPARATED: Document > Flow > Section > Col(annex-heading) ends page 1; the content after it needs 400px but 67px is left, so it starts on page 2
   ```

## Options

Render options that control how diagnostics are delivered:

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `onOverflow` | `(diagnostics: LayoutDiagnostic[]) => void` | `console.warn` | Called once per render with every diagnostic, warnings included, only when there is at least one. Pass `() => {}` to silence the console. |
| `strictLayout` | `boolean` | `false` | Throw `LayoutOverflowError` when at least one diagnostic has `severity: 'error'`; `onOverflow` is then not called. With warnings only, nothing is thrown and they go to `onOverflow` (or `console.warn`). |

Fields of a `LayoutDiagnostic`:

| Field | Type | What it holds |
| --- | --- | --- |
| `code` | `LayoutDiagnosticCode` | An overflow, `PAGE_VERTICAL_OVERFLOW`, `BOX_VERTICAL_OVERFLOW`, `UNBREAKABLE_OVERFLOW`, or `HORIZONTAL_OVERFLOW`, or a warning: `HEADING_SEPARATED`, or `TABLE_ROTATE_IN_COLUMNS` (a `rotate` table that is not a direct child of a single-column `Flow`, drawn unturned; see [Table](./16-table.md)). |
| `severity` | `'error' \| 'warning'` | `'error'` for the four overflow codes, `'warning'` for `HEADING_SEPARATED` and `TABLE_ROTATE_IN_COLUMNS`. `strictLayout` and `hasOverflow` count only `'error'`. |
| `page` | `number` | Page on which the diagnostic was found, counted from 1 and before the `pages` filter. Inside a `Flow` it is the page the node lands on. For a `Col`, `Section`, or `Table` split over several pages it is the page of that child or row; for other split nodes, the page of the first piece. |
| `overflowPx` | `number` | `measuredSize - limitSize`, rounded to 0.01 px. |
| `measuredSize` | `number` | Natural height of the content, or width for `HORIZONTAL_OVERFLOW`, or for `HEADING_SEPARATED` the height the first piece of the content after the heading needs. `0` for `TABLE_ROTATE_IN_COLUMNS`. |
| `limitSize` | `number` | The limit that was exceeded: `h`, `maxH`, the page content height, or the available width. For `HEADING_SEPARATED`, the height left below the heading. `0` for `TABLE_ROTATE_IN_COLUMNS`. |
| `nodePath` | `string` | Path from the root, such as `Document > Page[1] > Col(kpi-card)`. |
| `source` | `{ fileName, lineNumber, columnNumber }` | Only with the JSX development runtime. |
| `message` | `string` | One sentence with code, path, sizes, page, and source. |

Each node reports each code at most once per render, even when it is measured several times.

## Common mistakes

- **The console is full of overflow warnings in production.** You did not pass `onOverflow`, so the default `console.warn` runs. Pass your own callback, or `onOverflow: () => {}` once you have fixed the layout.
- **`strictLayout` throws but `onOverflow` never ran.** That is by design: with `strictLayout` the error replaces the callback. Read `error.diagnostics` instead.
- **The path only says `Col > Col > Col`.** None of the boxes has a `label` or `id`. Add `label="…"` to the boxes you want to find.
- **The message has no file name.** You are using the production JSX runtime. Switch the bundler to the development runtime while you debug, or rely on `label`.
- **`measurePdf` returns no diagnostics but the PDF still looks cut off.** The cut comes from a box with `overflow="hidden"`, not from an overflow. That box clips to its own rounded outline, so content that fits its size can still lose its corners to `radius`, and an `Anchor` moved past the edge with `offsetX` or `offsetY` is cut off. Neither is reported, because no content is larger than its limit (content that is larger is still reported, clipped or not). Add padding at least as large as the radius, keep offsets inside the box, or remove `overflow="hidden"` for a moment to see what was cut.
- **`diagnostics` has a `HEADING_SEPARATED` but `hasOverflow` is `false` and `strictLayout` does not throw.** That is by design: a warning (`severity: 'warning'`) does not count as a failure. To keep the heading with its content, shorten what comes before it or put a `PageBreak` there.
- **`renderPdfToBytes` gives me no diagnostics.** It returns only bytes. Use `renderPdf` or `measurePdf`, or attach `onOverflow`. See [Rendering API](./35-rendering-api.md).

## Try it

- Example file: [examples/guide/31-overflow-diagnostics.tsx](../../examples/guide/31-overflow-diagnostics.tsx)
- Playground: run `npm run playground` and choose **31 · Overflow diagnostics** in the example list. The diagnostics panel lists the two overflows this page produces. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-31-overflow-diagnostics.pdf` (or `ko/`).

## Related

- [Debug flags](./32-debug-flags.md): `flags: ['overflow']` paints a red box on every node that has an overflow (`error`) diagnostic. Nodes with only a warning are not painted.
- [Rendering API](./35-rendering-api.md): which render function returns diagnostics and which returns only bytes.
- [Page break](./05-page-break.md): `breakPolicy` and `boxBreak`, the fix for `UNBREAKABLE_OVERFLOW`, and the `avoidBreakAfter` that `HEADING_SEPARATED` points at.
- [Sizes and spacing](./09-sizes-and-spacing.md): what a px is and how `h`, `maxH`, and `w` set the limits.
