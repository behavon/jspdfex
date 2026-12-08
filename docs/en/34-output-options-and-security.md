# Output options and security

> The output options decide what the PDF file carries besides its pages: the metadata a viewer shows, the file name, a password and permissions, and how images are compressed.

**You will learn**

- How to set the title, author, and other metadata on `Document`.
- How to name the downloaded file and how to protect the PDF with `security`.
- How `imageCompression` and `xmpMetadata` change the file.

## What it is

A PDF file is more than its pages. It has a title and author that the viewer shows in its window title and in "Document properties". It can be encrypted so that it opens only with a password, or opens freely but refuses copying and editing. Its images can be stored with more or less compression. behavon-jspdfex sets all of this from two places: the props of `Document`, which describe the document itself, and the render config, which describes this one output.

The built-in protection is the standard PDF encryption that jsPDF provides: RC4 with a 40-bit key. It keeps casual readers out and lets viewers enforce permissions, but it is not strong encryption. For files that must stay confidential, re-encrypt the bytes with a dedicated tool after rendering.

## Minimal example

```tsx
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Quarterly report" author="Finance team" subject="Q3 results" keywords="quarterly, finance">
    <Page p={48}>
      <Text size={20} bold>Quarterly report</Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'quarterly-report.pdf', {
  security: { ownerPassword: 'owner-secret', permissions: ['print'] },
  imageCompression: 'MEDIUM',
});
```

The browser downloads `quarterly-report.pdf`. The viewer shows "Quarterly report" as the title and "Finance team" as the author. The file opens without a password, but copying text and editing are disabled; printing is allowed.

## Step by step

1. **Describe the document.** `Document` takes `title`, `author`, `subject`, `keywords`, and `creator`. All are plain strings and all are optional. They go into the PDF's information dictionary, which every viewer reads for "Document properties".

2. **Name the file.** The second argument of `downloadPdf` is the file name the browser saves. `renderPdf`, `renderPdfToBlob`, and `renderPdfToBytes` do not take a name; you choose it when you save or send the bytes. See [Rendering API](./35-rendering-api.md).

3. **Require a password to open.** `security.userPassword` is the password a reader must type. Without it the file does not open.

   ```tsx
   await renderPdfToBytes(<Report />, { security: { userPassword: 'read-me' } });
   ```

4. **Limit what readers may do.** `security.permissions` lists what is allowed: `'print'`, `'modify'`, `'copy'`, and `'annot-forms'` (comments and form filling). Anything not listed is blocked by the viewer. `security.ownerPassword` is the password that lifts those limits. A file with an `ownerPassword` and no `userPassword` opens freely but keeps the limits.

   ```tsx
   security: { ownerPassword: 'owner-secret', permissions: ['print', 'copy'] }
   ```

5. **Choose image compression.** `imageCompression` applies to every `Image` and to every `Svg` that is rasterized. `'FAST'` is the default. `'MEDIUM'` and `'SLOW'` make smaller files and take longer; `'NONE'` stores the pixels as they are.

6. **Embed XMP metadata.** Some workflows (archiving, print shops) need an XMP packet. Pass the XML as a string in `xmpMetadata`; it is embedded as is.

   ```tsx
   xmpMetadata: '<x:xmpmeta xmlns:x="adobe:ns:meta/">…</x:xmpmeta>'
   ```

7. **Bring your own jsPDF instance.** If you pass a function as `paper` (see [Document and Page](./02-document-and-page.md)), you create the jsPDF instance yourself. Put the encryption into that instance; `security` is not allowed together with a `paper` function.

## Options

Props on `Document`:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `title` | `string` | – | Title shown by the viewer. |
| `author` | `string` | – | Author. |
| `subject` | `string` | – | Subject. |
| `keywords` | `string` | – | Keywords, usually comma-separated. |
| `creator` | `string` | – | Application that created the document. |

Render options:

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `security` | `PdfSecurityOptions` | none | Encrypt the file and set viewer permissions. Not allowed with a `paper` function. |
| `security.userPassword` | `string` | `''` | Password needed to open the file. |
| `security.ownerPassword` | `string` | `''` | Password needed to change permissions. |
| `security.permissions` | `('print' \| 'modify' \| 'copy' \| 'annot-forms')[]` | `[]` | Actions the viewer allows. Empty blocks all four. |
| `imageCompression` | `'NONE' \| 'FAST' \| 'MEDIUM' \| 'SLOW'` | `'FAST'` | Compression for `Image` and rasterized `Svg`. |
| `xmpMetadata` | `string` | – | XMP XML embedded in the file. |

The file name is the second argument of `downloadPdf(tree, fileName, config)`.

## Common mistakes

- **The viewer shows the file name as the title.** `Document` has no `title`. Add `title="…"`; the file name is only the download name.
- **The file opens without asking for a password.** You set only `ownerPassword`. A password prompt needs `userPassword`.
- **Copying is still possible in my viewer.** Permissions are flags that viewers honor voluntarily, and RC4 40-bit is weak. For real protection, re-encrypt the bytes with another tool.
- **The render throws `pass encryption to your own jsPDF factory instead of config.security`.** You combined a `paper` function with `security`. Configure encryption inside your factory, or use the string or object form of `paper`.
- **The file is large although `imageCompression` is `'SLOW'`.** The option only affects raster images. Vector content, text, and embedded fonts are not changed by it.

## Try it

- Example file: [examples/guide/34-output-options-and-security.tsx](../../examples/guide/34-output-options-and-security.tsx)
- Playground: run `npm run playground` and choose **34 · Output options and security** in the example list. Download the PDF and open its document properties; the owner password is `guide-34`. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-34-output-options-and-security.pdf` (or `ko/`).

## Related

- [Document and Page](./02-document-and-page.md): the other `Document` props and the `paper` option.
- [Rendering API](./35-rendering-api.md): which function takes a file name and what each returns.
- [Image](./19-image.md): the node that `imageCompression` applies to.
- [Svg](./20-svg.md): when an SVG is rasterized and therefore compressed as an image.
