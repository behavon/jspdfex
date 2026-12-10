/**
 * 종합 Showcase C — 메모리 스트레스 · Web Worker 벤치 (Phase 4)
 *
 *  - buildStressReport(): 표지 + Flow 본문 10페이지 규모 복합 리포트(문단·KPI 그리드 40장·벡터 Svg 차트 4개·360행 표·각주)
 *  - bench.ts runHeapBench(): 같은 문서를 N회(기본 50) 연속 생성하며 JS Heap을 샘플링해 톱니형 GC 수렴을 실측한다
 *    (브라우저 performance.memory / Node process.memoryUsage)
 *  - worker.ts: 모듈 Web Worker에서 예제를 빌드·렌더해 Uint8Array를 transferable로 돌려준다. 메인 스레드는 rAF로 프레임을 세어
 *    60fps 무중단을 검증한다 (플레이그라운드 "Worker 렌더" 버튼)
 */
import { Col, Row, Grid, Text, Section, Table, Svg, Sparkline, ProgressBar, Footnote, Document, Page, Flow, PageBreak, t, type PageStampInfo, type PdfNode } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from '../../features/types';
import { makeReportData, timeSeriesSvg, donutSvg } from '../saas-executive-report/index';

export { runHeapBench, readHeap, summarizeHeap } from './bench';
export type { HeapSample, HeapBenchOptions, HeapBenchResult, HeapSummary } from './bench';

/** PDF에 보이는 문자열 전부. 숫자·id·색상·props는 코드에 남긴다. 두 로케일은 같은 모양이다 */
const KO = {
  docTitle: (seed: number) => `Stress report #${seed}`,
  docAuthor: 'behavon-jspdfex bench',
  coverKicker: 'MEMORY STRESS · WORKER BENCH',
  coverTitle: (seed: number) => `복합 리포트 #${seed}`,
  coverSubtitle: '10페이지+ · 40 KPI 카드 · 4 벡터 차트 · 360행 표 · 각주',
  coverNote: 'renderPdf 50회 연속 생성 → JS Heap 톱니형 수렴 실측 · Web Worker 60fps 무중단',
  headerPrefix: 'Showcase C · 메모리 스트레스 리포트 — ',
  footerLeft: 'behavon-jspdfex · memory-stress-and-worker-bench',
  footerPage: (page: number, total: number) => `Page ${page} of ${total}`,
  para:
    '이 문서는 메모리 벤치용 복합 리포트다. 문단·카드·표·벡터 차트를 섞어 실제 경영 리포트와 비슷한 노드 수(수천 개)를 만든다. ' +
    '같은 트리를 50회 연속 렌더하면 jsPDF 인스턴스·레이아웃 캐시(WeakMap)·SVG 래스터 캐시가 매 회 해제되어 JS Heap이 톱니형으로 오르내리되 기울기 없이 수렴해야 한다. ' +
    '폰트 바이트는 fontManager에 남는 유일한 영속 캐시이며(8절 결정 3), disposeFontCache()로 명시 해제한다.',
  sec1: '1. 개요',
  footnote: 'DEVELOPMENT_PLAN.md 7.1 Showcase C — 10페이지 복합 리포트 50회 연속 생성 JS Heap 톱니형 GC 수렴 실측.',
  kpiNoteBefore: '아래 ',
  kpiNoteBold: '40개 KPI 카드',
  kpiNoteAfter: '는 각각 30점 Sparkline을 가진다. 카드 하나가 Col·Text·Sparkline 4개 노드이므로 이 섹션만 약 160개 노드다.',
  sec2Bookmark: '2. 벡터 차트',
  sec2Title: '2. 벡터 차트 ×4',
  donutCenter: '₩12.8억',
  donutCenterQ: 'Q4',
  resourceTitle: '리전별 리소스 사용률',
  sec3Section: '3. 테넌트 표',
  sec3Bookmark: '3. 테넌트 사용량 (360행)',
  sec3Title: '3. 테넌트 사용량 표 (360행)',
  sec3Caption: 'autoPageBreak — 조각마다 헤더 복제, 합계는 마지막 조각. 메모 열은 2-Stage 행 높이로 줄바꿈된다.',
  colId: '#',
  colTenant: '테넌트',
  colPlan: '플랜',
  colRegion: '리전',
  colRequests: '요청수',
  colErrors: '오류',
  colP95: 'p95',
  colCost: '비용',
  colNote: '메모',
  noteSurge: '사용량 급증 — 상위 플랜 전환 제안 대상, 영업팀 공유 완료',
  noteBilling: '결제 실패 2회 (카드 만료)',
  noteNormal: '정상',
  sec4Section: '4. 부록',
  sec4Bookmark: '4. 부록 — 문단',
  sec4Title: '4. 부록 — 긴 문단',
  exampleTitle: 'Showcase C · 메모리 스트레스 리포트 (10p) · Heap/Worker 벤치',
  exampleDescription:
    '10페이지 복합 리포트(40 KPI 카드 · 벡터 차트 4 · 360행 표 · 각주). 플레이그라운드의 "50회 Heap 벤치"는 이 문서를 연속 생성해 Heap 수렴을 그리고, "Worker 렌더"는 모듈 Worker에서 생성하며 메인 스레드 fps를 측정한다',
};

const EN: typeof KO = {
  docTitle: (seed: number) => `Stress report #${seed}`,
  docAuthor: 'behavon-jspdfex bench',
  coverKicker: 'MEMORY STRESS · WORKER BENCH',
  coverTitle: (seed: number) => `Composite report #${seed}`,
  coverSubtitle: '10+ pages · 40 KPI cards · 4 vector charts · 360-row table · footnotes',
  coverNote: '50 consecutive renderPdf runs → measured sawtooth JS Heap convergence · Web Worker at an uninterrupted 60fps',
  headerPrefix: 'Showcase C · Memory stress report — ',
  footerLeft: 'behavon-jspdfex · memory-stress-and-worker-bench',
  footerPage: (page: number, total: number) => `Page ${page} of ${total}`,
  para:
    'This document is a composite report built for the memory benchmark. It mixes paragraphs, cards, tables and vector charts to reach a node count (several thousand) comparable to a real executive report. ' +
    'When the same tree is rendered 50 times in a row, the jsPDF instance, the layout cache (WeakMap) and the SVG raster cache are released on every pass, so the JS Heap should rise and fall in a sawtooth pattern and converge with no upward slope. ' +
    'Font bytes are the only persistent cache left in fontManager (Section 8, decision 3) and are released explicitly with disposeFontCache().',
  sec1: '1. Overview',
  footnote: 'DEVELOPMENT_PLAN.md 7.1 Showcase C — 50 consecutive builds of a 10-page composite report, measuring sawtooth JS Heap GC convergence.',
  kpiNoteBefore: 'Each of the ',
  kpiNoteBold: '40 KPI cards',
  kpiNoteAfter: ' below carries a 30-point Sparkline. One card is four nodes (Col, Text, Text, Sparkline), so this section alone is roughly 160 nodes.',
  sec2Bookmark: '2. Vector charts',
  sec2Title: '2. Vector charts ×4',
  donutCenter: '₩1.28B',
  donutCenterQ: 'Q4',
  resourceTitle: 'Resource utilization by region',
  sec3Section: '3. Tenant table',
  sec3Bookmark: '3. Tenant usage (360 rows)',
  sec3Title: '3. Tenant usage table (360 rows)',
  sec3Caption: 'autoPageBreak — the header is repeated on every fragment and the total lands on the last one. The note column wraps using the 2-stage row height.',
  colId: '#',
  colTenant: 'Tenant',
  colPlan: 'Plan',
  colRegion: 'Region',
  colRequests: 'Requests',
  colErrors: 'Errors',
  colP95: 'p95',
  colCost: 'Cost',
  colNote: 'Note',
  noteSurge: 'Usage surge — candidate for an upgrade offer; already shared with the sales team',
  noteBilling: '2 failed payments (card expired)',
  noteNormal: 'Normal',
  sec4Section: '4. Appendix',
  sec4Bookmark: '4. Appendix — paragraphs',
  sec4Title: '4. Appendix — long paragraphs',
  exampleTitle: 'Showcase C · Memory stress report (10p) · Heap/Worker bench',
  exampleDescription:
    'A 10-page composite report (40 KPI cards · 4 vector charts · 360-row table · footnotes). The playground\'s "50-run Heap bench" builds this document repeatedly and plots Heap convergence, while "Worker render" builds it in a module Worker and measures main-thread fps',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };
type Strings = typeof KO;

interface Row120 {
  id: number;
  tenant: string;
  plan: string;
  region: string;
  requests: number;
  errors: number;
  p95: number;
  cost: number;
  note: string;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function makeRows(n: number, seed: number, S: Strings): Row120[] {
  const rnd = seeded(seed);
  const plans = ['Free', 'Team', 'Business', 'Enterprise'];
  const regions = ['ap-northeast-2', 'us-east-1', 'eu-central-1', 'ap-southeast-1'];
  return Array.from({ length: n }, (_, i) => ({
    id: 10000 + i,
    tenant: `tenant-${String(i + 1).padStart(3, '0')}`,
    plan: plans[Math.floor(rnd() * plans.length)] as string,
    region: regions[i % regions.length] as string,
    requests: Math.round(2000 + rnd() * 980000),
    errors: Math.round(rnd() * 400),
    p95: Math.round(60 + rnd() * 260),
    cost: Math.round(12000 + rnd() * 9_800_000),
    note: i % 9 === 0 ? S.noteSurge : i % 9 === 4 ? S.noteBilling : S.noteNormal,
  }));
}

function header(S: Strings) {
  return (info: PageStampInfo) => (
    <Col pb={10}>
      <Row justify="between" align="baseline" borderBottom="1 solid border" pb={5}>
        <Text size={10} color="muted">{S.headerPrefix}{info.sectionTitle ?? ''}</Text>
        <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
      </Row>
    </Col>
  );
}

function footer(S: Strings) {
  return (info: PageStampInfo) => (
    <Col pt={10}>
      <Row justify="between" align="baseline" borderTop="1 solid border" pt={5}>
        <Text size={9} color="muted">{S.footerLeft}</Text>
        <Text size={9} color="muted">{S.footerPage(info.page, info.totalPages)}</Text>
      </Row>
    </Col>
  );
}

/** 표지 Col 높이: Page는 자식에 남은 높이를 주지 않으므로 용지 비율로 계산한다 (designWidth 1200 기준) */
function coverHeight(variant: PaperVariant | undefined, pad: number): number {
  const aspect = (variant?.format ?? 'a4') === 'letter' ? 792 / 612 : 841.89 / 595.28;
  const ratio = (variant?.orientation ?? 'portrait') === 'landscape' ? 1 / aspect : aspect;
  return Math.floor(1200 * ratio) - pad * 2;
}

/** 10페이지 규모 복합 리포트. seed를 바꾸면 수치가 바뀌어 캐시 적중이 아닌 실제 재계산을 강제한다. */
export function buildStressReport(seed = 1, variant?: PaperVariant, lang: Lang = 'en'): PdfNode {
  const S = STR[lang];
  const data = makeReportData(seed, lang);
  const rows = makeRows(360, seed, S);
  const paperLabel = variant ? `${variant.format.toUpperCase()} · ${variant.unit} · ${variant.orientation}` : 'A4';
  const kpis = Array.from({ length: 40 }, (_, i) => ({
    title: `${data.services[i % data.services.length]} · ${data.regions[i % data.regions.length]}`,
    value: `${Math.round(80 + ((i * 37 + seed) % 180))} ms`,
    trend: data.traffic.latency.map((v, k) => v + ((i * 13 + k * 7) % 40) - 20),
    good: i % 5 !== 3,
  }));

  return (
    <Document title={S.docTitle(seed)} author={S.docAuthor}>
      <Page p={64} bg="#111827">
        <Col h={coverHeight(variant, 64)} justify="between">
          <Text size={12} color="#9CA3AF">{S.coverKicker} · {paperLabel}</Text>
          <Col gap={12}>
            <Text size={38} bold color="#FFFFFF">{S.coverTitle(seed)}</Text>
            <Text size={16} color="#D1D5DB">{S.coverSubtitle}</Text>
          </Col>
          <Text size={11} color="#6B7280">{S.coverNote}</Text>
        </Col>
      </Page>

      <Flow margin={44} gap={14} sectionTitle={S.sec1} header={header(S)} footer={footer(S)}>
        <Section bookmark={S.sec1} gap={10}>
          <Text size={20} bold breakPolicy="avoidBreakAfter">{S.sec1}</Text>
          <Text size={11} align="justify">{S.para}<Footnote>{S.footnote}</Footnote></Text>
          <Text size={11} align="justify">{t`${S.kpiNoteBefore}${t.bold()(S.kpiNoteBold)}${S.kpiNoteAfter}`}</Text>
          <Grid cols={4} gap={10}>
            {kpis.map((k) => (
              <Col gap={6} p={12} border="1 solid border" radius={8}>
                <Text size={9} color="muted" maxLines={1}>{k.title}</Text>
                <Text size={18} bold color={k.good ? 'text' : 'danger'}>{k.value}</Text>
                <Sparkline data={k.trend} h={26} stroke={k.good ? 'primary' : 'danger'} fill={k.good ? 'primary/10' : 'danger/10'} />
              </Col>
            ))}
          </Grid>
        </Section>

        <Section bookmark={S.sec2Bookmark} gap={10}>
          <Text size={20} bold breakPolicy="avoidBreakAfter">{S.sec2Title}</Text>
          <Row gap={14} align="start">
            <Col flex={3} p={10} border="1 solid border" radius={8}><Svg src={timeSeriesSvg(data.traffic, 720, 220, lang)} w={720} h={220} mode="vector" /></Col>
            <Col flex={1} p={10} border="1 solid border" radius={8} align="center"><Svg src={donutSvg(data.costBreakdown, 180, S.donutCenter, lang)} w={180} h={180} mode="vector" /></Col>
          </Row>
          <Row gap={14} align="start">
            <Col flex={1} p={10} border="1 solid border" radius={8} align="center"><Svg src={donutSvg([...data.costBreakdown].reverse(), 180, S.donutCenterQ, lang)} w={180} h={180} mode="vector" /></Col>
            <Col flex={3} p={10} border="1 solid border" radius={8}>
              <Svg src={timeSeriesSvg({ ...data.traffic, requests: data.traffic.latency.map((v) => v * 6), latency: data.traffic.requests.map((v) => v / 6) }, 720, 220, lang)} w={720} h={220} mode="vector" />
            </Col>
          </Row>
          <Col gap={6} p={12} bg="surface" radius={8}>
            <Text size={11} semibold>{S.resourceTitle}</Text>
            {data.resources.map((r) => (
              <Row gap={10} align="center">
                <Col w={110}><Text size={9}>{r.region}</Text></Col>
                <ProgressBar flex={1} h={10} radius={3} total={100} segments={[{ value: r.compute, color: 'primary' }, { value: r.storage, color: 'good' }, { value: r.network, color: 'caution' }]} />
              </Row>
            ))}
          </Col>
        </Section>

        <PageBreak sectionTitle={S.sec3Section} />
        <Section gap={8}>
          <Text size={20} bold breakPolicy="avoidBreakAfter" bookmark={S.sec3Bookmark}>{S.sec3Title}</Text>
          <Text size={10} color="muted">{S.sec3Caption}</Text>
        </Section>
        <Table<Row120>
          data={rows}
          autoPageBreak
          zebra
          minRowH={24}
          rowDivider="0.5 solid border"
          border="1 solid border"
          columns={[
            { header: S.colId, field: 'id', w: 54, size: 9, color: 'muted' },
            { header: S.colTenant, field: 'tenant', w: 'auto', size: 9, bold: true },
            { header: S.colPlan, field: 'plan', w: 'auto', size: 9 },
            { header: S.colRegion, field: 'region', w: 'auto', size: 9, color: 'muted' },
            { header: S.colRequests, field: 'requests', w: 76, size: 9, align: 'right', format: (v: number) => v.toLocaleString('en-US'), footer: (rs) => rs.reduce((s, r) => s + r.requests, 0).toLocaleString('en-US') },
            { header: S.colErrors, field: 'errors', w: 'auto', size: 9, align: 'right', color: (v: number) => (v > 300 ? 'danger' : 'text') },
            { header: S.colP95, field: 'p95', w: 44, size: 9, align: 'right', color: (v: number) => (v > 250 ? 'danger' : v > 180 ? 'caution' : 'text') },
            { header: S.colCost, field: 'cost', w: 90, size: 9, align: 'right', format: (v: number) => `₩${v.toLocaleString('ko-KR')}`, footer: (rs) => `₩${rs.reduce((s, r) => s + r.cost, 0).toLocaleString('ko-KR')}` },
            { header: S.colNote, field: 'note', w: '1fr', size: 9, color: 'muted', maxLines: 2 },
          ]}
        />

        <PageBreak sectionTitle={S.sec4Section} />
        <Section bookmark={S.sec4Bookmark} gap={10}>
          <Text size={20} bold breakPolicy="avoidBreakAfter">{S.sec4Title}</Text>
          {Array.from({ length: 18 }, (_, i) => (
            <Text size={11} align="justify">{`${i + 1}. ${S.para}`}</Text>
          ))}
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'showcase-c-memory-stress',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (v, lang) => buildStressReport(1, v, lang),
};

export default example;
