# Manual style guide

This file is for people who write or edit the manual in `docs/en` and `docs/ko`. Readers of the manual do not need it.

## Who the manual is for

The reader has never used behavon-jspdfex. They may know a little TypeScript and may have seen JSX. They do not know jsPDF, PDF internals, or this project's source code. Every page must make sense on its own: the reader opens one page, follows it top to bottom, and gets a working PDF.

## One feature, one page, one example

- One page documents one feature: one node (`Table`), one option (`webFonts: 'from-page'`), or one task (`Rendering in Node`). A table and a chart are different features and live on different pages.
- Every page has a matching example in `examples/guide/NN-<slug>.tsx` with the same number and slug. The example renders in both languages and is registered in the playground.
- `docs/en/NN-<slug>.md` and `docs/ko/NN-<slug>.md` have the same sections in the same order and the same code. Only prose and user-visible strings differ.

## Fixed page layout

Use exactly these sections, in this order. Do not add or rename sections. Korean headings are in parentheses.

```
# <Feature name>                               (# <기능 영어 이름> (<한국어 이름>))
> One sentence that says what the feature draws or does.

**You will learn** / **이 문서에서 배우는 것**  — 3 bullets

## What it is                                  (## 무엇인가요)
## Minimal example                             (## 가장 작은 예제)
## Step by step                                (## 하나씩 살펴보기)
## Props                                       (## 속성)       ← or "## Options" (## 옵션) for non-node pages
## Common mistakes                             (## 자주 하는 실수)
## Try it                                      (## 직접 해보기)
## Related                                     (## 관련 문서)
```

What goes in each section:

- **What it is**: 2–5 sentences. Say what problem the feature solves and when a beginner would reach for it. Define any word a beginner may not know the first time it appears, in the same sentence.
- **Minimal example**: one complete, runnable snippet (imports, `Document`, `Page`, the feature, and the render call). 10–25 lines. Follow it with one sentence that describes what the PDF looks like.
- **Step by step**: a numbered list. Each step introduces one prop or one idea, in 1–3 sentences, with a short snippet when a snippet helps. Order the steps from most common to least common.
- **Props**: a table with the columns `Prop | Type | Default | What it does`, covering every prop of the feature. End with one row for the props every node shares (`label`, `id`, `flag`, `tag`, `hidden`) that points to the Debug flags page and the Output filters page.
- **Common mistakes**: 3–6 bullets in the form "**Symptom.** Cause. Fix."
- **Try it**: three fixed lines: the example file link, how to open it in the playground, and the path of the rendered PDF after `npm run examples:render`.
- **Related**: links to 2–5 other pages, each with a half-sentence reason.

## Voice

- Address the reader as "you". Present tense. Active voice.
- One idea per sentence. Keep sentences under 20 words. Prefer two short sentences to one long one.
- Explain before you name. Say "the space between children, called `gap`" rather than "the `gap` prop".
- No marketing words (powerful, simply, just, easily). No history ("Phase 3", "v1 did X"). No references to source files or internal function names. The reader cannot read `src/`.
- Units: write "px" and, the first time it appears on the page, add "(behavon-jspdfex's virtual pixel; see [Sizes and spacing](./09-sizes-and-spacing.md))".
- Numbers in prose only when the reader needs them to act.

## Korean pages

- 합니다체. 독자를 "여러분"이라 부르지 않고 주어를 생략합니다.
- 기능 이름·속성 이름·코드 식별자는 영어 그대로 씁니다: `Sparkline`, `gap`, `breakPolicy`. 처음 나올 때만 괄호로 우리말을 붙입니다: `Flow`(자동 페이지 나눔 영역).
- 고정 용어: node → 노드, prop/props → 속성, page → 페이지, child/children → 자식, parent → 부모, width/height → 너비/높이, margin → 여백, padding → 안쪽 여백, border → 테두리, background → 배경, overflow → 넘침, render → 렌더링, font → 폰트, table → 표, chart → 차트, bookmark → 북마크, header/footer → 머리글/바닥글, watermark → 워터마크, playground → 플레이그라운드.
- 영문 페이지와 절·단락·코드가 1:1로 대응해야 합니다. 번역하면서 내용을 더하거나 빼지 않습니다.

## Code in pages

- Every snippet compiles against the current API. Check props against the type definitions, not against memory.
- JSX first. The functional DSL appears only on the "DSL without JSX" page and in the getting-started page.
- Use the default color tokens (`primary`, `good`, `caution`, `danger`, `muted`, `text`) and the `color/alpha` form (`primary/10`) rather than raw hex, unless hex is the point.
- Keep user-visible strings in English in `docs/en` and in Korean in `docs/ko`. Everything else in the two snippets is identical.

## Example files

- Path `examples/guide/NN-<slug>.tsx`, default export a `FeatureExample` with `id: 'guide-NN-<slug>'`, `title` and `description` as `{ en, ko }`, and `build(variant, lang)`.
- Strings in `KO` and `EN` tables at the top of the file (`const EN: typeof KO`). Layout and sizes are shared.
- A heading, one sentence that says what the page shows, then 2–5 labeled variations of the feature. Each variation has a caption that names the props it uses. A reader should be able to match every caption to a step in the manual page.
- Single `Page` on A4 unless the feature is about pagination. Both languages must render with zero layout diagnostics, except on pages whose topic is overflow.
- English comments in the file header.
