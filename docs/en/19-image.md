# Image

> `Image` places a PNG, JPEG, WEBP, GIF, or BMP picture on the page from bytes or a data URL, at the size you give or at the picture's own ratio.

**You will learn**

- How to put picture bytes on the page and let the height follow the picture's ratio.
- How to force a size, crop a picture, and reuse one picture many times without growing the file.
- How to choose the image compression for the whole document.

## What it is

An image is a raster picture: a grid of pixels such as a photo, a logo exported as PNG, or a chart captured from a canvas. You give `Image` the picture as bytes (a `Uint8Array`) or as a data URL string, and a width or height. behavon-jspdfex reads the picture's own width and height, keeps its ratio unless you give both sizes, and places it like any other box.

`Image` does not download anything. If the picture lives on a server, fetch it yourself and pass the bytes. For drawings that should stay sharp at any zoom, use [Svg](./20-svg.md) instead.

## Minimal example

```tsx
import { Document, Page, Image, downloadPdf } from 'behavon-jspdfex';

const png = new Uint8Array(await (await fetch('/logo.png')).arrayBuffer());

const Report = () => (
  <Document title="Image">
    <Page p={48}>
      <Image src={png} w={160} />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'image.pdf');
```

You get one A4 page with the picture in the top-left corner of the content area, 160 px wide, with the height computed from the picture's own ratio. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Give it bytes and one size.** `src` is the picture: PNG, JPEG, WEBP, GIF, or BMP bytes in a `Uint8Array`. With only `w`, the height follows the picture's ratio; with only `h`, the width does. behavon-jspdfex detects the format from the bytes.

2. **Give both sizes to force a box, and crop when you need to.** With `w` and `h` together, the picture is stretched to exactly that box, so an 80×50 picture at `w={160} h={60}` looks squashed. To show part of a picture at a fixed box instead, put it in a `Col` with `overflow="hidden"`:

   ```tsx
   <Col w={60} h={60} radius={30} overflow="hidden">
     <Image src={avatar} w={60} h={60} />
   </Col>
   ```

3. **Let it fill the parent.** Without `w` and `h`, the image takes the full width the parent gives and keeps its ratio. A small picture becomes large and visibly pixelated, so this is for pictures that are wide enough.

4. **Pass a string instead of bytes.** `src` also accepts a data URL (`'data:image/png;base64,…'`) or a plain base64 string. A normal `http://` or `https://` address is not fetched; convert it to bytes first:

   ```tsx
   const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
   <Image src={bytes} w={120} />
   ```

5. **Reuse one picture many times.** The same picture placed several times is stored several times in the PDF. Give every copy the same `alias`, a name you choose, and the PDF stores the bytes once. Use a different alias for a different picture.

   ```tsx
   <Image src={logo} w={64} alias="logo" />
   <Image src={logo} w={32} alias="logo" />
   ```

6. **Choose the compression once per document.** The render call takes `imageCompression`: `'NONE'`, `'FAST'` (default), `'MEDIUM'`, or `'SLOW'`. Slower settings make smaller files and apply to every image in the document.

   ```tsx
   await downloadPdf(<Report />, 'image.pdf', { imageCompression: 'MEDIUM' });
   ```

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `src` | `Uint8Array \| string` | required | PNG, JPEG, WEBP, GIF, or BMP bytes; or a data URL / base64 string. Web addresses are not fetched. |
| `w` | `number` | available width | Width in px. With `h` omitted, the height follows the picture's ratio. |
| `h` | `number` | from ratio | Height in px. With `w` omitted, the width follows the picture's ratio. |
| `alias` | `string` | none | Pictures with the same alias are stored once in the PDF. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

`imageCompression` is not a prop of `Image`; it is an option of the render call. See [Output options and security](./34-output-options-and-security.md).

## Common mistakes

- **An error about an unsupported image type, or nothing is drawn.** `src` is a web address. `Image` never downloads; fetch the bytes yourself and pass the `Uint8Array`.
- **The picture looks squashed or stretched.** Both `w` and `h` are set and do not match the picture's ratio. Drop one of them, or crop with a `Col` and `overflow="hidden"`.
- **The picture is huge and blocky.** It has no `w` or `h` and the parent is wide, so a small picture fills the whole width. Give it `w`.
- **Two different pictures come out the same.** They share one `alias`. The alias names the stored bytes; use one alias per picture.
- **`measurePdf` fails on an image.** Measuring also reads the picture to get its ratio, so the bytes must be valid even when you only measure.
- **An image inside a `Row` ignores `flex`.** `Image` has no `flex`. Give it `w`, or wrap it in a `Col flex={1}` and give the image `w` inside it.

## Try it

- Example file: [examples/guide/19-image.tsx](../../examples/guide/19-image.tsx) (the pictures are small PNGs generated in code, so the example needs no files)
- Playground: run `npm run playground` and choose **19 · Image** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-19-image.pdf` (or `ko/`).

## Related

- [Svg](./20-svg.md): drawings and charts that stay sharp at any zoom.
- [Background, border and radius](./10-background-border-radius.md): `overflow="hidden"` and `radius` for cropping.
- [Output options and security](./34-output-options-and-security.md): `imageCompression` and the other render options.
- [Node (SSR)](./37-node-ssr.md): rendering with image bytes read from disk.
- [Chart.js](./42-chartjs.md): capturing Chart.js canvases into PNG bytes for `Image`.
