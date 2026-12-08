/**
 * Sample 06 — 입법조사 현황보고 (A4, 표지 + 문서 정보 쪽 + 목차 + 본문 + 부록 표)
 *
 * 재현한 양식: 세리프 느낌의 절제된 표지(좌측 기관명, 가운데 엠블럼, 우측 기관 명칭, 괘선 사이 "현황보고", 제목, 하단 © + 문서번호),
 * 2쪽 문서 정보(문서번호 · 완료일 · 담당 부서)와 하단 면책 문구, 3쪽 목차(TableOfContents), 번호 매긴 절과 각주, 부록의 제재 목록 표.
 * 기관·주제·내용은 가상의 "국회 입법연구서비스"와 "디지털 플랫폼 공정경쟁 규율의 국제 비교"로 새로 썼다.
 *  - 머리글: 좌 "입법연구서비스" · 가운데 "현황보고 / 문서번호" · 우 "쪽 n". Flow header(info)로 구현
 *  - 목차는 <TableOfContents>가 뒤따르는 Flow의 Section 북마크 페이지를 읽어 채운다
 *  - 사용자에게 보이는 문자열은 전부 STR[lang]에서 꺼낸다 (영문 기본, 한글 보조)
 */
import { Col, Row, Text, Svg, Table, Footnote, Document, Page, Flow, Section, TableOfContents } from 'behavon-jspdfex';
import type { FeatureExample, PaperVariant, Lang } from '../features/types';
import { Bullets, emblemSvg, prose, designHeight, CSS_PX } from './shared';

const DOC_NO = 'LRS 4 - 3000 - 118/26';

// ---------------------------------------------------------------------------
// 문자열 표 — 두 언어가 같은 모양을 가진다
// ---------------------------------------------------------------------------

const KO = {
  org: '입법연구서비스',
  orgFull: '국회 입법연구서비스',
  assembly: '국회',
  title: '디지털 플랫폼 공정경쟁 규율의 국제 비교',
  docType: '현황보고',
  pageLabel: (n: number) => `쪽 ${n}`,
  info: {
    docNoLabel: '문서번호:',
    doneLabel: '작업 완료일:',
    done: '2026년 11월 20일',
    deptLabel: '담당 부서:',
    dept: 'LRS 4: 경제·산업, 공정거래, 정보통신 및 디지털 정책',
    disclaimer: '국회 입법연구서비스는 국회의원의 의정 활동을 지원합니다. 작성물은 국회의 공식 견해를 담지 않으며, 작성 당시의 사실관계와 전문적 분석을 반영합니다. 작성자는 소속 부서장과 함께 전문적 책임을 집니다. 작성물은 의뢰한 의원이나 위원회의 특정 질의에 답하기 위해 준비되므로 보고 시점의 정보만을 담으며, 의뢰 범위 밖의 쟁점은 다루지 않을 수 있습니다. 작성물의 외부 공개는 작성 부서와 협의한 뒤 출처를 밝히는 조건으로만 허용됩니다. 작성물 안의 외부 자료 인용은 그 자료의 저작권 조건을 따릅니다. 이 문서는 가상의 예제이며 실제 기관 문서가 아닙니다.',
  },
  toc: '목차',
  s1: {
    heading: '1. 서론',
    p1: '디지털 플랫폼의 시장 지배력에 대응하기 위해 주요 법역은 2020년 이후 사후적 경쟁법 집행과 별도로 사전 규율(ex ante regulation)을 도입하거나 도입을 논의해 왔습니다. 이 현황보고는 의뢰 질의에 따라 (1) 사전 규율을 입법한 법역의 제도 설계, (2) 규율 대상 지정 기준과 의무의 범위, (3) 정기적 재검토와 평가 절차, (4) 학계의 효과 논의를 정리합니다.',
    fn1: '의뢰 질의: "디지털 플랫폼 사전 규율을 도입한 국가의 제도와 평가 체계를 비교해 달라" (2026년 10월 28일 접수).',
  },
  s2: {
    heading: '2. 주요 법역의 사전 규율',
    h21: '2.1 유럽연합: 디지털시장법',
    p21: '디지털시장법은 "핵심 플랫폼 서비스"를 제공하면서 매출·이용자 수 기준을 충족하는 사업자를 게이트키퍼로 지정하고, 지정 사업자에게 자사우대 금지·상호운용성·데이터 이동권 보장 등 행위 의무를 사전에 부과합니다. 의무 위반에는 전 세계 매출의 최대 10%(반복 시 20%)의 과징금이 가능합니다.',
    fn21: '지정 기준은 유럽경제지역 연매출 75억 유로 또는 시가총액 750억 유로, 월간 이용자 4,500만 명 및 연간 사업 이용자 1만 명 이상이다(가상의 예제 수치가 아닌 공개 기준 요약).',
    h211: '2.1.1 지정 절차와 의무',
    h212: '2.1.2 집행 체계',
    h22: '2.2 영국: 전략적 시장 지위 제도',
    p22: '영국은 경쟁시장청 산하 디지털시장국이 "전략적 시장 지위"를 가진 사업자를 지정하고 사업자별 맞춤형 행위 요건을 부과하는 방식을 택했습니다. 유럽연합의 일률적 의무 목록과 달리 사업자·서비스별로 요건이 설계된다는 점이 특징입니다.',
    h23: '2.3 일본과 독일',
    h24: '2.4 입법 논의 중인 법역',
    p24: '인도·브라질·튀르키예는 유럽연합 모델을 참고한 법안을 심의 중이며, 미국은 연방 차원의 입법이 성립하지 않은 채 반독점 소송이 규율의 중심을 이루고 있습니다. 부록의 표는 2026년 11월 기준 현황을 정리한 것입니다.',
  },
  s3: {
    heading: '3. 정기적 재검토와 평가',
    h31: '3.1 법정 재검토 조항',
    p31: '사전 규율을 도입한 법역은 대부분 법률에 재검토 조항을 두어 일정 주기로 의무의 적정성, 지정 기준, 시장 변화를 평가하도록 하고 있습니다. 재검토 주체는 집행 당국 또는 독립 평가기관이며, 결과는 의회에 보고됩니다.',
    bullets: ['유럽연합: 집행위원회가 3년마다 평가 보고서를 유럽의회와 이사회에 제출', '영국: 5년마다 제도 전반 재검토, 지정은 5년 단위 갱신', '일본: 시행 3년 후 시행 상황 검토 후 필요한 조치', '독일: 연방카르텔청의 정기 활동 보고에 포함'],
    h32: '3.2 정부의 평가 보고',
    fn32: '평가 보고서의 공개 범위는 법역마다 다르다. 유럽연합은 전문을 공개하지만, 일부 법역은 요약본만 공개한다.',
  },
  s4: {
    heading: '4. 학계의 효과 논의',
    p4: '사전 규율의 효과에 관한 경제학·법학 문헌은 (1) 혁신 유인에 미치는 영향, (2) 규율 비용과 집행 역량, (3) 소비자 후생의 측정 가능성이라는 세 축으로 나뉩니다. 초기 실증 연구는 일부 의무(예: 기본 설정 선택 화면)가 경쟁 사업자의 점유율에 미친 효과가 제한적이었다고 보고합니다.',
  },
  s5: {
    heading: '5. 부록: 법역별 규율 현황표',
    p5: '아래 표는 2026년 11월 기준 주요 법역의 디지털 플랫폼 사전 규율 입법 현황을 정리한 것입니다. "심의 중"은 법안이 의회에 제출되었으나 성립하지 않은 상태를 뜻합니다.',
    th: { no: '#', jurisdiction: '법역', law: '법률', since: '시행', scope: '규율 대상', review: '재검토' },
    measures: [
      { jurisdiction: '유럽연합', law: '디지털시장법(DMA)', since: '2023-05', scope: '게이트키퍼 지정 플랫폼의 사전 의무', review: '3년마다' },
      { jurisdiction: '영국', law: '디지털시장·경쟁·소비자법', since: '2025-01', scope: '전략적 시장 지위 사업자 행위 요건', review: '5년마다' },
      { jurisdiction: '일본', law: '스마트폰 소프트웨어 경쟁촉진법', since: '2025-12', scope: '모바일 OS·앱스토어·브라우저', review: '시행 3년 후' },
      { jurisdiction: '독일', law: '경쟁제한방지법 제19a조', since: '2021-01', scope: '시장 전반에 걸친 압도적 중요성 사업자', review: '연방카르텔청 보고' },
      { jurisdiction: '호주', law: '뉴스미디어 교섭 규약', since: '2021-03', scope: '뉴스 콘텐츠 대가 교섭', review: '1년 후 재검토 완료' },
      { jurisdiction: '인도', law: '디지털경쟁법(안)', since: '심의 중', scope: '체계적 중요 디지털 사업자', review: '—' },
      { jurisdiction: '브라질', law: '디지털 플랫폼 경쟁법(안)', since: '심의 중', scope: '체계적 관련성 사업자', review: '—' },
      { jurisdiction: '튀르키예', law: '경쟁법 개정안', since: '심의 중', scope: '핵심 플랫폼 서비스', review: '—' },
      { jurisdiction: '한국(참고)', law: '공정거래법 집행 + 자율규제', since: '2023-', scope: '사후 규율 중심', review: '—' },
      { jurisdiction: '미국', law: '연방 입법 미성립 · 소송 중심', since: '—', scope: '반독점 소송(검색·앱스토어·광고)', review: '—' },
    ],
    caption: '출처: 각 법역 공식 관보와 의회 자료를 연구진이 정리(가상의 예제용 요약). 시행일은 주요 의무의 적용 개시일 기준.',
  },
};

const EN: typeof KO = {
  org: 'Legislative Research Service',
  orgFull: 'National Assembly Legislative Research Service (LRS)',
  assembly: 'National Assembly',
  title: 'Fair Competition Rules for Digital Platforms: An International Comparison',
  docType: 'Status Report',
  pageLabel: (n: number) => `Page ${n}`,
  info: {
    docNoLabel: 'Document no.:',
    doneLabel: 'Completed on:',
    done: '20 November 2026',
    deptLabel: 'Responsible section:',
    dept: 'LRS 4: Economy and Industry, Fair Trade, ICT and Digital Policy',
    disclaimer: 'The National Assembly Legislative Research Service supports Members of the National Assembly in their parliamentary work. Its papers do not represent the official view of the National Assembly; they reflect the facts and professional analysis available at the time of writing. The authors bear professional responsibility together with the head of their section. Because a paper is prepared to answer a specific question from the requesting Member or committee, it contains only the information available at the time of reporting and may not address issues outside the scope of the request. External release of a paper is permitted only after consultation with the authoring section and on condition that the source is acknowledged. Quotations of external material within a paper are subject to the copyright terms of that material. This document is a fictional example and not an actual institutional document.',
  },
  toc: 'Contents',
  s1: {
    heading: '1. Introduction',
    p1: 'Since 2020, major jurisdictions have introduced, or debated introducing, ex ante regulation of digital platforms alongside ex post competition enforcement in response to platform market power. In accordance with the request, this status report summarises (1) the institutional design in jurisdictions that have legislated ex ante rules, (2) the designation criteria and the scope of obligations, (3) the procedures for periodic review and evaluation, and (4) the academic debate on effectiveness.',
    fn1: 'Request: "Compare the regimes and evaluation systems of countries that have introduced ex ante regulation of digital platforms" (received 28 October 2026).',
  },
  s2: {
    heading: '2. Ex Ante Regulation in Major Jurisdictions',
    h21: '2.1 European Union: Digital Markets Act',
    p21: 'The Digital Markets Act designates as gatekeepers undertakings that provide "core platform services" and meet turnover and user-number thresholds, and imposes conduct obligations on them in advance, including bans on self-preferencing and requirements for interoperability and data portability. Infringements can be fined up to 10% of worldwide turnover (20% for repeat infringements).',
    fn21: 'The designation thresholds are annual EEA turnover of EUR 7.5 billion or market capitalisation of EUR 75 billion, together with 45 million monthly end users and 10,000 yearly business users (a summary of the published criteria, not fictional example figures).',
    h211: '2.1.1 Designation Procedure and Obligations',
    h212: '2.1.2 Enforcement Framework',
    h22: '2.2 United Kingdom: Strategic Market Status Regime',
    p22: 'The United Kingdom chose a model in which the Digital Markets Unit within the Competition and Markets Authority designates undertakings with "strategic market status" and imposes tailored conduct requirements on each. Unlike the uniform list of obligations in the European Union, the requirements are designed firm by firm and service by service.',
    h23: '2.3 Japan and Germany',
    h24: '2.4 Jurisdictions with Legislation under Consideration',
    p24: 'India, Brazil and Türkiye are deliberating bills modelled on the European Union approach, while in the United States no federal legislation has been enacted and antitrust litigation remains the centre of regulation. The table in the annex summarises the position as of November 2026.',
  },
  s3: {
    heading: '3. Periodic Review and Evaluation',
    h31: '3.1 Statutory Review Clauses',
    p31: 'Most jurisdictions that have introduced ex ante regulation include a review clause in the statute requiring the appropriateness of the obligations, the designation criteria and market developments to be evaluated at regular intervals. The review is carried out by the enforcement authority or an independent evaluation body, and the results are reported to the legislature.',
    bullets: ['European Union: the Commission submits an evaluation report to the European Parliament and the Council every three years', 'United Kingdom: a full review of the regime every five years; designations renewed in five-year cycles', 'Japan: review of implementation three years after entry into force, followed by any necessary measures', "Germany: included in the Bundeskartellamt's periodic activity report"],
    h32: '3.2 Government Evaluation Reports',
    fn32: 'The extent to which evaluation reports are published differs by jurisdiction. The European Union publishes the full text, whereas some jurisdictions publish only a summary.',
  },
  s4: {
    heading: '4. Academic Debate on Effectiveness',
    p4: "The economic and legal literature on the effects of ex ante regulation falls along three axes: (1) the impact on incentives to innovate, (2) regulatory cost and enforcement capacity, and (3) the measurability of consumer welfare. Early empirical studies report that some obligations (for example, default choice screens) had only a limited effect on competitors' market shares.",
  },
  s5: {
    heading: '5. Annex: Regulatory Status by Jurisdiction',
    p5: 'The table below summarises the status of ex ante digital platform legislation in major jurisdictions as of November 2026. "Pending" means that a bill has been introduced in the legislature but has not been enacted.',
    th: { no: '#', jurisdiction: 'Jurisdiction', law: 'Law', since: 'In force', scope: 'Scope', review: 'Review' },
    measures: [
      { jurisdiction: 'European Union', law: 'Digital Markets Act (DMA)', since: '2023-05', scope: 'Ex ante obligations for designated gatekeeper platforms', review: 'Every 3 years' },
      { jurisdiction: 'United Kingdom', law: 'Digital Markets, Competition and Consumers Act', since: '2025-01', scope: 'Conduct requirements for firms with strategic market status', review: 'Every 5 years' },
      { jurisdiction: 'Japan', law: 'Mobile Software Competition Act', since: '2025-12', scope: 'Mobile OS, app stores and browsers', review: '3 years after entry into force' },
      { jurisdiction: 'Germany', law: 'Section 19a, Act against Restraints of Competition', since: '2021-01', scope: 'Undertakings of paramount significance across markets', review: 'Bundeskartellamt reporting' },
      { jurisdiction: 'Australia', law: 'News Media Bargaining Code', since: '2021-03', scope: 'Bargaining over payment for news content', review: 'Review completed after 1 year' },
      { jurisdiction: 'India', law: 'Digital Competition Bill', since: 'Pending', scope: 'Systemically significant digital enterprises', review: '—' },
      { jurisdiction: 'Brazil', law: 'Digital Platform Competition Bill', since: 'Pending', scope: 'Undertakings of systemic relevance', review: '—' },
      { jurisdiction: 'Türkiye', law: 'Competition Act amendment bill', since: 'Pending', scope: 'Core platform services', review: '—' },
      { jurisdiction: 'Korea (reference)', law: 'Fair Trade Act enforcement + self-regulation', since: '2023-', scope: 'Primarily ex post regulation', review: '—' },
      { jurisdiction: 'United States', law: 'No federal legislation; litigation-led', since: '—', scope: 'Antitrust suits (search, app stores, advertising)', review: '—' },
    ],
    caption: 'Source: official gazettes and parliamentary records of each jurisdiction, compiled by the authors (fictional example summary). Dates of entry into force refer to the start of application of the main obligations.',
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface Measure { no: number; jurisdiction: string; law: string; since: string; scope: string; review: string }

const P = ({ children }: { children: string | Array<string | ReturnType<typeof Text>> }) => <Text size={12} align="justify" lineHeight={1.5}>{children}</Text>;
const H1 = ({ children }: { children: string }) => <Text size={15} bold breakPolicy="avoidBreakAfter">{children}</Text>;
const H2 = ({ children }: { children: string }) => <Text size={13} bold breakPolicy="avoidBreakAfter">{children}</Text>;
const H3 = ({ children }: { children: string }) => <Text size={12} bold breakPolicy="avoidBreakAfter">{children}</Text>;

function Rule() {
  return <Col h={1} bg="#374151" />;
}

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const MEASURES: Measure[] = s.s5.measures.map((m, i) => ({ no: i + 1, ...m }));
  const PAD = 56;
  const pageH = designHeight(v, CSS_PX.a4);
  const header = (i: { page: number }) => (
    <Row justify="between" align="start" pb={14} borderBottom="0.5 solid #9CA3AF">
      <Text size={10} flex={1}>{s.org}</Text>
      <Col align="start" flex={1}><Text size={10}>{s.docType}</Text><Text size={10}>{DOC_NO}</Text></Col>
      <Text size={10} align="right" flex={1}>{s.pageLabel(i.page)}</Text>
    </Row>
  );

  return (
    <Document title={`${s.title} — ${s.docType}`} author={s.orgFull}>
      {/* 표지 */}
      <Page p={PAD} gap={0}>
        <Row justify="between" align="center">
          <Text size={12} bold flex={1}>{s.org}</Text>
          <Svg src={emblemSvg('#111827', 120)} w={80} h={80} mode="vector" />
          <Text size={20} align="right" flex={1}>{s.assembly}</Text>
        </Row>
        <Col pt={70} gap={0}>
          <Rule />
          <Col py={16}><Text size={15} bold>{s.docType}</Text></Col>
          <Rule />
          <Col pt={40}><Text size={15} bold>{s.title}</Text></Col>
        </Col>
        <Col h={pageH - PAD * 2 - 80 - 70 - 1 - 60 - 1 - 40 - 24 - 60} />
        <Col gap={8}>
          <Rule />
          <Row justify="between">
            <Text size={10} bold>{`© 2026 ${s.orgFull}`}</Text>
            <Text size={10} bold>{DOC_NO}</Text>
          </Row>
        </Col>
      </Page>

      {/* 문서 정보 */}
      <Page p={PAD} gap={0}>
        {header({ page: 2 })}
        <Col pt={60} gap={30}>
          <Text size={14} bold>{s.title}</Text>
          <Col gap={4}>
            <Row gap={20}><Text size={12} w={150}>{s.info.docNoLabel}</Text><Text size={12} flex={1}>{DOC_NO}</Text></Row>
            <Row gap={20}><Text size={12} w={150}>{s.info.doneLabel}</Text><Text size={12} flex={1}>{s.info.done}</Text></Row>
            <Row gap={20}><Text size={12} w={150}>{s.info.deptLabel}</Text><Text size={12} flex={1}>{s.info.dept}</Text></Row>
          </Col>
        </Col>
        <Col h={pageH - PAD * 2 - 60 - 40 - 150 - 230} />
        <Col gap={0} pt={10} borderTop="0.5 solid #9CA3AF">
          <Text size={9.5} align="justify" lineHeight={1.4}>{s.info.disclaimer}</Text>
        </Col>
      </Page>

      {/* 목차 */}
      <Page p={PAD} gap={0}>
        {header({ page: 3 })}
        <Col pt={60} gap={20}>
          <Text size={13} bold>{s.toc}</Text>
          <TableOfContents size={12} rowGap={10} indent={28} />
        </Col>
      </Page>

      {/* 본문 */}
      <Flow margin={{ x: PAD, top: 56, bottom: 64 }} gap={12} header={header}>
        <Section bookmark={s.s1.heading} gap={10}>
          <H1>{s.s1.heading}</H1>
          <P>
            {s.s1.p1}
            <Footnote>{s.s1.fn1}</Footnote>
          </P>
          <P>{prose(101, 5, lang)}</P>
        </Section>

        <Section bookmark={s.s2.heading} gap={10}>
          <H1>{s.s2.heading}</H1>
          <P>{prose(102, 4, lang)}</P>
          <Section bookmark={s.s2.h21} gap={8}>
            <H2>{s.s2.h21}</H2>
            <P>
              {s.s2.p21}
              <Footnote>{s.s2.fn21}</Footnote>
            </P>
            <Section bookmark={s.s2.h211} gap={6}>
              <H3>{s.s2.h211}</H3>
              <P>{prose(103, 6, lang)}</P>
            </Section>
            <Section bookmark={s.s2.h212} gap={6}>
              <H3>{s.s2.h212}</H3>
              <P>{prose(104, 5, lang)}</P>
            </Section>
          </Section>
          <Section bookmark={s.s2.h22} gap={8}>
            <H2>{s.s2.h22}</H2>
            <P>{s.s2.p22}</P>
            <P>{prose(105, 5, lang)}</P>
          </Section>
          <Section bookmark={s.s2.h23} gap={8}>
            <H2>{s.s2.h23}</H2>
            <P>{prose(106, 5, lang)}</P>
            <P>{prose(107, 4, lang)}</P>
          </Section>
          <Section bookmark={s.s2.h24} gap={8}>
            <H2>{s.s2.h24}</H2>
            <P>{s.s2.p24}</P>
            <P>{prose(108, 5, lang)}</P>
          </Section>
        </Section>

        <Section bookmark={s.s3.heading} gap={10}>
          <H1>{s.s3.heading}</H1>
          <P>{prose(109, 4, lang)}</P>
          <Section bookmark={s.s3.h31} gap={8}>
            <H2>{s.s3.h31}</H2>
            <P>{s.s3.p31}</P>
            <Bullets size={12} gap={5} items={s.s3.bullets} />
            <P>{prose(110, 5, lang)}</P>
          </Section>
          <Section bookmark={s.s3.h32} gap={8}>
            <H2>{s.s3.h32}</H2>
            <P>{prose(111, 6, lang)}<Footnote>{s.s3.fn32}</Footnote></P>
            <P>{prose(112, 5, lang)}</P>
          </Section>
        </Section>

        <Section bookmark={s.s4.heading} gap={10}>
          <H1>{s.s4.heading}</H1>
          <P>{s.s4.p4}</P>
          <P>{prose(113, 6, lang)}</P>
          <P>{prose(114, 5, lang)}</P>
          <P>{prose(115, 4, lang)}</P>
        </Section>

        <Section bookmark={s.s5.heading} gap={10}>
          <H1>{s.s5.heading}</H1>
          <P>{s.s5.p5}</P>
          <Table<Measure>
            data={MEASURES}
            headerBg="#E5E7EB"
            headerSize={10.5}
            minRowH={34}
            border="0.5 solid #6B7280"
            rowDivider="0.5 solid #9CA3AF"
            colDivider="0.5 solid #D1D5DB"
            columns={[
              { header: s.s5.th.no, field: 'no', w: 30, align: 'right', size: 10.5 },
              { header: s.s5.th.jurisdiction, field: 'jurisdiction', w: 84, size: 10.5, bold: true },
              { header: s.s5.th.law, field: 'law', w: '1fr', size: 10.5 },
              { header: s.s5.th.since, field: 'since', w: 68, size: 10.5, align: 'center' },
              { header: s.s5.th.scope, field: 'scope', w: 190, size: 10.5 },
              { header: s.s5.th.review, field: 'review', w: 96, size: 10.5 },
            ]}
          />
          <Text size={9.5} color="muted">{s.s5.caption}</Text>
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-06-legislative-report',
  title: {
    en: 'Sample 06 · Legislative Status Report (cover · document info · contents · body)',
    ko: 'Sample 06 · 입법조사 현황보고 (표지·문서정보·목차·본문)',
  },
  description: {
    en: 'Restrained cover (rules, emblem, document number), document-info page with disclaimer, TableOfContents, 3-level numbered Section bookmarks, footnotes, 10-row annex table. 3-column running header.',
    ko: '절제된 표지(괘선·엠블럼·문서번호), 문서 정보 쪽과 면책 문구, TableOfContents 목차, 3단계 번호 절 북마크, 각주, 부록 10행 표. 머리글 3열.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
