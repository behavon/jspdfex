# Getting started

> Install behavon-jspdfex, turn on its JSX, and render your first one-page PDF.

**You will learn**

- How to install the package and set up JSX so that `<Page>` and `<Text>` compile.
- How to write the smallest document tree and turn it into a PDF file.
- Which page of this manual to read next for each kind of task.

## What it is

behavon-jspdfex is a layout engine for PDF. You describe a document as a tree of nodes, the way you would describe a web page with HTML, and behavon-jspdfex measures the tree, lays it out, and writes a vector PDF. A node is one building block such as a page, a box, or a run of text. You write the tree in JSX, the tag syntax known from React, but React itself is not involved and there is no browser DOM. Every size in the tree is in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)), so the same tree fills A4 and Letter alike.

The package is ESM only and depends on jsPDF, which you install next to it.

## Minimal example

```tsx
/** @jsxImportSource behavon-jspdfex */
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Hello = () => (
  <Document title="Hello">
    <Page p={48}>
      <Text size={32} bold color="primary">Hello, behavon-jspdfex</Text>
    </Page>
  </Document>
);

await downloadPdf(<Hello />, 'hello.pdf');
```

You get one A4 page with a 48 px margin and one line of large blue text in the top-left corner, saved as `hello.pdf` by the browser.

## Step by step

1. **Install the package and jsPDF.** jsPDF is a peer dependency, so you install both:

   ```bash
   npm i behavon-jspdfex jspdf
   ```

2. **Turn on behavon-jspdfex's JSX.** TypeScript must know which library turns `<Page>` into a function call. Either set it once for the whole project in `tsconfig.json`:

   ```json
   { "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "behavon-jspdfex" } }
   ```

   or put a comment at the top of each `.tsx` file that builds PDFs, which is handy when the rest of the project uses React:

   ```tsx
   /** @jsxImportSource behavon-jspdfex */
   ```

   If you bundle with Vite or esbuild, set the same thing there: `esbuild: { jsx: 'automatic', jsxImportSource: 'behavon-jspdfex' }`.

3. **Write the tree.** The root is always `Document`. Its children are pages: `Page` is one fixed sheet, `Flow` is an area that adds pages as the content grows. Inside a page you put boxes and text. `Text` draws a run of text; `size` is in px, `bold` makes it bold, and `color` takes a hex value or a color token such as `primary`. String tags like `<div>` are not allowed; every tag is a behavon-jspdfex node.

4. **Render.** In the browser, `downloadPdf(tree, 'file.pdf')` saves the file. Anywhere else, `renderPdfToBytes(tree)` returns the PDF as a `Uint8Array` that you write to disk or send over the network. Both are `async`. The render functions are compared on [Rendering API](./35-rendering-api.md).

5. **Write Korean if you need to.** When the tree contains non-Latin text, behavon-jspdfex loads a Korean web font for you; nothing to configure. See [Korean font preset](./25-korean-font-preset.md) for what is loaded and how to turn it off.

6. **Skip JSX if you prefer.** Every node is also a plain function, so the minimal example without JSX is one line:

   ```ts
   const bytes = await renderPdfToBytes(Document({ title: 'Hello' }, Page({ p: 48 }, Text({ size: 32, bold: true }, 'Hello'))));
   ```

   The function form is described on [DSL without JSX](./39-dsl-without-jsx.md).

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `jsx` (tsconfig) | `"react-jsx"` | – | Tells TypeScript to compile JSX with the automatic runtime. Required. |
| `jsxImportSource` (tsconfig) | `"behavon-jspdfex"` | – | Tells TypeScript to import the JSX runtime from behavon-jspdfex instead of React. Required unless every file carries the pragma. |
| `/** @jsxImportSource behavon-jspdfex */` | file comment | – | Same as `jsxImportSource`, for one file only. |
| `paper` (render config) | `'a4' \| 'letter' \| [w, h]` | `'a4'` | Paper of every page that does not set its own. See [Output options and security](./34-output-options-and-security.md). |
| `orientation` (render config) | `'portrait' \| 'landscape'` | `'portrait'` | Orientation of every page that does not set its own. |

## Common mistakes

- **`Cannot find module 'behavon-jspdfex/jsx-runtime'` or `JSX element implicitly has type 'any'`.** The JSX setup from step 2 is missing. Add `jsxImportSource` to `tsconfig.json` or the pragma to the file.
- **Every tag renders as React elements and the PDF is empty.** The project is a React project and the pragma is missing in the PDF file. Add `/** @jsxImportSource behavon-jspdfex */` as the first line of that file.
- **`intrinsic element <div> is not supported`.** You used an HTML tag. Only behavon-jspdfex nodes such as `Col`, `Row`, and `Text` are allowed.
- **`root node must be <Document>` or `<Document> children must be <Page> or <Flow>`.** The tree does not start with `Document`, or a box sits directly under it. Wrap your content in a `Page` or a `Flow`.
- **`downloadPdf needs a browser`.** You called `downloadPdf` in Node or a worker. Use `renderPdfToBytes` there.
- **`require is not defined` or a CommonJS import fails.** The package is ESM only. Use `import` and a `"type": "module"` project or a bundler.

## Try it

- Example file: [examples/guide/01-getting-started.tsx](../../examples/guide/01-getting-started.tsx)
- Playground: run `npm run playground` and choose **01 · Getting started** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-01-getting-started.pdf` (or `ko/`).

## Related

- [Document and Page](./02-document-and-page.md): the two nodes every PDF starts with.
- [Flow](./03-flow.md): when the content is longer than one page.
- [Text](./13-text.md): size, weight, color, and alignment of text.
- [Rendering API](./35-rendering-api.md): `downloadPdf`, `renderPdf`, `renderPdfToBytes`, and `measurePdf` compared.
- [DSL without JSX](./39-dsl-without-jsx.md): the same trees as plain function calls.
