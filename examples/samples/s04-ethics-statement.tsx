/**
 * Sample 04 — 공급망 윤리 성명서 (A4 2페이지)
 *
 * 재현한 양식: 가운데 정렬 굵은 제목 3줄, 양쪽 맞춤 본문, 밑줄 소제목, 번호 매긴 정책 목록과 링크 문구, 승인 문구.
 * 기관·정책명·문장은 가상의 "하늘대학교"로 새로 썼다.
 *  - <Flow>라 분량이 늘어도 자동으로 다음 쪽으로 넘어간다 (제목은 avoidBreakAfter)
 *  - 링크 문구는 Text link + underline (외부 URL은 가상 도메인)
 */
import { Col, Text, Flow, Section, Document } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { UnderlinedHeading, Numbered, CSS_PX } from './shared';

const KO = {
  docTitle: '하늘대학교 공급망 윤리 성명서 (2026 회계연도)',
  author: '하늘대학교',
  titleLines: ['하늘대학교', '공급망 윤리 및 강제노동 방지 성명서', '(2026 회계연도)'],
  intro1: '이 성명서는 「공급망 인권실사 촉진법」 제12조에 따라 작성되었으며, 하늘대학교가 자신의 사업과 공급망에서 강제노동·아동노동·인신매매가 발생하지 않도록 지난 회계연도에 취했고 지금도 계속 취하고 있는 조치를 설명합니다.',
  intro2: '강제노동은 채무 노동, 노예 상태에 준하는 예속, 위협에 의한 노무 강요, 인신매매를 포함합니다. 하늘대학교는 어떠한 형태의 강제노동도 용인하지 않습니다. 대학은 모든 거래 관계에서 윤리적이고 투명하게 행동하며, 공급망의 어느 단계에서도 강제노동이 발생하지 않도록 효과적인 체계와 통제를 갖추기 위해 노력합니다. 아래의 절차는 그 약속을 구체적으로 보여 줍니다.',
  intro3: '이 성명서는 2026년 11월 24일 대학운영위원회의 심의를 거쳐 2026년 12월 3일 이사회에서 승인되었습니다.',
  business: {
    h: '우리의 사업',
    p1: '하늘대학교는 1951년 「하늘대학교 설립에 관한 법률」에 따라 설립된 법인으로, 교육부에 등록된 비영리 공익법인(등록번호 HC-00417)입니다. 대학은 2015년 「공익법인법」에 따라 등록 면제 대상입니다.',
    p2: '대학은 학부·대학원 교육과 연구를 수행하는 고등교육기관으로, 11개 단과대학과 42개 학과, 9개 부설 연구소, 도서관·박물관·학술정보원 등 지원 조직으로 구성되어 있습니다. 재학생은 약 18,400명, 교직원은 약 3,100명입니다.',
    p3Before: '우리는 연구와 교육에서 탁월함을 추구하며, 지식의 창출·전수·보존 모든 면에서 세계적 수준의 기관이 되고자 합니다. 대학의 중기 발전계획(2024–2030)은',
    p3Link: '하늘대학교 발전계획 페이지',
    p3After: '에서 볼 수 있습니다.',
  },
  policies: {
    h: '우리의 정책',
    intro: '대학은 사업이 윤리적이고 투명하게 이루어지도록 여러 내부 규정을 두고 있습니다. 여기에는 다음이 포함됩니다.',
    items: [
      { text: '공익신고 보호 규정: 교직원·학생·대학에서 일하는 모든 사람(수습, 인턴, 파견 인력, 명예직 포함)이 사업이나 공급망에서 동료나 거래처가 어떻게 대우받는지에 관한 우려를 보복 걱정 없이 제기할 수 있음을 분명히 합니다. 규정 전문:', link: '공익신고 보호 규정' },
      { text: '임직원 행동 강령: 대학을 대표해 행동하는 모든 사람이 지켜야 할 행동 기준을 정합니다. 여기에는 거래처와의 관계에서의 청렴 의무와 노동 관련 법령 준수가 포함됩니다.', link: '임직원 행동 강령' },
      { text: '채용 규정: 대학은 모든 채용에서 신원과 취업 자격을 확인하고, 채용 대행 기관을 쓰는 경우 그 기관이 같은 기준을 지키는지 점검합니다. 수수료를 구직자에게 전가하는 대행 기관과는 거래하지 않습니다.', link: '' },
      { text: '조달 규정과 공급자 행동 강령: 대학과 거래하는 모든 공급자는 계약 체결 시 공급자 행동 강령에 서명해야 합니다. 강령은 강제노동·아동노동 금지, 결사의 자유, 안전한 작업 환경, 생활임금 지향을 요구합니다.', link: '공급자 행동 강령' },
      { text: '투자 윤리 규정: 대학 기금의 운용에서 강제노동 관련 위험이 확인된 기업에 대한 투자를 배제하고, 위탁 운용사에 같은 기준을 요구합니다.', link: '' },
    ],
  },
  dueDiligence: {
    h: '실사 절차',
    p1: '대학은 공급망의 강제노동 위험을 식별하고 완화하기 위해 다음 절차를 운영합니다. 신규 공급자는 등록 단계에서 자가 진단 설문에 답하고, 연간 거래액 상위 100개 공급자와 고위험 품목군(의류·청소·보안·급식·IT 하드웨어·건설) 공급자는 매년 서면 조사를 받습니다. 조사 결과 위험이 확인되면 현장 점검과 개선 계획 제출을 요구하며, 개선이 이루어지지 않으면 계약을 해지합니다.',
    p2: '2026 회계연도에는 1,284개 공급자 중 212개가 서면 조사를 받았고, 14건의 현장 점검이 이루어졌으며, 3개 공급자에게 개선 계획이 요구되었습니다. 계약 해지 사례는 없었습니다.',
  },
  risk: {
    h: '위험 평가',
    p: '대학은 조달 지출을 품목군·공급 국가·계약 형태로 분류해 위험도를 산정합니다. 가장 높은 위험으로 평가된 영역은 (1) 해외 생산 비중이 높은 실험실 소모품과 IT 하드웨어, (2) 외주 청소·경비 인력, (3) 건설 하도급입니다. 각 영역에 대해 담당 부서와 점검 주기를 정해 두었으며, 평가 결과는 매년 이사회 산하 감사위원회에 보고됩니다.',
  },
  training: {
    h: '교육',
    p: '조달·시설·인사 부서의 모든 직원은 매년 강제노동 식별과 신고 절차에 관한 교육을 이수해야 합니다. 2026 회계연도 이수율은 97%였습니다. 또한 대학은 공급자 대상 온라인 교육 자료를 제공하며, 고위험 품목군 공급자 48개 기관이 이를 이수했습니다.',
  },
  kpi: {
    h: '성과 지표',
    p1: '대학은 이 성명서의 효과를 다음 지표로 측정합니다: 공급자 행동 강령 서명률(목표 100%, 실적 99.2%), 고위험 공급자 서면 조사 완료율(목표 100%, 실적 100%), 내부 교육 이수율(목표 95%, 실적 97%), 제기된 우려 건수와 처리 기간(2건, 평균 21일).',
    p2: '대학은 다음 회계연도에 2차 공급자(공급자의 공급자)까지 서면 조사 범위를 넓히고, 공급자 포털에서 자가 진단 결과를 실시간으로 수집하는 체계를 도입할 계획입니다.',
  },
  approval: {
    h: '승인',
    p: '이 성명서는 2026년 12월 3일 하늘대학교 이사회에서 승인되었으며, 총장이 이사회를 대표하여 서명합니다.',
    signName: '이 서 연',
    signTitle: '총장, 하늘대학교',
    signDate: '2026년 12월 3일',
  },
};

const EN: typeof KO = {
  docTitle: 'Haneul University Supply Chain Ethics Statement (FY2026)',
  author: 'Haneul University',
  titleLines: ['Haneul University', 'Supply Chain Ethics and Forced Labour Prevention Statement', '(Fiscal Year 2026)'],
  intro1: 'This statement is made pursuant to Article 12 of the Supply Chain Human Rights Due Diligence Promotion Act and describes the steps Haneul University took during the past fiscal year, and continues to take, to ensure that forced labour, child labour and human trafficking do not occur in its own operations or its supply chain.',
  intro2: 'Forced labour includes debt bondage, servitude akin to slavery, labour compelled by threat, and human trafficking. Haneul University does not tolerate forced labour in any form. The University acts ethically and transparently in all its business relationships and strives to maintain effective systems and controls so that forced labour does not occur at any stage of its supply chain. The procedures below show that commitment in concrete terms.',
  intro3: 'This statement was reviewed by the University Management Committee on 24 November 2026 and approved by the Board of Trustees on 3 December 2026.',
  business: {
    h: 'Our Business',
    p1: 'Haneul University is a corporation established in 1951 under the Haneul University Establishment Act and a non-profit public-interest corporation registered with the Ministry of Education (registration no. HC-00417). The University is exempt from registration under the Public-Interest Corporations Act of 2015.',
    p2: 'The University is a higher education institution providing undergraduate and graduate education and research. It comprises 11 colleges and 42 departments, 9 affiliated research institutes, and support units including the library, museum and academic information centre. It has about 18,400 students and about 3,100 staff.',
    p3Before: 'We pursue excellence in research and education and aim to be a world-class institution in every aspect of creating, transmitting and preserving knowledge. The University\'s medium-term development plan (2024–2030) is available on the',
    p3Link: 'Haneul University strategy page',
    p3After: '.',
  },
  policies: {
    h: 'Our Policies',
    intro: 'The University maintains a number of internal policies to ensure that its business is conducted ethically and transparently. These include the following.',
    items: [
      { text: 'Whistleblowing Policy: makes clear that staff, students and everyone working at the University (including probationers, interns, agency workers and honorary appointees) may raise concerns about how colleagues or business partners are treated in our operations or supply chain without fear of retaliation. Full text:', link: 'Whistleblowing Policy' },
      { text: 'Staff Code of Conduct: sets the standards of behaviour expected of everyone acting on behalf of the University, including the duty of integrity in dealings with business partners and compliance with labour legislation.', link: 'Staff Code of Conduct' },
      { text: 'Recruitment Policy: the University verifies identity and the right to work in every appointment and, where recruitment agencies are used, checks that they meet the same standards. We do not deal with agencies that pass their fees on to job seekers.', link: '' },
      { text: 'Procurement Policy and Supplier Code of Conduct: every supplier doing business with the University must sign the Supplier Code of Conduct when the contract is concluded. The Code requires the prohibition of forced and child labour, freedom of association, a safe working environment and progress towards a living wage.', link: 'Supplier Code of Conduct' },
      { text: 'Investment Ethics Policy: excludes from the management of University funds any company in which a forced-labour risk has been identified, and requires external fund managers to apply the same standard.', link: '' },
    ],
  },
  dueDiligence: {
    h: 'Due Diligence Procedures',
    p1: 'The University operates the following procedures to identify and mitigate the risk of forced labour in its supply chain. New suppliers complete a self-assessment questionnaire at registration, and the 100 suppliers with the largest annual spend, together with suppliers in high-risk categories (apparel, cleaning, security, catering, IT hardware and construction), undergo a written survey every year. Where a risk is confirmed, we require a site inspection and a corrective action plan, and terminate the contract if no improvement is made.',
    p2: 'In FY2026, 212 of 1,284 suppliers underwent the written survey, 14 site inspections were carried out, and corrective action plans were required from 3 suppliers. No contracts were terminated.',
  },
  risk: {
    h: 'Risk Assessment',
    p: 'The University rates risk by classifying procurement spend by category, country of supply and contract type. The areas assessed as highest risk are (1) laboratory consumables and IT hardware with a high share of overseas production, (2) outsourced cleaning and security staff, and (3) construction subcontracting. A responsible department and an inspection cycle are set for each area, and the results are reported annually to the Audit Committee of the Board of Trustees.',
  },
  training: {
    h: 'Training',
    p: 'All staff in the procurement, facilities and human resources departments must complete annual training on identifying forced labour and on reporting procedures. The completion rate for FY2026 was 97%. The University also provides online training materials for suppliers, which 48 suppliers in high-risk categories have completed.',
  },
  kpi: {
    h: 'Performance Indicators',
    p1: 'The University measures the effectiveness of this statement with the following indicators: Supplier Code of Conduct signature rate (target 100%, actual 99.2%), written survey completion rate for high-risk suppliers (target 100%, actual 100%), internal training completion rate (target 95%, actual 97%), and the number of concerns raised and time to resolve them (2 cases, 21 days on average).',
    p2: 'In the next fiscal year the University plans to extend the written survey to second-tier suppliers (our suppliers\' suppliers) and to introduce a system that collects self-assessment results in real time through the supplier portal.',
  },
  approval: {
    h: 'Approval',
    p: 'This statement was approved by the Board of Trustees of Haneul University on 3 December 2026 and is signed by the President on behalf of the Board.',
    signName: 'Lee Seo-yeon',
    signTitle: 'President, Haneul University',
    signDate: '3 December 2026',
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

/** 정책 항목의 링크 URL (빈 문자열은 링크 없는 항목) — 순서는 STR.policies.items와 같다 */
const POLICY_HREFS = [
  'https://www.haneul.example/policies/whistleblowing',
  'https://www.haneul.example/policies/conduct',
  '',
  'https://www.haneul.example/policies/supplier-code',
  '',
];

const P = ({ children }: { children: string }) => <Text size={12.5} align="justify">{children}</Text>;
const Link = ({ children, href }: { children: string; href: string }) => <Text size={12.5} color="#2563EB" underline link={href}>{children}</Text>;

function build(_v: unknown, lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle} author={s.author}>
      <Flow margin={{ x: 60, y: 56 }} gap={12} footer={(i) => <Text size={9.5} color="muted" align="center">{`${i.page} / ${i.totalPages}`}</Text>}>
        <Col gap={10} pb={8}>
          {s.titleLines.map((line) => <Text size={13} bold align="center">{line}</Text>)}
        </Col>

        <P>{s.intro1}</P>
        <P>{s.intro2}</P>
        <P>{s.intro3}</P>

        <Section gap={10}>
          <UnderlinedHeading>{s.business.h}</UnderlinedHeading>
          <P>{s.business.p1}</P>
          <P>{s.business.p2}</P>
          <Text size={12.5} align="justify">
            {s.business.p3Before}{' '}
            <Link href="https://www.haneul.example/strategy">{s.business.p3Link}</Link>{s.business.p3After}
          </Text>
        </Section>

        <Section gap={10}>
          <UnderlinedHeading>{s.policies.h}</UnderlinedHeading>
          <P>{s.policies.intro}</P>
          <Numbered
            size={12.5}
            gap={10}
            items={s.policies.items.map((it, i) =>
              it.link ? (
                <Text size={12.5} align="justify">
                  {it.text}{' '}
                  <Link href={POLICY_HREFS[i]!}>{it.link}</Link>
                </Text>
              ) : (
                <Text size={12.5} align="justify">{it.text}</Text>
              ),
            )}
          />
        </Section>

        <Section gap={10}>
          <UnderlinedHeading>{s.dueDiligence.h}</UnderlinedHeading>
          <P>{s.dueDiligence.p1}</P>
          <P>{s.dueDiligence.p2}</P>
        </Section>

        <Section gap={10}>
          <UnderlinedHeading>{s.risk.h}</UnderlinedHeading>
          <P>{s.risk.p}</P>
        </Section>

        <Section gap={10}>
          <UnderlinedHeading>{s.training.h}</UnderlinedHeading>
          <P>{s.training.p}</P>
        </Section>

        <Section gap={10}>
          <UnderlinedHeading>{s.kpi.h}</UnderlinedHeading>
          <P>{s.kpi.p1}</P>
          <P>{s.kpi.p2}</P>
        </Section>

        <Section gap={10}>
          <UnderlinedHeading>{s.approval.h}</UnderlinedHeading>
          <P>{s.approval.p}</P>
          <Col gap={2} pt={16}>
            <Text size={12.5}>{s.approval.signName}</Text>
            <Text size={12.5}>{s.approval.signTitle}</Text>
            <Text size={12.5}>{s.approval.signDate}</Text>
          </Col>
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-04-ethics-statement',
  title: { en: 'Sample 04 · Supply Chain Ethics Statement (2p)', ko: 'Sample 04 · 공급망 윤리 성명서 (2p)' },
  description: {
    en: 'Centred title, justified body, underlined headings, numbered policy list with link text. Flow paginates automatically.',
    ko: '가운데 제목, justify 본문, 밑줄 소제목, 번호 정책 목록과 링크 문구. Flow 자동 페이지 넘김.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
