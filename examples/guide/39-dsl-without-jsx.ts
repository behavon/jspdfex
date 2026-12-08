/**
 * Guide example 39 — DSL without JSX
 *
 * A plain `.ts` file: the same kind of page as the other guide examples, written with the function DSL only.
 * There is no JSX anywhere in this file. The cards follow the "Step by step" order of docs/en/39-dsl-without-jsx.md:
 *  1. containers: Col(props, ...children)        2. Text: the three call forms
 *  3. the `t` template for spans                   4. arrays and conditions as children
 *  5. Table({ data, columns })                     6. leaves: Sparkline({ data, h })
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Table, Sparkline, Document, Page, t, type PdfChild, type PdfNode } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 39 — DSL without JSX',
  heading: '39 · DSL without JSX',
  intro: 'JSX 없이 .ts 파일에서 함수 호출만으로 만든 페이지입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. Col({ gap, p, border }, 자식, 자식) — 첫 인자는 속성, 나머지는 자식',
  cap2: "2. Text — Text('글'), Text({ size }, '글'), Text('글', { size }) 세 형태",
  cap3: '3. t`…${t.bold(…)(…)}…` — 템플릿 한 줄로 스팬 섞기',
  cap4: '4. 배열과 조건 — rows.map(…)과 cond && Text(…)는 JSX와 같이 동작',
  cap5: '5. Table({ data, columns }) — 표도 함수 하나',
  cap6: '6. 리프 노드 — Sparkline({ data, h })처럼 속성 객체 하나만',
  box1: '첫 번째 자식',
  box2: '두 번째 자식',
  text1: '속성 없이 글만',
  text2: '속성 먼저, 글은 뒤에',
  text3: '글 먼저, 속성은 뒤에',
  kpiUnit: 'ms',
  kpiNote: '지난주보다',
  kpiDelta: '-8 ms',
  linkText: '매뉴얼 보기',
  done: '완료',
  items: ['디자인 검토', '개발', 'QA', '배포'],
  col: { region: '지역', p95: 'p95 (ms)', status: '상태' },
  status: { ok: '정상', slow: '느림' },
  trendLabel: 'p95 지연 시간, 최근 12주',
  exampleTitle: '39 · DSL without JSX',
  exampleDescription: 'JSX 없는 .ts 파일: Col/Row/Grid 함수 호출, Text 세 형태, t 템플릿, 배열·조건 자식, Table, 리프 노드',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 39 — DSL without JSX',
  heading: '39 · DSL without JSX',
  intro: 'A page built in a plain .ts file with function calls only, no JSX. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. Col({ gap, p, border }, child, child) — first argument props, the rest children',
  cap2: "2. Text — the three call forms: Text('text'), Text({ size }, 'text'), Text('text', { size })",
  cap3: '3. t`…${t.bold(…)(…)}…` — mixed spans from one template string',
  cap4: '4. Arrays and conditions — rows.map(…) and cond && Text(…) work as in JSX',
  cap5: '5. Table({ data, columns }) — a table is one function call too',
  cap6: '6. Leaf nodes — a single props object, as in Sparkline({ data, h })',
  box1: 'First child',
  box2: 'Second child',
  text1: 'Only text, no props',
  text2: 'Props first, text after',
  text3: 'Text first, props after',
  kpiUnit: 'ms',
  kpiNote: 'vs last week',
  kpiDelta: '-8 ms',
  linkText: 'read the manual',
  done: 'done',
  items: ['Design review', 'Development', 'QA', 'Release'],
  col: { region: 'Region', p95: 'p95 (ms)', status: 'Status' },
  status: { ok: 'OK', slow: 'Slow' },
  trendLabel: 'p95 latency, last 12 weeks',
  exampleTitle: '39 · DSL without JSX',
  exampleDescription: 'A .ts file without JSX: Col/Row/Grid calls, the three Text forms, the t template, arrays and conditions as children, Table, leaf nodes',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const TREND = [120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164];
const DONE = [true, true, false, false];
const ROWS = [
  { region: 'ap-northeast-2', p95: 109 },
  { region: 'us-east-1', p95: 263 },
  { region: 'eu-central-1', p95: 164 },
];

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

/** A helper is just a function that returns a node. */
function card(caption: string, ...children: PdfChild[]): PdfNode {
  return Col(CARD, Text({ size: 10, color: 'muted' }, caption), ...children);
}

function buildDslGuide(lang: Lang): PdfNode {
  const s = STR[lang];
  return Document(
    { title: s.docTitle },
    Page(
      { p: 48, gap: 14, bg: '#F8FAFC' },
      Text({ size: 24, bold: true }, s.heading),
      Text({ size: 12, color: 'muted' }, s.intro),

      Grid(
        { cols: 'repeat(2, 1fr)', gap: 14 },
        // 1. a container: props object first, then any number of children
        card(
          s.cap1,
          Col({ gap: 6, p: 10, border: '1 dashed primary', radius: 6 }, Text({ size: 12 }, s.box1), Text({ size: 12 }, s.box2)),
        ),
        // 2. Text accepts (text), (props, text) and (text, props)
        card(s.cap2, Text(s.text1), Text({ size: 12, color: 'primary' }, s.text2), Text(s.text3, { size: 12, bold: true })),
        // 3. the t template builds one Text node with spans
        card(
          s.cap3,
          t`${t.bold(28, 'good')('142')} ${t.muted(12)(s.kpiUnit)}`,
          t`${s.kpiNote} ${t.color('good', 12)(s.kpiDelta)} · ${t.link('https://github.com/')(s.linkText)}`,
        ),
        // 4. arrays are flattened; false / null / undefined children are skipped
        card(
          s.cap4,
          ...s.items.map((label, i) =>
            Row({ gap: 8, align: 'center' }, Text({ size: 12 }, `${i + 1}. ${label}`), DONE[i] && Text({ size: 10, color: 'good', bold: true }, s.done)),
          ),
        ),
      ),

      Grid(
        { cols: 'repeat(2, 1fr)', gap: 14 },
        // 5. Table takes one props object; columns is a plain array
        card(
          s.cap5,
          Table({
            data: ROWS,
            zebra: false,
            columns: [
              { header: s.col.region, field: 'region', w: 'auto' },
              { header: s.col.p95, field: 'p95', align: 'right', w: 80 },
              { header: s.col.status, w: '1fr', field: (r) => (r.p95 < 200 ? s.status.ok : s.status.slow), color: (v) => (v === s.status.ok ? 'good' : 'danger'), bold: true },
            ],
          }),
        ),
        // 6. a leaf node takes only its props object
        card(s.cap6, Text({ size: 11, color: 'muted' }, s.trendLabel), Sparkline({ data: TREND, h: 36, fill: 'primary/10' })),
      ),
    ),
  );
}

const example: FeatureExample = {
  id: 'guide-39-dsl-without-jsx',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildDslGuide(lang),
};

export default example;
