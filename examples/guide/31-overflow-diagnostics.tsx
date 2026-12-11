/**
 * Guide example 31 — Overflow diagnostics
 *
 * One page that shows what a layout overflow looks like and how to read the diagnostic it produces,
 * in the same order as docs/en/31-overflow-diagnostics.md:
 *  1. a box with a fixed h that is too short (BOX_VERTICAL_OVERFLOW)
 *  2. a Row whose fixed-width children are wider than the box (HORIZONTAL_OVERFLOW)
 *  3. the two messages this page produces (label → nodePath)
 *  4. the fields of a LayoutDiagnostic
 * This is the only guide example that is allowed to report diagnostics: it reports exactly two.
 * `config.onOverflow` is a no-op so the console stays quiet; the playground shows the diagnostics in its panel.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Table, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 31 — Overflow diagnostics',
  heading: '31 · Overflow diagnostics',
  intro: '넘침은 잘라내지 않고 보고합니다. 아래 두 상자는 일부러 넘치게 만들었고, 이 페이지는 진단을 정확히 2건 냅니다.',
  cap1: '1. h={40}인 Col 안에 세 줄 — 내용이 상자 아래로 삐져나오고 BOX_VERTICAL_OVERFLOW가 기록된다',
  cap2: '2. 너비 220px 상자 세 개를 더 좁은 Row에 — 오른쪽으로 삐져나오고 HORIZONTAL_OVERFLOW가 기록된다',
  cap3: '3. 이 페이지가 내는 두 메시지 — label="kpi-card"·label="toolbar"가 nodePath에 보인다',
  cap4: '4. LayoutDiagnostic의 필드',
  line1: '월간 활성 사용자',
  line2: '12,480명 (+8.2%)',
  line3: '전월 대비 증가, 목표 12,000명 달성',
  tool: (n: number) => `도구 ${n}`,
  msg1: 'BOX_VERTICAL_OVERFLOW: Document > Page[1] > Col > Col(kpi-card) height 67px exceeds 40px by +26.92px on page 1',
  msg2: 'HORIZONTAL_OVERFLOW: Document > Page[1] > Col > Row(toolbar) width 692px exceeds 492px by +200px on page 1',
  col: { field: '필드', type: '타입', meaning: '뜻' },
  fields: [
    { field: 'code', type: 'string', meaning: '넘침 네 코드(PAGE_VERTICAL_OVERFLOW · BOX_VERTICAL_OVERFLOW · UNBREAKABLE_OVERFLOW · HORIZONTAL_OVERFLOW) 또는 경고 HEADING_SEPARATED' },
    { field: 'severity', type: "'error' | 'warning'", meaning: '넘침은 error, HEADING_SEPARATED는 warning. strictLayout·hasOverflow는 error만 센다' },
    { field: 'page', type: 'number', meaning: '진단이 발견된 페이지 번호 (1부터)' },
    { field: 'overflowPx', type: 'number', meaning: '한도를 넘은 px (measuredSize − limitSize)' },
    { field: 'measuredSize', type: 'number', meaning: '내용의 실제 높이 또는 너비 (px)' },
    { field: 'limitSize', type: 'number', meaning: '넘은 한도: h, maxH, 페이지 높이 또는 가용 너비 (px)' },
    { field: 'nodePath', type: 'string', meaning: '루트부터의 경로. Page[n]은 순서, Col#id는 id, Col(label)은 label' },
    { field: 'source', type: '{ fileName, lineNumber, columnNumber }?', meaning: 'JSX 개발 런타임을 쓸 때만 있는 소스 위치' },
    { field: 'message', type: 'string', meaning: '위 내용을 한 줄로 합친 문장 (3번 카드)' },
  ],
  exampleTitle: '31 · Overflow diagnostics',
  exampleDescription: '일부러 넘치는 상자 두 개, 그 진단 메시지, LayoutDiagnostic 필드 표 (진단 2건이 정상)',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 31 — Overflow diagnostics',
  heading: '31 · Overflow diagnostics',
  intro: 'Overflow is reported, not clipped. The two boxes below overflow on purpose, and this page reports exactly two diagnostics.',
  cap1: '1. Three lines inside a Col with h={40} — the content bleeds below the box and BOX_VERTICAL_OVERFLOW is recorded',
  cap2: '2. Three 220 px boxes in a narrower Row — they bleed to the right and HORIZONTAL_OVERFLOW is recorded',
  cap3: '3. The two messages this page produces — label="kpi-card" and label="toolbar" show up in nodePath',
  cap4: '4. The fields of a LayoutDiagnostic',
  line1: 'Monthly active users',
  line2: '12,480 (+8.2%)',
  line3: 'Up from last month, target of 12,000 reached',
  tool: (n: number) => `Tool ${n}`,
  msg1: 'BOX_VERTICAL_OVERFLOW: Document > Page[1] > Col > Col(kpi-card) height 67px exceeds 40px by +26.92px on page 1',
  msg2: 'HORIZONTAL_OVERFLOW: Document > Page[1] > Col > Row(toolbar) width 692px exceeds 492px by +200px on page 1',
  col: { field: 'Field', type: 'Type', meaning: 'Meaning' },
  fields: [
    { field: 'code', type: 'string', meaning: 'One of the four overflow codes (PAGE_VERTICAL_OVERFLOW · BOX_VERTICAL_OVERFLOW · UNBREAKABLE_OVERFLOW · HORIZONTAL_OVERFLOW) or the warning HEADING_SEPARATED' },
    { field: 'severity', type: "'error' | 'warning'", meaning: 'error for overflows, warning for HEADING_SEPARATED. strictLayout and hasOverflow count only error' },
    { field: 'page', type: 'number', meaning: 'Page on which the diagnostic was found (1-based)' },
    { field: 'overflowPx', type: 'number', meaning: 'How many px the limit was exceeded by (measuredSize − limitSize)' },
    { field: 'measuredSize', type: 'number', meaning: 'Natural height or width of the content (px)' },
    { field: 'limitSize', type: 'number', meaning: 'The limit that was exceeded: h, maxH, page height, or available width (px)' },
    { field: 'nodePath', type: 'string', meaning: 'Path from the root. Page[n] is the order, Col#id uses id, Col(label) uses label' },
    { field: 'source', type: '{ fileName, lineNumber, columnNumber }?', meaning: 'Source position, only when the JSX dev runtime is used' },
    { field: 'message', type: 'string', meaning: 'All of the above in one sentence (card 3)' },
  ],
  exampleTitle: '31 · Overflow diagnostics',
  exampleDescription: 'Two boxes that overflow on purpose, their diagnostic messages, and a table of LayoutDiagnostic fields (two diagnostics are expected)',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children, w }: { caption: string; children?: PdfChild; w?: number }) {
  return (
    <Col {...CARD} w={w}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildOverflowGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1} w={420}>
          {/* The content needs about 65 px but the box is fixed at 40 px: BOX_VERTICAL_OVERFLOW. */}
          <Col h={40} p={8} gap={2} border="1 solid danger" bg="danger/5" label="kpi-card">
            <Text size={10} color="muted">{s.line1}</Text>
            <Text size={14} bold>{s.line2}</Text>
            <Text size={10} color="muted">{s.line3}</Text>
          </Col>
          {/* Spacer so that the overflowing text does not cover the next card. */}
          <Col h={20} />
        </Card>

        <Card caption={s.cap2} w={520}>
          {/* 3 × 220 px + 2 gaps = 692 px inside a Row that is 492 px wide: HORIZONTAL_OVERFLOW. */}
          <Row gap={16} p={0} border="1 solid danger" label="toolbar">
            {[1, 2, 3].map((n) => (
              <Col w={220} p={8} bg="primary/10" radius={4}>
                <Text size={10}>{s.tool(n)}</Text>
              </Col>
            ))}
          </Row>
        </Card>

        <Card caption={s.cap3}>
          <Col gap={4} p={10} bg="#0F172A" radius={6}>
            <Text size={9} color="#FDE68A">{s.msg1}</Text>
            <Text size={9} color="#FDE68A">{s.msg2}</Text>
          </Col>
        </Card>

        <Card caption={s.cap4}>
          <Table
            data={s.fields}
            zebra
            columns={[
              { header: s.col.field, field: 'field', w: 110, bold: true },
              { header: s.col.type, field: 'type', w: 200, color: 'muted' },
              { header: s.col.meaning, field: 'meaning', w: '1fr' },
            ]}
          />
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-31-overflow-diagnostics',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildOverflowGuide(lang),
  // Two diagnostics are expected here; keep the console quiet. The playground lists them in its panel.
  config: { onOverflow: () => {} },
};

export default example;
