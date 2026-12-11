# Debug flags

> A flag is a name you put on a node; when you switch that name on at render time, behavon-jspdfex draws a wireframe box and a badge over the node so you can see its real size and position.

**You will learn**

- How to mark nodes with `flag` and `label`, and switch the layers on with `flags`.
- What the five built-in presets `section`, `slot`, `leaf`, `print-guide`, and `overflow` draw.
- How to style a flag for one node with `flagStyle` or for the whole document with `flagStyles`.

## What it is

When a layout does not look right, you want to see the boxes: where a card really ends, how much space a slot has, which node overflowed. A flag is a name, such as `"section"` or `"slot"`, that you write on a node. It does nothing by itself. When you render with `flags: ['section']`, every node that carries the flag `section` gets a wireframe: a border, an optional tint, and a badge in its top-left corner with the node's `label` and its size in px (behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md)).

Flags are safe to leave in production code. With `flags` omitted, nothing is drawn and the PDF does not grow by a single byte. The one special flag is `overflow`: when it is on, every node that has an overflow diagnostic is painted red, whether or not it declares a flag.

## Minimal example

```tsx
import { Document, Page, Grid, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Debug flags">
    <Page p={48}>
      <Grid cols="repeat(3, 1fr)" gap={12} p={12} flag="section" label="KPI grid">
        <Col p={10} bg="primary/5" radius={6} flag="slot" label="revenue"><Text size={18} bold>$9.2M</Text></Col>
        <Col p={10} bg="primary/5" radius={6} flag="slot" label="orders"><Text size={18} bold>1,284</Text></Col>
        <Col p={10} bg="primary/5" radius={6} flag="slot" label="visitors"><Text size={18} bold>58.3K</Text></Col>
      </Grid>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'flags.pdf', { flags: ['section', 'slot'] });
```

You get one A4 page with three KPI cards. The grid has a solid blue border and a blue badge with `KPI grid` and its size; each card has a dashed green border, a light green tint, and a badge with its name and size. Render again without the `flags` option and the page is clean.

## Step by step

1. **Mark a node and give it a name.** `flag="section"` puts the node in the `section` layer. `label` is the text in the badge; without it the badge shows the flag name. Keep labels in ASCII: the badge uses the built-in Helvetica font, which has no Korean glyphs.

2. **Switch the layer on when you render.** `flags: ['section']` in the render config draws every node flagged `section`. `flags: true` or `flags: ['*']` draws every flag. Leave `flags` out in production.

   ```tsx
   await renderPdf(<Report />, { flags: ['section', 'slot'] });
   ```

3. **Pick a preset by its meaning.** Five names come with a built-in style. `section` (solid blue, badge with size) is for large regions; `slot` (dashed green with tint, badge) for places where content goes; `leaf` (thin dashed violet, no badge) for small nodes such as `Text`; `print-guide` (dashed gray, badge, drawn under the background) for margins and safe areas; `overflow` (solid red with tint, badge) for nodes that overflowed.

4. **Put a node in several layers.** `flag={['slot', 'focus']}` lists more than one name. The node is drawn when any of them is on. A name that is not a preset, such as `focus`, draws nothing until you give it a style (steps 5 and 6).

5. **Style one node.** `flagStyle` on the node overrides the preset for that node only. Give it a single style object for all of the node's flags, or a map from flag name to style:

   ```tsx
   <Col flag="slot" label="custom" flagStyle={{ border: '1.5 solid #F59E0B', bg: '#F59E0B/10', showLabel: true }} />
   <Col flag={['slot', 'focus']} flagStyle={{ focus: { border: '1 solid #DB2777', showLabel: true } }} />
   ```

6. **Style a flag name for the whole document.** `flagStyles` in the render config maps names to styles. An entry with a preset's name replaces that preset as a whole (fields you leave out are not taken from the preset), and new names add your own flags. A node's `flagStyle` still wins over it. The document-wide `overflow` layer from step 7 is always drawn only on nodes with an overflow, even if your `overflow` style leaves out `onlyOnOverflow`.

   ```tsx
   await renderPdf(<Report />, {
     flags: ['focus'],
     flagStyles: { focus: { border: '1 dashed #DB2777', bg: '#DB2777/8', showLabel: true, showSize: true } },
   });
   ```

7. **Light up every overflow.** `flags: ['overflow']` paints the red preset on every node that has an overflow (`error`) diagnostic, with no `flag` needed on the node. Nodes with only a warning are not painted. Combine it with [Overflow diagnostics](./31-overflow-diagnostics.md) to see where the message points.

## Options

Props on any node:

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `flag` | `string \| string[]` | – | The layer name(s) this node belongs to. |
| `label` | `string` | flag name | Text of the badge. Also used in overflow diagnostic paths. ASCII only. |
| `flagStyle` | `FlagLayerStyle \| Record<string, FlagLayerStyle>` | preset | Style for this node only: one style for all its flags, or one per flag name. |

Render options:

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `flags` | `string[] \| boolean` | `[]` | Names to draw. `true` or `['*']` draws all. Empty draws nothing and adds no bytes. |
| `flagStyles` | `Record<string, FlagLayerStyle>` | presets | Styles by flag name. An entry replaces the preset of the same name; other presets stay. |

Fields of a `FlagLayerStyle`:

| Field | Type | Default | What it does |
| --- | --- | --- | --- |
| `border` | `string` | – | Border of the wireframe, such as `'1.5 solid #2563EB/80'`. |
| `bg` | `string` | – | Tint over (or under) the node, such as `'#16A34A/6'`. |
| `showLabel` | `boolean` | `false` | Draw the badge with `label` (or the flag name). |
| `showSize` | `boolean` | `false` | Add `W×H` in px to the badge. |
| `placement` | `'overlay' \| 'underlay'` | `'overlay'` | Draw after the node (on top) or before it (under its background). |
| `onlyOnOverflow` | `boolean` | `false` | Draw only when the node has an overflow diagnostic. Set on the `overflow` preset. |

The five presets, as `flagStyles` would spell them:

| Preset | `border` | `bg` | Badge | `placement` |
| --- | --- | --- | --- | --- |
| `section` | `1.5 solid #2563EB/80` | – | label + size | overlay |
| `slot` | `1 dashed #16A34A/85` | `#16A34A/6` | label + size | overlay |
| `leaf` | `0.75 dashed #7C3AED/80` | – | none | overlay |
| `print-guide` | `0.75 dashed #94A3B8` | – | label | underlay |
| `overflow` | `2 solid #DC2626` | `#DC2626/10` | label + size | overlay, `onlyOnOverflow` |

## Common mistakes

- **Nothing is drawn although the nodes have `flag`.** The render config has no `flags`, or its list does not contain that name. Add `flags: ['section']`, or `flags: true` to see everything.
- **A custom flag name draws nothing.** Only the five presets have a style. Give `focus` a style with `flagStyles: { focus: {…} }` or a `flagStyle` on the node.
- **The badge text is garbled or missing.** The label is not ASCII. The badge font is Helvetica; use English labels.
- **The badge covers the content.** That is the `overlay` placement. Use `placement: 'underlay'` or the `print-guide` preset, or turn `showLabel` off.
- **`measurePdf` ignores `flags`.** It never draws anything, so there is nothing to see. Use `renderPdf` or the playground.
- **The wireframes stayed in the delivered PDF.** `flags` was still set. Remove it from the production config; the `flag` props on the nodes can stay.

## Try it

- Example file: [examples/guide/32-debug-flags.tsx](../../examples/guide/32-debug-flags.tsx)
- Playground: run `npm run playground` and choose **32 · Debug flags** in the example list. Tick the **flags** checkboxes to switch layers on and off. Switch **Language** to compare English and Korean.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-32-debug-flags.pdf` (or `ko/`).

## Related

- [Overflow diagnostics](./31-overflow-diagnostics.md): what the `overflow` flag highlights and how to read the message.
- [Output filters](./33-output-filters.md): the other shared node props, `tag` and `hidden`.
- [Background, border and radius](./10-background-border-radius.md): the border and color strings that `FlagLayerStyle` accepts.
- [Sizes and spacing](./09-sizes-and-spacing.md): the px shown in the badge.
