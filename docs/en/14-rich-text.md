# Rich text

> A `Text` inside a `Text` is a span: it changes the size, weight, color, underline or link of a few words and inherits everything else.

**You will learn**

- How to make a few words bold or colored inside one sentence.
- Which styles a span inherits from its parent and which it can override.
- How to underline text and make it a clickable link to a web page or to another place in the PDF.

## What it is

A span is a part of a sentence with its own style. In behavon-jspdfex you write it as a nested `Text`: the outer `Text` is the paragraph, each inner `Text` is a span. The paragraph and its spans wrap as one flow, so a bold span can start on one line and continue on the next. A span starts with the style of its parent (font, size, color, underline, link) and changes only the props it sets.

Two props are most useful on spans: `underline` draws a line under the words, and `link` makes them clickable. A link on the outer `Text` is one area over its whole box; a link on a span covers only the words of that span. A link target is either a web address (`https://…`) or `#` followed by the `id` of any node in the same document, which jumps to the page where that node is.

If you build documents without JSX, the `t` tagged template writes the same thing in one line; see the end of "Step by step".

## Minimal example

```tsx
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Rich text">
    <Page p={48}>
      <Text size={13}>
        Average p95 latency was <Text bold color="good">142 ms</Text>, down{' '}
        <Text bold color="danger">18.4%</Text> from last month. See{' '}
        <Text link="https://example.com/report" underline color="primary">the full report</Text>.
      </Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'rich-text.pdf');
```

You get one A4 page with one sentence in 13 px: "142 ms" is bold green, "18.4%" is bold red, and "the full report" is blue, underlined and opens the web page when clicked.

## Step by step

1. **Nest a `Text` for a few words.** Put `<Text bold>…</Text>` inside the paragraph where the words belong. The span keeps the paragraph's size and color and only becomes bold. Keep the spaces around the span inside the strings: JSX drops a space that is alone at the end of a line, so write `{' '}` there.

2. **Rely on inheritance.** A span inherits `font`, `size`, `color`, `underline` and `link` from its parent, and from the parent's parent, as deep as you nest. It overrides only what it sets. Weight is one unit: as soon as a span sets any of `bold`, `semibold`, `weight` or `italic`, its weight is computed from its own props; otherwise it uses the parent's weight.

   ```tsx
   <Text size={12} color="muted" underline>
     muted, underlined, 12 px
     <Text bold color="danger"> bold red, still underlined and 12 px</Text>
     <Text size={9}> 9 px, still muted and underlined</Text>
   </Text>
   ```

3. **Underline.** `underline` on the paragraph underlines everything; on a span it underlines only that span. The line uses the text color and a thickness that follows the size.

4. **Link to a web page or to a place in the PDF.** `link="https://…"` opens the address. `link="#summary"` jumps to the page that holds the node with `id="summary"`; any node can carry an `id`. `link` does not change the look of the text, so add `underline` and a color yourself. The clickable area covers the span's words on each line it occupies.

   ```tsx
   <Text>
     See <Text link="#summary" underline color="primary">the summary</Text> on page 1.
   </Text>
   …
   <Col id="summary">…</Col>
   ```

5. **Write spans with the `t` template (no JSX).** `t` is a tagged template that returns a `Text` node. Plain text goes in the template; spans are made with helper functions that take a size and a color and return a function that wraps the words.

   ```ts
   import { t } from 'behavon-jspdfex';

   const kpi = t`Total ${t.bold(20, 'good')('42')} items · ${t.muted(11)('+3 vs last month')} · ${t.link('https://example.com')('details')}`;
   ```

   | Helper | What the span gets |
   | --- | --- |
   | `t.span(props)` | Any `Text` props. |
   | `t.bold(size?, color?)` | `bold`, plus `size` and `color` when given. |
   | `t.semibold(size?, color?)` | `semibold`, plus `size` and `color`. |
   | `t.italic(size?, color?)` | `italic`, plus `size` and `color`. |
   | `t.muted(size?)` | `color="muted"`, plus `size`. |
   | `t.color(color, size?)` | `color`, plus `size`. |
   | `t.link(href, color = 'primary')` | `link`, `underline` and `color`. |

   The result is an ordinary `Text` node: put it in a `Col`, a table cell or inside another `Text`.

6. **Know what a span cannot do.** `align`, `valign`, `lineHeight`, `maxLines`, `wrap`, `w` and `flex` belong to the paragraph; on a span they are ignored. A node that is not a `Text` (for example a `Col`) placed inside a `Text` is flattened to its plain words.

## Props

A span is a `Text`, so it accepts every prop on the [Text](./13-text.md) page. The table lists what matters inside a paragraph.

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `size` | `number` | inherited | Font size of the span in px. A larger span makes its whole line taller. |
| `font` | `string` | inherited | Font family of the span. |
| `bold`, `semibold`, `weight`, `italic` | | inherited as a unit | Weight and style. Setting any one of them recomputes the weight from the span's own props. |
| `color` | `string` | inherited | Hex color or color token. |
| `underline` | `boolean` | inherited (`false` at the top) | Draws a line under the words in the text color. |
| `link` | `string` | inherited (none at the top) | `https://…` opens a web page; `#id` jumps to the node with that `id`. |
| `align`, `valign`, `lineHeight`, `maxLines`, `ellipsis`, `wrap`, `w`, `flex` | | – | Paragraph-only. Ignored on a span. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | Shared by every node. See [Debug flags](./32-debug-flags.md) and [Output filters](./33-output-filters.md). |

## Common mistakes

- **Two words are glued together at the span boundary.** The space between them was alone at the end of a JSX line, and JSX removed it. Put the space inside a string (`down{' '}`) or inside the span (`<Text bold> 18.4%</Text>`).
- **The span is not bold.** The font family has no bold file, so the normal weight is used. See [Font manifest](./26-font-manifest.md).
- **The link does nothing.** It is a `#id` link and no node has that `id`, or the node's page was removed by an output filter. Check the `id` spelling.
- **The link does not look like a link.** `link` adds no style. Add `underline` and `color="primary"`, or use `t.link`, which does both.
- **`maxLines` or `align` on a span has no effect.** They are paragraph props. Move them to the outer `Text`.
- **Does the underline of a linked span extend under the footnote number?** No. Footnote markers never get underline or link, even inside a linked span. See [Footnote](./15-footnote.md).

## Try it

- Example file: [examples/guide/14-rich-text.tsx](../../examples/guide/14-rich-text.tsx)
- Playground: run `npm run playground` and choose **14 · Rich text** in the example list. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-14-rich-text.pdf` (or `ko/`).

## Related

- [Text](./13-text.md): the paragraph props a span inherits.
- [Footnote](./15-footnote.md): the other node that lives inside a `Text`.
- [Section and bookmarks](./04-section-and-bookmarks.md): `id` and `#id` links across pages.
- [DSL without JSX](./39-dsl-without-jsx.md): the function style that the `t` template belongs to.
