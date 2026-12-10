/**
 * Sample 03 — 연구 브리프 (A4, 표지 + 판권 + 감사의 글 + 본문 다수 쪽)
 *
 * 쪽 구성: 두 기관 로고가 양 끝에 놓인 표지, 오른쪽 정렬 제목/부제, 표지 하단을 가득 채우는 아트워크(작은 크레딧), 판권 쪽, 주황 대제목,
 * 주요 결과 쪽(큰 숫자 + 차트), 권역별 표, 조사 설계·약점, 각주. 기관·주제·문장·수치·아트워크는 전부 새로 만들었다 (가상의 "호수 관측 브리프").
 *  - 표지 아트워크는 makePng() 값 잡음으로 그린 추상 수채 느낌 이미지 (원본 그림 미사용)
 *  - 차트는 barChartSvg/lineChartSvg/stackedBarSvg (벡터), 본문은 <Flow>에 Section 북마크
 *  - 표지는 고정 <Page>라 designHeight(variant)로 아트워크 높이를 계산한다
 *  - 사용자에게 보이는 문자열은 전부 STR[lang]에서 꺼낸다 (영문 기본, 한글 보조)
 */
import { Col, Row, Grid, Text, Svg, Image, Table, Footnote, Document, Page, Flow, Section } from 'behavon-jspdfex';
import type { FeatureExample, PaperVariant, Lang } from '../features/types';
import { Bullets, barChartSvg, lineChartSvg, stackedBarSvg, logoSvg, makePng, mix, valueNoise, prose, designHeight, CSS_PX, type Rgb } from './shared';

const ORANGE = '#E8590C';
const NAVY = '#1F2A44';
const LOGO_A = logoSvg('HC', NAVY);
const LOGO_B = logoSvg('UD', ORANGE);

// ---------------------------------------------------------------------------
// 문자열 표 — 두 언어가 같은 모양을 가진다
// ---------------------------------------------------------------------------

const KO = {
  docTitle: '호수 관측 브리프 2025 — 36개 호수의 질소 농도와 녹조 경보',
  docAuthor: '하연 호수과학센터 · 샘물데이터랩',
  runTitle: '호수 관측 브리프 2025',
  cover: {
    orgA: '하연 호수과학센터',
    orgASub: 'Hayeon Centre for Lake Science',
    orgB: '샘물데이터랩',
    orgBSub: 'Upwell Data Lab',
    title: '호수 관측 브리프 2025',
    subtitle: '질소·녹조·호안 완충 식생대를 다룬\n36개 호수 격년 조사, 2015–2025',
    artCredit: '표지 그림: examples/samples/shared.tsx의 makePng()가 값 잡음으로 그린 절차적 번짐 무늬',
    brand: 'HCLS Research',
  },
  imprint: {
    copyright: '© 2026 하연 호수과학센터·샘물데이터랩. 2026년 4월 펴냄.',
    contact: '문의: 하연 호수과학센터 호수관측사업단 · lakewatch@hcls.example',
    citeLabel: '인용 표기:',
    citation: '하연 호수과학센터·샘물데이터랩 (2026). 『호수 관측 브리프 2025: 36개 담수호의 질소, 녹조, 호안 완충 식생대, 격년 조사 2015–2025』. HCLS 호수 관측 총서 제7호.',
    license1: '이 브리프의 모든 수치는 공개 호수 대장에서 나왔으며, 누구나 사업 누리집에서 이 대장을 스프레드시트로 내려받을 수 있습니다. 대장에는 시료마다 채수일, 수심, 실험실 분석 묶음, 채수한 자원봉사 모임이 적혀 있습니다.',
    license2: '인쇄 뒤에 오류를 찾으면 온라인본을 고치고 그 판의 마지막 쪽에 바뀐 내용을 적으며, 예전 판도 계속 내려받을 수 있게 둡니다. 그래야 앞서 인용한 사람이 자신이 인용한 글을 다시 찾을 수 있습니다.',
    disclaimerTitle: '호수 코드에 관하여',
    disclaimer1: '높은 수치가 지역 관광에 해가 될까 걱정한 자원봉사 모임의 요청에 따라, 이 브리프는 실제 호수 이름 대신 호수 코드를 씁니다. 코드는 조사 때마다 같으므로 이름을 밝히지 않고도 한 호수를 여러 해 동안 따라갈 수 있습니다. 다섯 권역은 이 조사를 위해 묶은 통계 구역입니다. 질소 값은 채수한 날 표층수의 상태만 나타내며, 그 물을 마셔도 되는지와는 관계가 없습니다.',
    disclaimer2: '수치는 반올림해 합계가 딱 맞지 않을 수 있습니다.',
    feedback: '정정 요청과 질문은 아래로 보내 주십시오.',
    feedbackLines: ['하연 호수과학센터 호수관측사업단 (204호)', '하연시 호반구 갈대둑길 00', 'lakewatch@hcls.example'],
  },
  /** 권역 이름 (표·소제목·본문) */
  regions: ['북부 구릉', '서부 범람원', '중부 분지', '남동 해안', '도서 지역'],
  /** 차트 축 라벨용 짧은 권역 이름 */
  regionsShort: ['북부', '서부', '중부', '남동', '도서'],
  ack: {
    heading: '참여와 감사',
    intro: '호수 관측 사업은 2015년 갈대둑 마을 주민 열두 명이 여름마다 같은 호숫가에서 물을 떠 보자고 모인 데서 시작했습니다. 지금은 하연 호수과학센터가 분석을, 샘물데이터랩이 주민 채수 네트워크 운영을 맡고 있으며, 이 브리프는 두 곳의 사람들이 함께 썼습니다.',
    credits: [
      { title: '사업 총괄 및 편집:', names: ['윤태오 (하연 호수과학센터)', '하서진 (샘물데이터랩)', '류다혜 (하연 호수과학센터)'] },
      { title: '본문 및 통계:', names: ['전시우 (하연 호수과학센터)'] },
      { title: '현장 및 실험실 자료:', names: ['구현아 (하연 호수과학센터)', '표준서 (하연 호수과학센터)', '안유나 (샘물데이터랩)'] },
      { title: '조판, 차트, 표지 그림:', names: ['남규리 (샘물데이터랩)', '도하율 (하연 호수과학센터)'] },
      { title: '자원봉사자 연락:', names: ['탁은비 (샘물데이터랩)', '옥다인 (샘물데이터랩)', '마준 (하연 호수과학센터)'] },
      { title: '재무 및 물류:', names: ['차예슬 (하연 호수과학센터)'] },
    ],
    contribTitle: '자료 협력:',
    contrib: '2025년 조사의 시료는 36개 호수 주변 마을의 자원봉사자 640명이 채수일마다 오전 9시 전에 걷거나 노를 젓거나 자전거로 지점에 나가 떴습니다. 분석은 센터 실험실과, 장비 사용 시간을 무상으로 내준 대학 교육용 실험실 두 곳이 나누어 맡았습니다.',
    reviewTitle: '외부 검토:',
    review: '조사에 참여하지 않은 수문학자 두 명과 보건 간호사 한 명이 초안 전체를 읽고 알아보기 힘든 도표 몇 개를 짚어 주었습니다. 그 메모 덕분에 브리프가 한결 나아졌습니다.',
    funding: '인쇄비와 자원봉사자 교통비는 가상의 "호숫가 공유재 신탁"이 보조금으로 댔습니다.',
  },
  key: {
    heading: '한눈에 보기',
    kpis: [
      { value: '2.9 mg/L', label: '2025년 조사에서 36개 호수 여름철 표층수의 평균 총질소 농도' },
      { value: '22일', label: '2025년 호수당 평균 녹조 경보 일수. 서부·도서 지역은 25일 초과' },
      { value: '−0.6 mg/L', label: '유역 모임이 호안 완충 식생대를 심은 호수의 질소 감소 추정치' },
    ],
    para: '2025년 36개 호수의 여름철 평균 질소 농도는 2.9 mg/L로, 첫 조사인 2015년의 2.8 mg/L보다 조금 높았을 뿐입니다. 하지만 이 평평한 전국 수치 아래에서 권역들은 서로 다른 길을 갔습니다. 북부 구릉 호수는 조사 때마다 나아졌고 서부 범람원·남동 해안·도서 지역은 반대로 움직였습니다. 질소가 높은 호수일수록 경보 일수도 많았습니다.',
    footnote: '총질소는 6월 1일–8월 31일 고정 지점의 수면 아래 0.5 m에서 뜬 시료로 측정했다. 호수 값은 그 호수 시료의 중앙값, 권역 값은 권역 내 호수 값의 평균이다. 호수별 시료 수는 부록 A.',
    fig1: '그림 1. 권역별 평균 총질소 (mg/L, 2025)',
    fig2: '그림 2. 조사 차수별 질소 (mg/L)',
  },
  s1: {
    heading: '1. 호수 질소가 중요한 까닭',
    p1: '농경지, 잔디밭, 새는 정화조에서 씻겨 나온 질소는 늦여름 맑던 호수를 초록빛으로 바꾸는 조류의 먹이가 됩니다. 녹조 일부는 수영객·반려동물·가축을 앓게 하는 독소를 내고, 하류 정수장은 물 처리에 돈을 더 씁니다. 녹조는 몇 주 늦게 질소를 따라오므로 여름철 질소는 쓸 만한 조기 경보입니다.',
    h11: '1.1 우리가 던진 질문',
    questions: ['36개 호수의 여름철 질소는 여섯 차례 조사 동안 올랐는가 내렸는가, 그 답은 권역마다 다른가?', '질소가 높은 호수는 여름마다 녹조 경보 속에 보내는 날도 더 많은가?', '완충 식생대·갈대 습지·정화조 수리·피복 작물을 들인 유역에서 질소가 줄었음을 잴 수 있는가?'],
  },
  s2: {
    heading: '2. 권역별 현황',
    intro: '표 1은 권역마다 호수 수, 평균 질소, 경보 일수, 완충 식생으로 덮인 호안 비율과 여섯 차례 추이를 정리합니다. 도서 지역은 완충 호안이 가장 적고 질소가 가장 높으며, 북부 구릉은 그 반대입니다.',
    th: { region: '권역', lakes: '호수 수', delta: '질소 (mg/L)', alertDays: '경보 (일)', bufferPct: '완충 호안 (%)', trend: '추이 2015–25' },
    caption: '표 1. 권역별 요약, 2025년 조사. 질소는 호수별 6–8월 중앙값의 권역 평균. 출처: 샘물데이터랩 주민 채수, HCLS 실험실 분석.',
    regionPara: (region: string, lakes: number, delta: string, alertDays: number) => `${region}의 호수 ${lakes}곳은 2025년 조사에서 평균 ${delta} mg/L의 질소를 기록했고, 호수마다 평균 ${alertDays}일 녹조 경보가 내려졌다. `,
  },
  s3: {
    heading: '3. 유역 모임이 시도한 조치',
    intro: '2017년 이후 36개 호수 가운데 13곳의 유역 모임이 호안 완충대, 유입부 갈대 습지, 정화조 수리, 겨울 피복 작물 중 하나 이상에 돈을 댔습니다. 그림 3은 조치한 호수와 비슷한 미조치 호수의 2025년 질소를 견줍니다.',
    fig3: '그림 3. 조치별 질소 감소 추정치 (mg/L)',
    measures: ['호안 완충대', '유입부 갈대', '정화조 수리', '겨울 피복 작물'],
    footnote: '각 감소량은 조치 호수의 2015–2025년 변화를 같은 권역에서 크기와 토지 이용이 비슷한 미조치 호수 두 곳의 변화와 견준 값이다. 짝짓기 규칙은 4.2절.',
    h31: '3.1 조치별 지출 배분',
    p31: '그림 4는 13개 유역 모임의 지출 합계를 조치별로 나눈 것입니다. 호안 완충대 몫이 가장 크지만 과반을 넘은 조치는 없습니다.',
    legend: ['호안 완충대 38%', '유입부 갈대 29%', '정화조 수리 21%', '겨울 피복 작물 12%'],
  },
  s4: {
    heading: '4. 조사 설계와 약점',
    h41: '4.1 시료',
    p41: '자원봉사자들은 2025년 6–8월 36개 호수에서 표층 시료 1,338개를 떴고, 앞선 조사 때는 차수마다 980–1,300개를 떴습니다. 시료는 차게 두어 24시간 안에 실험실에 닿아야 했고, 늦은 시료는 버렸습니다.',
    h42: '4.2 조치 호수와 미조치 호수 짝짓기',
    h43: '4.3 약점',
    limits: ['자원봉사자는 평일보다 주말에 더 자주 채수하므로 주중 폭우 뒤 짧게 치솟는 농도는 일부 호수에서 놓쳤을 수 있다.', '조치할 곳은 유역 모임이 골랐으므로 조치 호수는 우리가 볼 수 없는 면에서 미조치 호수와 다를 수 있다.', '도서 지역 호수 두 곳은 2019년에야 합류해 초기 추이 값은 더 적은 호수로 계산했다.'],
  },
  annex: {
    bookmark: '부록 A. 36개 호수',
    heading: '부록 A. 조사 호수와 권역, 시료 수',
    lakeName: (code: string) => `호수 ${code}`,
    th: { no: '#', lake: '호수 (코드)', region: '권역', pts: '시료 수', delta: '질소 (mg/L)' },
    note: '자원봉사 모임의 요청에 따라 호수는 코드로만 적었다. 시료 수는 실험실 점검을 통과한 2025년 유효 시료 수.',
  },
};

const EN: typeof KO = {
  docTitle: 'Lake Watch Brief 2025 — Nitrogen and Algal Bloom Alerts in 36 Lakes',
  docAuthor: 'Hayeon Centre for Lake Science · Upwell Data Lab',
  runTitle: 'Lake Watch Brief 2025',
  cover: {
    orgA: 'Hayeon Centre for Lake Science',
    orgASub: '하연 호수과학센터',
    orgB: 'Upwell Data Lab',
    orgBSub: '샘물데이터랩',
    title: 'Lake Watch Brief 2025',
    subtitle: 'A biennial survey of nitrogen, algal blooms and shoreline\nbuffer strips in 36 lakes, 2015–2025',
    artCredit: 'Cover image: procedural bleed pattern drawn with value noise by makePng() in examples/samples/shared.tsx',
    brand: 'HCLS Research',
  },
  imprint: {
    copyright: '© 2026 Hayeon Centre for Lake Science and Upwell Data Lab. Published April 2026.',
    contact: 'Contact: Lake Watch Programme, Hayeon Centre for Lake Science · lakewatch@hcls.example',
    citeLabel: 'How to cite:',
    citation: 'Hayeon Centre for Lake Science and Upwell Data Lab (2026). Lake Watch Brief 2025: Nitrogen, Algal Blooms and Shoreline Buffer Strips in 36 Freshwater Lakes, Biennial Survey 2015–2025. HCLS Lake Watch Series No. 7.',
    license1: 'Every number in this brief comes from the open lake register, which anyone can download as a spreadsheet from the programme website. The register lists each sample with its date, depth, laboratory batch and the volunteer group that drew it.',
    license2: 'If we find an error after printing, we correct the online copy, record the change on the last page of that copy and keep the earlier version available, so anyone who quoted it can still find the text they quoted.',
    disclaimerTitle: 'About the lake codes',
    disclaimer1: 'At the request of volunteer groups who worried that a high reading could hurt local tourism, this brief uses lake codes in place of real lake names. Codes stay the same from survey to survey, so one lake can be followed over the years without being named. The five regions are statistical groupings made for this survey. A nitrogen value describes surface water on the sampling day only and says nothing about whether that water is safe to drink.',
    disclaimer2: 'Figures are rounded, so totals may be slightly off.',
    feedback: 'Please send corrections and questions to:',
    feedbackLines: ['Lake Watch Programme (Room 204), Hayeon Centre for Lake Science', '00 Galdaedum-gil, Hoban-gu, Hayeon', 'lakewatch@hcls.example'],
  },
  regions: ['Northern Hills', 'Western Floodplain', 'Central Basin', 'Southeast Coast', 'Islands'],
  regionsShort: ['North', 'West', 'Central', 'Southeast', 'Islands'],
  ack: {
    heading: 'Thanks and Contributors',
    intro: 'The Lake Watch programme began in 2015, when twelve residents of a reed-bank village agreed to sample the same shoreline every summer. Today the Hayeon Centre for Lake Science runs the analysis and Upwell Data Lab runs the resident sampling network, and people from both organisations wrote this brief together.',
    credits: [
      { title: 'Programme lead and editing:', names: ['Yoon Taeo (Hayeon Centre for Lake Science)', 'Ha Seojin (Upwell Data Lab)', 'Ryu Dahye (Hayeon Centre for Lake Science)'] },
      { title: 'Text and statistics:', names: ['Jeon Siwoo (Hayeon Centre for Lake Science)'] },
      { title: 'Field and laboratory data:', names: ['Gu Hyuna (Hayeon Centre for Lake Science)', 'Pyo Junseo (Hayeon Centre for Lake Science)', 'An Yuna (Upwell Data Lab)'] },
      { title: 'Layout, charts and cover art:', names: ['Nam Gyuri (Upwell Data Lab)', 'Do Hayul (Hayeon Centre for Lake Science)'] },
      { title: 'Volunteer liaison:', names: ['Tak Eunbi (Upwell Data Lab)', 'Ok Dain (Upwell Data Lab)', 'Ma Jun (Hayeon Centre for Lake Science)'] },
      { title: 'Finance and logistics:', names: ['Cha Yeseul (Hayeon Centre for Lake Science)'] },
    ],
    contribTitle: 'Data partners:',
    contrib: "Samples for the 2025 survey were taken by 640 volunteers from villages around the 36 lakes, who walked, rowed or cycled out to their points before 9 a.m. on each sampling day. Analysis was split between the Centre's own laboratory and two university teaching laboratories that gave instrument time for free.",
    reviewTitle: 'Outside readers:',
    review: 'Two hydrologists and a public-health nurse who had no part in the survey read the whole draft and flagged several charts that were hard to follow. Their notes made the brief clearer throughout.',
    funding: 'Printing and volunteer travel were paid for by a grant from the fictional "Lakeshore Commons Trust".',
  },
  key: {
    heading: 'At a Glance',
    kpis: [
      { value: '2.9 mg/L', label: 'Mean total nitrogen in summer surface water across the 36 lakes, 2025 survey' },
      { value: '22 days', label: 'Mean bloom-alert days per lake in 2025; above 25 in the West and on the Islands' },
      { value: '−0.6 mg/L', label: 'Estimated nitrogen drop where watershed groups planted shoreline buffer strips' },
    ],
    para: 'In 2025 the mean summer nitrogen level across the 36 lakes was 2.9 mg/L, barely above the 2.8 mg/L recorded by the first survey in 2015. Beneath that flat overall figure, though, the regions went separate ways. Lakes in the Northern Hills got cleaner at every survey, while the Western Floodplain, the Southeast Coast and the Islands moved the other way. Lakes carrying more nitrogen also logged more alert days.',
    footnote: "Total nitrogen was measured in samples drawn 0.5 m below the surface at fixed points from 1 June to 31 August. A lake value is the median of that lake's samples; a regional value is the mean of its lake values. Sample counts per lake are listed in Annex A.",
    fig1: 'Figure 1. Mean total nitrogen by region (mg/L, 2025)',
    fig2: 'Figure 2. Nitrogen by survey round (mg/L)',
  },
  s1: {
    heading: '1. Why Lake Nitrogen Matters',
    p1: 'Nitrogen washed off farmland, lawns and leaking septic tanks feeds the algae that turn clear lakes green in late summer. Some blooms release toxins that sicken swimmers, pets and livestock, and water works downstream pay more to treat what they draw. Blooms trail nitrogen by a few weeks, so summer nitrogen is a handy early warning.',
    h11: '1.1 What We Asked',
    questions: ['Did summer nitrogen in the 36 lakes rise or fall across six survey rounds, and does the answer change from region to region?', 'Do lakes with more nitrogen also spend more days under bloom alerts each summer?', 'Can a fall in nitrogen be measured in watersheds that added buffer strips, reed wetlands, septic repairs or cover crops?'],
  },
  s2: {
    heading: '2. Region by Region',
    intro: 'Table 1 lists, for each region, the number of lakes, mean nitrogen, alert days, the share of shoreline under buffer planting and the six-round trend. The Islands have the least buffered shoreline and the most nitrogen; the Northern Hills are the reverse.',
    th: { region: 'Region', lakes: 'Lakes', delta: 'Nitrogen (mg/L)', alertDays: 'Alert days', bufferPct: 'Buffered shore (%)', trend: 'Trend 2015–25' },
    caption: "Table 1. Summary by region, 2025 survey. Nitrogen is the regional mean of each lake's June–August median. Sources: Upwell Data Lab resident sampling, HCLS laboratory analysis.",
    regionPara: (region: string, lakes: number, delta: string, alertDays: number) => `In the ${region}, the ${lakes} surveyed lakes averaged ${delta} mg/L of nitrogen in the 2025 round, and each lake spent a mean of ${alertDays} days under a bloom alert. `,
  },
  s3: {
    heading: '3. What Watershed Groups Tried',
    intro: 'Since 2017, watershed groups at 13 of the 36 lakes have paid for one or more of shoreline buffer strips, reed wetlands at inlets, septic repairs and winter cover crops. Figure 3 sets 2025 nitrogen in these treated lakes against similar untreated lakes.',
    fig3: 'Figure 3. Estimated nitrogen reduction by measure (mg/L)',
    measures: ['Shore buffers', 'Inlet reeds', 'Septic repair', 'Winter cover crops'],
    footnote: "Each reduction sets a treated lake's change over 2015–2025 against the change in two untreated lakes of like size and land use in the same region. The pairing rule is given in section 4.2.",
    h31: '3.1 Where the Money Went',
    p31: 'Figure 4 splits the combined spending of the 13 watershed groups by measure. Shore buffers take the largest slice, yet no single measure accounts for a majority.',
    legend: ['Shore buffers 38%', 'Inlet reeds 29%', 'Septic repair 21%', 'Winter cover crops 12%'],
  },
  s4: {
    heading: '4. Survey Design and Weak Spots',
    h41: '4.1 Samples',
    p41: 'Volunteers drew 1,338 surface samples from the 36 lakes in June–August 2025, against 980 to 1,300 per round in earlier surveys. Samples had to stay chilled and reach the laboratory within 24 hours; any that arrived late were thrown out.',
    h42: '4.2 Pairing Treated and Untreated Lakes',
    h43: '4.3 Weak Spots',
    limits: ['Volunteers sample more often at weekends than on weekdays, so brief spikes after midweek storms may have slipped past at some lakes.', 'Watershed groups chose where to act, so treated lakes may differ from untreated ones in ways we cannot see.', 'Two island lakes joined only in 2019, so the early trend values there rest on fewer lakes.'],
  },
  annex: {
    bookmark: 'Annex A. The 36 Lakes',
    heading: 'Annex A. Surveyed Lakes, Regions and Sample Counts',
    lakeName: (code: string) => `Lake ${code}`,
    th: { no: '#', lake: 'Lake (code)', region: 'Region', pts: 'Samples', delta: 'Nitrogen (mg/L)' },
    note: "At the volunteer groups' request, lakes appear by code only. Sample counts are valid 2025 samples that passed laboratory checks.",
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface RegionRow { region: string; lakes: number; delta: number; alertDays: number; bufferPct: number; trend: number[] }

/** 권역별 수치 (이름은 STR[lang].regions에서 채운다) */
const REGION_DATA: Array<Omit<RegionRow, 'region'>> = [
  { lakes: 8, delta: 2.7, alertDays: 14, bufferPct: 31.5, trend: [3.2, 3.1, 3.0, 2.9, 2.8, 2.7] },
  { lakes: 7, delta: 3.0, alertDays: 26, bufferPct: 18.4, trend: [2.6, 2.7, 2.8, 2.8, 2.9, 3.0] },
  { lakes: 7, delta: 2.8, alertDays: 19, bufferPct: 24.0, trend: [2.8, 2.8, 2.9, 2.8, 2.8, 2.8] },
  { lakes: 7, delta: 2.9, alertDays: 22, bufferPct: 21.7, trend: [2.5, 2.6, 2.7, 2.7, 2.8, 2.9] },
  { lakes: 7, delta: 3.1, alertDays: 29, bufferPct: 12.6, trend: [2.7, 2.8, 2.9, 2.9, 3.0, 3.1] },
];

async function coverArt(w: number, h: number): Promise<Uint8Array> {
  const big = valueNoise(21, 110);
  const mid = valueNoise(22, 42);
  const fine = valueNoise(23, 9);
  const warm: Rgb = [242, 140, 40];
  const yellow: Rgb = [250, 214, 90];
  const red: Rgb = [206, 60, 60];
  const blue: Rgb = [70, 120, 190];
  const paper: Rgb = [252, 246, 236];
  return makePng(w, h, (x, y) => {
    const n1 = big(x, y);
    const n2 = mid(x + 300, y);
    const n3 = fine(x, y + 500);
    let c = mix(paper, warm, Math.min(1, n1 * 1.6));
    c = mix(c, yellow, Math.max(0, n2 - 0.45) * 1.8);
    c = mix(c, red, Math.max(0, n1 * n2 - 0.22) * 2.2);
    // 왼쪽 아래 차가운 번짐
    const cool = Math.max(0, 1 - Math.hypot((x - w * 0.15) / (w * 0.45), (y - h * 0.85) / (h * 0.5)));
    c = mix(c, blue, cool * cool * 0.75 * (0.5 + n2));
    // 종이 결
    c = mix(c, paper, (n3 - 0.5) * 0.25);
    return c;
  });
}

function Big({ value, label }: { value: string; label: string }) {
  return (
    <Col gap={4} p={16} border="1 solid #E5E7EB" radius={10}>
      <Text size={34} bold color={ORANGE}>{value}</Text>
      <Text size={11} color="#374151" lineHeight={1.4}>{label}</Text>
    </Col>
  );
}

const P = ({ children }: { children: string | Array<string | ReturnType<typeof Text>> }) => <Text size={11.5} align="justify" lineHeight={1.5}>{children}</Text>;
const H1 = ({ children }: { children: string }) => <Text size={26} bold color={ORANGE} breakPolicy="avoidBreakAfter">{children}</Text>;
const H2 = ({ children }: { children: string }) => <Text size={15} bold color={NAVY} breakPolicy="avoidBreakAfter">{children}</Text>;

function Credits({ title, names }: { title: string; names: string[] }) {
  return (
    <Col gap={1}>
      <Text size={11} bold>{title}</Text>
      {names.map((n) => <Text size={11}>{n}</Text>)}
    </Col>
  );
}

async function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const REGIONS: RegionRow[] = REGION_DATA.map((d, i) => ({ region: s.regions[i]!, ...d }));
  const PAD = 44;
  const W = CSS_PX.a4;
  const pageH = designHeight(v, W);
  const artH = Math.max(320, Math.round(pageH - PAD - 330));
  const art = await coverArt(600, Math.round((600 * artH) / W));
  const runHeader = (text: string) => () => <Text size={9} color="muted">{text}</Text>;
  const footer = (i: { page: number }) => <Text size={9.5} color="muted" align="center">{String(i.page)}</Text>;

  return (
    <Document title={s.docTitle} author={s.docAuthor}>
      {/* 표지 */}
      <Page p={0} gap={0}>
        <Col px={PAD} pt={44} gap={0}>
          <Row justify="between" align="center">
            <Row gap={12} align="center">
              <Svg src={LOGO_A} w={56} h={56} mode="vector" />
              <Col><Text size={13} bold>{s.cover.orgA}</Text><Text size={10} color="muted">{s.cover.orgASub}</Text></Col>
            </Row>
            <Row gap={12} align="center">
              <Col align="end"><Text size={13} bold>{s.cover.orgB}</Text><Text size={10} color="muted">{s.cover.orgBSub}</Text></Col>
              <Svg src={LOGO_B} w={56} h={56} mode="vector" />
            </Row>
          </Row>
          <Col h={pageH - artH - 44 - 56 - 60} justify="end" align="end" gap={6} pb={24}>
            <Text size={30} bold color={ORANGE} align="right">{s.cover.title}</Text>
            <Text size={17} color={NAVY} align="right" lineHeight={1.3}>{s.cover.subtitle}</Text>
          </Col>
        </Col>
        <Col h={artH} overflow="hidden">
          <Image src={art} w={W} h={artH} />
        </Col>
        <Row px={PAD} h={60} align="center" justify="between">
          <Text size={8.5} color="muted">{s.cover.artCredit}</Text>
          <Row gap={8} align="center">
            <Svg src={logoSvg('R', ORANGE, '#FFFFFF', 40)} w={28} h={28} mode="vector" />
            <Text size={10} bold color={ORANGE}>{s.cover.brand}</Text>
          </Row>
        </Row>
      </Page>

      {/* 판권 */}
      <Page p={PAD} gap={14}>
        <Text size={9} color="muted">{s.runTitle}</Text>
        <Col h={240} />
        <Text size={11}>{s.imprint.copyright}</Text>
        <Text size={11}>{s.imprint.contact}</Text>
        <Col gap={2}>
          <Text size={11}>{s.imprint.citeLabel}</Text>
          <Text size={11}>{s.imprint.citation}</Text>
        </Col>
        <P>{s.imprint.license1}</P>
        <P>{s.imprint.license2}</P>
        <Text size={11} bold>{s.imprint.disclaimerTitle}</Text>
        <P>{s.imprint.disclaimer1}</P>
        <P>{s.imprint.disclaimer2}</P>
        <Col gap={1}>
          <Text size={11}>{s.imprint.feedback}</Text>
          {s.imprint.feedbackLines.map((line) => <Text size={11}>{line}</Text>)}
        </Col>
      </Page>

      {/* 본문 */}
      <Flow margin={{ x: PAD, top: 56, bottom: 56 }} gap={12} header={runHeader(s.runTitle)} footer={footer}>
        <Section bookmark={s.ack.heading} gap={12}>
          <H1>{s.ack.heading}</H1>
          <P>{s.ack.intro}</P>
          {s.ack.credits.map((c) => <Credits title={c.title} names={c.names} />)}
          <Col gap={1}>
            <Text size={11} bold>{s.ack.contribTitle}</Text>
            <P>{s.ack.contrib}</P>
          </Col>
          <Col gap={1}>
            <Text size={11} bold>{s.ack.reviewTitle}</Text>
            <P>{s.ack.review}</P>
          </Col>
          <P>{s.ack.funding}</P>
        </Section>

        <Section bookmark={s.key.heading} gap={14} breakPolicy="avoidBreakAfter">
          <H1>{s.key.heading}</H1>
          <Grid cols={3} gap={12}>
            {s.key.kpis.map((k) => <Big value={k.value} label={k.label} />)}
          </Grid>
          <P>
            {s.key.para}
            <Footnote>{s.key.footnote}</Footnote>
          </P>
          <Row gap={16}>
            <Col flex={1} gap={6} p={12} border="1 solid #E5E7EB" radius={10}>
              <Text size={11} bold>{s.key.fig1}</Text>
              <Svg src={barChartSvg(REGIONS.map((r) => r.delta), s.regionsShort, 320, 170, ORANGE, 4)} w={320} h={170} mode="vector" />
            </Col>
            <Col flex={1} gap={6} p={12} border="1 solid #E5E7EB" radius={10}>
              <Text size={11} bold>{s.key.fig2}</Text>
              <Svg
                src={lineChartSvg(
                  [
                    { values: REGIONS[0]!.trend, color: ORANGE },
                    { values: REGIONS[3]!.trend, color: NAVY },
                    { values: REGIONS[4]!.trend, color: '#94A3B8' },
                  ],
                  320,
                  170,
                  ['2015', '2017', '2019', '2021', '2023', '2025'],
                )}
                w={320}
                h={170}
                mode="vector"
              />
              <Row gap={12}>
                {[
                  [s.regionsShort[0]!, ORANGE],
                  [s.regionsShort[3]!, NAVY],
                  [s.regionsShort[4]!, '#94A3B8'],
                ].map(([l, c]) => (
                  <Row gap={4} align="center"><Col w={10} h={10} radius={5} bg={c} /><Text size={9.5} color="muted">{l}</Text></Row>
                ))}
              </Row>
            </Col>
          </Row>
        </Section>

        <Section bookmark={s.s1.heading} gap={10}>
          <H1>{s.s1.heading}</H1>
          <P>{s.s1.p1}</P>
          <P>{prose(31, 5, lang)}</P>
          <H2>{s.s1.h11}</H2>
          <Bullets size={11.5} gap={5} items={s.s1.questions} />
          <P>{prose(32, 4, lang)}</P>
        </Section>

        <Section bookmark={s.s2.heading} gap={10}>
          <H1>{s.s2.heading}</H1>
          <P>{s.s2.intro}</P>
          <Table<RegionRow>
            data={REGIONS}
            headerBg={NAVY}
            headerColor="#FFFFFF"
            headerSize={10.5}
            rowDivider="0.5 solid #E5E7EB"
            zebra
            columns={[
              { header: s.s2.th.region, field: 'region', w: 'auto', bold: true, size: 11 },
              { header: s.s2.th.lakes, field: 'lakes', w: 60, align: 'right', size: 11 },
              { header: s.s2.th.delta, field: 'delta', w: 100, align: 'right', size: 11, format: (n: number) => n.toFixed(1), color: (n: number) => (n >= 3.0 ? 'danger' : n >= 2.85 ? 'caution' : 'text') },
              { header: s.s2.th.alertDays, field: 'alertDays', w: 80, align: 'right', size: 11 },
              { header: s.s2.th.bufferPct, field: 'bufferPct', w: 80, align: 'right', size: 11, format: (n: number) => n.toFixed(1) },
              { header: s.s2.th.trend, w: 120, cell: (r) => <Row px={6} py={6}><Svg src={lineChartSvg([{ values: r.trend, color: ORANGE }], 108, 30)} w={108} h={30} mode="vector" /></Row> },
            ]}
          />
          <Text size={9.5} color="muted">{s.s2.caption}</Text>
          {REGIONS.map((r, i) => (
            <Col gap={6}>
              <H2>{`2.${i + 1} ${r.region}`}</H2>
              <P>{`${s.s2.regionPara(r.region, r.lakes, r.delta.toFixed(1), r.alertDays)}${prose(40 + i, 4, lang)}`}</P>
            </Col>
          ))}
        </Section>

        <Section bookmark={s.s3.heading} gap={10}>
          <H1>{s.s3.heading}</H1>
          <P>{s.s3.intro}</P>
          <Col gap={10} p={14} border="1 solid #E5E7EB" radius={10}>
            <Text size={11} bold>{s.s3.fig3}</Text>
            <Svg src={barChartSvg([0.6, 0.4, 0.3, 0.2], s.s3.measures, 670, 190, NAVY, 1)} w={670} h={190} mode="vector" />
          </Col>
          <P>{prose(51, 5, lang)}<Footnote>{s.s3.footnote}</Footnote></P>
          <H2>{s.s3.h31}</H2>
          <P>{s.s3.p31}</P>
          <Col gap={6}>
            <Svg src={stackedBarSvg([{ value: 38, color: NAVY }, { value: 29, color: ORANGE }, { value: 21, color: '#F59E0B' }, { value: 12, color: '#94A3B8' }], 700, 24)} w={700} h={24} mode="vector" />
            <Row gap={14}>
              {[
                [s.s3.legend[0]!, NAVY],
                [s.s3.legend[1]!, ORANGE],
                [s.s3.legend[2]!, '#F59E0B'],
                [s.s3.legend[3]!, '#94A3B8'],
              ].map(([l, c]) => (
                <Row gap={4} align="center"><Col w={10} h={10} radius={2} bg={c} /><Text size={9.5} color="muted">{l}</Text></Row>
              ))}
            </Row>
          </Col>
          <P>{prose(52, 5, lang)}</P>
          <P>{prose(53, 4, lang)}</P>
        </Section>

        <Section bookmark={s.s4.heading} gap={10}>
          <H1>{s.s4.heading}</H1>
          <H2>{s.s4.h41}</H2>
          <P>{s.s4.p41}</P>
          <P>{prose(61, 5, lang)}</P>
          <H2>{s.s4.h42}</H2>
          <P>{prose(62, 6, lang)}</P>
          <H2>{s.s4.h43}</H2>
          <Bullets size={11.5} gap={5} items={s.s4.limits} />
          <P>{prose(63, 4, lang)}</P>
        </Section>

        <Section bookmark={s.annex.bookmark} gap={10}>
          <H1>{s.annex.heading}</H1>
          <Table
            data={Array.from({ length: 36 }, (_, i) => ({ no: i + 1, lake: s.annex.lakeName(`${String.fromCharCode(65 + (i % 26))}${i >= 26 ? '2' : ''}`), region: REGIONS[i % 5]!.region, pts: 18 + ((i * 7) % 40), delta: (1.5 + ((i * 13) % 27) / 10).toFixed(1) }))}
            headerBg="#F3F4F6"
            headerSize={10.5}
            minRowH={24}
            rowDivider="0.5 solid #E5E7EB"
            columns={[
              { header: s.annex.th.no, field: 'no', w: 40, align: 'right', size: 10.5 },
              { header: s.annex.th.lake, field: 'lake', w: '1fr', size: 10.5 },
              { header: s.annex.th.region, field: 'region', w: 120, size: 10.5 },
              { header: s.annex.th.pts, field: 'pts', w: 100, align: 'right', size: 10.5 },
              { header: s.annex.th.delta, field: 'delta', w: 100, align: 'right', size: 10.5 },
            ]}
          />
          <Text size={9.5} color="muted">{s.annex.note}</Text>
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-03-research-brief',
  title: {
    en: 'Sample 03 · Research Brief (cover artwork + multiple pages)',
    ko: 'Sample 03 · 연구 브리프 (표지 아트워크 + 다수 쪽)',
  },
  description: {
    en: 'Code-generated PNG cover artwork, imprint page, orange headings, big-number cards + vector charts, sparkline table cells, footnotes, bookmarked Sections, 36-row annex table.',
    ko: '코드 생성 PNG 아트워크 표지, 판권 쪽, 주황 대제목, 큰 숫자 카드 + 벡터 차트, 스파크라인 셀 표, 각주, 북마크 Section, 36행 부록 표.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
