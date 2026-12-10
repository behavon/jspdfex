/**
 * Sample 05 — 공동텃밭 분양 100점 우선순위 체크리스트 (A4 1페이지, AcroForm)
 *
 * 쪽 구성: 기관 엠블럼 헤더 + 우상단 양식 번호, 2줄 제목, 안내문, 테두리 상자 안의 체크리스트 표(체크박스 열 · 항목명 · 증빙 코드 · 배점 · 신청 점수 입력란),
 * 두 항목 묶음 사이의 띠, 하단 합계 입력란. 기관·항목·증빙 코드·배점은 가상의 "하늘시 도시텃밭센터" 분양 추첨으로 새로 썼다.
 *  - 표의 첫 열은 cell 렌더러로 <CheckBox>, 마지막 열은 <TextField> → 실제 PDF 폼 필드가 행마다 생성된다
 *  - 두 묶음은 Table 두 개 + 가운데 띠 Row. 두 표의 열 폭이 같아 하나의 표처럼 보인다
 */
import { Col, Row, Text, Svg, Table, TextField, CheckBox, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { emblemSvg, CSS_PX } from './shared';

const KO = {
  docTitle: '공동텃밭 분양 우선순위 100점 체크리스트',
  author: '하늘시 도시텃밭센터(가상)',
  orgLine: '하늘시 도시텃밭센터 · Haneul Urban Garden Centre',
  formNo: 'HUGC 양식 3-11 (2026.09)',
  title1: '2027 공동텃밭 분양 우선순위 100점 체크리스트',
  title2: '신청 가구를 위한 점수 안내',
  intro: '100점 이상인 가구부터 텃밭을 먼저 배정합니다. 해당하는 줄에 표시하고, 신청서를 내기 전에 점수를 더해 보십시오.',
  boxTitle: '우선순위 점수 — 분양 추첨 체크리스트',
  bandHousehold: '가구 형편',
  bandActivity: '텃밭 활동과 봉사',
  col: {
    check: '표시',
    nameHead: '각 줄은 가구당 한 번만 셉니다',
    nameSub: '다음 열에 적힌 증빙의 사본을 붙이십시오',
    reqHead: '붙일 증빙',
    reqLegend1: 'L = 확인서 · R = 기록',
    reqLegend2: 'C = 카드 · W = 이웃 서명',
    pts: '점수',
    score: '신청 점수',
  },
  household: [
    '텃밭에서 1km 안에 사는 가구',
    '집에 개인 마당이나 베란다 화단이 없는 가구',
    '12세 미만 아이가 있는 가구',
    '70세 이상 가구원이 있는 가구',
    '지난 두 번의 추첨에서 모두 떨어진 가구',
    '지역 보건 간호사가 추천한 가구',
    '5층 이상 공동주택에 사는 가구',
    '주거비 지원을 받는 가구',
  ],
  activity: [
    '센터의 흙 관리 강좌를 마친 경우',
    '지난해 텃밭에서 10시간 이상 봉사한 경우',
    '이웃 가구와 한 구획을 나눠 쓰기로 한 경우',
    '수확물 일부를 동네 나눔 냉장고에 기부할 경우',
    '공동 빗물 저장조의 물만 쓰기로 한 경우',
    '부엌 음식물을 텃밭 퇴비장에서 퇴비로 만들 경우',
    '가을 정리의 날에 참여할 경우',
    '여름 어린이 텃밭 교실을 맡아 가르칠 경우',
    '텃밭 모임이나 주민 모임 회원인 경우',
    '지난해까지 밀린 텃밭 사용료가 없는 경우',
    '손 농기구를 직접 가져오는 경우 (대여 불필요)',
    '휴가철에 이웃 구획에 물을 주기로 한 경우',
  ],
  total: '신청한 우선순위 점수 합계 (1차 배정은 100점 이상):',
  note: '※ 표시란과 점수란은 PDF 뷰어에서 바로 채울 수 있는 양식 필드입니다. 인쇄해서 손으로 써도 됩니다.',
};

const EN: typeof KO = {
  docTitle: 'Community Garden Plot Ballot — 100-Point Priority Checklist',
  author: 'Haneul Urban Garden Centre (fictional)',
  orgLine: 'Haneul Urban Garden Centre',
  formNo: 'HUGC Form 3-11 (2026.09)',
  title1: '2027 Community Garden Ballot — 100-Point Priority Checklist',
  title2: 'Points Guide for Applying Households',
  intro: 'Plots go first to households with 100 priority points or more. Tick each line that applies to you and add up your points before you hand in the form.',
  boxTitle: 'Priority Points — Ballot Checklist',
  bandHousehold: 'Household circumstances',
  bandActivity: 'Gardening and volunteering',
  col: {
    check: 'Tick',
    nameHead: 'Count each line once per household',
    nameSub: 'Attach a copy of the proof shown in the next column',
    reqHead: 'Proof to attach',
    reqLegend1: 'L = letter · R = record',
    reqLegend2: 'C = card · W = witness',
    pts: 'Points',
    score: 'Claimed',
  },
  household: [
    'Lives within 1 km of the garden',
    'No private yard or balcony planter at home',
    'Household with a child under 12',
    'Household member aged 70 or over',
    'Missed out in both of the last two ballots',
    'Referred by a community health nurse',
    'Lives on the fifth floor or above',
    'Household receiving housing support',
  ],
  activity: [
    'Completed the Centre\'s soil-care workshop',
    'Gave 10+ volunteer hours at the garden last year',
    'Will share one plot with a neighbour household',
    'Will give part of the harvest to the street fridge',
    'Will water only from the shared rain tanks',
    'Will compost kitchen scraps at the garden heap',
    'Will join the autumn clean-up day',
    'Will lead a children\'s garden class in summer',
    'Member of a garden club or residents\' group',
    'No unpaid plot fees from earlier years',
    'Brings own hand tools (no loan needed)',
    'Will water a neighbour\'s plot during holidays',
  ],
  total: 'Total priority points claimed (100 needed for the first round):',
  note: '* The tick boxes and points fields can be filled in straight away in a PDF viewer, or you can print the form and write on it by hand.',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface Item { id: string; name: string; req: string; pts: number }

/** 항목명을 뺀 행 메타 (id · 증빙 코드 · 배점) — 순서는 STR.household / STR.activity와 같다 */
const HOUSEHOLD_META: Array<Omit<Item, 'name'>> = [
  { id: 'h1', req: 'R', pts: 40 },
  { id: 'h2', req: 'W', pts: 30 },
  { id: 'h3', req: 'R', pts: 30 },
  { id: 'h4', req: 'R · C', pts: 30 },
  { id: 'h5', req: 'R', pts: 30 },
  { id: 'h6', req: 'L', pts: 25 },
  { id: 'h7', req: 'R', pts: 20 },
  { id: 'h8', req: 'L · C', pts: 20 },
];

const ACTIVITY_META: Array<Omit<Item, 'name'>> = [
  { id: 'a1', req: 'C', pts: 20 },
  { id: 'a2', req: 'R', pts: 20 },
  { id: 'a3', req: 'W', pts: 15 },
  { id: 'a4', req: 'L', pts: 15 },
  { id: 'a5', req: 'W', pts: 10 },
  { id: 'a6', req: 'W', pts: 10 },
  { id: 'a7', req: 'R', pts: 10 },
  { id: 'a8', req: 'L', pts: 10 },
  { id: 'a9', req: 'C', pts: 10 },
  { id: 'a10', req: 'R', pts: 5 },
  { id: 'a11', req: 'W', pts: 5 },
  { id: 'a12', req: 'W', pts: 5 },
];

const withNames = (meta: Array<Omit<Item, 'name'>>, names: readonly string[]): Item[] => meta.map((m, i) => ({ ...m, name: names[i]! }));

const GRAY = '#E5E7EB';

function checklistTable(rows: Item[], s: typeof KO) {
  return (
    <Table<Item>
      data={rows}
      headerBg="#F3F4F6"
      headerSize={10.5}
      headerH={36}
      minRowH={21}
      border="0.75 solid #111827"
      rowDivider="0.5 solid #9CA3AF"
      colDivider="0.5 solid #9CA3AF"
      columns={[
        { header: s.col.check, w: 50, cell: (d) => <Row justify="center" align="center" py={2}><CheckBox name={`tick_${d.id}`} w={14} h={14} /></Row> },
        {
          header: (
            <Col gap={2} py={4}>
              <Text size={10.5} bold>{s.col.nameHead}</Text>
              <Text size={9} color="muted">{s.col.nameSub}</Text>
            </Col>
          ),
          w: '1fr',
          field: 'name',
          size: 10.5,
          px: 8,
        },
        {
          header: (
            <Col gap={1} py={4} align="center">
              <Text size={10} bold align="center">{s.col.reqHead}</Text>
              <Text size={8.5} color="muted" align="center">{s.col.reqLegend1}</Text>
              <Text size={8.5} color="muted" align="center">{s.col.reqLegend2}</Text>
            </Col>
          ),
          w: 128,
          field: 'req',
          align: 'center',
          size: 10.5,
        },
        { header: s.col.pts, w: 56, field: 'pts', align: 'center', size: 10.5, bold: true },
        { header: s.col.score, w: 84, cell: (d) => <Row px={6} py={2}><TextField name={`pts_${d.id}`} h={18} fontSize={10} align="right" border="0" /></Row> },
      ]}
    />
  );
}

function Band({ children }: { children: string }) {
  return (
    <Row bg={GRAY} py={5} justify="center" borderLeft="0.75 solid #111827" borderRight="0.75 solid #111827">
      <Text size={11} bold>{children}</Text>
    </Row>
  );
}

const example: FeatureExample = {
  id: 'sample-05-garden-priority-checklist',
  title: { en: 'Sample 05 · 100-Point Priority Checklist (Form)', ko: 'Sample 05 · 100점 우선순위 체크리스트 (폼)' },
  description: {
    en: 'One-page form with a CheckBox/TextField cell in every table row. Bands between the two item groups, proof-code legend header, total field.',
    ko: '표 안에 CheckBox/TextField 셀이 행마다 들어가는 1페이지 서식. 두 항목 묶음 사이의 띠, 증빙 코드 범례 헤더, 합계 입력란.',
  },
  config: { designWidth: CSS_PX.a4 },
  build: (_v, lang) => {
    const s = STR[lang];
    return (
      <Document title={s.docTitle} author={s.author}>
        <Page p={28} gap={9}>
          <Row justify="between" align="start">
            <Row gap={14} align="center">
              <Svg src={emblemSvg('#1D4ED8', 100)} w={64} h={64} mode="vector" />
              <Col gap={1}>
                <Text size={20} bold color="#1D4ED8">HUGC</Text>
                <Text size={9} color="muted">{s.orgLine}</Text>
              </Col>
            </Row>
            <Text size={9} color="muted">{s.formNo}</Text>
          </Row>

          <Col gap={2} pt={6}>
            <Text size={18} bold>{s.title1}</Text>
            <Text size={18} bold>{s.title2}</Text>
          </Col>
          <Text size={11}>{s.intro}</Text>

          <Col pt={8} gap={0}>
            <Row bg={GRAY} px={14} py={9} border="0.75 solid #111827" borderBottom="0">
              <Text size={13} bold>{s.boxTitle}</Text>
            </Row>
            <Col p={14} border="0.75 solid #111827" gap={0}>
              <Band>{s.bandHousehold}</Band>
              {checklistTable(withNames(HOUSEHOLD_META, s.household), s)}
              <Col h={8} />
              <Band>{s.bandActivity}</Band>
              {checklistTable(withNames(ACTIVITY_META, s.activity), s)}
              <Row justify="end" align="center" gap={10} pt={10}>
                <Text size={11} bold>{s.total}</Text>
                <Col w={120} border="0.75 solid #111827">
                  <TextField name="pts_total" h={26} fontSize={11} align="right" border="0" />
                </Col>
              </Row>
            </Col>
          </Col>

          <Text size={9} color="muted">{s.note}</Text>
        </Page>
      </Document>
    );
  },
};
export default example;
