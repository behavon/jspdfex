/**
 * Guide example 17 — Sparkline
 *
 * One page that walks through every prop of <Sparkline>, in the same order as docs/en/17-sparkline.md:
 *  1. data + h only            2. w / flex next to text        3. fill under the line
 *  4. band (normal range)      5. shared min/max for comparison 6. stroke / strokeWidth / endDot
 *  7. inside a Table cell
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Table, Sparkline, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 17 — Sparkline',
  heading: '17 · Sparkline',
  intro: '숫자 배열 하나로 그리는 작은 추세선입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. data + h — 너비는 카드(Col)가 정한다',
  cap2: '2. Row 안에서 w={120} — 글자 옆에 고정 너비',
  cap3: '3. fill="primary/10" — 선 아래 영역 채우기',
  cap4: '4. band={[0, 150]} — 정상 범위 띠, 벗어난 구간이 보인다',
  cap5: '5. 같은 min/max — 두 지역을 한 눈금으로 비교',
  cap5a: 'ap-northeast-2 (0–300)',
  cap5b: 'us-east-1 (0–300)',
  cap5c: 'min/max 없음 — 각자 자기 범위로 늘어남',
  cap6: '6. stroke="danger" strokeWidth={2.5} endDot={false}',
  cap7: '7. Table 셀 안 — cell 함수가 Sparkline을 돌려준다',
  kpiLabel: 'p95 지연 시간',
  kpiValue: '142 ms',
  col: { region: '지역', p95: 'p95 (ms)', trend: '12주 추세' },
  exampleTitle: '17 · Sparkline',
  exampleDescription: 'data·h·w·flex·fill·band·min/max·stroke·endDot, 표 셀 안의 스파크라인',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 17 — Sparkline',
  heading: '17 · Sparkline',
  intro: 'A tiny trend line drawn from one array of numbers. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. data + h — the card (Col) decides the width',
  cap2: '2. w={120} inside a Row — fixed width next to text',
  cap3: '3. fill="primary/10" — area under the line',
  cap4: '4. band={[0, 150]} — normal range; the part outside it stands out',
  cap5: '5. shared min/max — two regions on one scale',
  cap5a: 'ap-northeast-2 (0–300)',
  cap5b: 'us-east-1 (0–300)',
  cap5c: 'no min/max — each one stretches to its own range',
  cap6: '6. stroke="danger" strokeWidth={2.5} endDot={false}',
  cap7: '7. Inside a Table cell — the cell function returns a Sparkline',
  kpiLabel: 'p95 latency',
  kpiValue: '142 ms',
  col: { region: 'Region', p95: 'p95 (ms)', trend: '12-week trend' },
  exampleTitle: '17 · Sparkline',
  exampleDescription: 'data, h, w, flex, fill, band, min/max, stroke, endDot, and a sparkline inside a table cell',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// Fixed data so that both languages and every render look the same.
const TREND = [120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164];
const LATENCY = [96, 110, 104, 131, 128, 162, 174, 149, 133, 121, 118, 125];
const SEOUL = [88, 92, 90, 97, 95, 101, 99, 104, 108, 106, 111, 109];
const VIRGINIA = [240, 228, 251, 262, 247, 236, 255, 269, 258, 244, 251, 263];
const ROWS = [
  { region: 'ap-northeast-2', p95: 109, trend: SEOUL },
  { region: 'us-east-1', p95: 263, trend: VIRGINIA },
  { region: 'eu-central-1', p95: 164, trend: TREND },
  { region: 'ap-southeast-1', p95: 125, trend: LATENCY },
];

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildSparklineGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Sparkline data={TREND} h={36} />
          </Card>
          <Card caption={s.cap2}>
            <Row gap={12} align="center">
              <Col gap={2}>
                <Text size={10} color="muted">{s.kpiLabel}</Text>
                <Text size={22} bold>{s.kpiValue}</Text>
              </Col>
              <Sparkline data={TREND} h={28} w={120} />
            </Row>
          </Card>
          <Card caption={s.cap3}>
            <Sparkline data={TREND} h={36} fill="primary/10" />
          </Card>
          <Card caption={s.cap4}>
            <Sparkline data={LATENCY} h={36} band={[0, 150]} bandColor="good/15" stroke="danger" fill="danger/8" />
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Row gap={14}>
            <Col flex={1} gap={4}>
              <Text size={9} color="muted">{s.cap5a}</Text>
              <Sparkline data={SEOUL} h={34} min={0} max={300} fill="primary/10" />
            </Col>
            <Col flex={1} gap={4}>
              <Text size={9} color="muted">{s.cap5b}</Text>
              <Sparkline data={VIRGINIA} h={34} min={0} max={300} fill="primary/10" />
            </Col>
            <Col flex={1} gap={4}>
              <Text size={9} color="muted">{s.cap5c}</Text>
              <Row gap={8}>
                <Sparkline data={SEOUL} h={34} flex={1} />
                <Sparkline data={VIRGINIA} h={34} flex={1} />
              </Row>
            </Col>
          </Row>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap6}>
            <Sparkline data={LATENCY} h={36} stroke="danger" strokeWidth={2.5} endDot={false} />
          </Card>
          <Card caption={s.cap7}>
            <Table
              data={ROWS}
              zebra={false}
              columns={[
                { header: s.col.region, field: 'region', w: 'auto' },
                { header: s.col.p95, field: 'p95', align: 'right', w: 70 },
                { header: s.col.trend, w: '1fr', py: 6, cell: (r) => <Sparkline data={r.trend} h={18} min={0} max={300} /> },
              ]}
            />
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-17-sparkline',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildSparklineGuide(lang),
};

export default example;
