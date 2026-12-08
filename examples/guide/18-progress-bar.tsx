/**
 * Guide example 18 — ProgressBar
 *
 * One page that walks through every prop of <ProgressBar>, in the same order as docs/en/18-progress-bar.md:
 *  1. segments + h                 2. total leaves an empty part of the track
 *  3. w / flex next to text        4. radius and bg (track color)
 *  5. showLabels / labelSize / labelColor (a label that does not fit is skipped)
 *  6. inside a Table cell
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Table, ProgressBar, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 18 — ProgressBar',
  heading: '18 · ProgressBar',
  intro: '전체 대비 비율을 보여 주는 가로 막대입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. segments + h — 세 조각이 막대를 꽉 채운다 (total은 합계)',
  cap2: '2. total={100} — 조각 합 72, 나머지 28%는 빈 트랙',
  cap3: '3. w={160} / flex={1} — 글자 옆에서 너비 정하기',
  cap4: '4. radius={3} bg="primary/10" — 모서리와 트랙 색',
  cap5: '5. showLabels labelSize={8} — 좁은 조각의 라벨은 생략된다',
  cap6: '6. Table 셀 안 — cell 함수가 ProgressBar를 돌려준다',
  seg: { compute: '컴퓨트', storage: '스토리지', network: '네트워크', other: '기타' },
  kpiLabel: '예산 집행률',
  kpiValue: '64%',
  col: { team: '팀', done: '완료', progress: '진행률' },
  teams: ['플랫폼', '데이터', '모바일', '디자인'],
  exampleTitle: '18 · ProgressBar',
  exampleDescription: 'segments·h·total·w/flex·radius·bg·showLabels·labelSize·labelColor, 표 셀 안의 진행 막대',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 18 — ProgressBar',
  heading: '18 · ProgressBar',
  intro: 'A horizontal bar that shows parts of a whole. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. segments + h — three segments fill the bar (total is their sum)',
  cap2: '2. total={100} — segments add up to 72; the other 28% stays empty',
  cap3: '3. w={160} / flex={1} — sizing next to text',
  cap4: '4. radius={3} bg="primary/10" — corners and track color',
  cap5: '5. showLabels labelSize={8} — the label of a narrow segment is skipped',
  cap6: '6. Inside a Table cell — the cell function returns a ProgressBar',
  seg: { compute: 'Compute', storage: 'Storage', network: 'Network', other: 'Other' },
  kpiLabel: 'Budget used',
  kpiValue: '64%',
  col: { team: 'Team', done: 'Done', progress: 'Progress' },
  teams: ['Platform', 'Data', 'Mobile', 'Design'],
  exampleTitle: '18 · ProgressBar',
  exampleDescription: 'segments, h, total, w/flex, radius, bg, showLabels, labelSize, labelColor, and a progress bar inside a table cell',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// Fixed data so that both languages and every render look the same.
const TEAMS = [
  { done: 82, wip: 10 },
  { done: 45, wip: 30 },
  { done: 64, wip: 8 },
  { done: 20, wip: 55 },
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

function buildProgressBarGuide(lang: Lang) {
  const s = STR[lang];
  const rows = TEAMS.map((t, i) => ({ team: s.teams[i] as string, ...t }));
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <ProgressBar h={14} segments={[{ value: 55, color: 'primary' }, { value: 25, color: 'good' }, { value: 20, color: 'caution' }]} />
          </Card>
          <Card caption={s.cap2}>
            <ProgressBar h={14} total={100} segments={[{ value: 48, color: 'primary' }, { value: 24, color: 'good' }]} />
          </Card>
          <Card caption={s.cap3}>
            <Row gap={12} align="center">
              <Col gap={2}>
                <Text size={10} color="muted">{s.kpiLabel}</Text>
                <Text size={22} bold>{s.kpiValue}</Text>
              </Col>
              <ProgressBar h={10} w={160} total={100} segments={[{ value: 64, color: 'primary' }]} />
            </Row>
            <Row gap={12} align="center">
              <Text size={10} color="muted" w={60}>flex=1</Text>
              <ProgressBar h={10} flex={1} total={100} segments={[{ value: 64, color: 'primary' }]} />
            </Row>
          </Card>
          <Card caption={s.cap4}>
            <ProgressBar h={20} radius={3} bg="primary/10" total={100} segments={[{ value: 40, color: 'primary' }, { value: 25, color: 'primary/50' }]} />
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <ProgressBar
            h={22}
            total={100}
            showLabels
            labelSize={8}
            labelColor="inverse"
            segments={[
              { value: 48, color: 'primary', label: `${s.seg.compute} 48%` },
              { value: 22, color: 'good', label: `${s.seg.storage} 22%` },
              { value: 11, color: 'caution', label: `${s.seg.network} 11%` },
              { value: 3, color: 'danger', label: `${s.seg.other} 3%` },
            ]}
          />
        </Card>

        <Card caption={s.cap6}>
          <Table
            data={rows}
            columns={[
              { header: s.col.team, field: 'team', w: 'auto' },
              { header: s.col.done, field: 'done', align: 'right', w: 70, format: (v: number) => `${v}%` },
              { header: s.col.progress, w: '1fr', py: 8, cell: (r) => <ProgressBar h={10} total={100} segments={[{ value: r.done, color: 'good' }, { value: r.wip, color: 'caution' }]} /> },
            ]}
          />
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-18-progress-bar',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildProgressBarGuide(lang),
};

export default example;
