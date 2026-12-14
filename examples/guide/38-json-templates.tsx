/**
 * Guide example 38 — JSON templates
 *
 * One page that shows that a node is plain data `{ type, props, children }`, in the same order as docs/en/38-json-templates.md:
 *  1. one node written as a JSON string        2. {{field}} placeholders bound from data
 *  3. one template reused for several rows      4. numbers and arrays inside props (a table from JSON)
 *  5. JSX → JSON.stringify → JSON.parse round trip
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 * The JSON templates hold only structure and {{placeholders}}; every visible word is bound from the string table.
 */
import { Col, Row, Grid, Text, Document, Page, isPdfNode, type PdfNode, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 38 — JSON templates',
  heading: '38 · JSON templates',
  intro: '노드는 { type, props, children } 순수 데이터이므로 JSON 문자열로 적고 JSON.parse해서 그대로 렌더링할 수 있습니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. JSON 문자열 하나 → JSON.parse → 노드 — 그대로 자식으로 넣는다',
  cap2: '2. {{field}} 자리표시자 — JSON.parse의 reviver가 데이터로 바꾼다',
  cap3: '3. 템플릿 하나를 행마다 재사용 — 같은 모양, 다른 데이터',
  cap4: '4. props 안의 숫자·배열도 그대로 — JSON으로 쓴 표',
  cap5: '5. JSX → JSON.stringify → JSON.parse — 왕복해도 같은 PDF',
  hello: '이 문장은 JSON 문자열에서 왔습니다.',
  kpiLabel: 'p95 지연 시간',
  kpiValue: '142 ms',
  kpiNote: 'ap-northeast-2 · 최근 12주',
  rows: [
    { label: '가용성', value: '99.98%', tone: 'good' },
    { label: '오류율', value: '0.12%', tone: 'caution' },
    { label: '미해결 사고', value: '3건', tone: 'danger' },
  ],
  col: { metric: '지표', value: '값', status: '상태' },
  table: [
    { metric: 'p95', value: '142 ms', status: '정상' },
    { metric: '가용성', value: '99.98%', status: '정상' },
    { metric: '오류율', value: '0.12%', status: '주의' },
  ],
  roundTripTitle: 'JSX로 만든 카드',
  roundTripBody: 'JSON.stringify로 문자열이 되었다가 JSON.parse로 돌아온 뒤 렌더링되었습니다.',
  exampleTitle: '38 · JSON templates',
  exampleDescription: 'JSON 문자열 노드, {{field}} 바인딩, 템플릿 재사용, JSON 표, JSX 왕복',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 38 — JSON templates',
  heading: '38 · JSON templates',
  intro: 'A node is plain data, { type, props, children }, so you can write it as a JSON string, JSON.parse it and render it as is. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. One JSON string → JSON.parse → node — dropped in as a child',
  cap2: '2. {{field}} placeholders — the JSON.parse reviver fills them from data',
  cap3: '3. One template reused per row — same shape, different data',
  cap4: '4. Numbers and arrays inside props pass through — a table written in JSON',
  cap5: '5. JSX → JSON.stringify → JSON.parse — the round trip renders the same PDF',
  hello: 'This sentence came from a JSON string.',
  kpiLabel: 'p95 latency',
  kpiValue: '142 ms',
  kpiNote: 'ap-northeast-2 · last 12 weeks',
  rows: [
    { label: 'Availability', value: '99.98%', tone: 'good' },
    { label: 'Error rate', value: '0.12%', tone: 'caution' },
    { label: 'Open incidents', value: '3', tone: 'danger' },
  ],
  col: { metric: 'Metric', value: 'Value', status: 'Status' },
  table: [
    { metric: 'p95', value: '142 ms', status: 'OK' },
    { metric: 'Availability', value: '99.98%', status: 'OK' },
    { metric: 'Error rate', value: '0.12%', status: 'Watch' },
  ],
  roundTripTitle: 'A card built with JSX',
  roundTripBody: 'It became a string with JSON.stringify, came back with JSON.parse, and was rendered.',
  exampleTitle: '38 · JSON templates',
  exampleDescription: 'A node from a JSON string, {{field}} binding, template reuse, a table in JSON, JSX round trip',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// ---------------------------------------------------------------------------
// JSON templates: structure and {{placeholders}} only. Visible words are bound from STR[lang].
// ---------------------------------------------------------------------------

/** 1. A single text node as JSON. */
const HELLO_JSON = `{ "type": "text", "props": { "size": 12 }, "children": ["{{hello}}"] }`;

/** 2. A KPI card: {{label}}, {{value}}, {{note}} are filled from data. */
const KPI_JSON = `{
  "type": "col", "props": { "gap": 2 },
  "children": [
    { "type": "text", "props": { "size": 10, "color": "muted" }, "children": ["{{label}}"] },
    { "type": "text", "props": { "size": 22, "bold": true }, "children": ["{{value}}"] },
    { "type": "text", "props": { "size": 9, "color": "muted" }, "children": ["{{note}}"] }
  ]
}`;

/** 3. A status row: the same template is reused for every data row. Props can hold placeholders too ("color"). */
const STATUS_ROW_JSON = `{
  "type": "row", "props": { "gap": 8, "align": "center", "justify": "between" },
  "children": [
    { "type": "text", "props": { "size": 11 }, "children": ["{{label}}"] },
    { "type": "text", "props": { "size": 11, "bold": true, "color": "{{tone}}" }, "children": ["{{value}}"] }
  ]
}`;

/** 4. A table: "data" and "columns" are arrays and numbers inside props; they pass through untouched. Only the strings are bound. */
const TABLE_JSON = `{
  "type": "table",
  "props": {
    "zebra": false,
    "data": {{data}},
    "columns": [
      { "header": "{{colMetric}}", "field": "metric", "w": "auto" },
      { "header": "{{colValue}}", "field": "value", "align": "right", "w": 80 },
      { "header": "{{colStatus}}", "field": "status", "w": "1fr" }
    ]
  },
  "children": []
}`;

/** Parse a JSON template and replace every "{{path}}" inside string values with data[path]. Unknown paths become ''. */
function parseTemplate(json: string, data: Record<string, unknown>): PdfNode {
  const lookup = (path: string): string => {
    const v = path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), data);
    return v === undefined || v === null ? '' : String(v);
  };
  const node: unknown = JSON.parse(json, (_key, value: unknown) =>
    typeof value === 'string' ? value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p: string) => lookup(p)) : value,
  );
  if (!isPdfNode(node)) throw new Error('template is not a { type, props, children } node');
  return node;
}

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildJsonTemplatesGuide(lang: Lang) {
  const s = STR[lang];

  // 4. The table's "data" is a JSON array; it is pasted into the template text before parsing because it is not a string value.
  const tableJson = TABLE_JSON.replace('{{data}}', JSON.stringify(s.table));

  // 5. A JSX card, serialized and parsed back. Nothing in it is a function, so nothing is lost.
  const jsxCard = (
    <Col gap={4} p={10} bg="surface" radius={6}>
      <Text size={12} bold>{s.roundTripTitle}</Text>
      <Text size={10} color="muted">{s.roundTripBody}</Text>
    </Col>
  );
  const roundTrip = JSON.parse(JSON.stringify(jsxCard)) as PdfNode;

  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>{parseTemplate(HELLO_JSON, { hello: s.hello })}</Card>
          <Card caption={s.cap2}>{parseTemplate(KPI_JSON, { label: s.kpiLabel, value: s.kpiValue, note: s.kpiNote })}</Card>
        </Grid>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap3}>
            <Col gap={6}>{s.rows.map((r) => parseTemplate(STATUS_ROW_JSON, r))}</Col>
          </Card>
          <Card caption={s.cap4}>{parseTemplate(tableJson, { colMetric: s.col.metric, colValue: s.col.value, colStatus: s.col.status })}</Card>
        </Grid>

        <Card caption={s.cap5}>
          <Row gap={14}>
            <Col flex={1}>{roundTrip}</Col>
            <Col flex={1} p={10} bg="surface" radius={6}>
              {/* The dev JSX runtime adds `source` (absolute file path) to each node; leave it out of the printed JSON
                  so the PDF does not depend on, or reveal, the folder the example was built in. */}
              <Text size={9} color="muted">{JSON.stringify(roundTrip.children[0], (k, v) => (k === 'source' ? undefined : v), 1)}</Text>
            </Col>
          </Row>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-38-json-templates',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildJsonTemplatesGuide(lang),
};

export default example;
