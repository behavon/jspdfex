/**
 * Sample 02 — 권리 안내 포스터 (Letter 2페이지)
 *
 * 재현한 양식: 인장 + 두 줄 큰 제목, 강조 도입문, 좌우 2단 섹션(소제목 + 2열 불릿), 하단 "무엇을 할 수 있나요" 연락 격자 + QR,
 * 2쪽은 진한 띠 제목 두 개와 각 띠 아래 2단 본문. 기관·법령·문구는 가상의 "국가고용평등위원회"로 새로 썼다.
 *  - <Page paper="letter">로 용지를 예제가 직접 지정한다 (플레이그라운드 용지 선택과 무관)
 *  - 인장은 emblemSvg, QR 자리는 qrLikeSvg (둘 다 벡터)
 */
import { Col, Row, Grid, Text, Svg, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { Bullets, emblemSvg, qrLikeSvg, CSS_PX } from './shared';

const KO = {
  docTitle: '알아 두어야 할 권리 — 직장 내 차별 금지',
  author: '국가고용평등위원회(가상)',
  p1: {
    titleTop: '알아 두어야 할 권리:',
    titleMain: '직장 내 차별과 괴롭힘은 금지됩니다',
    lead: '국가고용평등위원회(NEEC)는 채용·승진·임금·해고 등 고용 전반에서 노동자를 보호하는 법률을 집행합니다. 지원 과정이나 재직 중에 차별이나 괴롭힘을 겪었다고 생각되면 위원회가 도울 수 있습니다.',
    who: {
      h: '누가 보호받나요?',
      left: ['재직자(정규·계약·파견 포함)와 퇴직자', '채용 지원자', '수습·인턴·실습생'],
      right: ['노동조합 가입 신청자와 조합원', '플랫폼·프리랜서 형태의 종속 노무 제공자'],
    },
    where: {
      h: '어떤 기관에 적용되나요?',
      left: ['상시 근로자 5인 이상 민간 사업장', '중앙·지방 공공기관과 출연기관', '사립학교와 대학(사용자로서)'],
      right: ['노동조합과 직업소개·인력공급 기관', '정부 위탁 사업을 수행하는 단체'],
    },
    grounds: {
      h: '어떤 사유의 차별이 금지되나요?',
      intro: '아래 사유를 이유로 불리하게 대우하는 것은 고용 형태와 관계없이 금지됩니다.',
      left: ['성별·혼인 여부·임신과 출산', '나이', '장애(정신적·신체적)', '출신 지역·국적·인종·피부색', '종교와 신념', '유전 정보(가족력 포함)와 건강 상태'],
      right: ['차별 신고·진정·소송에 참여한 것에 대한 보복', '동료의 신고를 돕거나 증언한 것에 대한 불이익', '학력·고용 형태를 이유로 한 합리적 이유 없는 임금 차등'],
    },
    actions: {
      h: '어떤 조치가 문제 될 수 있나요?',
      intro: '고용의 모든 단계가 해당합니다. 예를 들어:',
      left: ['채용 거부·해고·계약 갱신 거절', '괴롭힘(언어·신체·온라인 포함)', '임금·수당·복지의 차등', '업무 배치·전보·교육 기회 제한', '승진·평가에서의 불이익', '징계·대기발령·불이익한 근무 조건'],
      right: ['장애·종교·임신을 이유로 한 편의 제공 거부', '유전 정보나 건강 정보의 요구·공개', '피해 신고를 이유로 한 따돌림·위협·업무 배제', '퇴직 강요와 자발적 사직으로의 위장'],
    },
    whatToDo: {
      h: '차별을 겪었다고 생각되면 무엇을 할 수 있나요?',
      p: '차별이 있었다고 의심되면 지체 없이 위원회에 연락하십시오. 진정은 사유 발생일부터 180일(지역에 따라 300일) 안에 접수해야 합니다. 위원회는 아래 방법으로 연락할 수 있습니다.',
      online: '온라인 진정',
      onlineDesc: '위원회 공공포털에서 접수:',
      onlineUrl: 'https://portal.neec.example/complaint',
      visit: '방문',
      visitDesc: '가까운 지역사무소 (위치 안내:',
      visitUrl: 'www.neec.example/offices)',
      phone: '전화',
      phone1: '1800-0000 (무료)',
      phone2: '1800-0001 (문자 전화)',
      phone3: '1800-0002 (수어 영상 전화)',
      email: '이메일',
      emailAddr: 'help@neec.example',
      qrCaption: '진정 절차 안내 페이지',
    },
  },
  p2: {
    banner1: '공공 계약 또는 하도급을 수행하는 사업장',
    opfeIntro: '공공조달 공정고용국(OPFE)은 정부와 계약을 맺은 사업장의 차별 금지 및 적극적 고용개선 의무를 집행합니다. 공공 계약 사업장에 지원하거나 재직 중이라면 아래 사유에 따른 차별로부터 보호받습니다.',
    groundsH: '성별 · 성적 지향 · 임신 · 출신 · 종교',
    groundsP: '행정명령 제2026-4호는 공공 계약 사업장이 위 사유를 이유로 차별하는 것을 금지하고, 고용 전 단계에서 기회 균등을 보장하기 위한 개선 조치를 취하도록 요구합니다.',
    payH: '임금 정보를 묻거나 공개하는 것',
    payP: '공공 계약 사업장은 지원자나 노동자가 자신 또는 동료의 임금에 관해 묻거나, 논의하거나, 공개했다는 이유로 불이익을 줄 수 없습니다.',
    disabilityH: '장애',
    disabilityP: '고용개선법 제5장은 장애가 있는 적격 지원자와 노동자에 대한 채용·승진·해고·임금·교육 등 모든 고용 조건에서의 차별을 금지합니다. 사업장은 과도한 부담이 되지 않는 한 알려진 장애에 대해 합리적 편의를 제공해야 하며, 적극적 고용개선 조치를 시행해야 합니다.',
    veteranH: '보훈대상자 지위',
    veteranP: '보훈대상자 고용지원법은 공공 계약 사업장이 상이군경·전역 3년 이내 제대군인·참전 유공자를 이유로 차별하는 것을 금지하고, 이들의 채용·승진을 위한 개선 조치를 요구합니다.',
    retaliationH: '보복',
    retaliationP: '차별 진정을 제기하거나, OPFE 조사에 참여하거나, 차별 금지 의무에 반대 의견을 낸 것을 이유로 한 보복은 금지됩니다.',
    contactLead: '계약 사업장이 위 의무를 위반했다고 생각되는 사람은 즉시 아래로 연락하십시오.',
    addr: ['공공조달 공정고용국(OPFE)', '고용노동부', '세종특별자치시 한누리대로 000', '1800-0003 (무료)'],
    relay: '청각·언어 장애가 있는 분은 중계 서비스 711을 이용할 수 있습니다. OPFE 도움말 페이지(https://help.opfe.example)에 질문을 남기거나, 지역 사무소 연락처는 안내 페이지(https://www.opfe.example/contact)에서 확인할 수 있습니다.',
    banner2: '정부 재정지원을 받는 사업 또는 프로그램',
    originH: '출신 · 인종 · 국적 · 성별',
    originP: '차별금지기본법 제6장은 정부 재정지원을 받는 사업·프로그램에서 출신·인종·국적을 이유로 한 차별을 금지합니다. 재정지원의 주된 목적이 고용 제공인 경우, 또는 사업의 차별이 해당 프로그램의 이용자에게 차별을 일으키는 경우에는 고용 차별도 이 법의 적용을 받습니다. 같은 법 제9장은 교육 프로그램에서의 성차별을 금지합니다.',
    disabledH: '장애가 있는 사람',
    disabledP: '고용개선법 제5장 제4절은 정부 재정지원을 받는 모든 사업·프로그램에서 장애를 이유로 한 차별을 금지합니다. 차별은 재정지원을 받는 주체의 모든 활동에서 금지되며, 핵심 직무를 수행할 수 있는 장애인 지원자와 노동자에게 합리적 편의를 제공해야 합니다.',
    disabledContact: '정부 재정지원을 받는 사업에서 차별을 겪었다고 생각되면 해당 재정지원을 제공한 기관에 직접 연락하십시오.',
    revised: '(개정 2026-03-01)',
  },
};

const EN: typeof KO = {
  docTitle: 'Know Your Rights — Workplace Discrimination Is Illegal',
  author: 'National Employment Equality Commission (fictional)',
  p1: {
    titleTop: 'Know your rights:',
    titleMain: 'Discrimination and harassment are illegal',
    lead: 'The National Employment Equality Commission (NEEC) enforces laws protecting workers in hiring, promotion, pay and dismissal. If you faced discrimination or harassment when applying or at work, we can help.',
    who: {
      h: 'Who is protected?',
      left: ['Current and former employees', 'Job applicants', 'Trainees and interns'],
      right: ['Union applicants and members', 'Dependent platform/freelance workers'],
    },
    where: {
      h: 'Which organisations are covered?',
      left: ['Private employers with 5+ regular staff', 'National and local public bodies', 'Private schools and universities'],
      right: ['Unions and employment agencies', 'Bodies running government contracts'],
    },
    grounds: {
      h: 'Which grounds are prohibited?',
      intro: 'Treating someone unfavourably on the grounds below is prohibited regardless of the form of employment.',
      left: ['Sex, marital status, pregnancy', 'Age', 'Disability (any kind)', 'Regional origin, nationality, race, colour', 'Religion and belief', 'Genetic information and health status'],
      right: ['Retaliation for reporting or suing over discrimination', 'Penalising those who assist or testify in a colleague\'s report', 'Unjustified pay differences based on education or employment type'],
    },
    actions: {
      h: 'Which actions may be unlawful?',
      intro: 'Every stage of employment is covered. For example:',
      left: ['Refusal to hire, dismissal, non-renewal', 'Harassment (verbal, physical or online)', 'Differences in pay, allowances or benefits', 'Restricted assignments, transfers or training', 'Disadvantage in promotion or appraisal', 'Discipline, suspension, worse conditions'],
      right: ['Refusing accommodation for disability, religion or pregnancy', 'Demanding or disclosing genetic or health data', 'Ostracism, threats or exclusion for reporting harm', 'Forced resignation disguised as voluntary'],
    },
    whatToDo: {
      h: 'What can you do if you believe you were discriminated against?',
      p: 'If you suspect discrimination, contact the Commission without delay. A complaint must be filed within 180 days of the incident (300 days in some regions). You can reach the Commission in the following ways.',
      online: 'Online',
      onlineDesc: 'File via the public portal:',
      onlineUrl: 'https://portal.neec.example/complaint',
      visit: 'In person',
      visitDesc: 'Your nearest regional office (locations:',
      visitUrl: 'www.neec.example/offices)',
      phone: 'Phone',
      phone1: '1800-0000 (toll-free)',
      phone2: '1800-0001 (text telephone)',
      phone3: '1800-0002 (sign-language video)',
      email: 'Email',
      emailAddr: 'help@neec.example',
      qrCaption: 'Complaint procedure guide',
    },
  },
  p2: {
    banner1: 'Employers Holding Public Contracts or Subcontracts',
    opfeIntro: 'The Office of Public Procurement Fair Employment (OPFE) enforces the non-discrimination and affirmative action obligations of employers that contract with the government. If you apply to or work for a public contractor, you are protected from discrimination on the grounds below.',
    groundsH: 'Sex · Sexual Orientation · Pregnancy · Origin · Religion',
    groundsP: 'Executive Order 2026-4 prohibits public contractors from discriminating on the grounds above and requires them to take affirmative steps to ensure equal opportunity at every stage of employment.',
    payH: 'Asking About or Disclosing Pay',
    payP: 'Public contractors may not penalise applicants or workers for asking about, discussing or disclosing their own pay or that of a colleague.',
    disabilityH: 'Disability',
    disabilityP: 'Chapter 5 of the Employment Improvement Act prohibits discrimination against qualified applicants and workers with disabilities in every term of employment, including hiring, promotion, dismissal, pay and training. Employers must provide reasonable accommodation for known disabilities unless it would impose an undue burden, and must implement affirmative action measures.',
    veteranH: 'Veteran Status',
    veteranP: 'The Veterans Employment Support Act prohibits public contractors from discriminating against disabled veterans, veterans discharged within the past 3 years and war veterans, and requires affirmative steps for their recruitment and promotion.',
    retaliationH: 'Retaliation',
    retaliationP: 'Retaliation for filing a discrimination complaint, taking part in an OPFE investigation or objecting to a breach of non-discrimination obligations is prohibited.',
    contactLead: 'Anyone who believes a contractor has violated these obligations should contact the following immediately.',
    addr: ['Office of Public Procurement Fair Employment (OPFE)', 'Ministry of Employment and Labour', '000 Hannuri-daero, Sejong Special Self-Governing City', '1800-0003 (toll-free)'],
    relay: 'People with hearing or speech disabilities may use relay service 711. You can leave a question on the OPFE help page (https://help.opfe.example), or find regional office contacts on the information page (https://www.opfe.example/contact).',
    banner2: 'Programmes or Activities Receiving Government Funding',
    originH: 'Origin · Race · Nationality · Sex',
    originP: 'Chapter 6 of the Framework Act on Anti-Discrimination prohibits discrimination on the grounds of origin, race or nationality in government-funded programmes and activities. Employment discrimination is also covered where the primary purpose of the funding is to provide employment, or where it results in discrimination against the programme\'s beneficiaries. Chapter 9 of the same Act prohibits sex discrimination in education programmes.',
    disabledH: 'People with Disabilities',
    disabledP: 'Chapter 5, Section 4 of the Employment Improvement Act prohibits discrimination on the grounds of disability in every government-funded programme or activity. Discrimination is prohibited in all activities of the funded entity, which must provide reasonable accommodation to applicants and workers with disabilities who can perform the essential duties of the job.',
    disabledContact: 'If you believe you were discriminated against in a government-funded programme, contact the agency that provided the funding directly.',
    revised: '(Revised 2026-03-01)',
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const NAVY = '#1E3A8A';
const TEAL = '#0F766E';

function H({ children }: { children: string }) {
  return <Text size={19} bold color={NAVY}>{children}</Text>;
}

function TwoColBullets({ left, right }: { left: readonly string[]; right: readonly string[] }) {
  return (
    <Row gap={18}>
      <Col flex={1}><Bullets items={[...left]} size={13} gap={6} /></Col>
      <Col flex={1}><Bullets items={[...right]} size={13} gap={6} /></Col>
    </Row>
  );
}

function Banner({ children }: { children: string }) {
  return (
    <Row bg={NAVY} px={20} py={10}>
      <Text size={18} bold color="inverse">{children}</Text>
    </Row>
  );
}

function Para({ children }: { children: string }) {
  return <Text size={13} align="justify">{children}</Text>;
}

function page1(s: typeof KO) {
  const p = s.p1;
  return (
    <Page paper="letter" p={36} gap={14}>
      <Row gap={22} align="center">
        <Svg src={emblemSvg(NAVY, 120)} w={100} h={100} mode="vector" />
        <Col gap={2}>
          <Text size={28} color={NAVY}>{p.titleTop}</Text>
          <Text size={32} bold color={TEAL}>{p.titleMain}</Text>
        </Col>
      </Row>

      <Text size={14} bold color={NAVY} align="justify">{p.lead}</Text>

      <Row gap={36}>
        <Col flex={1} gap={8}>
          <H>{p.who.h}</H>
          <TwoColBullets left={p.who.left} right={p.who.right} />
        </Col>
        <Col flex={1} gap={8}>
          <H>{p.where.h}</H>
          <TwoColBullets left={p.where.left} right={p.where.right} />
        </Col>
      </Row>

      <Row gap={36}>
        <Col flex={1} gap={8}>
          <H>{p.grounds.h}</H>
          <Text size={13}>{p.grounds.intro}</Text>
          <TwoColBullets left={p.grounds.left} right={p.grounds.right} />
        </Col>
        <Col flex={1} gap={8}>
          <H>{p.actions.h}</H>
          <Text size={13}>{p.actions.intro}</Text>
          <TwoColBullets left={p.actions.left} right={p.actions.right} />
        </Col>
      </Row>

      <Col gap={8} pt={6} borderTop="2 solid #CBD5E1">
        <Col pt={10}><Text size={19} bold color={NAVY} align="center">{p.whatToDo.h}</Text></Col>
        <Para>{p.whatToDo.p}</Para>
        <Row gap={24} align="start">
          <Grid cols="90 1fr 70 1fr" gap={10} flex={1}>
            <Text size={13} bold color={NAVY}>{p.whatToDo.online}</Text>
            <Col gap={2}><Text size={13}>{p.whatToDo.onlineDesc}</Text><Text size={13} color={TEAL} underline>{p.whatToDo.onlineUrl}</Text></Col>
            <Text size={13} bold color={NAVY}>{p.whatToDo.visit}</Text>
            <Col gap={2}><Text size={13}>{p.whatToDo.visitDesc}</Text><Text size={13} color={TEAL} underline>{p.whatToDo.visitUrl}</Text></Col>
            <Text size={13} bold color={NAVY}>{p.whatToDo.phone}</Text>
            <Col gap={2}><Text size={13}>{p.whatToDo.phone1}</Text><Text size={13}>{p.whatToDo.phone2}</Text><Text size={13}>{p.whatToDo.phone3}</Text></Col>
            <Text size={13} bold color={NAVY}>{p.whatToDo.email}</Text>
            <Text size={13} color={TEAL}>{p.whatToDo.emailAddr}</Text>
          </Grid>
          <Col w={130} gap={6} align="center">
            <Svg src={qrLikeSvg(42, 100)} w={88} h={88} mode="vector" />
            <Text size={9.5} color="muted" align="center">{p.whatToDo.qrCaption}</Text>
          </Col>
        </Row>
      </Col>
    </Page>
  );
}

function page2(s: typeof KO) {
  const p = s.p2;
  return (
    <Page paper="letter" p={36} gap={14}>
      <Banner>{p.banner1}</Banner>
      <Row gap={30}>
        <Col flex={1} gap={10}>
          <Para>{p.opfeIntro}</Para>
          <Text size={14} bold color={NAVY}>{p.groundsH}</Text>
          <Para>{p.groundsP}</Para>
          <Text size={13} bold color={NAVY}>{p.payH}</Text>
          <Para>{p.payP}</Para>
          <Text size={13} bold color={NAVY}>{p.disabilityH}</Text>
          <Para>{p.disabilityP}</Para>
        </Col>
        <Col flex={1} gap={10}>
          <Text size={13} bold color={NAVY}>{p.veteranH}</Text>
          <Para>{p.veteranP}</Para>
          <Text size={13} bold color={NAVY}>{p.retaliationH}</Text>
          <Para>{p.retaliationP}</Para>
          <Para>{p.contactLead}</Para>
          <Col gap={1} pl={6}>
            {p.addr.map((line) => <Text size={13}>{line}</Text>)}
          </Col>
          <Para>{p.relay}</Para>
        </Col>
      </Row>

      <Banner>{p.banner2}</Banner>
      <Row gap={30}>
        <Col flex={1} gap={10}>
          <Text size={13} bold color={NAVY}>{p.originH}</Text>
          <Para>{p.originP}</Para>
        </Col>
        <Col flex={1} gap={10}>
          <Text size={13} bold color={NAVY}>{p.disabledH}</Text>
          <Para>{p.disabledP}</Para>
          <Para>{p.disabledContact}</Para>
        </Col>
      </Row>
      <Text size={10} color="muted" align="right">{p.revised}</Text>
    </Page>
  );
}

const example: FeatureExample = {
  id: 'sample-02-rights-poster',
  title: { en: 'Sample 02 · Rights Poster (Letter 2p)', ko: 'Sample 02 · 권리 안내 포스터 (Letter 2p)' },
  description: {
    en: 'Emblem + two-line title, two-column bullet sections, contact grid + QR-like vector, page 2 with dark banners and two-column body. Page specifies letter paper itself.',
    ko: '인장 + 두 줄 제목, 2단 불릿 섹션, 연락 격자 + QR 모양 벡터, 2쪽 진한 띠 제목과 2단 본문. Page가 letter 용지를 직접 지정.',
  },
  config: { designWidth: CSS_PX.letter },
  build: (_v, lang) => {
    const s = STR[lang];
    return (
      <Document title={s.docTitle} author={s.author}>
        {page1(s)}
        {page2(s)}
      </Document>
    );
  },
};
export default example;
