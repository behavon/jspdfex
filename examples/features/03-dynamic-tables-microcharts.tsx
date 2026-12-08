/**
 * 기능 예제 03 — 동적 표 · 마이크로 차트 (Phase 3 범위)
 *
 * 검증 항목
 *  - <Table> 2-Stage 동적 행 높이: 긴 셀(메모)이 줄바꿈되면 그 행만 높아진다
 *  - 트랙 'auto'(내용 폭) · 고정 px · '1fr' Water-filling. 두 표를 Row 안에서 flex로 병렬 배치
 *  - columns 배열과 <Column> JSX 자식 두 선언 방식이 같은 결과를 낸다
 *  - 셀 안의 순수 벡터 Sparkline(밴드 음영·끝점) · ProgressBar(세그먼트·라벨) — 이미지 0장
 *  - footer(합계) · zebra · colDivider · afterRender로 기하(rowOffsets)를 받아 4행마다 그룹 구분선을 직접 그린다
 */
import { Col, Row, Text, Table, Column, Sparkline, ProgressBar, Document, Page, t, type TableSliceGeometry, type PdfRenderContext } from 'behavon-jspdfex';
import type { jsPDF } from 'jspdf';
import type { FeatureExample, Lang, PaperVariant } from './types';

// ---------------------------------------------------------------------------
// 사용자에게 보이는 문자열 (언어별). 레이아웃은 공유하므로 길이를 비슷하게 유지한다
// ---------------------------------------------------------------------------
const KO = {
  docTitle: 'behavon-jspdfex 03 — dynamic tables & micro charts',
  heading: '03 · 동적 표 · 마이크로 차트',
  paperNote: '이미지 0장, 전부 벡터',
  teams: ['Platform', 'Payments', 'Growth', 'Data', 'Mobile', 'Infra', 'Security', 'Design', 'Support', 'Sales', 'Partner', 'Research'],
  regions: ['KR', 'JP', 'US-East', 'EU', 'APAC'],
  notes: ['분기 목표 상향 조정 · 신규 리전 온보딩으로 운영 비용 일시 증가, 다음 분기 정상화 예정', '정상', '파트너 채널 확대'],
  leftTitle: "columns 배열 · 'auto' 리전 · 1fr 팀 · 고정 폭 차트 셀",
  rightTitle: '<Column> JSX · 조건부 color/bg · 메모 줄바꿈(2-Stage)',
  col: { rank: '#', team: '팀', region: '리전', revenue: '매출', trend: '12주 추이', progress: '진행', growth: '성장률', note: '메모' },
  afterRenderCaption: (from: number, to: number, cols: number, page: number) => `afterRender · rows ${from}–${to} · ${cols} cols · p.${page}`,
  overallTitle: '전체 진행률 · ProgressBar showLabels',
  summary: { total: '총 매출', done: '완료', wip: '진행', rest: '잔여' },
  footnote: "표의 모든 셀은 Text/Sparkline/ProgressBar 노드다. 행 높이는 셀을 먼저 측정한 뒤 확정되고(2-Stage), 열 폭은 'auto' → 고정 → fr 순서로 배분된다.",
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex 03 — dynamic tables & micro charts',
  heading: '03 · Dynamic Tables · Micro Charts',
  paperNote: '0 images, all vector',
  teams: ['Platform', 'Payments', 'Growth', 'Data', 'Mobile', 'Infra', 'Security', 'Design', 'Support', 'Sales', 'Partner', 'Research'],
  regions: ['KR', 'JP', 'US-East', 'EU', 'APAC'],
  notes: ['Quarterly target raised · new-region onboarding lifts opex for now; normalizes next quarter', 'Normal', 'Partner channel expansion'],
  leftTitle: "columns array · 'auto' region · 1fr team · fixed-width chart cells",
  rightTitle: '<Column> JSX · conditional color/bg · note wrapping (2-Stage)',
  col: { rank: '#', team: 'Team', region: 'Region', revenue: 'Revenue', trend: '12-wk trend', progress: 'Progress', growth: 'Growth', note: 'Note' },
  afterRenderCaption: (from: number, to: number, cols: number, page: number) => `afterRender · rows ${from}–${to} · ${cols} cols · p.${page}`,
  overallTitle: 'Overall progress · ProgressBar showLabels',
  summary: { total: 'Total revenue', done: 'Done', wip: 'In progress', rest: 'Remaining' },
  footnote: "Every table cell is a Text/Sparkline/ProgressBar node. Row heights are fixed after the cells are measured (2-Stage), and column widths are distributed in the order 'auto' → fixed → fr.",
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface Kpi {
  rank: number;
  team: string;
  region: string;
  revenue: number;
  growth: number;
  trend: number[];
  done: number;
  wip: number;
  note: string;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function makeData(lang: Lang): Kpi[] {
  const s = STR[lang];
  const rnd = seeded(42);
  return s.teams.map((team, i) => {
    const trend = Array.from({ length: 12 }, () => 40 + Math.round(rnd() * 60));
    const done = Math.round(rnd() * 70);
    const wip = Math.min(100 - done, Math.round(rnd() * 30));
    return {
      rank: i + 1,
      team,
      region: s.regions[i % s.regions.length] as string,
      revenue: Math.round(120000 + rnd() * 900000),
      growth: Math.round((rnd() - 0.35) * 40 * 10) / 10,
      trend,
      done,
      wip,
      note: (i % 3 === 0 ? s.notes[0] : i % 3 === 1 ? s.notes[1] : s.notes[2]) as string,
    };
  });
}

const won = (n: number) => `₩${Math.round(n / 1000).toLocaleString('en-US')}K`;

/** afterRender: 4행마다 그룹 구분선 + 조각 하단 캡션 */
function groupSeparators(lang: Lang) {
  const s = STR[lang];
  return (doc: jsPDF, geom: TableSliceGeometry, ctx: PdfRenderContext) => {
    doc.setDrawColor('#2E5DCC');
    doc.setLineWidth(ctx.tx(1.2));
    const [from, to] = geom.rowRange;
    geom.rowOffsets.forEach((off, i) => {
      const row = from + i;
      if (i === 0 || row >= to || row % 4 !== 0) return;
      const y = geom.bounds.top + off;
      doc.line(ctx.tx(geom.bounds.left), ctx.tx(y), ctx.tx(geom.bounds.right), ctx.tx(y));
    });
    doc.setFontSize(ctx.coords.fontPt(9));
    doc.setTextColor('#999999');
    doc.text(s.afterRenderCaption(from + 1, to, geom.colOffsets.length - 1, geom.page), ctx.tx(geom.bounds.left), ctx.tx(geom.bounds.bottom + 12), { baseline: 'alphabetic' });
  };
}

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const data = makeData(lang);
  const total = data.reduce((acc, d) => acc + d.revenue, 0);
  const paperLabel = `${v.format.toUpperCase()} · ${v.unit} · ${v.orientation}`;

  return (
    <Document title={s.docTitle}>
      <Page p={40} gap={16}>
        <Row justify="between" align="baseline" borderBottom="2 solid primary" pb={10}>
          <Text size={28} bold>{s.heading}</Text>
          <Text size={12} color="muted">{paperLabel} · {s.paperNote}</Text>
        </Row>

        <Row gap={16} align="start">
          {/* 왼쪽: columns 배열 + 셀 안 Sparkline/ProgressBar */}
          <Col flex={3} gap={6}>
            <Text size={14} semibold>{s.leftTitle}</Text>
            <Table<Kpi>
              data={data}
              zebra
              rowDivider="0.5 solid border"
              colDivider="0.5 solid border"
              border="1 solid border"
              radius={6}
              minRowH={34}
              columns={[
                { header: s.col.rank, field: 'rank', w: 34, align: 'center', color: 'muted' },
                { header: s.col.team, field: 'team', w: '1fr', bold: true },
                { header: s.col.region, field: 'region', w: 'auto', color: 'muted' },
                { header: s.col.revenue, field: 'revenue', w: 92, align: 'right', format: (vv: number) => won(vv), footer: (rows) => won(rows.reduce((acc, r) => acc + r.revenue, 0)) },
                { header: s.col.trend, w: 130, py: 6, cell: (r) => <Sparkline data={r.trend} h={22} band={[55, 85]} fill="primary/10" /> },
                { header: s.col.progress, w: 120, py: 8, cell: (r) => <ProgressBar h={10} radius={5} total={100} segments={[{ value: r.done, color: 'good' }, { value: r.wip, color: 'caution' }]} /> },
              ]}
              afterRender={groupSeparators(lang)}
            />
          </Col>

          {/* 오른쪽: <Column> JSX, 조건부 색/배경, 긴 메모 줄바꿈 */}
          <Col flex={2} gap={6}>
            <Text size={14} semibold>{s.rightTitle}</Text>
            <Table<Kpi> data={data} zebra="#F8FAFF" headerBg="#1E293B" headerColor="inverse" minRowH={34} rowDivider="0.5 solid border">
              <Column<Kpi> header={s.col.team} field="team" w="auto" bold />
              <Column<Kpi>
                header={s.col.growth}
                field="growth"
                w={70}
                align="right"
                format={(g: number) => `${g > 0 ? '+' : ''}${g.toFixed(1)}%`}
                color={(g: number) => (g >= 0 ? 'good' : 'danger')}
                bg={(g: number) => (g < -5 ? 'danger/10' : undefined)}
                footer={(rows) => `${(rows.reduce((acc, r) => acc + r.growth, 0) / rows.length).toFixed(1)}%`}
              />
              <Column<Kpi> header={s.col.note} field="note" w="1fr" size={10} color="muted" maxLines={3} />
            </Table>
          </Col>
        </Row>

        <Col gap={8} bg="surface" radius={8} p={16}>
          <Row justify="between" align="baseline">
            <Text size={14} semibold>{s.overallTitle}</Text>
            <Text size={11} color="muted">{t`${s.summary.total} ${t.bold()(won(total))} · ${t.color('good')(s.summary.done)} / ${t.color('caution')(s.summary.wip)} / ${s.summary.rest}`}</Text>
          </Row>
          <ProgressBar
            h={18}
            radius={9}
            total={100}
            showLabels
            labelSize={9}
            segments={[
              { value: Math.round(data.reduce((acc, d) => acc + d.done, 0) / data.length), color: 'good', label: s.summary.done },
              { value: Math.round(data.reduce((acc, d) => acc + d.wip, 0) / data.length), color: 'caution', label: s.summary.wip },
            ]}
          />
          <Row gap={24}>
            {data.slice(0, 4).map((d) => (
              <Col flex={1} gap={4}>
                <Row justify="between">
                  <Text size={11} bold>{d.team}</Text>
                  <Text size={11} color={d.growth >= 0 ? 'good' : 'danger'}>{`${d.growth > 0 ? '+' : ''}${d.growth.toFixed(1)}%`}</Text>
                </Row>
                <Sparkline data={d.trend} h={36} stroke={d.growth >= 0 ? 'good' : 'danger'} fill={d.growth >= 0 ? 'good/12' : 'danger/12'} strokeWidth={1.5} />
              </Col>
            ))}
          </Row>
        </Col>

        <Text size={10} color="muted">
          {s.footnote}
        </Text>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: '03-dynamic-tables-microcharts',
  title: {
    en: '03 · Dynamic Tables · Micro Charts',
    ko: '03 · 동적 표 · 마이크로 차트',
  },
  description: {
    en: 'Table 2-Stage row heights, auto/1fr tracks, Column JSX, in-cell Sparkline/ProgressBar, footer, afterRender group separators',
    ko: 'Table 2-Stage 행 높이, auto/1fr 트랙, Column JSX, 셀 안 Sparkline/ProgressBar, footer, afterRender 그룹 구분선',
  },
  build,
};

export default example;
