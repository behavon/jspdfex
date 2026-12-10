/**
 * Sample 04 — 공급망 공정노동 보고서 (A4 2페이지)
 *
 * 쪽 구성: 가운데 정렬 굵은 제목 3줄, 양쪽 맞춤 본문, 밑줄 소제목, 번호 매긴 규칙 목록과 링크 문구, 채택 문구.
 * 기관·규칙명·문장은 가상의 "하늘의료원" 연례 보고서로 새로 썼다.
 *  - <Flow>라 분량이 늘어도 자동으로 다음 쪽으로 넘어간다 (제목은 avoidBreakAfter)
 *  - 링크 문구는 Text link + underline (외부 URL은 가상 도메인)
 */
import { Col, Text, Flow, Section, Document } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { UnderlinedHeading, Numbered, CSS_PX } from './shared';

const KO = {
  docTitle: '하늘의료원 공급망 공정노동 보고서 (2026 회계연도)',
  author: '하늘의료원',
  titleLines: ['하늘의료원', '공급망 공정노동 연례 보고서', '(2026 회계연도)'],
  intro1: '하늘의료원은 해마다 병원에 물건을 만들어 대고, 병동을 청소하고, 식사를 짓고, 물품을 나르는 사람들에 관해 알게 된 것을 공개합니다. 이 보고서는 2026년 12월 31일까지 열두 달 동안, 그 기간에 유효했던 500만 원 이상의 모든 계약을 다룹니다.',
  intro2: '의료용 장갑, 수술복, 청소 용역은 여러 공장과 파견 업체, 하도급 업체를 거쳐 병동에 닿습니다. 그 고리 가운데 몇몇에서는 노동자가 임금을 받지 못하거나, 지나치게 오래 일하거나, 일을 그만둘 수 없는 일이 실제로 생길 수 있습니다. 의료원은 그런 징후를 찾아보고, 공급자와 함께 고칠 수 있는 것은 고치며, 공급자가 바꾸기를 거부할 때만 계약을 끝냅니다. 올해 그 방식이 실제로 어떻게 돌아갔는지 아래에 적었습니다.',
  intro3: '윤리위원회가 2026년 11월 24일 이 보고서를 검토했고, 이사회가 2026년 12월 3일 채택했습니다.',
  business: {
    h: '의료원 소개',
    p1: '하늘의료원은 가상의 "새빛의료재단"이 1968년에 세운 비영리 의료 법인으로, 종합병원 네 곳과 지역 의원 아홉 곳을 운영합니다. 의료원은 재단 회원이 뽑은 이사회에 책임을 집니다.',
    p2: '네 병원의 병상은 모두 2,300개이고 직원은 약 6,200명입니다. 의료원은 해마다 약 3,100억 원어치의 물품과 용역을 사들이며, 그 범위는 약품과 의료기기부터 세탁, 급식, 보안, 건축 공사까지 이릅니다.',
    p3Before: '지역 의원을 늘리고 구매 낭비를 줄이는 방안을 담은 2025–2030 진료 계획은',
    p3Link: '하늘의료원 진료 계획 페이지',
    p3After: '에 공개되어 있습니다.',
  },
  policies: {
    h: '적용하는 규칙',
    intro: '의료원 규칙 네 가지와 계약 조항 하나가 무엇을 사고 누구를 쓰는지를 정합니다. 각 규칙은 2년마다 다시 검토합니다.',
    items: [
      { text: '제보 규칙: 의료원 소속이든 파견 업체나 용역 업체 소속이든, 의료원 건물에서 일하는 사람은 누구나 임금·근무시간·신분증·안전에 관한 걱정을 외부 업체가 운영하는 전화로 알릴 수 있으며, 이름을 밝히지 않아도 됩니다. 자세한 내용:', link: '제보 규칙' },
      { text: '구매 담당자 규칙: 주문을 내는 직원은 공급자의 선물을 받을 수 없고, 입찰자와의 가족 관계를 신고해야 하며, 노동자에게 법정 임금을 주기 어려울 만큼 낮아 보이는 가격은 따로 표시해야 합니다.', link: '구매 담당자 규칙' },
      { text: '파견 업체 규칙: 간호 인력·이송 요원·청소 인력을 보내는 업체는 어떤 노동자도 일자리를 얻으려고 수수료를 내지 않았다는 것, 그리고 여권과 은행 카드를 노동자 본인이 갖고 있다는 것을 보여야 합니다.', link: '' },
      { text: '공급자 계약 조항: 모든 계약에는 의료원 점검반이 예고 없이 방문할 수 있고, 임금은 노동자 본인 계좌로 지급해야 하며, 강제노동이 확인된 뒤 60일 안에 바로잡지 않으면 의료원이 계약을 끝낼 수 있다는 조항이 들어갑니다.', link: '공급자 계약 조항' },
      { text: '연금 기금 규칙: 직원 연금 기금은 강제노동 지적이 해결되지 않은 기업을 투자 대상에서 빼고, 외부 운용사에 그런 보유 종목이 있으면 한 해 두 번 보고하게 합니다.', link: '' },
    ],
  },
  dueDiligence: {
    h: '공급자 점검 방식',
    p1: '새 공급자는 등록할 때 짧은 설문에 답합니다. 지출 상위 80개 공급자와 장갑·수술복·세탁·청소·급식·건축처럼 위험이 큰 품목의 공급자는 해마다 서면 질의를 받습니다. 답이 걱정스럽거나 노동자 제보가 들어오면 점검반이 현장을 찾아가 노동자와 따로 이야기하고, 공급자와 함께 개선 계획을 세웁니다. 정한 기한까지 고치지 않으면 다음 계약을 맺지 않습니다.',
    p2: '2026 회계연도에는 공급자 1,410곳 가운데 196곳이 서면 질의를 받았고, 현장 방문은 11번 있었으며, 4곳이 개선 계획을 냈습니다. 계약을 끝낸 곳은 한 곳으로, 파견 노동자의 여권을 돌려주지 않은 청소 용역 업체였습니다.',
  },
  risk: {
    h: '위험이 큰 영역',
    p: '의료원은 지출을 품목, 생산 국가, 계약 방식에 따라 나누어 위험을 매깁니다. 올해 위험이 가장 크다고 본 곳은 (1) 해외 공장에서 대부분 만드는 일회용 장갑과 수술복, (2) 야간 교대가 잦은 외주 청소·세탁 인력, (3) 하도급이 여러 단계로 이어지는 신축 병동 공사입니다. 영역마다 담당 부서와 점검 주기를 정했고, 결과는 해마다 이사회 감사위원회에 보고합니다.',
  },
  training: {
    h: '직원 교육',
    p: '구매·시설·인사 부서 직원은 모두 해마다 강제노동 징후를 알아보는 법과 제보 절차를 배우는 교육을 받습니다. 2026 회계연도 이수율은 96%였습니다. 위험이 큰 품목의 공급자 52곳도 의료원이 만든 온라인 교육을 마쳤습니다.',
  },
  kpi: {
    h: '올해의 지표',
    p1: '의료원은 다음 지표로 이 보고서의 효과를 잽니다: 계약 조항이 들어간 계약 비율(목표 100%, 실적 98.7%), 위험 품목 공급자 서면 질의 완료율(목표 100%, 실적 100%), 직원 교육 이수율(목표 95%, 실적 96%), 들어온 제보 수와 처리 기간(3건, 평균 18일).',
    p2: '다음 회계연도에는 서면 질의를 공급자의 공급자까지 넓히고, 노동자가 휴대전화로 직접 답하는 익명 설문을 장갑 공장 두 곳에서 시범 운영할 계획입니다.',
  },
  approval: {
    h: '채택',
    p: '하늘의료원 이사회는 2026년 12월 3일 이 보고서를 채택했으며, 의료원장이 이사회를 대신해 서명합니다.',
    signName: '이 서 연',
    signTitle: '의료원장, 하늘의료원',
    signDate: '2026년 12월 3일',
  },
};

const EN: typeof KO = {
  docTitle: 'Haneul Medical Group Fair Labour in Supply Report (FY2026)',
  author: 'Haneul Medical Group',
  titleLines: ['Haneul Medical Group', 'Annual Report on Fair Labour in Our Supply Chain', '(Fiscal Year 2026)'],
  intro1: 'Every year Haneul Medical Group publishes what it has learned about the people who make goods for our hospitals, clean our wards, cook our meals and carry our supplies. This report covers the twelve months to 31 December 2026 and every contract worth more than 5 million won that was live during that time.',
  intro2: 'Medical gloves, scrubs and cleaning services reach our wards through long chains of factories, agencies and subcontractors. At some links in those chains there is a real chance that workers go unpaid, work far too long, or cannot leave. We look for those signs, fix what we can together with the supplier, and end a contract only when a supplier refuses to change. The sections below show how that worked in practice this year.',
  intro3: 'The Ethics Committee reviewed this report on 24 November 2026, and the Board of Directors adopted it on 3 December 2026.',
  business: {
    h: 'Who We Are',
    p1: 'Haneul Medical Group is a not-for-profit health body founded in 1968 by the fictional Saebit Medical Foundation. It runs four general hospitals and nine community clinics and answers to a board elected by the Foundation\'s members.',
    p2: 'The four hospitals hold 2,300 beds between them and employ about 6,200 people. Each year the group buys roughly 310 billion won of goods and services, from medicines and devices to laundry, meals, security and building works.',
    p3Before: 'Our care plan for 2025–2030, which sets out how we will open more community clinics and waste less when we buy, is published on the',
    p3Link: 'Haneul Medical Group care plan page',
    p3After: '.',
  },
  policies: {
    h: 'Rules We Apply',
    intro: 'Four group rules and one contract clause decide what we buy and whom we take on. Each of them is reviewed every two years.',
    items: [
      { text: 'Speak-Up Rule: anyone who works on our sites, whether employed by us, by an agency or by a contractor, can raise a worry about pay, hours, documents or safety on a phone line run by an outside firm, and does not have to give a name. Details:', link: 'Speak-Up Rule' },
      { text: 'Buyer Rule: staff who place orders may not accept gifts from suppliers, must declare any family tie to a bidder, and must flag a price that looks too low for the supplier to pay its workers lawfully.', link: 'Buyer Rule' },
      { text: 'Agency Rule: agencies that send us nurses, porters or cleaners must show that no worker paid a fee to get the job and that every worker keeps his or her own passport and bank card.', link: '' },
      { text: 'Supplier Clause: every contract lets our audit team visit without notice, requires wages to be paid into the workers\' own accounts, and allows us to end the contract if forced labour is found and not put right within 60 days.', link: 'Supplier Clause' },
      { text: 'Pension Fund Rule: the staff pension fund leaves out companies with unresolved forced-labour findings and has its outside managers report any such holding twice a year.', link: '' },
    ],
  },
  dueDiligence: {
    h: 'How We Check Suppliers',
    p1: 'New suppliers answer a short questionnaire when they register. The 80 suppliers with the largest spend, and suppliers of high-risk goods and services such as gloves, scrubs, laundry, cleaning, catering and construction, receive written questions every year. When the answers raise concern or a worker contacts us, our audit team visits the site, talks to workers on their own and agrees an improvement plan with the supplier. A supplier that has not fixed the problem by the agreed date does not get its next contract.',
    p2: 'In FY2026, 196 of our 1,410 suppliers received written questions, our team made 11 site visits, and 4 suppliers submitted improvement plans. We ended one contract, with a cleaning firm that would not return agency workers\' passports.',
  },
  risk: {
    h: 'Where the Risk Is Highest',
    p: 'We score risk by splitting our spend by product, country of manufacture and type of contract. This year the highest-risk areas were (1) disposable gloves and scrubs made mostly in overseas factories, (2) outsourced cleaning and laundry staff who often work night shifts, and (3) construction of the new ward block, where subcontracting runs several tiers deep. Each area has a named department and a set inspection cycle, and the results go to the Audit Committee of the Board every year.',
  },
  training: {
    h: 'Staff Training',
    p: 'Every member of staff in purchasing, facilities and human resources takes a yearly course on spotting signs of forced labour and on how to report them. The completion rate for FY2026 was 96%. In addition, 52 suppliers of high-risk goods completed the online course we built for them.',
  },
  kpi: {
    h: 'This Year in Numbers',
    p1: 'We measure the effect of this report with the following indicators: share of contracts carrying the Supplier Clause (target 100%, actual 98.7%), completion of written questions for high-risk suppliers (target 100%, actual 100%), staff training completion (target 95%, actual 96%), and the number of reports received and time taken to close them (3 reports, 18 days on average).',
    p2: 'Next year we plan to extend the written questions to our suppliers\' own suppliers and to pilot an anonymous survey that workers answer on their phones at two glove factories.',
  },
  approval: {
    h: 'Adoption',
    p: 'The Board of Directors of Haneul Medical Group adopted this report on 3 December 2026, and the Chief Executive signs it on behalf of the Board.',
    signName: 'Lee Seo-yeon',
    signTitle: 'Chief Executive, Haneul Medical Group',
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
  id: 'sample-04-fair-labour-report',
  title: { en: 'Sample 04 · Supply Chain Fair Labour Report (2p)', ko: 'Sample 04 · 공급망 공정노동 보고서 (2p)' },
  description: {
    en: 'Centred title, justified body, underlined headings, numbered policy list with link text. Flow paginates automatically.',
    ko: '가운데 제목, justify 본문, 밑줄 소제목, 번호 정책 목록과 링크 문구. Flow 자동 페이지 넘김.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
