/**
 * Sample 05 — 100점 신원 확인 체크리스트 (A4 1페이지, AcroForm)
 *
 * 재현한 양식: 기관 엠블럼 헤더 + 우상단 양식 번호, 3줄 제목, 안내문, 테두리 상자 안의 체크리스트 표(체크박스 열 · 서류명 · 요건 코드 · 배점 · 획득 점수 입력란),
 * 1차/2차 서류 구분 띠, 하단 합계 입력란. 기관·서류 목록·배점은 가상의 "국립 디지털신원원"으로 새로 썼다.
 *  - 표의 첫 열은 cell 렌더러로 <CheckBox>, 마지막 열은 <TextField> → 실제 PDF 폼 필드가 행마다 생성된다
 *  - 1차/2차는 Table 두 개 + 가운데 띠 Row. 두 표의 열 폭이 같아 하나의 표처럼 보인다
 */
import { Col, Row, Text, Svg, Table, TextField, CheckBox, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { emblemSvg, CSS_PX } from './shared';

const KO = {
  docTitle: '온라인 계정 본인확인 100점 체크리스트',
  author: '국립 디지털신원원(가상)',
  orgLine: '국립 디지털신원원 · National Digital Identity Agency',
  formNo: 'NDIA 양식 7-02 (2026.09)',
  title1: '온라인 계정 본인확인 (OAV) 100점 체크리스트',
  title2: '신원 확인 서류 안내',
  intro: '신청서와 함께 합계 100점 이상의 신원 확인 서류를 제출해야 합니다. 제출할 서류를 준비하면서 이 체크리스트를 사용하십시오.',
  boxTitle: '신원 확인 서류 — 100점 체크리스트',
  bandPrimary: '1차 서류',
  bandSecondary: '2차 서류',
  col: {
    check: '체크',
    nameHead: '1차 서류를 최소 1종 반드시 제출해야 합니다',
    nameSub: '외국어 서류는 공증 번역본을 함께 제출',
    reqHead: '서류에 있어야 하는 정보',
    reqLegend1: 'N = 이름 · P = 사진',
    reqLegend2: 'A = 주소 · S = 서명',
    pts: '배점',
    score: '획득 점수',
  },
  primary: [
    '여권 (유효기간 내)',
    '주민등록증 또는 운전면허증 (유효기간 내, 사진 포함)',
    '출생증명서 원본 (발급 기관 직인 포함)',
    '국적 취득 증서',
    '외국인등록증 · 영주증 · 난민인정증명서 (정부 발급, 사진 포함)',
    '공무원증 · 군인 신분증 (현직)',
    '학생증 (현재 재학 중인 고등교육기관 발급, 사진 포함)',
    '국가 자격증 (사진 포함, 예: 의료인 면허증)',
  ],
  secondary: [
    '복지 급여 수급자 카드 (사진 포함)',
    '건강보험증 또는 장기요양인정서',
    '신용카드 · 체크카드 (서명 포함)',
    '은행 통장 또는 계좌 거래내역서 (최근 3개월)',
    '혼인관계증명서 · 가족관계증명서',
    '개명 허가 결정문',
    '임대차계약서 또는 등기부등본 (현 주소)',
    '지방세 · 국세 납세증명서 (최근 1년)',
    '공공요금 고지서 (전기 · 가스 · 통신, 최근 12개월 이내)',
    '재직증명서 · 경력증명서 (최근 3개월 이내 발급)',
    '보험증권 (자동차 · 주택, 현 주소 기재)',
    '해외 발급 서류 (공증 번역 첨부 시에만 인정)',
  ],
  total: '제출 서류 점수 합계 (최소 100점):',
  note: '※ 체크박스와 점수란은 PDF 뷰어에서 직접 입력할 수 있는 양식 필드입니다. 인쇄 후 수기로 작성해도 됩니다.',
};

const EN: typeof KO = {
  docTitle: 'Online Account Verification 100-Point Checklist',
  author: 'National Digital Identity Agency (fictional)',
  orgLine: 'National Digital Identity Agency',
  formNo: 'NDIA Form 7-02 (2026.09)',
  title1: 'Online Account Verification (OAV) 100-Point Checklist',
  title2: 'Guide to Identity Documents',
  intro: 'Submit identity documents totalling at least 100 points with your application. Use this checklist to prepare them.',
  boxTitle: 'Identity Documents — 100-Point Checklist',
  bandPrimary: 'Primary documents',
  bandSecondary: 'Secondary documents',
  col: {
    check: 'Check',
    nameHead: 'At least one primary document must be submitted',
    nameSub: 'Foreign-language documents need a notarised translation',
    reqHead: 'Required details',
    reqLegend1: 'N = name · P = photo',
    reqLegend2: 'A = address · S = signed',
    pts: 'Points',
    score: 'Score',
  },
  primary: [
    'Passport (valid)',
    'National ID or driver\'s licence (valid, with photo)',
    'Original birth certificate (with issuing seal)',
    'Certificate of citizenship',
    'Alien registration, residence or refugee card (photo)',
    'Government or military ID card (current)',
    'Student ID, current tertiary institution (with photo)',
    'National licence with photo (e.g. medical licence)',
  ],
  secondary: [
    'Welfare benefit recipient card (with photo)',
    'Health insurance card or long-term care certificate',
    'Credit or debit card (signed)',
    'Bank passbook or account statement (last 3 months)',
    'Marriage or family relationship certificate',
    'Court order approving a change of name',
    'Lease or property title deed (current address)',
    'Local or national tax certificate (last year)',
    'Utility bill (power, gas, telecom; within 12 months)',
    'Employment certificate (issued within 3 months)',
    'Insurance policy (car or home, current address)',
    'Overseas document (only with notarised translation)',
  ],
  total: 'Total points of submitted documents (minimum 100):',
  note: '* The check boxes and score fields can be filled in directly in a PDF viewer. You may also print the form and complete it by hand.',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface Doc { id: string; name: string; req: string; pts: number }

/** 서류명을 뺀 행 메타 (id · 요건 코드 · 배점) — 순서는 STR.primary / STR.secondary와 같다 */
const PRIMARY_META: Array<Omit<Doc, 'name'>> = [
  { id: 'p1', req: 'N · P', pts: 70 },
  { id: 'p2', req: 'N · P', pts: 70 },
  { id: 'p3', req: 'N', pts: 70 },
  { id: 'p4', req: 'N', pts: 70 },
  { id: 'p5', req: 'N · P', pts: 70 },
  { id: 'p6', req: 'N · P', pts: 40 },
  { id: 'p7', req: 'N · P', pts: 40 },
  { id: 'p8', req: 'N · P', pts: 40 },
];

const SECONDARY_META: Array<Omit<Doc, 'name'>> = [
  { id: 's1', req: 'N · A', pts: 40 },
  { id: 's2', req: 'N', pts: 25 },
  { id: 's3', req: 'N · S', pts: 25 },
  { id: 's4', req: 'N · A', pts: 25 },
  { id: 's5', req: 'N', pts: 25 },
  { id: 's6', req: 'N', pts: 25 },
  { id: 's7', req: 'N · A', pts: 25 },
  { id: 's8', req: 'N · A', pts: 25 },
  { id: 's9', req: 'N · A', pts: 20 },
  { id: 's10', req: 'N', pts: 20 },
  { id: 's11', req: 'N · A', pts: 20 },
  { id: 's12', req: 'N', pts: 20 },
];

const withNames = (meta: Array<Omit<Doc, 'name'>>, names: readonly string[]): Doc[] => meta.map((m, i) => ({ ...m, name: names[i]! }));

const GRAY = '#E5E7EB';

function checklistTable(rows: Doc[], s: typeof KO) {
  return (
    <Table<Doc>
      data={rows}
      headerBg="#F3F4F6"
      headerSize={10.5}
      headerH={36}
      minRowH={21}
      border="0.75 solid #111827"
      rowDivider="0.5 solid #9CA3AF"
      colDivider="0.5 solid #9CA3AF"
      columns={[
        { header: s.col.check, w: 50, cell: (d) => <Row justify="center" align="center" py={2}><CheckBox name={`doc_${d.id}`} w={14} h={14} /></Row> },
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
  id: 'sample-05-id-checklist',
  title: { en: 'Sample 05 · 100-Point Identity Checklist (Form)', ko: 'Sample 05 · 100점 신원 확인 체크리스트 (폼)' },
  description: {
    en: 'One-page form with a CheckBox/TextField cell in every table row. Primary/secondary bands, requirement-code legend header, total field.',
    ko: '표 안에 CheckBox/TextField 셀이 행마다 들어가는 1페이지 서식. 1차/2차 띠, 요건 코드 범례 헤더, 합계 입력란.',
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
                <Text size={20} bold color="#1D4ED8">NDIA</Text>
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
              <Band>{s.bandPrimary}</Band>
              {checklistTable(withNames(PRIMARY_META, s.primary), s)}
              <Col h={8} />
              <Band>{s.bandSecondary}</Band>
              {checklistTable(withNames(SECONDARY_META, s.secondary), s)}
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
