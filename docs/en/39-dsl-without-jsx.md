# DSL without JSX

> Every behavon-jspdfex component is a plain function, so you can build the same document in a `.ts` file by calling `Col({ gap: 8 }, child, child)` instead of writing `<Col gap={8}>`.

**You will learn**

- How containers, leaves and `Text` are called as functions.
- How the `t` template mixes bold, colored and linked spans in one line.
- How arrays, conditions, tables and your own helper functions work without JSX.

## What it is

JSX is a syntax the TypeScript compiler turns into function calls: `<Col gap={8}>…</Col>` becomes a call to `Col`. In behavon-jspdfex those functions are public, so you can call them yourself. The result is the same node tree and the same PDF (only the per-render `/ID` and creation date differ, as with any two renders), and no `jsx` or `jsxImportSource` setting is needed. This way of writing is called the DSL, short for domain-specific language.

Use the DSL when your project has no JSX build step, when you generate documents from plain data on a server, or when you prefer ordinary function calls. You can also mix the two: a JSX component may return DSL nodes and the other way round.

## Minimal example

```ts
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const report = Document(
  { title: 'Hello' },
  Page(
    { p: 48 },
    Col({ gap: 8 }, Text({ size: 24, bold: true }, 'Hello, behavon-jspdfex'), Text('This page was built without JSX.')),
  ),
);

await downloadPdf(report, 'hello.pdf');
```

You get one A4 page with a 24 px bold heading and a sentence under it, exactly what `<Document title="Hello"><Page p={48}><Col gap={8}>…</Col></Page></Document>` would give. Note that `report` is already a node; you pass it to `downloadPdf` as it is, not as `<report />`. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Call a container with props first, then children.** `Document`, `Page`, `Flow`, `Col`, `Row`, `Grid`, `Section` and the other containers take a props object as the first argument and any number of children after it. The props object may be left out:

   ```ts
   Col({ gap: 6, p: 10, border: '1 dashed primary', radius: 6 }, Text('First child'), Text('Second child'));
   Row(Text('a'), Text('b')); // no props
   ```

2. **Call `Text` in one of three forms.** `Text('hello')` for text only, `Text({ size: 12 }, 'hello')` with props first, or `Text('hello', { size: 12 })` with the text first. Nested `Text` calls become spans, as in JSX.

3. **Mix spans with the `t` template.** `t` is a tagged template that returns one `Text` node. Inside `${…}` you put a span helper, then call it with the text: `t.bold(28, 'good')('142')`. The helpers are `t.bold(size?, color?)`, `t.semibold(size?, color?)`, `t.italic(size?, color?)`, `t.muted(size?)`, `t.color(color, size?)`, `t.link(href, color?)` and `t.span(props)`.

   ```ts
   t`${t.bold(28, 'good')('142')} ${t.muted(12)('ms')}`;
   t`vs last week ${t.color('good', 12)('-8 ms')} · ${t.link('https://example.com')('read the manual')}`;
   ```

4. **Pass arrays and conditions as children.** A child may be an array, so `rows.map(…)` works directly, and `false`, `null` and `undefined` children are skipped, so `done && Text('done')` works too. There is no fragment in the DSL; where JSX needs `<>…</>`, pass an array or spread it with `...`:

   ```ts
   Col({ gap: 4 }, ...items.map((label, i) => Row({ gap: 8 }, Text(`${i + 1}. ${label}`), done[i] && Text({ color: 'good' }, 'done'))));
   ```

5. **Give `Table` one props object.** `columns` is a plain array, and `cell` or `field` functions are written as usual. `Column(...)` nodes may also be passed as children after the props.

   ```ts
   Table({
     data: rows,
     columns: [
       { header: 'Region', field: 'region', w: 'auto' },
       { header: 'p95 (ms)', field: 'p95', align: 'right', w: 80 },
       { header: 'Status', w: '1fr', field: (r) => (r.p95 < 200 ? 'OK' : 'Slow'), color: (v) => (v === 'OK' ? 'good' : 'danger') },
     ],
   });
   ```

6. **Call a leaf with its props only.** `Sparkline`, `ProgressBar`, `Image`, `Svg`, `Custom`, `TextField`, `CheckBox` and `SelectField` have no children and take a single props object: `Sparkline({ data: trend, h: 36 })`.

7. **Write helpers as plain functions.** A reusable piece is a function that returns a node. Type its children as `PdfChild` and its result as `PdfNode`:

   ```ts
   import { type PdfChild, type PdfNode } from 'behavon-jspdfex';

   function card(caption: string, ...children: PdfChild[]): PdfNode {
     return Col({ p: 14, gap: 8, border: '1 solid border', radius: 8 }, Text({ size: 10, color: 'muted' }, caption), ...children);
   }
   ```

## Options

| Call | Signature | Returns | What it does |
| --- | --- | --- | --- |
| `Container(props?, ...children)` | `Col`, `Row`, `Grid`, `Section`, `Document`, `Page`, `Flow`, … | node | A container. The first argument is props when it is a plain object; otherwise it is the first child. |
| `Text(text)` | `(text)` | node | Text with default props. |
| `Text(props, ...children)` | `(props, …)` | node | Text with props first. Children are strings, numbers or nested `Text` nodes. |
| `Text(text, props)` | `(text, props)` | node | Text first, props second. |
| `` t`…` `` | tagged template | `Text` node | Builds one `Text` from a template string with span helpers inside `${…}`. |
| `t.bold`, `t.semibold`, `t.italic` | `(size?, color?)` | `(text) => node` | A styled span. Call the result with the text. |
| `t.muted` | `(size?)` | `(text) => node` | A span in the `muted` color. |
| `t.color` | `(color, size?)` | `(text) => node` | A span in any color. |
| `t.link` | `(href, color?)` | `(text) => node` | An underlined link span; `href` is a URL or `#id`. |
| `t.span` | `(props)` | `(text) => node` | A span with any `Text` props. |
| `Table(props, ...columns)` | `(props, …)` | node | A table; `columns` in props or `Column(...)` children. |
| `Leaf(props)` | `Sparkline`, `ProgressBar`, `Image`, `Svg`, `Custom`, `TextField`, `CheckBox`, `SelectField` | node | A node without children. |

## Common mistakes

- **Error `Cannot use JSX unless the '--jsx' flag is provided`.** You wrote `<Col>` in a `.ts` file. Use the function form, or rename the file to `.tsx` and set `jsxImportSource` as in [Getting started](./01-getting-started.md).
- **Error `Cannot read properties of undefined` while rendering.** The props object is not the first argument, so it was taken as a child: `Col(Text('a'), { gap: 8 })`. Only `Text` accepts props after the text. Move the props object to the front.
- **`t.bold('142')` gives a type error or shows nothing.** `t.bold` takes the size and color and returns a function. Call that function with the text: `t.bold(28)('142')`.
- **A `0` appears on the page.** `count && Text(...)` with `count` equal to `0` yields the number `0`, which is drawn as text. Write `count > 0 && Text(...)`.
- **A list renders once instead of per item.** `.map` is missing, or its callback returns one node for the whole list. Arrays are flattened at any depth, so nesting is not the cause; check that `.map` returns one node per item.

## Try it

- Example file: [examples/guide/39-dsl-without-jsx.ts](../../examples/guide/39-dsl-without-jsx.ts)
- Playground: run `npm run playground` and choose **39 · DSL without JSX** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-39-dsl-without-jsx.pdf` (or `ko/`).

## Related

- [Getting started](./01-getting-started.md): the JSX setup you can skip with the DSL.
- [Rich text](./14-rich-text.md): the span props that `t` helpers set for you.
- [JSON templates](./38-json-templates.md): nodes are plain data, so a DSL tree can be saved and loaded as JSON.
- [Text](./13-text.md): every prop the three `Text` forms accept.
- [Table](./16-table.md): the `columns` options used in `Table({ data, columns })`.
