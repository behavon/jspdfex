/**
 * 종합 Showcase A — Acme Cloud 월간 인프라·재무 리포트 (Phase 4)
 *
 *  - 표지(<Page>) + 자동 분할 본문(<Flow>): header(sectionTitle · n/N) · footer · CONFIDENTIAL 워터마크 · 북마크 트리
 *  - 8열 메타 그리드(<Grid cols={8}>), KPI 요약 카드 4종(Sparkline 내장), 리전별 리소스 스택 바(ProgressBar 3세그먼트)
 *  - 시계열(라인+영역) · 도넛(비용 구성) 차트: 문자열로 생성한 SVG를 <Svg mode="vector">로 순수 벡터 변환 (이미지 0장, 텍스트 검색 가능)
 *  - 15열 응답속도 통계 표(<Table autoPageBreak>): 조건부 색(p95 임계), 합계 footer, 조각마다 헤더 복제
 *  - 웹 폰트: 플레이그라운드에서는 webFonts 'from-page'(index.html의 @font-face 자동 추출), Node 스모크에서는 로컬 TTF로 덮어쓴다
 *  - 같은 내용을 명령형 jsPDF로 쓰면 좌표 계산·줄바꿈·페이지 분할·헤더 복제 코드가 이 파일의 수 배가 된다 (계획서 7.1 "코드량 80% 감소")
 *  - 콘텐츠 문자열은 아래 STR 테이블(en 기본 · ko)에서만 가져온다. 레이아웃·크기는 두 언어가 공유한다
 */
import { Col, Row, Grid, Text, Section, Table, Svg, Sparkline, ProgressBar, Footnote, Document, Page, Flow, PageBreak, t, type PageStampInfo, type PdfNode, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, PaperVariant, Lang } from '../../features/types';

// ---------------------------------------------------------------------------
// 문자열 테이블 (사용자에게 보이는 모든 텍스트)
// ---------------------------------------------------------------------------

const KO = {
  docTitle: 'Acme Cloud 월간 인프라·재무 리포트 2026-11',
  docAuthor: 'Acme SRE Team',
  docSubject: 'Monthly SLA & FinOps Report',
  krw: (n: number) => `₩${(n / 1e8).toFixed(1)}억`,
  // 표지
  coverKicker: 'ACME CLOUD INFRASTRUCTURE',
  coverTitle: 'Monthly SLA & FinOps Report',
  coverSubtitle: (period: string) => `${period} 종합 운영 분석`,
  chipAvailability: (v: string) => `가용성 ${v}%`,
  chipP95: (v: string) => `p95 ${v}`,
  chipCost: (v: string) => `월 비용 ${v}`,
  coverFooter: 'Confidential — Prepared for Executive Board · 생성: behavon-jspdfex v1.0 (벡터 100% · 이미지 0장)',
  // 머리글·바닥글·워터마크
  headerTitle: 'Acme Cloud 월간 운영 리포트 — ',
  footerLeft: 'Confidential — Prepared for Executive Board · Acme SRE / FinOps',
  footerPage: (page: number, total: number) => `Page ${page} of ${total}`,
  watermark: 'CONFIDENTIAL',
  // 1. 경영 요약
  sec1Title: '1. 경영 요약',
  metaPeriod: '기간',
  metaRegions: '리전',
  metaRegionsValue: (n: number) => `${n} regions`,
  metaServices: '서비스',
  metaServicesValue: (n: number) => `${n} services`,
  metaSla: 'SLA 달성',
  metaAvgP95: '평균 p95',
  metaIncidents: '인시던트',
  metaIncidentsValue: (n: number, minutes: number) => `${n}건 / ${minutes}min`,
  metaCost: '월 비용',
  metaMoM: '전월 대비',
  kpiAvailability: '가용성 (SLA 99.95%)',
  kpiP95: 'p95 응답속도',
  kpiCost: '월 인프라 비용',
  kpiCustomers: '활성 고객 (Tenants)',
  breachCount: (n: number) => `${n}개`,
  summary: (requests: PdfChild, breaches: PdfChild) =>
    t`이번 달 ${requests} 건의 요청을 처리했고, 리전·서비스 40개 조합 중 ${breaches}가 p95 200 ms 임계를 넘겼다. 비용은 예약 인스턴스 전환으로 전월 대비 3.8% 감소했다.`,
  summaryFootnote: 'p95는 리전·서비스별 1분 집계의 95번째 백분위수를 월 단위로 평균한 값. SLA 계산식은 부록 A 참조.',
  // 2. 리소스
  sec2Bookmark: '2. 리소스 사용률',
  sec2Title: '2. 리전별 리소스 사용률',
  resourceCaption: 'Compute / Storage / Network (예약 용량 대비 %)',
  resourceLegend: 'C=compute · S=storage · N=network · idle=미사용',
  resourceIdle: (n: number) => `idle ${n}%`,
  // 3. 추이·비용 구성
  sec3Bookmark: '3. 트래픽 · 응답속도 추이',
  sec3Title: '3. 트래픽 · 응답속도 추이 · 비용 구성',
  chartTitle: '일별 요청 수 · p95 응답속도 (30일)',
  costTitle: '비용 구성',
  legendRequests: '— 요청 수 (천/분)',
  legendP95: '- - p95 응답 (ms)',
  donutSub: '월 총비용',
  costLabels: ['Compute', 'Storage', 'Network', 'Managed DB', 'Other'],
  // 4. 통계 표
  sec4PageTitle: '4. 응답속도 통계',
  sec4Bookmark: '4. 리전·서비스별 응답속도 통계 (15열)',
  sec4Title: '4. 리전·서비스별 응답속도 통계',
  sec4Note: (rows: number) => `${rows}행 × 15열. p95 160 ms 초과는 주의(노랑), 200 ms 초과는 위반(빨강). 표는 페이지 경계에서 자동 분할되며 조각마다 헤더가 복제된다.`,
  col: { region: '리전', service: '서비스', requests: '요청수', p50: 'p50', p75: 'p75', p90: 'p90', p95: 'p95', p99: 'p99', max: 'max', errorRate: '오류율', availability: '가용성', timeouts: 'T/O', retries: '재시도', throughput: 'RPS', status: '상태' },
  // 5. 인시던트
  sec5PageTitle: '5. 인시던트 · 비용 정산',
  sec5Bookmark: '5. 인시던트 요약',
  sec5Title: '5. 임계치 초과 인시던트',
  inc: { id: 'ID', date: '발생', region: '리전', service: '서비스', minutes: '지속(분)', impact: '영향' },
  incidentImpacts: ['검색 p95 +95ms, 오류율 0.8%', '정산 배치 지연, 고객 영향 없음', '엣지 캐시 미스율 일시 상승'],
  // 6. 비용 정산
  sec6Bookmark: '6. 비용 정산 요약',
  sec6Title: '6. 리전별 비용 정산 요약',
  shareOfTotal: (pct: number) => `${pct}% of total`,
  approvalTitle: '승인',
  approvalBody: '본 리포트의 수치는 2026-12-01 08:00 KST 기준 집계이며, 비용은 예약 인스턴스 선결제분을 월 단위로 안분한 값이다. 승인자는 아래 서명란에 서명한다.',
  approvalFootnote: '안분 기준: 12개월 균등. 환율은 월 평균 매매기준율(1 USD = 1,392 KRW) 적용.',
  signers: ['SRE Lead', 'FinOps Lead', 'CTO'],
  // 예제 메타
  exampleTitle: 'Showcase A · Acme Cloud 월간 인프라·재무 리포트',
  exampleDescription: '표지 + Flow 본문 · 8열 메타 Grid · KPI 카드(Sparkline) · 리소스 스택 바 · 시계열/도넛 벡터 Svg · 15열 응답속도 표 autoPageBreak · 북마크 · CONFIDENTIAL 워터마크. 웹 폰트는 from-page(플레이그라운드 @font-face 자동 추출)',
};

const EN: typeof KO = {
  docTitle: 'Acme Cloud Monthly Infrastructure & Finance Report 2026-11',
  docAuthor: 'Acme SRE Team',
  docSubject: 'Monthly SLA & FinOps Report',
  krw: (n: number) => `₩${(n / 1e9).toFixed(2)}B`,
  // 표지
  coverKicker: 'ACME CLOUD INFRASTRUCTURE',
  coverTitle: 'Monthly SLA & FinOps Report',
  coverSubtitle: (period: string) => `${period} Consolidated Operations Review`,
  chipAvailability: (v: string) => `Availability ${v}%`,
  chipP95: (v: string) => `p95 ${v}`,
  chipCost: (v: string) => `Monthly cost ${v}`,
  coverFooter: 'Confidential — Prepared for Executive Board · Generated by behavon-jspdfex v1.0 (100% vector · 0 images)',
  // 머리글·바닥글·워터마크
  headerTitle: 'Acme Cloud Monthly Operations Report — ',
  footerLeft: 'Confidential — Prepared for Executive Board · Acme SRE / FinOps',
  footerPage: (page: number, total: number) => `Page ${page} of ${total}`,
  watermark: 'CONFIDENTIAL',
  // 1. 경영 요약
  sec1Title: '1. Executive Summary',
  metaPeriod: 'Period',
  metaRegions: 'Regions',
  metaRegionsValue: (n: number) => `${n} regions`,
  metaServices: 'Services',
  metaServicesValue: (n: number) => `${n} services`,
  metaSla: 'SLA Attained',
  metaAvgP95: 'Avg p95',
  metaIncidents: 'Incidents',
  metaIncidentsValue: (n: number, minutes: number) => `${n} / ${minutes}min`,
  metaCost: 'Monthly Cost',
  metaMoM: 'vs. Prior Month',
  kpiAvailability: 'Availability (SLA 99.95%)',
  kpiP95: 'p95 Latency',
  kpiCost: 'Monthly Infra Cost',
  kpiCustomers: 'Active Customers (Tenants)',
  breachCount: (n: number) => `${n}`,
  summary: (requests: PdfChild, breaches: PdfChild) =>
    t`This month we served ${requests} requests; ${breaches} of the 40 region–service pairs exceeded the p95 200 ms threshold. Cost fell 3.8% month over month after moving to reserved instances.`,
  summaryFootnote: 'p95 is the 95th percentile of 1-minute aggregates per region and service, averaged over the month. See Appendix A for the SLA formula.',
  // 2. 리소스
  sec2Bookmark: '2. Resource Utilization',
  sec2Title: '2. Resource Utilization by Region',
  resourceCaption: 'Compute / Storage / Network (% of reserved capacity)',
  resourceLegend: 'C=compute · S=storage · N=network · idle=unused',
  resourceIdle: (n: number) => `idle ${n}%`,
  // 3. 추이·비용 구성
  sec3Bookmark: '3. Traffic · Latency Trend',
  sec3Title: '3. Traffic · Latency Trend · Cost Breakdown',
  chartTitle: 'Daily Requests · p95 Latency (30 days)',
  costTitle: 'Cost Breakdown',
  legendRequests: '— Requests (k/min)',
  legendP95: '- - p95 latency (ms)',
  donutSub: 'Monthly total',
  costLabels: ['Compute', 'Storage', 'Network', 'Managed DB', 'Other'],
  // 4. 통계 표
  sec4PageTitle: '4. Latency Statistics',
  sec4Bookmark: '4. Latency Statistics by Region · Service (15 cols)',
  sec4Title: '4. Latency Statistics by Region and Service',
  sec4Note: (rows: number) => `${rows} rows × 15 columns. p95 above 160 ms is flagged Watch (yellow), above 200 ms Breach (red). The table splits automatically at page boundaries and the header repeats on every fragment.`,
  col: { region: 'Region', service: 'Service', requests: 'Requests', p50: 'p50', p75: 'p75', p90: 'p90', p95: 'p95', p99: 'p99', max: 'max', errorRate: 'Err %', availability: 'Avail.', timeouts: 'T/O', retries: 'Retries', throughput: 'RPS', status: 'Status' },
  // 5. 인시던트
  sec5PageTitle: '5. Incidents · Cost Settlement',
  sec5Bookmark: '5. Incident Summary',
  sec5Title: '5. Threshold-Breach Incidents',
  inc: { id: 'ID', date: 'Started', region: 'Region', service: 'Service', minutes: 'Minutes', impact: 'Impact' },
  incidentImpacts: ['search p95 +95ms, error rate 0.8%', 'Billing batch delayed, no customer impact', 'Transient rise in edge cache miss rate'],
  // 6. 비용 정산
  sec6Bookmark: '6. Cost Settlement Summary',
  sec6Title: '6. Cost Settlement by Region',
  shareOfTotal: (pct: number) => `${pct}% of total`,
  approvalTitle: 'Approval',
  approvalBody: 'Figures in this report are aggregated as of 2026-12-01 08:00 KST; costs prorate prepaid reserved-instance charges on a monthly basis. Approvers sign in the fields below.',
  approvalFootnote: 'Proration basis: 12 equal monthly shares. FX: monthly average mid rate (1 USD = 1,392 KRW).',
  signers: ['SRE Lead', 'FinOps Lead', 'CTO'],
  // 예제 메타
  exampleTitle: 'Showcase A · Acme Cloud Monthly Infrastructure & Finance Report',
  exampleDescription: 'Cover + Flow body · 8-col meta Grid · KPI cards (Sparkline) · stacked resource bars · time-series/donut vector Svg · 15-col latency table with autoPageBreak · bookmarks · CONFIDENTIAL watermark. Web fonts via from-page (auto-extracted from the playground @font-face)',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// ---------------------------------------------------------------------------
// 데이터 (결정적 난수)
// ---------------------------------------------------------------------------

export interface RegionStat {
  region: string;
  service: string;
  requests: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  max: number;
  errorRate: number;
  availability: number;
  timeouts: number;
  retries: number;
  throughput: number;
  status: 'OK' | 'WATCH' | 'BREACH';
}

export interface ReportData {
  period: string;
  regions: string[];
  services: string[];
  kpi: { availability: number; p95: number; cost: number; customers: number; trends: Record<string, number[]> };
  resources: Array<{ region: string; compute: number; storage: number; network: number }>;
  traffic: { days: string[]; requests: number[]; latency: number[] };
  costBreakdown: Array<{ label: string; value: number; color: string }>;
  stats: RegionStat[];
  incidents: Array<{ id: string; date: string; region: string; service: string; minutes: number; impact: string }>;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function makeReportData(seed = 7, lang: Lang = 'en'): ReportData {
  const S = STR[lang];
  const rnd = seeded(seed);
  const regions = ['ap-northeast-2', 'ap-northeast-1', 'us-east-1', 'us-west-2', 'eu-central-1'];
  const services = ['api-gateway', 'auth', 'billing', 'search', 'notifier', 'storage', 'analytics', 'cdn-edge'];
  const days = Array.from({ length: 30 }, (_, i) => `11/${String(i + 1).padStart(2, '0')}`);
  const requests = days.map((_, i) => Math.round(820 + Math.sin(i / 4.5) * 160 + rnd() * 120 + (i > 20 ? 90 : 0)));
  const latency = days.map((_, i) => Math.round(118 + Math.cos(i / 3.2) * 18 + rnd() * 22 + (i === 17 ? 95 : 0)));
  const stats: RegionStat[] = [];
  for (const region of regions) {
    for (const service of services) {
      const p50 = Math.round(40 + rnd() * 70);
      const p75 = p50 + Math.round(10 + rnd() * 30);
      const p90 = p75 + Math.round(15 + rnd() * 40);
      const p95 = p90 + Math.round(10 + rnd() * 60);
      const p99 = p95 + Math.round(30 + rnd() * 140);
      const errorRate = Math.round(rnd() * 0.9 * 100) / 100;
      const availability = Math.round((99.9 + rnd() * 0.099) * 1000) / 1000;
      stats.push({
        region,
        service,
        requests: Math.round(1.2e6 + rnd() * 9e6),
        p50,
        p75,
        p90,
        p95,
        p99,
        max: p99 + Math.round(rnd() * 900),
        errorRate,
        availability,
        timeouts: Math.round(rnd() * 420),
        retries: Math.round(rnd() * 3200),
        throughput: Math.round(400 + rnd() * 2600),
        status: p95 > 200 ? 'BREACH' : p95 > 160 ? 'WATCH' : 'OK',
      });
    }
  }
  const costColors = ['#2E5DCC', '#10B981', '#F59E0B', '#8B5CF6', '#94A3B8'];
  const costValues = [46, 21, 14, 12, 7];
  return {
    period: '2026.11.01 ~ 2026.11.30',
    regions,
    services,
    kpi: {
      availability: 99.982,
      p95: 142,
      cost: 1_284_300_000,
      customers: 1_842,
      trends: {
        availability: days.map(() => 99.9 + rnd() * 0.1),
        p95: latency,
        cost: days.map((_, i) => 38 + i * 0.6 + rnd() * 6),
        customers: days.map((_, i) => 1700 + i * 4 + rnd() * 30),
      },
    },
    resources: regions.map((region) => {
      const compute = Math.round(30 + rnd() * 35);
      const storage = Math.round(10 + rnd() * 25);
      const network = Math.min(100 - compute - storage, Math.round(5 + rnd() * 20));
      return { region, compute, storage, network };
    }),
    traffic: { days, requests, latency },
    stats,
    costBreakdown: S.costLabels.map((label, i) => ({ label, value: costValues[i] as number, color: costColors[i] as string })),
    incidents: [
      { id: 'INC-2611', date: '11/18 02:14', region: 'us-east-1', service: 'search', minutes: 27, impact: S.incidentImpacts[0] as string },
      { id: 'INC-2614', date: '11/22 14:03', region: 'ap-northeast-2', service: 'billing', minutes: 11, impact: S.incidentImpacts[1] as string },
      { id: 'INC-2619', date: '11/27 09:41', region: 'eu-central-1', service: 'cdn-edge', minutes: 6, impact: S.incidentImpacts[2] as string },
    ],
  };
}

const fmtInt = (n: number) => n.toLocaleString('en-US');
const fmtMs = (n: number) => `${n} ms`;

// ---------------------------------------------------------------------------
// SVG 차트 생성 (문자열 → <Svg mode="vector">)
// ---------------------------------------------------------------------------

/** 라인 + 영역 시계열 차트. 좌축 요청수(천), 우축 p95(ms) */
export function timeSeriesSvg(data: ReportData['traffic'], w: number, h: number, lang: Lang = 'en'): string {
  const S = STR[lang];
  const pad = { l: 44, r: 44, t: 16, b: 28 };
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const n = data.days.length;
  const x = (i: number) => pad.l + (i / (n - 1)) * iw;
  const rMax = Math.ceil(Math.max(...data.requests) / 200) * 200;
  const lMax = Math.ceil(Math.max(...data.latency) / 50) * 50;
  const yR = (v: number) => pad.t + ih - (v / rMax) * ih;
  const yL = (v: number) => pad.t + ih - (v / lMax) * ih;
  const reqPts = data.requests.map((v, i) => `${x(i).toFixed(1)},${yR(v).toFixed(1)}`).join(' ');
  const latPts = data.latency.map((v, i) => `${x(i).toFixed(1)},${yL(v).toFixed(1)}`).join(' ');
  const area = `M${x(0).toFixed(1)},${(pad.t + ih).toFixed(1)} L${reqPts.split(' ').map((p) => p).join(' L')} L${x(n - 1).toFixed(1)},${(pad.t + ih).toFixed(1)} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = pad.t + ih - f * ih;
      return `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${w - pad.r}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>` +
        `<text x="${pad.l - 6}" y="${(y + 3.5).toFixed(1)}" font-size="9" text-anchor="end" fill="#64748B">${Math.round((rMax * f) / 1000 * 10) / 10}k</text>` +
        `<text x="${w - pad.r + 6}" y="${(y + 3.5).toFixed(1)}" font-size="9" fill="#64748B">${Math.round(lMax * f)}</text>`;
    })
    .join('');
  const xLabels = data.days
    .map((d, i) => (i % 5 === 0 || i === n - 1 ? `<text x="${x(i).toFixed(1)}" y="${h - 8}" font-size="9" text-anchor="middle" fill="#64748B">${d}</text>` : ''))
    .join('');
  const spike = data.latency.indexOf(Math.max(...data.latency));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
    grid +
    `<path d="${area}" fill="#2E5DCC" fill-opacity="0.08"/>` +
    `<polyline points="${reqPts}" fill="none" stroke="#2E5DCC" stroke-width="2" stroke-linejoin="round"/>` +
    `<polyline points="${latPts}" fill="none" stroke="#F59E0B" stroke-width="1.6" stroke-dasharray="4 3"/>` +
    `<circle cx="${x(spike).toFixed(1)}" cy="${yL(data.latency[spike] as number).toFixed(1)}" r="4" fill="#DC2626"/>` +
    `<text x="${(x(spike) + 8).toFixed(1)}" y="${(yL(data.latency[spike] as number) - 6).toFixed(1)}" font-size="9" fill="#DC2626">INC-2611 · ${data.latency[spike]} ms</text>` +
    xLabels +
    `<text x="${pad.l}" y="11" font-size="9" fill="#2E5DCC">${S.legendRequests}</text>` +
    `<text x="${pad.l + 110}" y="11" font-size="9" fill="#F59E0B">${S.legendP95}</text>` +
    `</svg>`
  );
}

/** 도넛 차트: 호(A) 패스 + 중앙 라벨 + 범례 */
export function donutSvg(parts: ReportData['costBreakdown'], size: number, centerLabel: string, lang: Lang = 'en'): string {
  const S = STR[lang];
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 6;
  const ri = r * 0.62;
  const total = parts.reduce((s, p) => s + p.value, 0);
  let a0 = -Math.PI / 2;
  const segs = parts
    .map((p) => {
      const a1 = a0 + (p.value / total) * Math.PI * 2 - 0.02;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const pt = (ang: number, rad: number) => `${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`;
      const d = `M${pt(a0, r)} A${r},${r} 0 ${large} 1 ${pt(a1, r)} L${pt(a1, ri)} A${ri},${ri} 0 ${large} 0 ${pt(a0, ri)} Z`;
      a0 = a1 + 0.02;
      return `<path d="${d}" fill="${p.color}"/>`;
    })
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">` +
    segs +
    `<text x="${cx}" y="${cy - 4}" font-size="18" font-weight="bold" text-anchor="middle" fill="#0F172A">${centerLabel}</text>` +
    `<text x="${cx}" y="${cy + 14}" font-size="9" text-anchor="middle" fill="#64748B">${S.donutSub}</text>` +
    `</svg>`
  );
}

// ---------------------------------------------------------------------------
// 컴포넌트
// ---------------------------------------------------------------------------

function MetaCell({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Col gap={3} p={10} bg="surface" radius={6}>
      <Text size={9} color="muted">{label}</Text>
      <Text size={12} semibold color={accent ? 'primary' : 'text'}>{value}</Text>
    </Col>
  );
}

function KpiCard({ title, value, delta, good, trend, min, max }: { title: string; value: string; delta: string; good: boolean; trend: number[]; min?: number; max?: number }) {
  return (
    <Col flex={1} gap={8} p={16} border="1 solid border" radius={10} bg="#FFFFFF">
      <Row justify="between" align="baseline">
        <Text size={11} color="muted">{title}</Text>
        <Text size={10} semibold color={good ? 'good' : 'danger'}>{delta}</Text>
      </Row>
      <Text size={26} bold>{value}</Text>
      <Sparkline data={trend} h={34} min={min} max={max} stroke={good ? 'primary' : 'danger'} fill={good ? 'primary/10' : 'danger/10'} strokeWidth={1.4} />
    </Col>
  );
}

function ResourceBar({ r, lang }: { r: ReportData['resources'][number]; lang: Lang }) {
  const S = STR[lang];
  const idle = Math.max(0, 100 - r.compute - r.storage - r.network);
  return (
    <Row gap={12} align="center">
      <Col w={120}><Text size={10} semibold>{r.region}</Text></Col>
      <ProgressBar
        flex={1}
        h={16}
        radius={4}
        total={100}
        showLabels
        labelSize={8}
        segments={[
          { value: r.compute, color: 'primary', label: `C ${r.compute}%` },
          { value: r.storage, color: 'good', label: `S ${r.storage}%` },
          { value: r.network, color: 'caution', label: `N ${r.network}%` },
        ]}
      />
      <Col w={54}><Text size={10} color="muted" align="right">{S.resourceIdle(idle)}</Text></Col>
    </Row>
  );
}

function header(lang: Lang) {
  const S = STR[lang];
  return (info: PageStampInfo) => (
    <Col pb={12}>
      <Row justify="between" align="baseline" borderBottom="1 solid border" pb={6}>
        <Text size={10} color="muted">{S.headerTitle}{info.sectionTitle ?? ''}</Text>
        <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
      </Row>
    </Col>
  );
}

function footer(lang: Lang) {
  const S = STR[lang];
  return (info: PageStampInfo) => (
    <Col pt={12}>
      <Row justify="between" align="baseline" borderTop="1 solid border" pt={6}>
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

const statusColor = (s: RegionStat['status']) => (s === 'OK' ? 'good' : s === 'WATCH' ? 'caution' : 'danger');

// ---------------------------------------------------------------------------
// 문서
// ---------------------------------------------------------------------------

export function buildExecutiveReport(data: ReportData, variant?: PaperVariant, lang: Lang = 'en'): PdfNode {
  const S = STR[lang];
  const fmtKrw = S.krw;
  const totalReq = data.stats.reduce((s, r) => s + r.requests, 0);
  const avgP95 = Math.round(data.stats.reduce((s, r) => s + r.p95, 0) / data.stats.length);
  const breaches = data.stats.filter((r) => r.status === 'BREACH').length;
  const paperLabel = variant ? `${variant.format.toUpperCase()} · ${variant.unit} · ${variant.orientation}` : 'A4';

  return (
    <Document title={S.docTitle} author={S.docAuthor} subject={S.docSubject}>
      {/* 표지 */}
      <Page p={72} bg="#0F172A">
        <Col h={coverHeight(variant, 72)} justify="between">
          <Text size={13} color="#94A3B8">{S.coverKicker} · {paperLabel}</Text>
          <Col gap={14}>
            <Text size={42} bold color="#FFFFFF">{S.coverTitle}</Text>
            <Text size={18} color="#CBD5E1">{S.coverSubtitle(data.period)}</Text>
            <Row gap={10} pt={10}>
              {[S.chipAvailability(data.kpi.availability.toFixed(3)), S.chipP95(fmtMs(data.kpi.p95)), S.chipCost(fmtKrw(data.kpi.cost))].map((s) => (
                <Col px={12} py={6} radius={999} border="1 solid #334155"><Text size={11} color="#E2E8F0">{s}</Text></Col>
              ))}
            </Row>
          </Col>
          <Text size={12} color="#64748B">{S.coverFooter}</Text>
        </Col>
      </Page>

      <Flow margin={48} gap={18} sectionTitle={S.sec1Title} header={header(lang)} footer={footer(lang)} watermark={<Text size={96} bold color="primary/5">{S.watermark}</Text>}>
        <Section bookmark={S.sec1Title} gap={14}>
          <Text size={22} bold breakPolicy="avoidBreakAfter">{S.sec1Title}</Text>
          {/* 8열 메타 그리드 */}
          <Grid cols={8} gap={8}>
            <MetaCell label={S.metaPeriod} value={data.period.replace(' ~ ', '~').slice(5)} />
            <MetaCell label={S.metaRegions} value={S.metaRegionsValue(data.regions.length)} />
            <MetaCell label={S.metaServices} value={S.metaServicesValue(data.services.length)} />
            <MetaCell label={S.metaSla} value={`${data.kpi.availability.toFixed(3)}%`} accent />
            <MetaCell label={S.metaAvgP95} value={fmtMs(avgP95)} />
            <MetaCell label={S.metaIncidents} value={S.metaIncidentsValue(data.incidents.length, data.incidents.reduce((s, i) => s + i.minutes, 0))} />
            <MetaCell label={S.metaCost} value={fmtKrw(data.kpi.cost)} />
            <MetaCell label={S.metaMoM} value="-3.8%" accent />
          </Grid>
          {/* KPI 카드 */}
          <Row gap={12} align="stretch">
            <KpiCard title={S.kpiAvailability} value={`${data.kpi.availability.toFixed(3)}%`} delta="+0.012pt" good trend={data.kpi.trends['availability'] as number[]} min={99.85} max={100} />
            <KpiCard title={S.kpiP95} value={fmtMs(data.kpi.p95)} delta="-9 ms" good trend={data.kpi.trends['p95'] as number[]} />
            <KpiCard title={S.kpiCost} value={fmtKrw(data.kpi.cost)} delta="-3.8%" good trend={data.kpi.trends['cost'] as number[]} />
            <KpiCard title={S.kpiCustomers} value={fmtInt(data.kpi.customers)} delta="+4.1%" good trend={data.kpi.trends['customers'] as number[]} />
          </Row>
          <Text size={11} color="muted" align="justify">
            {S.summary(t.bold()(`${fmtInt(Math.round(totalReq / 1e6))}M`), t.color('danger')(S.breachCount(breaches)))}
            <Footnote>{S.summaryFootnote}</Footnote>
          </Text>
        </Section>

        <Section bookmark={S.sec2Bookmark} gap={10}>
          <Text size={18} bold breakPolicy="avoidBreakAfter">{S.sec2Title}</Text>
          <Col gap={8} p={16} border="1 solid border" radius={10}>
            <Row justify="between" align="baseline">
              <Text size={11} semibold>{S.resourceCaption}</Text>
              <Text size={9} color="muted">{S.resourceLegend}</Text>
            </Row>
            {data.resources.map((r) => <ResourceBar r={r} lang={lang} />)}
          </Col>
        </Section>

        <Section bookmark={S.sec3Bookmark} gap={10}>
          <Text size={18} bold breakPolicy="avoidBreakAfter">{S.sec3Title}</Text>
          <Row gap={16} align="start">
            <Col flex={3} gap={6} p={12} border="1 solid border" radius={10}>
              <Text size={11} semibold>{S.chartTitle}</Text>
              <Svg src={timeSeriesSvg(data.traffic, 760, 250, lang)} w={760} h={250} mode="vector" />
            </Col>
            <Col flex={1} gap={6} p={12} border="1 solid border" radius={10} align="center">
              <Text size={11} semibold>{S.costTitle}</Text>
              <Svg src={donutSvg(data.costBreakdown, 200, fmtKrw(data.kpi.cost), lang)} w={200} h={200} mode="vector" />
              <Col gap={3}>
                {data.costBreakdown.map((c) => (
                  <Row justify="between" align="center">
                    <Row gap={6} align="center">
                      <Col w={8} h={8} bg={c.color} radius={2} />
                      <Text size={9}>{c.label}</Text>
                    </Row>
                    <Text size={9} color="muted">{`${c.value}%`}</Text>
                  </Row>
                ))}
              </Col>
            </Col>
          </Row>
        </Section>

        <PageBreak sectionTitle={S.sec4PageTitle} />

        <Section bookmark={S.sec4Bookmark} gap={10}>
          <Text size={18} bold breakPolicy="avoidBreakAfter">{S.sec4Title}</Text>
          <Text size={10} color="muted">{S.sec4Note(data.stats.length)}</Text>
        </Section>
        <Table<RegionStat>
          data={data.stats}
          autoPageBreak
          zebra
          minRowH={22}
          headerBg="#1E293B"
          headerColor="inverse"
          headerSize={8}
          rowDivider="0.5 solid border"
          border="1 solid border"
          columns={[
            { header: S.col.region, field: 'region', w: 'auto', size: 8, bold: true },
            { header: S.col.service, field: 'service', w: 'auto', size: 8 },
            { header: S.col.requests, field: 'requests', w: '1fr', size: 8, align: 'right', format: (v: number) => fmtInt(v), footer: (rows) => fmtInt(rows.reduce((s, r) => s + r.requests, 0)) },
            { header: S.col.p50, field: 'p50', w: 40, size: 8, align: 'right' },
            { header: S.col.p75, field: 'p75', w: 40, size: 8, align: 'right' },
            { header: S.col.p90, field: 'p90', w: 40, size: 8, align: 'right' },
            { header: S.col.p95, field: 'p95', w: 44, size: 8, align: 'right', bold: true, color: (v: number) => (v > 200 ? 'danger' : v > 160 ? 'caution' : 'text'), footer: (rows) => `${Math.round(rows.reduce((s, r) => s + r.p95, 0) / rows.length)}` },
            { header: S.col.p99, field: 'p99', w: 44, size: 8, align: 'right' },
            { header: S.col.max, field: 'max', w: 48, size: 8, align: 'right', color: 'muted' },
            { header: S.col.errorRate, field: 'errorRate', w: 48, size: 8, align: 'right', format: (v: number) => `${v.toFixed(2)}%`, color: (v: number) => (v > 0.5 ? 'danger' : 'text') },
            { header: S.col.availability, field: 'availability', w: 56, size: 8, align: 'right', format: (v: number) => `${v.toFixed(3)}%` },
            { header: S.col.timeouts, field: 'timeouts', w: 40, size: 8, align: 'right' },
            { header: S.col.retries, field: 'retries', w: 48, size: 8, align: 'right', format: (v: number) => fmtInt(v) },
            { header: S.col.throughput, field: 'throughput', w: 44, size: 8, align: 'right', format: (v: number) => fmtInt(v) },
            { header: S.col.status, field: 'status', w: 54, size: 8, align: 'center', bold: true, color: (v: RegionStat['status']) => statusColor(v), bg: (v: RegionStat['status']) => (v === 'OK' ? undefined : `${statusColor(v)}/12`) },
          ]}
        />

        <PageBreak sectionTitle={S.sec5PageTitle} />

        <Section bookmark={S.sec5Bookmark} gap={10}>
          <Text size={18} bold breakPolicy="avoidBreakAfter">{S.sec5Title}</Text>
          <Table
            data={data.incidents}
            minRowH={26}
            rowDivider="0.5 solid border"
            columns={[
              { header: S.inc.id, field: 'id', w: 76, bold: true, size: 10 },
              { header: S.inc.date, field: 'date', w: 90, size: 10, color: 'muted' },
              { header: S.inc.region, field: 'region', w: 'auto', size: 10 },
              { header: S.inc.service, field: 'service', w: 'auto', size: 10 },
              { header: S.inc.minutes, field: 'minutes', w: 'auto', size: 10, align: 'right', color: (v: number) => (v > 20 ? 'danger' : 'text') },
              { header: S.inc.impact, field: 'impact', w: '1fr', size: 10 },
            ]}
          />
        </Section>

        <Section bookmark={S.sec6Bookmark} gap={10}>
          <Text size={18} bold breakPolicy="avoidBreakAfter">{S.sec6Title}</Text>
          <Grid cols={5} gap={10}>
            {data.regions.map((region, i) => {
              const share = [0.34, 0.18, 0.22, 0.14, 0.12][i] as number;
              return (
                <Col gap={6} p={12} border="1 solid border" radius={8}>
                  <Text size={10} semibold>{region}</Text>
                  <Text size={16} bold>{fmtKrw(data.kpi.cost * share)}</Text>
                  <ProgressBar h={6} radius={3} total={1} segments={[{ value: share, color: 'primary' }]} />
                  <Text size={9} color="muted">{S.shareOfTotal(Math.round(share * 100))}</Text>
                </Col>
              );
            })}
          </Grid>
          <Col gap={6} p={14} bg="surface" radius={8}>
            <Text size={11} semibold>{S.approvalTitle}</Text>
            <Text size={10} color="muted" align="justify">
              {S.approvalBody}
              <Footnote>{S.approvalFootnote}</Footnote>
            </Text>
            <Row gap={24} pt={8}>
              {S.signers.map((role) => (
                <Col flex={1} gap={18}>
                  <Text size={9} color="muted">{role}</Text>
                  <Col borderBottom="1 solid #94A3B8" />
                </Col>
              ))}
            </Row>
          </Col>
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'showcase-a-saas-executive-report',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (v, lang) => buildExecutiveReport(makeReportData(undefined, lang), v, lang),
  config: { webFonts: 'from-page' },
};

export default example;
