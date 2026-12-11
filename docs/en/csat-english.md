# English practice exam with open fonts

Sample **12 · English practice exam (A3, open fonts)** creates a fixed two-column examination paper on three portrait A3 pages. It takes layout inspiration from the 2024 Korean CSAT English paper. All questions, passages and illustrations are original sample content. It does not reproduce the source's sixteen pages or include listening audio.

In `sample-12-csat-english.pdf`, **`english` names the exam subject; it does not mean that the entire document is written in English.** The output folders `ko/` (Korean) and `en/` (English), and the playground's **Language** setting, distinguish the language of instructions and notices. Both versions contain the same English reading passages and retain the same filename.

## Run it

```bash
npm run playground
```

Select **12 · English practice exam (A3, open fonts)**. **Language** changes the instructions between English and Korean; English passages stay the same. The example fixes A3 paper and converts its dimensions to the selected pt/mm/px unit.

Render only this example in Node, without other examples or a font CDN:

```bash
node node_modules/vite-node/vite-node.mjs --config vitest.config.ts examples/samples/csat-english/render.ts
```

The command writes `examples/output/en/sample-12-csat-english.pdf` and `examples/output/ko/sample-12-csat-english.pdf`. It fails if either language does not produce three pages without layout diagnostics. The example is also registered with `npm run examples:render`.

The focused command checks pt output. `measurePdf` gives the same page count and diagnostics as the real render for mm and px paper too.

## Layout

| Page | Content | Features |
| --- | --- | --- |
| 1 | Title and session, listening-style questions, garden illustration, product table, notice | Fixed `Page`, `Row` / `Col` / `Grid`, vector `Svg`, rich text |
| 2 | Bar graph, reading passage, observatory notice, phrase interpretation | Fixed-height bars, justification, bold, italic and partial underline |
| 3 | Shared passage, paragraph order, summary blank, final checklist | Bordered boxes, explicit column assignment, `Custom` lines |

`designWidth={842}` on `[842, 1191]`pt paper makes one design unit equal one point. Each page assigns its left and right columns explicitly instead of automatically flowing questions between columns. Recheck the fixed heights after adding content.

## Fonts and licenses

| Role | Files | Manifest family |
| --- | --- | --- |
| Korean instructions and options | Nanum Myeongjo Regular / Bold | `ExamNanumMyeongjo` |
| Subject title | Nanum Myeongjo ExtraBold | `ExamNanumTitle` |
| English passages and options | Liberation Serif Regular / Bold / Italic / BoldItalic | `ExamLiberationSerif` |

The seven TTFs total 10,830,092 bytes. Unmodified binaries, licenses, exact sources and SHA-256 hashes live in the [font asset directory](../../examples/assets/fonts/README.md). These are repository example assets; they do not change the library's default font or npm package file list.

The browser manifest uses static `new URL(..., import.meta.url)` expressions so Vite emits the fonts as assets. Importing the catalog reads no font bytes. Node reads the local TTFs into `Uint8Array` sources only for this example, using the same manifest factory. It never passes `file:` URLs to Node's `fetch()`. The aggregate renderer preserves these fonts instead of replacing them with Pretendard.

Every paragraph selects its font explicitly, so a playground theme cannot override the intended family. Choice markers use a vector circle and an ordinary digit rather than depending on circled-number glyph coverage. The summary blank uses a `Custom` line instead of underlined whitespace.

## Use the code

```ts
import example from './examples/samples/s12-csat-english';
import { loadExamFonts } from './examples/samples/csat-english/node-fonts';
import { renderPdfToBytes } from 'behavon-jspdfex';

const variant = { format: 'a4', unit: 'pt', orientation: 'portrait' } as const;
const tree = await example.build(variant, 'en');
const bytes = await renderPdfToBytes(tree, {
  ...example.config,
  paper: { unit: 'pt' },
  webFonts: loadExamFonts(), // Node only. Browsers use example.config.
});
```

| File | Role |
| --- | --- |
| [s12-csat-english.tsx](../../examples/samples/s12-csat-english.tsx) | Layout, questions and vector illustration |
| [fonts.ts](../../examples/samples/csat-english/fonts.ts) | Browser asset URLs and shared font manifest |
| [node-fonts.ts](../../examples/samples/csat-english/node-fonts.ts) | Node-only local file adapter |
| [render.ts](../../examples/samples/csat-english/render.ts) | Command rendering only this example |

The substitute fonts create a similar printed appearance; they do not guarantee the source's exact glyph widths, tracking or line breaks. Questions 1–2 are listening-layout demonstrations without audio. Answers for the remaining questions: 3⑤, 4③, 5②, 6①, 7④, 8②, 9④, 10①, 11①, 12②, 13②, 14①.
