# Footnote

> `Footnote` sits inside a `Text`. It leaves a small superscript number in the sentence and prints its content at the bottom of the same page.

**You will learn**

- How to attach a footnote to a word in a sentence.
- How the numbers are assigned and where the notes appear.
- What a note can contain and how it behaves on a fixed `Page` and in a `Flow`.

## What it is

A footnote is a short remark that does not belong in the sentence: a source, a date, a condition. You put `<Footnote>…</Footnote>` inside a `Text`, right after the word it refers to. In the sentence only a superscript number remains, such as ¹. The content of the footnote is collected with all other footnotes of the page and drawn in one block at the bottom: a thin rule, then one line per note, each starting with its number and a period. Numbers run from 1 in the order the footnotes appear in the document.

You never place the note block yourself. The page keeps room for it and shrinks the space for the body accordingly.

## Minimal example

```tsx
import { Document, Page, Text, Footnote, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Footnote">
    <Page p={48}>
      <Text size={13}>
        Average p95 latency last month was 142 ms
        <Footnote>Production edge nodes, health checks excluded, November 2026.</Footnote>
        . The Seoul region was the fastest.
      </Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'footnote.pdf');
```

You get one A4 page with the sentence at the top, a small ¹ after "142 ms", and at the very bottom a thin gray line with "1. Production edge nodes, health checks excluded, November 2026." in small gray text.

## Step by step

1. **Put a `Footnote` inside a `Text`.** Write it directly after the word it belongs to, without a space, so the number touches the word. The content of the `Footnote` is the text of the note. The first footnote in the document is number 1.

2. **Add more footnotes.** Each new `Footnote` gets the next number, in the order the text is laid out: top to bottom, and inside one paragraph left to right. All notes that land on the same page share one block at the bottom of that page, in number order.

   ```tsx
   <Text>
     The error rate was 0.4%<Footnote>5xx responses divided by all requests.</Footnote>,
     inside the 0.5% target<Footnote>Service level objectives 2026, section 3.</Footnote>.
   </Text>
   ```

3. **Style the note content with spans.** The note is drawn in the theme's caption size, muted color and a line height of 1.3, so it looks the same everywhere. Inside it you can use nested `Text` spans, `underline` and `link`, exactly as in [Rich text](./14-rich-text.md).

   ```tsx
   <Footnote>Source: <Text bold>Operations monthly report</Text>, November 2026.</Footnote>
   ```

4. **On a fixed `Page`.** The block is drawn at the bottom edge of the page, inside the page padding. The body gets the remaining height, so a page that was already full may overflow once notes are added.

5. **In a `Flow`.** The block appears above the footer on the page where the marker landed. The height of the notes is reserved when the paragraph is placed, so a paragraph and its notes stay on the same page. When a `Section` or `Col` is split across pages, each page gets the notes of the children that landed on it.

6. **About the marker.** The number is drawn with the font's superscript digits (⁰–⁹) when the font has them, which the Korean preset does; otherwise plain digits are drawn smaller and raised. The marker never gets an underline or a link, even inside a linked span.

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `children` | strings, `Text` spans | – | The content of the note. Drawn after the number at the bottom of the page. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Not available on `Footnote`. Set them on the surrounding `Text`. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **No number and no note appear.** The `Footnote` is a direct child of a `Col` or `Page`, not inside a `Text`. There it has no size and draws nothing. Move it inside the sentence.
- **There is a gap between the word and the number.** A space was left before `<Footnote>`. Write the tag right after the word: `142 ms<Footnote>…</Footnote>`.
- **The page reports `PAGE_VERTICAL_OVERFLOW` after you add notes.** The note block took height from the body. Shorten the page or use a `Flow`, which moves content to the next page (see [Flow](./03-flow.md)).
- **The note is not in the body size or color.** Notes always use the caption size and muted color. Change the look of single words with spans inside the `Footnote`; to change all notes, change the theme's caption size (see [Theme and colors](./30-theme-and-colors.md)).
- **In a `Flow`, a note from a split table lands on the table's first page.** Only `Section` and `Col` distribute notes per page. For other split nodes all notes go to the first page of that node.
- **A note in a text cut by `maxLines` does not appear.** When the number falls in the part that was cut, the note is not printed at the bottom of the page and takes no number. The next note gets that number.
- **Numbers restart at 1 in the next render.** This is expected: numbering starts over every time a document is rendered.

## Try it

- Example file: [examples/guide/15-footnote.tsx](../../examples/guide/15-footnote.tsx)
- Playground: run `npm run playground` and choose **15 · Footnote** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-15-footnote.pdf` (or `ko/`).

## Related

- [Rich text](./14-rich-text.md): spans and links, which also work inside a note.
- [Text](./13-text.md): the paragraph that holds the footnote.
- [Flow](./03-flow.md): where the note block goes on auto-paginated pages.
- [Theme and colors](./30-theme-and-colors.md): the caption size and muted color the notes use.
