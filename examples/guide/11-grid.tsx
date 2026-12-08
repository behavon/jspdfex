/**
 * Guide example 11 — Grid
 *
 * One page that walks through every prop of <Grid>, in the same order as docs/en/11-grid.md:
 *  1. cols={3} (equal columns)       2. "120 1fr auto" track mix       3. repeat(4, 1fr) 80
 *  4. colGap / rowGap                 5. colDivider / rowDivider        6. align="center"
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 11 — Grid',
  heading: '11 · Grid',
  intro: '열을 한 번 선언하면 자식이 셀을 차례로 채우는 격자입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. cols={3} — 같은 너비의 열 세 개, 자식은 왼쪽→오른쪽, 그다음 줄',
  cap2: '2. cols="120 1fr auto" — 고정 px · 남는 공간 · 내용 너비',
  cap3: '3. cols="repeat(4, 1fr) 80" — repeat()로 같은 트랙 반복',
  cap4: '4. colGap={24} rowGap={6} — 열 간격과 행 간격을 따로',
  cap5: '5. colDivider="1 dashed border" rowDivider="1 solid border" — 간격 중앙의 구분선',
  cap6: '6. align="center" — 높이가 다른 셀을 행 안에서 가운데로 (기본은 stretch)',
  cells: ['A', 'B', 'C', 'D', 'E', 'F'],
  track: { px: '120px', fr: '1fr', auto: 'auto', fixed: '고정', rest: '남는 공간', content: '내용' },
  quarters: ['1분기', '2분기', '3분기', '4분기', '80'],
  metrics: [
    { label: '요청', value: '1.2M' },
    { label: '오류', value: '0.4%' },
    { label: 'p95', value: '142 ms' },
    { label: '가동률', value: '99.98%' },
    { label: '리전', value: '6' },
    { label: '노드', value: '48' },
    { label: '배포', value: '12' },
    { label: '알림', value: '3' },
  ],
  short: '짧은 셀',
  tall: 'h={44}',
  exampleTitle: '11 · Grid',
  exampleDescription: 'cols 트랙 문법(숫자·px·fr·auto·repeat), gap/colGap/rowGap, colDivider/rowDivider, align',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 11 — Grid',
  heading: '11 · Grid',
  intro: 'Declare the columns once and the children fill the cells in order. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. cols={3} — three equal columns; children go left to right, then the next row',
  cap2: '2. cols="120 1fr auto" — fixed px · free space · content width',
  cap3: '3. cols="repeat(4, 1fr) 80" — repeat() repeats a track',
  cap4: '4. colGap={24} rowGap={6} — separate column and row spacing',
  cap5: '5. colDivider="1 dashed border" rowDivider="1 solid border" — lines in the middle of the gaps',
  cap6: '6. align="center" — cells of different height centered in the row (default is stretch)',
  cells: ['A', 'B', 'C', 'D', 'E', 'F'],
  track: { px: '120px', fr: '1fr', auto: 'auto', fixed: 'fixed', rest: 'free space', content: 'content' },
  quarters: ['Q1', 'Q2', 'Q3', 'Q4', '80'],
  metrics: [
    { label: 'Requests', value: '1.2M' },
    { label: 'Errors', value: '0.4%' },
    { label: 'p95', value: '142 ms' },
    { label: 'Uptime', value: '99.98%' },
    { label: 'Regions', value: '6' },
    { label: 'Nodes', value: '48' },
    { label: 'Deploys', value: '12' },
    { label: 'Alerts', value: '3' },
  ],
  short: 'short cell',
  tall: 'h={44}',
  exampleTitle: '11 · Grid',
  exampleDescription: 'cols track syntax (number, px, fr, auto, repeat), gap/colGap/rowGap, colDivider/rowDivider, align',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

/** A filled cell so that the track widths are visible. */
function Cell({ text, h }: { text: string; h?: number }) {
  return (
    <Col p={8} bg="primary/10" radius={4} {...(h !== undefined ? { h } : {})}>
      <Text size={10} align="center">{text}</Text>
    </Col>
  );
}

function buildGridGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Grid cols={3} gap={8}>
              {s.cells.map((c) => <Cell text={c} />)}
            </Grid>
          </Card>
          <Card caption={s.cap2}>
            <Grid cols="120 1fr auto" gap={8}>
              <Cell text={s.track.px} />
              <Cell text={s.track.fr} />
              <Cell text={s.track.auto} />
              <Cell text={s.track.fixed} />
              <Cell text={s.track.rest} />
              <Cell text={s.track.content} />
            </Grid>
          </Card>
          <Card caption={s.cap3}>
            <Grid cols="repeat(4, 1fr) 80" gap={8}>
              {s.quarters.map((q) => <Cell text={q} />)}
              {s.quarters.map((q) => <Cell text={q} />)}
            </Grid>
          </Card>
          <Card caption={s.cap4}>
            <Grid cols={3} colGap={24} rowGap={6}>
              {s.cells.map((c) => <Cell text={c} />)}
            </Grid>
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Grid cols="repeat(4, 1fr)" gap={16} colDivider="1 dashed border" rowDivider="1 solid border">
            {s.metrics.map((m) => (
              <Col gap={2}>
                <Text size={10} color="muted">{m.label}</Text>
                <Text size={16} bold>{m.value}</Text>
              </Col>
            ))}
          </Grid>
        </Card>

        <Card caption={s.cap6}>
          <Grid cols={3} gap={8} align="center">
            <Cell text={s.tall} h={44} />
            <Cell text={s.short} />
            <Cell text={s.short} />
          </Grid>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-11-grid',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildGridGuide(lang),
};

export default example;
