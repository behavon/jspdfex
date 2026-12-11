# JSON templates

> A node is plain data, `{ type, props, children }`, so a document can live in a JSON string, be filled with `{{field}}` placeholders, and render as is.

**You will learn**

- How to write a node as JSON and render the parsed object directly.
- How to bind `{{field}}` placeholders from data and reuse one template for many rows.
- What JSON cannot express (functions) and how to mix JSON pages with JSX.

## What it is

Every tag you write in JSX becomes one object with three fields: `type`, the lower-case node name such as `"text"` or `"col"`; `props`, the attributes; and `children`, an array of nodes or strings. (In development builds the JSX runtime adds a fourth field, `source`, with the file and line; it is plain data too.) So `JSON.stringify` and `JSON.parse` round-trip a tree without loss, as long as no prop is a function or bytes (`Uint8Array`).

That makes a document a template. You can keep it in a database or a file, let a non-developer edit the words, and fill `{{placeholders}}` with data at render time. The renderer does not know or care whether a tree came from JSX, from the function form, or from `JSON.parse`. A template can also be posted to a Web Worker, because it is a string.

## Minimal example

```tsx
import { renderPdfToBytes, isPdfNode, type PdfNode } from 'behavon-jspdfex';

const TEMPLATE = `{
  "type": "document", "props": { "title": "{{title}}" },
  "children": [
    { "type": "page", "props": { "p": 48, "gap": 12 }, "children": [
      { "type": "text", "props": { "size": 24, "bold": true }, "children": ["{{title}}"] },
      { "type": "text", "props": { "size": 12, "color": "muted" }, "children": ["No. {{docNo}} · {{customer}}"] }
    ] }
  ]
}`;

function parseTemplate(json: string, data: Record<string, string>): PdfNode {
  const node: unknown = JSON.parse(json, (_key, value: unknown) =>
    typeof value === 'string' ? value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p: string) => data[p] ?? '') : value,
  );
  if (!isPdfNode(node)) throw new Error('not a node');
  return node;
}

const tree = parseTemplate(TEMPLATE, { title: 'Invoice', docNo: 'INV-2026-001', customer: 'Acme' });
const bytes = await renderPdfToBytes(tree);
```

You get one A4 page with "Invoice" in large bold text and a muted line "No. INV-2026-001 · Acme" under it. No JSX was involved: the tree came from a string.

## Step by step

1. **Write one node as JSON.** The three fields are always present. Leaf nodes such as `sparkline` or `image` still carry `"children": []`. Text goes into the `children` array of a `text` node as a string:

   ```json
   { "type": "text", "props": { "size": 12 }, "children": ["Hello"] }
   ```

   Parse it and drop the object anywhere a child is allowed, including inside JSX: `<Col>{JSON.parse(json)}</Col>`.

2. **Bind `{{field}}` placeholders.** `JSON.parse` takes a second argument, a reviver, that sees every value. Replace `{{name}}` in string values there, so binding happens after parsing and a value with quotes can never break the JSON. Unknown names become empty strings. Dotted paths such as `{{supplier.name}}` work if your lookup splits on `.`.

3. **Reuse one template per row.** A template is a string, so parse it once per data row and collect the results in a `Col`:

   ```tsx
   <Col gap={6}>{rows.map((r) => parseTemplate(STATUS_ROW_JSON, r))}</Col>
   ```

   Placeholders are allowed in props too: `"color": "{{tone}}"` turns into `"color": "danger"`.

4. **Keep numbers and arrays as JSON values.** Only strings are bound; numbers, booleans and arrays pass through untouched. A table is `{ "type": "table", "props": { "data": [...], "columns": [...] }, "children": [] }`. When the data array itself comes from code, paste it into the template text with `JSON.stringify(rows)` before parsing.

5. **Round-trip a JSX tree.** `JSON.stringify(<Col>…</Col>)` gives a string you can store; `JSON.parse` gives back a tree that renders the same PDF. Two things are lost. Functions: a `Flow` `header`, a table `cell` or `format`, a conditional `color: (v) => …`, or a `Custom` `paint` becomes `undefined`. Bytes: an `Image` `src` given as a `Uint8Array` becomes a plain object, and the render stops with an error that says so; store the picture as a data URL (`data:image/png;base64,…`) instead. Keep such pages in JSX and put the JSON pages next to them inside the same `Document`.

6. **Validate before you render.** `isPdfNode(x)` checks the three-field shape. `walkNodes(tree, (node) => …)` visits every node, for example to list the `type` values a template uses. Rendering rejects an unknown `type` with its name and a root that is not `document`.

## Options

| Field | Type | Default | What it does |
| --- | --- | --- | --- |
| `type` | `string` | required | Lower-case node name: `document`, `page`, `flow`, `section`, `col`, `row`, `grid`, `zbox`, `anchor`, `text`, `footnote`, `image`, `svg`, `custom`, `table`, `column`, `sparkline`, `progressbar`, `multicol`, `textfield`, `checkbox`, `selectfield`, `pagebreak`, `toc`. |
| `props` | `object` | required (`{}` if none) | The node's props, with the same names and types as in JSX. Strings may hold `{{placeholders}}`. Functions cannot be expressed. |
| `children` | `(node \| string)[]` | required (`[]` if none) | Child nodes. Strings are allowed only inside `text`; a string directly under a container is ignored. |
| `isPdfNode(x)` | function | – | `true` when `x` has the three fields with the right types. |
| `walkNodes(tree, visit)` | function | – | Calls `visit(node, parent)` for every node, depth first. |
| `label`, `id`, `flag`, `tag`, `hidden` | props | | Shared by every node and valid in JSON too. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **`unknown node type "Text"`.** JSON uses the lower-case names, not the JSX component names. Write `"text"`, `"col"`, `"progressbar"`, `"toc"`.
- **`root node must be <Document>`.** The template starts with a `page`. Wrap it in a `document` node, or parse the page and place it inside a JSX `<Document>`.
- **A word written straight into a `col`'s `children` disappears.** Containers ignore raw strings. Wrap it: `{ "type": "text", "props": {}, "children": ["word"] }`.
- **`JSON.parse` fails after binding.** The placeholder was replaced in the raw string and the value contained a quote or a newline. Bind in the reviver, after parsing, as in the example.
- **The header, footer or table cell renderer is missing after a round trip.** Those props are functions and `JSON.stringify` drops them. Keep that page in JSX, or pre-format the values into strings before you build the JSON.
- **`{{supplier.name}}` renders as empty.** The data object has no `supplier.name` path, or the lookup does not split on dots. Check the data keys and the lookup.

## Try it

- Example file: [examples/guide/38-json-templates.tsx](../../examples/guide/38-json-templates.tsx)
- Playground: run `npm run playground` and choose **38 · JSON templates** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-38-json-templates.pdf` (or `ko/`).

## Related

- [DSL without JSX](./39-dsl-without-jsx.md): the function form, another way to build the same plain-data nodes.
- [Web Worker](./36-web-worker.md): templates are strings, so they can be posted to a worker.
- [Table](./16-table.md): which column options are plain data (`header`, `field`, `w`, `align`) and which are functions.
- [Flow](./03-flow.md): `header` and `footer` are functions and must stay in JSX.
- [Output filters](./33-output-filters.md): `tag` and `hidden` work on JSON nodes as well.
