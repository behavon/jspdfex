/**
 * Sample 03 — 연구 브리프 (A4, 표지 + 판권 + 감사의 글 + 본문 다수 쪽)
 *
 * 재현한 양식: 두 기관 로고가 양 끝에 놓인 표지, 오른쪽 정렬 제목/부제, 표지 하단을 가득 채우는 아트워크(세로 캡션 대신 작은 크레딧), 판권 쪽, 주황 대제목 "감사의 글",
 * 주요 결과 쪽(큰 숫자 + 차트), 지역별 표, 방법론·한계, 각주. 기관·주제·수치·아트워크는 전부 새로 만들었다 (가상의 "도시 열섬 연구 브리프").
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
  docTitle: '도시 열섬 2025 — 전국 36개 도시의 야간 기온 격차 추정',
  docAuthor: '한울 기후연구소 · 도시데이터랩',
  runTitle: '도시 열섬 2025',
  cover: {
    orgA: '한울 기후연구소',
    orgASub: 'Haneul Climate Research Institute',
    orgB: '도시데이터랩',
    orgBSub: 'Urban Data Lab',
    title: '도시 열섬 2025',
    subtitle: '전국 36개 도시의 야간 기온 격차와\n열대야 일수에 관한 전국 추정',
    artCredit: '표지 이미지: 코드로 생성한 값 잡음 수채 패턴 (examples/samples/shared.tsx makePng)',
    brand: 'HCRI Research',
  },
  imprint: {
    copyright: '© 2026 한울 기후연구소, 2026년 3월. 모든 권리 보유.',
    contact: '연락처: 한울 기후연구소 연구분석실 · research@hcri.example',
    citeLabel: '인용 제안:',
    citation: '한울 기후연구소·도시데이터랩, 『도시 열섬 2025: 전국 36개 도시의 야간 기온 격차와 열대야 일수에 관한 전국 추정』 (한울 기후연구소 간행물, 2026).',
    license1: '이 간행물은 출처를 밝히는 조건으로 교육 또는 비영리 목적에 한해 저작권자의 별도 허락 없이 전부 또는 일부를 어떤 형태로든 복제할 수 있습니다. 이 간행물을 출처로 사용하는 발행물의 사본을 한울 기후연구소에 보내 주시면 감사하겠습니다.',
    license2: '판매 또는 그 밖의 상업적 목적으로는 저작권자의 사전 서면 허락 없이 이 간행물을 사용할 수 없습니다. 그러한 허락의 신청과 복제의 목적·범위에 관한 문의는 위 연락처로 보내 주십시오.',
    disclaimerTitle: '면책',
    disclaimer1: '이 간행물에 쓰인 명칭과 자료의 표현 방식은 어떤 지역·도시·구역 또는 그 당국의 법적 지위, 또는 경계의 획정에 관한 두 기관의 어떠한 의견도 나타내지 않습니다. 본문에 포함된 외부 링크는 독자의 편의를 위한 것이며 접근 시점에 정확했습니다. 두 기관은 외부 웹사이트 내용의 지속적인 정확성을 책임지지 않습니다.',
    disclaimer2: '이 간행물은 공식 편집을 거치지 않았습니다.',
    feedback: '이 보고서에 관한 의견은 아래로 보내 주십시오.',
    feedbackLines: ['한울 기후연구소 연구분석실', '서울특별시 영등포구 국제금융로 00', 'research@hcri.example'],
  },
  /** 권역 이름 (표·소제목·본문) */
  regions: ['수도권', '충청권', '호남권', '영남권', '강원·제주'],
  /** 차트 축 라벨용 짧은 권역 이름 */
  regionsShort: ['수도권', '충청권', '호남권', '영남권', '강원·제주'],
  ack: {
    heading: '감사의 글',
    intro: '이 연구 브리프는 한울 기후연구소 연구분석실과 도시데이터랩 도시환경팀이 공동으로 작성했습니다. 작업은 연구분석실장 직무대행 서지원과 도시환경팀장 박도윤의 감독 아래 이루어졌습니다.',
    credits: [
      { title: '총괄 및 내용 구성:', names: ['서지원 (한울 기후연구소)', '박도윤 (도시데이터랩)', '최민서 (한울 기후연구소)'] },
      { title: '분석 및 초안 작성:', names: ['강하린 (한울 기후연구소)'] },
      { title: '데이터 및 추정치 산출:', names: ['오세현 (한울 기후연구소)', '임가은 (한울 기후연구소)', '정우진 (도시데이터랩)'] },
      { title: '그래픽 디자인 및 제작:', names: ['한지우 (도시데이터랩)', '문예린 (한울 기후연구소)'] },
      { title: '연구 지원:', names: ['배서윤 (도시데이터랩)', '송지호 (도시데이터랩)', '노아인 (한울 기후연구소)'] },
      { title: '행정 지원:', names: ['유채원 (한울 기후연구소)'] },
    ],
    contribTitle: '기여:',
    contrib: '연구분석실은 36개 참여 도시의 기후·환경 담당 부서와 자동기상관측망 자료를 제공한 국가기상자료센터에 감사드립니다. 특히 심야 보행 조사에 참여한 시민 자원봉사자 1,140명에게 감사드립니다.',
    reviewTitle: '검토 및 의견:',
    review: '이 브리프는 두 기관 동료 다수의 전문성과 귀중한 의견에서 도움을 받았습니다. 외부 검토위원 세 분의 익명 검토도 큰 도움이 되었습니다.',
    funding: '이 연구 브리프의 제작은 가상의 "도시회복력 기금"의 재정 지원으로 가능했습니다.',
  },
  key: {
    heading: '주요 결과',
    kpis: [
      { value: '+3.1°C', label: '36개 도시 도심과 교외 간 여름밤 평균 기온 격차 (2025)' },
      { value: '24일', label: '도심 관측점의 평균 열대야 일수. 교외 관측점보다 9일 많음' },
      { value: '−0.8°C', label: '가로수 밀도 상위 25% 구역의 야간 기온 저감 효과 추정치' },
    ],
    para: '2025년 여름(6–8월) 36개 도시의 도심 관측점은 같은 도시 교외 관측점보다 밤 평균 3.1°C 더 더웠습니다. 격차는 2020년 이후 매년 커졌으며, 수도권과 영남권의 대도시에서 가장 큽니다. 격차가 큰 도시일수록 열대야 일수와 심야 응급 이송 건수가 함께 늘어나는 경향이 확인되었습니다.',
    footnote: '격차는 각 도시에서 도심(상업·업무 밀집 1km² 격자)과 교외(녹지율 30% 이상 격자) 관측점의 21시–06시 평균 기온 차이로 정의했다. 부록 A 참고.',
    fig1: '그림 1. 권역별 야간 기온 격차 (°C, 2025)',
    fig2: '그림 2. 격차 추이 2020–2025 (°C)',
  },
  s1: {
    heading: '1. 배경과 질문',
    p1: '도시 열섬은 건물과 포장면이 낮 동안 흡수한 열을 밤에 천천히 내놓으면서 도심이 주변보다 더워지는 현상입니다. 폭염 피해의 상당 부분이 낮이 아니라 밤에 누적되는 체온 부담에서 비롯되므로, 야간 격차는 공중보건 지표로서 중요합니다.',
    h11: '1.1 연구 질문',
    questions: ['36개 도시의 도심–교외 야간 기온 격차는 얼마이며 어떻게 변해 왔는가?', '격차는 열대야 일수·응급 이송·전력 수요와 어떤 관계가 있는가?', '가로수·옥상 녹화·투수성 포장 같은 완화 조치의 효과는 관측 자료에서 확인되는가?'],
  },
  s2: {
    heading: '2. 권역별 결과',
    intro: '표 1은 권역별 평균 격차, 열대야 일수, 녹지율과 6년 추이를 요약합니다. 격차가 가장 큰 수도권은 녹지율이 가장 낮고, 격차가 가장 작은 강원·제주는 녹지율이 가장 높습니다.',
    th: { region: '권역', cities: '도시 수', delta: '야간 격차 (°C)', nights: '열대야 (일)', green: '녹지율 (%)', trend: '추이 2020–25' },
    caption: '표 1. 권역별 요약. 격차는 6–8월 21–06시 평균. 출처: 국가기상자료센터 AWS, 참여 도시 자체 관측망, 연구진 계산.',
    regionPara: (region: string, cities: number, delta: string, nights: number) => `${region}의 ${cities}개 도시는 2025년 평균 ${delta}°C의 야간 격차를 보였으며, 도심 관측점의 열대야 일수는 ${nights}일이었다. `,
  },
  s3: {
    heading: '3. 완화 조치의 효과',
    intro: '36개 도시 가운데 14개 도시가 2021년 이후 가로수 확충·옥상 녹화·쿨루프 보조 사업 중 하나 이상을 시행했습니다. 그림 3은 사업 구역과 비사업 구역의 2025년 야간 기온 차이를 조치 유형별로 보여 줍니다.',
    fig3: '그림 3. 조치 유형별 야간 기온 저감 추정치 (°C)',
    measures: ['가로수', '옥상 녹화', '쿨루프', '투수 포장'],
    footnote: '저감 추정치는 조치 구역과 같은 도시 안의 유사 밀도 비조치 구역을 짝지어 비교한 이중차분 추정치이며, 95% 신뢰구간은 부록 B에 수록했다.',
    h31: '3.1 도시별 조치 구성',
    p31: '그림 4는 조치를 시행한 14개 도시의 사업 예산 구성을 보여 줍니다. 가로수 확충이 전체의 절반 가까이를 차지합니다.',
    legend: ['가로수 46%', '옥상 녹화 24%', '쿨루프 18%', '투수 포장 12%'],
  },
  s4: {
    heading: '4. 방법론과 한계',
    h41: '4.1 자료',
    p41: '국가기상자료센터 자동기상관측망 412개 지점과 참여 도시 자체 관측망 1,086개 지점의 2020–2025년 시간별 기온 자료를 사용했습니다. 결측률 15%를 넘는 지점은 제외했습니다.',
    h42: '4.2 격차 정의와 추정',
    h43: '4.3 한계',
    limits: ['관측점 배치가 도시마다 달라 격차의 절대 수준은 도시 간 직접 비교에 주의가 필요하다.', '완화 조치의 효과 추정은 관측 연구이므로 인과 해석에 한계가 있다.', '2020년 이전 자료는 자체 관측망이 없는 도시가 많아 장기 추세는 보수적으로 읽어야 한다.'],
  },
  annex: {
    bookmark: '부록 A. 도시 목록',
    heading: '부록 A. 참여 도시와 관측점 수',
    cityName: (code: string) => `도시 ${code}`,
    th: { no: '#', city: '도시 (익명화)', region: '권역', pts: '관측점 수', delta: '격차 (°C)' },
    note: '도시 이름은 참여 조건에 따라 익명화했다. 관측점 수는 2025년 기준 유효 지점 수.',
  },
};

const EN: typeof KO = {
  docTitle: 'Urban Heat Islands 2025 — Estimating the Night-time Temperature Gap across 36 Cities',
  docAuthor: 'Haneul Climate Research Institute · Urban Data Lab',
  runTitle: 'Urban Heat Islands 2025',
  cover: {
    orgA: 'Haneul Climate Research Institute',
    orgASub: '한울 기후연구소',
    orgB: 'Urban Data Lab',
    orgBSub: '도시데이터랩',
    title: 'Urban Heat Islands 2025',
    subtitle: 'A national estimate of the night-time temperature gap\nand tropical nights across 36 cities',
    artCredit: 'Cover image: code-generated value-noise watercolour pattern (examples/samples/shared.tsx makePng)',
    brand: 'HCRI Research',
  },
  imprint: {
    copyright: '© 2026 Haneul Climate Research Institute, March 2026. All rights reserved.',
    contact: 'Contact: Research and Analysis Division, Haneul Climate Research Institute · research@hcri.example',
    citeLabel: 'Suggested citation:',
    citation: 'Haneul Climate Research Institute and Urban Data Lab, Urban Heat Islands 2025: A National Estimate of the Night-time Temperature Gap and Tropical Nights across 36 Cities (Haneul Climate Research Institute publication, 2026).',
    license1: 'This publication may be reproduced in whole or in part and in any form for educational or non-profit purposes without special permission from the copyright holder, provided that the source is acknowledged. The Haneul Climate Research Institute would appreciate receiving a copy of any publication that uses this publication as a source.',
    license2: 'No use of this publication may be made for resale or any other commercial purpose without prior written permission from the copyright holder. Applications for such permission, with a statement of the purpose and extent of the reproduction, should be addressed to the contact above.',
    disclaimerTitle: 'Disclaimer',
    disclaimer1: 'The designations employed and the presentation of material in this publication do not imply the expression of any opinion whatsoever on the part of the two institutions concerning the legal status of any region, city or area or of its authorities, or concerning the delimitation of its boundaries. External links in the text are provided for the convenience of the reader and were accurate at the time of access. The two institutions take no responsibility for the continued accuracy of external website content.',
    disclaimer2: 'This publication has not been formally edited.',
    feedback: 'Comments on this report should be sent to:',
    feedbackLines: ['Research and Analysis Division, Haneul Climate Research Institute', '00 Gukjegeumyung-ro, Yeongdeungpo-gu, Seoul', 'research@hcri.example'],
  },
  regions: ['Capital Region', 'Chungcheong Region', 'Honam Region', 'Yeongnam Region', 'Gangwon and Jeju'],
  regionsShort: ['Capital', 'Chungcheong', 'Honam', 'Yeongnam', 'Gangwon·Jeju'],
  ack: {
    heading: 'Acknowledgements',
    intro: 'This research brief was prepared jointly by the Research and Analysis Division of the Haneul Climate Research Institute and the Urban Environment Team of the Urban Data Lab. The work was carried out under the supervision of Seo Jiwon, Acting Head of the Research and Analysis Division, and Park Doyun, Head of the Urban Environment Team.',
    credits: [
      { title: 'Overall coordination and content:', names: ['Seo Jiwon (Haneul Climate Research Institute)', 'Park Doyun (Urban Data Lab)', 'Choi Minseo (Haneul Climate Research Institute)'] },
      { title: 'Analysis and drafting:', names: ['Kang Harin (Haneul Climate Research Institute)'] },
      { title: 'Data and estimates:', names: ['Oh Sehyun (Haneul Climate Research Institute)', 'Lim Gaeun (Haneul Climate Research Institute)', 'Jung Woojin (Urban Data Lab)'] },
      { title: 'Graphic design and production:', names: ['Han Jiwoo (Urban Data Lab)', 'Moon Yerin (Haneul Climate Research Institute)'] },
      { title: 'Research support:', names: ['Bae Seoyun (Urban Data Lab)', 'Song Jiho (Urban Data Lab)', 'Noh Ain (Haneul Climate Research Institute)'] },
      { title: 'Administrative support:', names: ['Yu Chaewon (Haneul Climate Research Institute)'] },
    ],
    contribTitle: 'Contributions:',
    contrib: 'The Research and Analysis Division thanks the climate and environment departments of the 36 participating cities and the National Meteorological Data Centre, which provided the automatic weather station data. Special thanks go to the 1,140 citizen volunteers who took part in the late-night walking survey.',
    reviewTitle: 'Review and comments:',
    review: 'This brief benefited from the expertise and valuable comments of many colleagues at both institutions. The anonymous reviews of three external reviewers were also of great help.',
    funding: 'The production of this research brief was made possible by financial support from the fictional "Urban Resilience Fund".',
  },
  key: {
    heading: 'Key Findings',
    kpis: [
      { value: '+3.1°C', label: 'Average summer-night temperature gap between city centres and suburbs across 36 cities (2025)' },
      { value: '24 days', label: 'Average number of tropical nights at city-centre stations, 9 more than at suburban stations' },
      { value: '−0.8°C', label: 'Estimated night-time cooling effect in districts in the top 25% for street-tree density' },
    ],
    para: 'In the summer of 2025 (June to August), city-centre stations in the 36 cities were on average 3.1°C warmer at night than suburban stations in the same cities. The gap has widened every year since 2020 and is largest in the major cities of the Capital Region and the Yeongnam Region. Cities with larger gaps tended to record more tropical nights and more late-night emergency transports.',
    footnote: 'The gap is defined, for each city, as the difference in mean temperature between 21:00 and 06:00 at city-centre stations (1 km² grid cells dominated by commercial and office use) and suburban stations (grid cells with green cover of 30% or more). See Annex A.',
    fig1: 'Figure 1. Night-time temperature gap by region (°C, 2025)',
    fig2: 'Figure 2. Trend in the gap, 2020–2025 (°C)',
  },
  s1: {
    heading: '1. Background and Questions',
    p1: 'An urban heat island forms when buildings and paved surfaces slowly release at night the heat they absorbed during the day, leaving the city centre warmer than its surroundings. Because much of the harm from heatwaves stems from the thermal burden that accumulates at night rather than during the day, the night-time gap is an important public-health indicator.',
    h11: '1.1 Research Questions',
    questions: ['How large is the night-time temperature gap between centre and suburbs in the 36 cities, and how has it changed?', 'How is the gap related to tropical nights, emergency transports and electricity demand?', 'Can the effect of mitigation measures such as street trees, green roofs and permeable paving be seen in the observational data?'],
  },
  s2: {
    heading: '2. Results by Region',
    intro: 'Table 1 summarises the average gap, tropical nights, green cover and six-year trend for each region. The Capital Region, with the largest gap, has the lowest green cover, while Gangwon and Jeju, with the smallest gap, have the highest.',
    th: { region: 'Region', cities: 'Cities', delta: 'Night gap (°C)', nights: 'Tropical nights', green: 'Green cover (%)', trend: 'Trend 2020–25' },
    caption: "Table 1. Summary by region. The gap is the June–August mean for 21:00–06:00. Sources: National Meteorological Data Centre AWS, participating cities' own networks, authors' calculations.",
    regionPara: (region: string, cities: number, delta: string, nights: number) => `${region} (${cities} cities) showed an average night-time gap of ${delta}°C in 2025, and its city-centre stations recorded ${nights} tropical nights. `,
  },
  s3: {
    heading: '3. Effects of Mitigation Measures',
    intro: 'Of the 36 cities, 14 have implemented at least one of street-tree expansion, green-roof or cool-roof subsidy programmes since 2021. Figure 3 shows the difference in 2025 night-time temperature between programme and non-programme districts by type of measure.',
    fig3: 'Figure 3. Estimated night-time cooling by type of measure (°C)',
    measures: ['Street trees', 'Green roofs', 'Cool roofs', 'Permeable paving'],
    footnote: 'The cooling estimates are difference-in-differences estimates comparing programme districts with matched non-programme districts of similar density in the same city; 95% confidence intervals are given in Annex B.',
    h31: '3.1 Composition of Measures by City',
    p31: 'Figure 4 shows the composition of programme budgets in the 14 cities that implemented measures. Street-tree expansion accounts for nearly half of the total.',
    legend: ['Street trees 46%', 'Green roofs 24%', 'Cool roofs 18%', 'Permeable paving 12%'],
  },
  s4: {
    heading: '4. Methodology and Limitations',
    h41: '4.1 Data',
    p41: "We used hourly temperature data for 2020–2025 from 412 automatic weather stations of the National Meteorological Data Centre and 1,086 stations in the participating cities' own networks. Stations with a missing-data rate above 15% were excluded.",
    h42: '4.2 Definition and Estimation of the Gap',
    h43: '4.3 Limitations',
    limits: ['Because station placement differs from city to city, the absolute level of the gap should be compared across cities with caution.', 'The estimates of mitigation effects come from an observational study, so causal interpretation is limited.', 'Many cities had no network of their own before 2020, so long-term trends should be read conservatively.'],
  },
  annex: {
    bookmark: 'Annex A. List of Cities',
    heading: 'Annex A. Participating Cities and Number of Stations',
    cityName: (code: string) => `City ${code}`,
    th: { no: '#', city: 'City (anonymised)', region: 'Region', pts: 'Stations', delta: 'Gap (°C)' },
    note: 'City names have been anonymised under the terms of participation. Station counts are valid stations as of 2025.',
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface RegionRow { region: string; cities: number; delta: number; nights: number; green: number; trend: number[] }

/** 권역별 수치 (이름은 STR[lang].regions에서 채운다) */
const REGION_DATA: Array<Omit<RegionRow, 'region'>> = [
  { cities: 12, delta: 3.8, nights: 27, green: 14.2, trend: [2.9, 3.1, 3.3, 3.4, 3.6, 3.8] },
  { cities: 6, delta: 2.9, nights: 19, green: 18.7, trend: [2.2, 2.4, 2.5, 2.7, 2.8, 2.9] },
  { cities: 5, delta: 2.6, nights: 21, green: 20.1, trend: [2.0, 2.1, 2.3, 2.4, 2.5, 2.6] },
  { cities: 9, delta: 3.4, nights: 31, green: 15.9, trend: [2.6, 2.8, 3.0, 3.1, 3.3, 3.4] },
  { cities: 4, delta: 1.9, nights: 11, green: 26.4, trend: [1.4, 1.5, 1.6, 1.7, 1.8, 1.9] },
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
                  ['2020', '2021', '2022', '2023', '2024', '2025'],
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
              { header: s.s2.th.cities, field: 'cities', w: 60, align: 'right', size: 11 },
              { header: s.s2.th.delta, field: 'delta', w: 100, align: 'right', size: 11, format: (n: number) => n.toFixed(1), color: (n: number) => (n >= 3.5 ? 'danger' : n >= 2.8 ? 'caution' : 'text') },
              { header: s.s2.th.nights, field: 'nights', w: 80, align: 'right', size: 11 },
              { header: s.s2.th.green, field: 'green', w: 80, align: 'right', size: 11, format: (n: number) => n.toFixed(1) },
              { header: s.s2.th.trend, w: 120, cell: (r) => <Row px={6} py={6}><Svg src={lineChartSvg([{ values: r.trend, color: ORANGE }], 108, 30)} w={108} h={30} mode="vector" /></Row> },
            ]}
          />
          <Text size={9.5} color="muted">{s.s2.caption}</Text>
          {REGIONS.map((r, i) => (
            <Col gap={6}>
              <H2>{`2.${i + 1} ${r.region}`}</H2>
              <P>{`${s.s2.regionPara(r.region, r.cities, r.delta.toFixed(1), r.nights)}${prose(40 + i, 4, lang)}`}</P>
            </Col>
          ))}
        </Section>

        <Section bookmark={s.s3.heading} gap={10}>
          <H1>{s.s3.heading}</H1>
          <P>{s.s3.intro}</P>
          <Col gap={10} p={14} border="1 solid #E5E7EB" radius={10}>
            <Text size={11} bold>{s.s3.fig3}</Text>
            <Svg src={barChartSvg([0.8, 0.5, 0.4, 0.3], s.s3.measures, 670, 190, NAVY, 1)} w={670} h={190} mode="vector" />
          </Col>
          <P>{prose(51, 5, lang)}<Footnote>{s.s3.footnote}</Footnote></P>
          <H2>{s.s3.h31}</H2>
          <P>{s.s3.p31}</P>
          <Col gap={6}>
            <Svg src={stackedBarSvg([{ value: 46, color: NAVY }, { value: 24, color: ORANGE }, { value: 18, color: '#F59E0B' }, { value: 12, color: '#94A3B8' }], 700, 24)} w={700} h={24} mode="vector" />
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
            data={Array.from({ length: 36 }, (_, i) => ({ no: i + 1, city: s.annex.cityName(`${String.fromCharCode(65 + (i % 26))}${i >= 26 ? '2' : ''}`), region: REGIONS[i % 5]!.region, pts: 18 + ((i * 7) % 40), delta: (1.5 + ((i * 13) % 27) / 10).toFixed(1) }))}
            headerBg="#F3F4F6"
            headerSize={10.5}
            minRowH={24}
            rowDivider="0.5 solid #E5E7EB"
            columns={[
              { header: s.annex.th.no, field: 'no', w: 40, align: 'right', size: 10.5 },
              { header: s.annex.th.city, field: 'city', w: '1fr', size: 10.5 },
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
