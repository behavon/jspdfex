/**
 * Sample 08 — 근로자 권리 안내 포스터 (11×17 in, 1페이지)
 *
 * 재현한 양식: 세 줄 초대형 보라색 제목, 2단 본문(큰 소제목 + 단락 + 불릿, 굵은 강조 스팬), 하단 기관 인장 + "스캔하기" QR 상자, 우하단 서식 번호.
 * 기관·제도·문구는 가상의 "가족돌봄휴가" 안내로 새로 썼다.
 *  - 용지는 Page paper={paperTuple(v, 792, 1224)} — 현재 단위(pt/mm/px)로 환산한 임의 치수 용지
 *  - 2단은 Row 안의 Col 두 개 (각 단의 흐름은 손으로 나눔). 자동 다단이 필요하면 <Flow cols={2}>를 쓴다 (예제 04 참고)
 *  - 사용자에게 보이는 문자열은 모두 STR[lang]에서 꺼낸다. 굵은 강조는 { b: '…' } 조각으로 적고 rich()가 <B>로 바꾼다
 */
import { Col, Row, Text, Svg, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from '../features/types';
import { Bullets, emblemSvg, qrLikeSvg, paperTuple, CSS_PX } from './shared';

const PURPLE = '#4C1D95';

// ---------------------------------------------------------------------------
// 문자열 테이블 — ko가 원문, en은 같은 모양으로 번역
// ---------------------------------------------------------------------------

/** 단락 조각: 문자열은 그대로, { b } 는 굵은 스팬 */
type Piece = string | { b: string };

const KO = {
  docTitle: '가족돌봄휴가 근로자 권리 안내',
  docAuthor: '고용노동부 근로기준정책관(가상)',
  headline: ['가족돌봄휴가법에 따른', '근로자의 권리'],
  what: {
    h: '가족돌봄휴가란 무엇인가요?',
    p1: ['가족돌봄휴가법은 적격 근로자에게 가족과 본인의 건강을 돌보기 위한 ', { b: '고용이 보장되는 휴가' }, '를 제공하는 법률입니다. 고용노동부 근로기준정책관이 대부분의 사업장에 대해 이 법을 집행합니다.'] as Piece[],
    p2: ['적격 근로자는 12개월 동안 ', { b: '최대 12주' }, '의 가족돌봄휴가를 다음 사유로 쓸 수 있습니다.'] as Piece[],
    reasons: ['자녀의 출생, 입양 또는 위탁 양육 개시', '근무할 수 없게 하는 본인의 중증 건강상태', '중증 건강상태인 배우자·자녀·부모의 돌봄', '배우자·자녀·부모가 해외 파병 군인인 경우의 긴급 사유'],
    p3: ['중증 질병이나 부상을 입은 군인의 배우자·자녀·부모·가장 가까운 친족인 근로자는 12개월 동안 ', { b: '최대 26주' }, '의 휴가를 그 돌봄에 쓸 수 있습니다.'] as Piece[],
    p4: ['휴가는 ', { b: '한 번에 연속하여' }, ' 쓸 권리가 있습니다. 의학적으로 필요하거나 사용자가 동의하면 ', { b: '간헐적으로 나누어' }, ' 쓰거나 ', { b: '단축 근무' }, '로 쓸 수도 있습니다. 자세한 내용은 안내서 제28호를 참고하십시오.'] as Piece[],
    p5: ['가족돌봄휴가는 ', { b: '무급' }, '이지만, 근로자가 원하거나 사용자가 요구하면 적립된 유급 휴가를 함께 쓸 수 있습니다.'] as Piece[],
  },
  who: {
    h: '누가 쓸 수 있나요?',
    p1: ['다음 ', { b: '모두' }, '에 해당하면 적격 근로자입니다.'] as Piece[],
    employee: ['적용 대상 사업장에서 일하고 있음', '그 사업장에서 12개월 이상 근무함', '휴가 개시 전 12개월 동안 1,250시간 이상 근무함', '반경 75km 안에 상시 근로자 50인 이상이 근무하는 사업장에서 일함'],
    crew: '항공 승무원에게는 별도의 근무시간 기준이 적용됩니다.',
    p2: ['다음 중 ', { b: '하나' }, '에 해당하면 적용 대상 사업장입니다.'] as Piece[],
    employer: ['당해 연도 또는 전년도에 20주 이상 상시 근로자 50인 이상을 고용한 민간 사업장', '초·중등학교 또는 공·사립 대학', '국가·지방자치단체 등 공공기관 (대부분의 공무원은 별도 법령의 적용을 받음)'],
  },
  how: {
    h: '어떻게 신청하나요?',
    p1: ['휴가를 신청하려면 일반적으로 ', { b: '다음을 지켜야 합니다' }, '.'] as Piece[],
    steps: ['사업장의 통상적인 휴가 신청 절차를 따름', '휴가 필요가 예측 가능하면 30일 전에 통지함', '사전 통지가 어렵다면 가능한 한 빨리 통지함'],
    p2: ['진단명을 ', { b: '알릴 필요는 없지만' }, ' 사용자가 가족돌봄휴가 보호 대상인지 판단할 수 있을 만큼의 정보는 제공해야 합니다. 이전에 가족돌봄휴가를 썼거나 승인받은 사유로 다시 휴가가 필요하면 그 사실을 ', { b: '반드시 알려야 합니다' }, '.'] as Piece[],
    p3: ['사용자는 휴가 사유를 확인하기 위해 의료 제공자의 ', { b: '확인서를 요구할 수 있습니다' }, '. 긴급 사유 휴가에도 확인 서류를 요구할 수 있습니다.'] as Piece[],
    p4: '이 법은 더 넓은 휴가 권리를 정한 지방자치단체 조례나 단체협약에 영향을 주지 않습니다.',
    p5: '공공기관 근로자는 본인의 중증 건강상태에 관한 소송 제기에 일부 제한이 있을 수 있습니다. 대부분의 공무원과 의회 직원도 이 법의 보호를 받지만, 소속 기관의 인사 규정이 적용됩니다.',
  },
  employer: {
    h: '사용자는 무엇을 해야 하나요?',
    p1: ['가족돌봄휴가 적격자라면 사용자는 ', { b: '다음을 해야 합니다' }, '.'] as Piece[],
    duties: ['정당한 사유에 대해 고용이 보장되는 휴가를 허용함', '휴가 기간 중에도 계속 근무했을 때와 같은 조건으로 건강보험 등 단체 급여를 유지함', '휴가가 끝나면 같은 직무 또는 사실상 동일한 임금·급여·근무 조건의 직무로 복귀시킴'],
    p2: ['사용자는 가족돌봄휴가 권리를 ', { b: '방해하거나' }, ' 권리 행사를 이유로 근로자를 위협·처벌할 수 없습니다. 예를 들어 휴가를 신청하거나 사용한 것, 또는 조사에 협조한 것을 이유로 보복할 수 없습니다.'] as Piece[],
    p3: ['휴가 사유가 가족돌봄휴가에 해당할 수 있음을 알게 되면 사용자는 근로자의 ', { b: '적격 여부를 확인하여 알려야 하며' }, ' 적격이 아니라면 그 이유를 알려야 합니다. 적격이라면 사용자는 ', { b: '서면으로' }, ' 다음을 알려야 합니다.'] as Piece[],
    notices: ['근로자의 권리와 의무', '신청한 휴가 중 가족돌봄휴가로 보호되는 기간'],
  },
  more: {
    h: '더 알아보려면?',
    p1: ['1800-0000으로 전화하거나 ', { b: 'moel.example/family-leave' }, '를 방문하십시오.'] as Piece[],
    p2: ['권리가 침해되었다고 생각되면 근로기준정책관에 진정을 제기하거나 법원에 소송을 제기할 수 있습니다. ', { b: 'QR 코드를 스캔하면 진정 절차를 안내합니다.' }] as Piece[],
  },
  sealDivision: '근로기준정책관',
  sealMinistry: '고용노동부',
  scan: '스캔하기',
  revision: 'NL-1420 개정 2026-04',
};

const EN: typeof KO = {
  docTitle: 'Employee Rights under the Family Care Leave Act',
  docAuthor: 'Ministry of Labour, Labour Standards Division (fictional)',
  headline: ['Your Rights under the', 'Family Care Leave Act'],
  what: {
    h: 'What is Family Care Leave?',
    p1: ['The Family Care Leave Act gives eligible employees ', { b: 'job-protected leave' }, ' to care for their own health and that of their family. The Labour Standards Division of the Ministry of Labour enforces the Act for most workplaces.'],
    p2: ['Eligible employees may take ', { b: 'up to 12 weeks' }, ' of Family Care Leave in a 12-month period for the following reasons.'],
    reasons: ['The birth, adoption or foster placement of a child', 'Your own serious health condition that makes you unable to work', 'Care of a spouse, child or parent with a serious health condition', 'Urgent needs arising because a spouse, child or parent is a service member deployed abroad'],
    p3: ['An employee who is the spouse, child, parent or next of kin of a service member with a serious illness or injury may take ', { b: 'up to 26 weeks' }, ' of leave in a 12-month period to care for that person.'],
    p4: ['You have the right to take leave ', { b: 'in one continuous block' }, '. When medically necessary or with the employer’s agreement, leave may also be taken ', { b: 'intermittently' }, ' or as a ', { b: 'reduced schedule' }, '. See Fact Sheet 28 for details.'],
    p5: ['Family Care Leave is ', { b: 'unpaid' }, ', but accrued paid leave may be used at the same time if you choose or the employer requires it.'],
  },
  who: {
    h: 'Who is eligible?',
    p1: ['You are an eligible employee if ', { b: 'all' }, ' of the following apply.'],
    employee: ['You work for a covered employer', 'You have worked for that employer for at least 12 months', 'You worked at least 1,250 hours in the 12 months before the leave begins', 'You work at a site where the employer has 50 or more employees within 75 km'],
    crew: 'Separate hours-of-service rules apply to airline flight crew.',
    p2: ['An employer is covered if ', { b: 'one' }, ' of the following applies.'],
    employer: ['A private employer with 50 or more employees in 20 or more weeks in the current or previous year', 'An elementary or secondary school, or a public or private college', 'A public body such as the national or a local government (most civil servants are covered by separate rules)'],
  },
  how: {
    h: 'How do I request leave?',
    p1: ['To request leave, you generally ', { b: 'must do the following' }, '.'],
    steps: ['Follow the employer’s usual procedure for requesting leave', 'Give 30 days’ notice when the need for leave is foreseeable', 'Give notice as soon as possible when advance notice is not practicable'],
    p2: ['You ', { b: 'do not have to disclose a diagnosis' }, ', but you must give enough information for the employer to decide whether the leave is protected by Family Care Leave. If you need leave again for a reason for which you previously took or were approved for Family Care Leave, you ', { b: 'must say so' }, '.'],
    p3: ['To confirm the reason for leave, the employer ', { b: 'may require a certification' }, ' from a health care provider. Supporting documents may also be required for urgent-need leave.'],
    p4: 'The Act does not affect local ordinances or collective agreements that provide broader leave rights.',
    p5: 'Public-sector employees may face some limits on lawsuits over their own serious health condition. Most civil servants and legislative staff are also protected by the Act, but their agency’s personnel rules apply.',
  },
  employer: {
    h: 'What must employers do?',
    p1: ['If you are eligible for Family Care Leave, the employer ', { b: 'must do the following' }, '.'],
    duties: ['Grant job-protected leave for qualifying reasons', 'Maintain health insurance and other group benefits during the leave on the same terms as if you had kept working', 'Return you to the same job, or one with virtually identical pay, benefits and working conditions, when the leave ends'],
    p2: ['Employers may not ', { b: 'interfere with' }, ' Family Care Leave rights or threaten or punish employees for exercising them. For example, an employer may not retaliate against you for requesting or taking leave, or for cooperating with an investigation.'],
    p3: ['Once an employer learns that a leave request may qualify as Family Care Leave, it must ', { b: 'determine your eligibility and notify you' }, ', and give the reason if you are not eligible. If you are eligible, the employer must notify you ', { b: 'in writing' }, ' of the following.'],
    notices: ['Your rights and responsibilities', 'How much of the requested leave is protected as Family Care Leave'],
  },
  more: {
    h: 'Want to learn more?',
    p1: ['Call 1800-0000 or visit ', { b: 'moel.example/family-leave' }, '.'],
    p2: ['If you believe your rights have been violated, you may file a complaint with the Labour Standards Division or bring a lawsuit in court. ', { b: 'Scan the QR code for a guide to the complaint process.' }],
  },
  sealDivision: 'Labour Standards Division',
  sealMinistry: 'Ministry of Labour',
  scan: 'Scan me',
  revision: 'NL-1420 rev. 2026-04',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const H = ({ children }: { children: string }) => <Text size={30} bold color={PURPLE}>{children}</Text>;
const P = ({ children }: { children: string | Array<string | ReturnType<typeof Text>> }) => <Text size={14} align="left" lineHeight={1.45}>{children}</Text>;
const B = ({ children }: { children: string }) => <Text bold>{children}</Text>;

/** 조각 배열 → P가 받는 문자열·<B> 혼합 배열 */
const rich = (pieces: readonly Piece[]) => pieces.map((p) => (typeof p === 'string' ? p : <B>{p.b}</B>));

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle} author={s.docAuthor}>
      <Page paper={paperTuple(v, 792, 1224)} p={48} gap={24}>
        <Col gap={0}>
          <Text size={66} bold color={PURPLE} lineHeight={1.08}>{s.headline[0]}</Text>
          <Text size={66} bold color={PURPLE} lineHeight={1.08}>{s.headline[1]}</Text>
        </Col>

        <Row gap={44} align="start">
          {/* 왼쪽 단 */}
          <Col flex={1} gap={16}>
            <H>{s.what.h}</H>
            <P>{rich(s.what.p1)}</P>
            <P>{rich(s.what.p2)}</P>
            <Bullets size={14} gap={7} items={s.what.reasons} />
            <P>{rich(s.what.p3)}</P>
            <P>{rich(s.what.p4)}</P>
            <P>{rich(s.what.p5)}</P>

            <H>{s.who.h}</H>
            <P>{rich(s.who.p1)}</P>
            <Bullets size={14} gap={7} items={s.who.employee} />
            <P>{s.who.crew}</P>
            <P>{rich(s.who.p2)}</P>
            <Bullets size={14} gap={7} items={s.who.employer} />

            <H>{s.how.h}</H>
            <P>{rich(s.how.p1)}</P>
            <Bullets size={14} gap={7} items={s.how.steps} />
          </Col>

          {/* 오른쪽 단 */}
          <Col flex={1} gap={16}>
            <P>{rich(s.how.p2)}</P>
            <P>{rich(s.how.p3)}</P>
            <P>{s.how.p4}</P>
            <P>{s.how.p5}</P>

            <H>{s.employer.h}</H>
            <P>{rich(s.employer.p1)}</P>
            <Bullets size={14} gap={7} items={s.employer.duties} />
            <P>{rich(s.employer.p2)}</P>
            <P>{rich(s.employer.p3)}</P>
            <Bullets size={14} gap={7} items={s.employer.notices} />

            <H>{s.more.h}</H>
            <P>{rich(s.more.p1)}</P>
            <P>{rich(s.more.p2)}</P>

            <Row gap={28} align="center" justify="center" pt={14}>
              <Col align="center" gap={6}>
                <Svg src={emblemSvg(PURPLE, 120)} w={110} h={110} mode="vector" />
                <Text size={11} bold align="center">{s.sealDivision}</Text>
                <Text size={10} align="center">{s.sealMinistry}</Text>
              </Col>
              <Col bg={PURPLE} radius={10} p={12} gap={8} align="center">
                <Text size={13} bold color="inverse">{s.scan}</Text>
                <Col bg="#FFFFFF" p={6} radius={4}>
                  <Svg src={qrLikeSvg(1420, 96)} w={96} h={96} mode="vector" />
                </Col>
              </Col>
            </Row>
          </Col>
        </Row>

        <Row justify="end">
          <Text size={9.5} color="muted">{s.revision}</Text>
        </Row>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-08-tabloid-poster',
  title: {
    en: 'Sample 08 · Rights Poster (11×17)',
    ko: 'Sample 08 · 권리 안내 포스터 (11×17)',
  },
  description: {
    en: 'Custom paper size (792×1224pt) with an oversized title, two-column body with bold emphasis spans, seal + QR box. Paper size is converted to the current unit.',
    ko: '임의 치수 용지(792×1224pt)에 초대형 제목, 2단 본문과 굵은 강조 스팬, 인장 + QR 상자. 용지 치수는 현재 단위로 환산.',
  },
  build,
  config: { designWidth: CSS_PX.tabloid },
};
export default example;
