# Theme and colors

> A theme is one object, passed as `theme` in the render config, that sets the default text size, line height, font and the named colors every node can use.

**You will learn**

- How to switch the whole document between the `cleanTheme`, `reportTheme` and `compactTheme` presets.
- How to use the color tokens (`primary`, `good`, `caution`, `danger`, `muted`, `text` and three more) and the `color/alpha` form.
- How to build your own theme with `createTheme` and know which defaults it changes.

## What it is

Most props have a default: a `Text` without `size` gets the body size, a `Text` without `color` gets the text color, a form field without `border` gets a gray outline. These defaults come from the theme. A theme also gives names to colors, called color tokens, so you write `color="primary"` instead of a hex value and change the color once, in the theme, for the whole document.

behavon-jspdfex ships three presets. `cleanTheme` is used when you set nothing. `reportTheme` has a navy primary, slightly smaller text and a looser line height. `compactTheme` has smaller text and tighter line height for dense pages. `createTheme` lets you change a few values on top of any of them.

## Minimal example

```tsx
import { Document, Page, Col, Text, reportTheme, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Theme">
    <Page p={48}>
      <Col gap={8} p={16} bg="surface" border="1 solid border" radius={10}>
        <Text size={11} color="muted">Revenue</Text>
        <Text size={26} bold color="primary">$1.2M</Text>
        <Text>Body text takes its size, line height and color from the theme.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'theme.pdf', { theme: reportTheme });
```

You get one A4 page with a light gray card: a small gray label, a large navy number, and a sentence in 13 px dark gray text, which is the body size and text color of `reportTheme`. Change the last line to `{ theme: compactTheme }` and the same sentence becomes 11.5 px. (px here means behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md).)

## Step by step

1. **Pick a preset.** Pass `cleanTheme`, `reportTheme` or `compactTheme` as `theme` in the config of `downloadPdf`, `renderPdf`, `renderPdfToBytes` or `measurePdf`. Without `theme`, `cleanTheme` is used. A theme changes defaults only: a value you set on a node always wins.

2. **Use color tokens by name.** Every color prop accepts a token: `color` on `Text`, `bg`, the color part of `border`, `stroke` and `fill` on charts, table header colors, and the `border` and `bg` of form fields. The tokens and their values in `cleanTheme` and `reportTheme`:

   | Token | Meant for | clean | report |
   | --- | --- | --- | --- |
   | `primary` | brand color, headings, links, chart lines | `#2E5DCC` | `#1E3A8A` |
   | `good` | positive status | `#1D82FF` | same |
   | `caution` | warning status | `#F59E0B` | same |
   | `danger` | error status | `#E11D48` | same |
   | `muted` | secondary text, captions | `#666666` | `#6B7280` |
   | `text` | body text (default `Text` color) | `#333333` | `#1F2937` |
   | `surface` | light card backgrounds | `#F6F7FB` | `#F8FAFC` |
   | `border` | default lines and field outlines | `#D8D8D8` | `#CBD5E1` |
   | `inverse` | text on dark fills | `#FFFFFF` | same |

   `compactTheme` has the same colors as `cleanTheme`.

3. **Add transparency with `color/alpha`.** Write a slash and a percentage from 0 to 100 after any token or hex color: `primary/10` is the primary color at 10% opacity, `#2E5DCC/80` at 80%. This is the usual way to get a tinted background that matches a text color:

   ```tsx
   <Col px={8} py={3} bg="good/12" radius={6}>
     <Text size={10} bold color="good">OK</Text>
   </Col>
   ```

4. **Make your own theme.** `createTheme(overrides, base)` copies `base` (default `cleanTheme`) and applies your changes. `colors` are merged, so you can change one token or add a new name; `font` and `spacing` are merged field by field: each field you set replaces the base value.

   ```tsx
   import { createTheme, reportTheme } from 'behavon-jspdfex';

   const brand = createTheme({
     name: 'brand',
     colors: { primary: '#7C3AED', accent: '#0EA5E9' },
     font: { body: 13, family: 'Inter' },
   }, reportTheme);

   await downloadPdf(<Report />, 'brand.pdf', { theme: brand });
   ```

   A new token such as `accent` works in every color prop, but only when the document is rendered with that theme.

5. **Know what a theme changes.** `font.body` is the size of `Text` without `size` and of the text typed into form fields. `font.small` is the size of table headers and cells and of field placeholders. `font.caption` is the size of footnotes. `font.lineHeight` is the line height of `Text` without `lineHeight`. `font.family` is the font of everything that does not set `font`. `colors.text` is the color of `Text` without `color`, and `colors.border` the default field outline. `font.heading`, `font.title` and the `spacing` values are stored in the theme for your own code to read; no built-in node applies them:

   ```tsx
   <Text size={brand.font.heading} bold>Quarterly report</Text>
   ```

6. **Prefer tokens over hex.** A hex color such as `#2E5DCC` looks the same under every theme. Write `primary` wherever you want a theme switch to apply, and keep hex for colors that must never change, such as a logo.

## Options

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `theme` (render config) | `PdfTheme` | `cleanTheme` | The theme the document is rendered with: a preset or a `createTheme` result. |
| `name` | `string` | base theme's name | A label for the theme. Not drawn anywhere. |
| `colors` | `Record<string, string>` | base theme's tokens | Token name to hex color. Merged with the base, so one entry changes one token and a new key adds a token. |
| `font.family` | `string` | web-font preset or Helvetica | Font for every node that does not set `font`. Must be a family you load with `webFonts` or one built into PDF. |
| `font.body` | `number` | `14` | Size in px of `Text` without `size`, and of text in form fields. |
| `font.small` | `number` | `12` | Size in px of table headers and cells, and of field placeholders. |
| `font.caption` | `number` | `11` | Size in px of footnotes. |
| `font.heading`, `font.title` | `number` | `18`, `28` | Sizes you can read from the theme object for your own headings. No node applies them by itself. |
| `font.lineHeight` | `number` | `1.38` | Line height of `Text` without `lineHeight`, as a multiple of the size. |
| `spacing.gap`, `spacing.pad`, `spacing.radius` | `number` | `12`, `16`, `8` | Values you can read from the theme object for your own layouts. No node applies them by itself. |

Defaults in the table are those of `cleanTheme`. `reportTheme` uses 13 / 11 / 10 / 16 / 24 for the font sizes, 1.45 for the line height and 14 / 20 / 10 for spacing; `compactTheme` uses 11.5 / 10 / 9 / 14 / 20, 1.3 and 8 / 10 / 6.

## Common mistakes

- **Switching the theme changes nothing.** Every `Text` sets `size` and `color`, and every box uses hex colors. Remove the `size` and `color` where the default is fine, and replace hex with tokens.
- **Error `unknown color "accent"`.** The document uses a token that the theme in use does not define. Add it with `createTheme` and pass that theme to the same render call. In the playground, the Theme selector replaces your theme, so only the nine built-in tokens exist there.
- **Error `invalid color alpha`.** The alpha is written as a fraction, `primary/0.5`. Write a percentage from 0 to 100: `primary/50`.
- **Korean text falls back to another font after setting `font.family`.** The family is not loaded. Load it with `webFonts`, or leave `font.family` out so the Korean preset stays the default.
- **`compactTheme` did not tighten the gaps or corners.** `spacing` is not applied by any node. Read it yourself, for example `gap={compactTheme.spacing.gap}`, or set `gap` directly.

## Try it

- Example file: [examples/guide/30-theme-and-colors.tsx](../../examples/guide/30-theme-and-colors.tsx)
- Playground: run `npm run playground` and choose **30 · Theme and colors** in the example list. The **Theme** selector there replaces the example's `config.theme`, so switch it between clean, report and compact to watch the tokens and sizes change.
- Rendered PDF: run `npm run examples:render` and open `examples/output/en/guide-30-theme-and-colors.pdf` (or `ko/`).

## Related

- [Text](./13-text.md): the `size`, `color` and `lineHeight` props whose defaults come from the theme.
- [Background, border and radius](./10-background-border-radius.md): where `bg` and `border` take tokens and `color/alpha`.
- [Font manifest](./26-font-manifest.md): how to load the family you name in `font.family`.
- [Rendering API](./35-rendering-api.md): the render calls that take the config with `theme`.
- [Table](./16-table.md): header and cell sizes that follow `font.small`.
