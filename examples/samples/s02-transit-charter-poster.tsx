/**
 * Sample 02 — 대중교통 이용자 헌장 포스터 (Letter 2페이지)
 *
 * 쪽 구성: 인장 + 두 줄 큰 제목, 강조 도입문, 좌우 2단 섹션(소제목 + 2열 불릿), 하단 연락 격자 + QR,
 * 2쪽은 진한 띠 제목 두 개와 각 띠 아래 2단 본문. 기관·규칙·문구는 가상의 "하늘시 대중교통 이용자위원회" 승객 헌장으로 새로 썼다.
 *  - <Page paper="letter">로 용지를 예제가 직접 지정한다 (플레이그라운드 용지 선택과 무관)
 *  - 인장은 emblemSvg, QR 자리는 qrLikeSvg (둘 다 벡터)
 */
import { Col, Row, Grid, Text, Svg, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { Bullets, emblemSvg, qrLikeSvg, CSS_PX } from './shared';

const KO = {
  docTitle: '이용자 헌장 — 대중교통 승객이 기대할 수 있는 것',
  author: '하늘시 대중교통 이용자위원회(가상)',
  p1: {
    titleTop: '대중교통 이용자 헌장:',
    titleMain: '늦거나 끊기면 요금을 돌려받습니다',
    lead: '하늘시 대중교통 이용자위원회(HTRB)는 버스·트램·여객선 운영사가 이 헌장의 약속을 지키는지 살핍니다. 운행이 약속과 달라 돈을 잃었거나 정류장에서 발이 묶였다면 위원회가 나서서 도울 수 있습니다.',
    who: {
      h: '누가 헌장을 쓸 수 있나요?',
      left: ['요금을 낸 모든 연령의 승객', '정기권·교통 패스 소지자', '보호자와 함께 타는 승객'],
      right: ['1일권을 쓰는 방문객', '어른과 함께 무료로 타는 어린이'],
    },
    where: {
      h: '어떤 운행에 적용되나요?',
      left: ['시내버스와 심야버스', '트램 1–4호선', '항만 여객선'],
      right: ['환승주차장 셔틀', '공사 기간에 다니는 대체 버스'],
    },
    grounds: {
      h: '언제 요금을 돌려받을 수 있나요?',
      intro: '아래 경우에는 어떤 승차권이나 패스를 썼든 환불 또는 교통 적립금을 청구할 수 있습니다.',
      left: ['30분 이상 늦은 도착', '막차 운행 취소', '여객선 환승 연결 실패', '단말기 이중 결제', '고장 난 교통카드 단말기', '혼잡으로 타지 못한 경우'],
      right: ['막차가 끊겨 대신 탄 택시 요금', '2시간 넘는 지연으로 생긴, 증빙 가능한 소득 손실', '직원이나 설비 때문에 생긴 휠체어·유모차 파손'],
    },
    actions: {
      h: '어떤 도움을 요청할 수 있나요?',
      intro: '모든 정류장과 역에서 직원이 도와야 합니다. 예를 들어:',
      left: ['탈 때 경사판이나 리프트', '출입문 가까운 좌석', '정류장 음성 안내', '큰 글자 시간표', '여객선에서 짐 옮기기', '승강장 사이 동행 안내'],
      right: ['여객선 부두에서 오래 기다릴 때 조용한 대기 공간', '안내 방송을 듣기 어려운 승객을 위한 글 안내', '보조견 무료 동승', '승강기가 멈췄을 때 무료로 되돌아가는 승차'],
    },
    whatToDo: {
      h: '환불이나 불편 신고는 어떻게 하나요?',
      p: '이용한 뒤 되도록 빨리 신청하십시오. 환불 청구는 이용일부터 60일, 직원 응대 불편 신고는 90일 안에 위원회에 닿아야 합니다. 승차권이나 카드 번호를 챙긴 뒤 아래 방법 가운데 하나로 연락하십시오.',
      online: '온라인 신청',
      onlineDesc: '이용자 포털에서 접수:',
      onlineUrl: 'https://riders.htrb.example/claim',
      visit: '방문',
      visitDesc: '직원이 있는 매표소 (목록:',
      visitUrl: 'www.htrb.example/offices)',
      phone: '전화',
      phone1: '1800-0000 (무료)',
      phone2: '1800-0001 (문자 중계)',
      phone3: '1800-0002 (수어 영상 전화)',
      email: '이메일',
      emailAddr: 'help@htrb.example',
      qrCaption: '환불 신청 방법 안내',
    },
  },
  p2: {
    banner1: '지연·결항과 환불',
    refundDeskIntro: '위원회 환불창구는 모든 청구를 운영사의 운행 기록과 맞대어 봅니다. 지연을 승객이 직접 증명할 필요는 없습니다. 노선, 정류장, 대략의 이용 시각만 알려 주시면 창구가 그 운행에 무슨 일이 있었는지 찾아봅니다.',
    groundsH: '지연 · 결항 · 환승 실패',
    groundsP: '지연은 시간표에 적힌 시각부터 차량이 실제로 정류장에 닿은 시각까지로 셉니다. 연달아 두 번 결항되었다면 여정 전체의 요금을 모두 돌려드립니다.',
    payH: '환불금을 받는 방법',
    payP: '환불금은 결제한 카드나 앱으로 돌아갑니다. 패스 소지자에게는 현금 대신 패스에 교통 적립금을 더해 드립니다.',
    nightH: '심야 운행',
    nightP: '그날 밤 마지막 버스·트램·여객선이 취소되고 45분 안에 대체 차량이 오지 않으면, 목적지에서 가장 가까운 정류장까지 탄 면허 택시의 영수증을 보관하십시오. 위원회가 그 구간 평소 요금의 세 배까지 돌려드립니다. 휠체어를 쓰는 승객은 심야 전화로 장애인 콜택시를 불러도 됩니다.',
    passH: '정기권·패스 소지자',
    passP: '한 노선이 한 달에 평일 8일을 넘게 늦게 다녔다면, 그 노선 월 정기권 소지자는 이용 내역을 하나하나 적지 않아도 다음 달 정기권 10% 할인을 청구할 수 있습니다.',
    noPenaltyH: '청구했다고 불이익은 없습니다',
    noPenaltyP: '청구를 했다는 이유로 할인 자격, 패스, 계정이 달라지지 않습니다. 운영사는 전에 불편을 신고한 승객의 탑승을 거절할 수 없습니다.',
    contactLead: '청구가 거절됐는데 운영사의 판단이 틀렸다고 생각되면 아래로 서면을 보내 주십시오.',
    addr: ['하늘시 대중교통 이용자위원회 환불창구', '이용자회관 2층', '하늘시 강변로 00', '1800-0003 (무료)'],
    relay: '청각에 장애가 있는 승객은 위의 문자 중계 번호로 창구에 연락할 수 있습니다. 큰 글자·점자·쉬운 글 청구서는 직원이 있는 모든 매표소와 도움말 페이지(https://help.htrb.example)에서 받을 수 있습니다.',
    banner2: '승차 편의와 이동 지원',
    boardingH: '탑승 · 좌석 · 안내 방송 · 길 안내',
    boardingP: '모든 차량은 작동하는 경사판이나 리프트를 갖추고, 필요한 사람을 위해 교통약자석을 비워 두며, 정류장마다 소리와 화면으로 안내해야 합니다. 계단이 있거나 단차가 큰 정류장이라면 운영사는 400미터 안에 있는 무장애 대체 정류장을 알려야 합니다. 여객선은 출항이 1–2분 늦어지더라도 승객이 자기 속도로 탈 시간을 주어야 합니다.',
    assistH: '이동 지원이 필요한 승객',
    assistP: '이용 2시간 전까지 도움을 예약하거나 당일 직원에게 바로 요청하면 됩니다. 할인 카드에 동반자 표시가 있으면 동반자도 무료로 타고, 보조견은 모든 운행에 무료로 탑니다. 예약한 도움이 오지 않았다면 위원회는 이를 환승 실패로 보고 같은 방법으로 환불 청구를 받습니다.',
    assistContact: '직원이 도움을 거절했거나 부당하게 대했다면 노선, 정류장, 이용 시각을 적어 90일 안에 위원회에 알려 주십시오.',
    revised: '(개정 2026-03-01)',
  },
};

const EN: typeof KO = {
  docTitle: 'Rider Charter — What Every Transit Passenger Can Expect',
  author: 'Haneul Transit Riders Board (fictional)',
  p1: {
    titleTop: 'Transit rider charter:',
    titleMain: 'Late or cancelled? Get your fare back',
    lead: 'The Haneul Transit Riders Board (HTRB) holds bus, tram and ferry operators to the promises in this charter. If a service let you down, cost you money or left you stranded at a stop, the Board can step in.',
    who: {
      h: 'Who can use the charter?',
      left: ['Fare-paying riders of any age', 'Season and pass holders', 'Riders travelling with a carer'],
      right: ['Visitors on day tickets', 'Children riding free with an adult'],
    },
    where: {
      h: 'Which services does it cover?',
      left: ['City buses and night buses', 'Tram lines 1 to 4', 'Harbour ferries'],
      right: ['Park-and-ride shuttles', 'Replacement buses during works'],
    },
    grounds: {
      h: 'When can you claim money back?',
      intro: 'You may claim a refund or a travel credit in the cases below, whichever ticket or pass you used.',
      left: ['Arriving 30 minutes late or more', 'A cancelled last service', 'A missed ferry connection', 'Being charged twice at a reader', 'A card reader out of order', 'Overcrowding that kept you off'],
      right: ['Taxi fares paid after the last service of the night was cut', 'Lost earnings you can prove after a delay of over two hours', 'Damage to a wheelchair or pram caused by staff or equipment'],
    },
    actions: {
      h: 'What help can you ask for?',
      intro: 'Staff must offer help at every stop and station. For instance:',
      left: ['A ramp or lift to board', 'A seat close to the door', 'Spoken stop announcements', 'Large-print timetables', 'Help with bags on ferries', 'An escort between platforms'],
      right: ['A quiet space during long waits at ferry piers', 'Written notes for riders who cannot hear calls', 'Assistance dogs on board at no charge', 'A free ride back when a lift is out of service'],
    },
    whatToDo: {
      h: 'How do you make a claim or report a problem?',
      p: 'Claim as soon as you can after the trip. Refund claims must reach the Board within 60 days of travel, and reports about staff within 90 days. Have your ticket or card number to hand, then use any of the channels below.',
      online: 'Online',
      onlineDesc: 'Claim on the rider portal:',
      onlineUrl: 'https://riders.htrb.example/claim',
      visit: 'In person',
      visitDesc: 'Any staffed ticket office (list at',
      visitUrl: 'www.htrb.example/offices)',
      phone: 'Phone',
      phone1: '1800-0000 (free call)',
      phone2: '1800-0001 (text relay)',
      phone3: '1800-0002 (sign-language video)',
      email: 'Email',
      emailAddr: 'help@htrb.example',
      qrCaption: 'How to file a claim',
    },
  },
  p2: {
    banner1: 'Delays, Cancellations and Refunds',
    refundDeskIntro: "The Board's Refunds Desk checks every claim against the operator's own running records. Proving the delay is not your job: just tell us the line, the stop and roughly when you travelled, and the Desk will look up what happened to that service.",
    groundsH: 'Delay · Cancellation · Missed Connection',
    groundsP: 'A delay runs from the time printed in the timetable to the time the vehicle actually reached your stop. When two services in a row are cancelled, we refund the full fare for the whole trip.',
    payH: 'How Refunds Are Paid',
    payP: 'Refunds go back to the card or app you paid with. Pass holders get travel credit added to the pass instead of cash.',
    nightH: 'Night Services',
    nightP: 'If the last bus, tram or ferry of the night is cancelled and nothing replaces it within 45 minutes, keep the receipt for a licensed taxi to the stop nearest your destination. The Board refunds up to three times the usual fare for that leg. Riders who use a wheelchair may book an accessible taxi on the night line instead.',
    passH: 'Season and Pass Holders',
    passP: "When a line runs late on more than eight weekdays in a month, holders of a monthly pass for that line can claim ten per cent off the next month's pass without listing each trip.",
    noPenaltyH: 'Claiming Never Counts Against You',
    noPenaltyP: 'A claim never changes your concession, your pass or your account. Operators may not turn a rider away because that rider has complained before.',
    contactLead: 'If a claim was turned down and you think the operator got it wrong, write to the Board at:',
    addr: ['Refunds Desk, Haneul Transit Riders Board', 'Riders Hall, 2nd floor', '00 Gangbyeon-ro, Haneul', '1800-0003 (free call)'],
    relay: 'Riders who are deaf or hard of hearing can reach the Desk on the text relay line above. Claim forms in large print, braille and easy-read versions are at every staffed office and on the help page (https://help.htrb.example).',
    banner2: 'Accessibility and Assistance on Board',
    boardingH: 'Boarding · Seating · Announcements · Wayfinding',
    boardingP: "Every vehicle on the network must carry a working ramp or lift, keep priority seats free for those who need them, and announce each stop both aloud and on screen. Where a stop has steps or a steep kerb, the operator must name a step-free alternative within 400 metres. Ferries must give riders time to board at their own pace, even if that means sailing a minute or two late.",
    assistH: 'Riders Who Need Assistance',
    assistP: "You can book help up to two hours before a trip, or simply ask staff on the day. A companion travels free when the rider's concession card carries the companion mark, and assistance dogs ride free on every service. If help you booked did not turn up, the Board treats it as a missed connection and you can claim a refund the same way.",
    assistContact: 'If staff refused help or treated you unfairly, tell the Board within 90 days, giving the line, the stop and the time you travelled.',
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
          <Text size={30} bold color={TEAL}>{p.titleMain}</Text>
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
          <Grid cols="90 1.3fr 70 1fr" gap={10} flex={1}>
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
          <Para>{p.refundDeskIntro}</Para>
          <Text size={14} bold color={NAVY}>{p.groundsH}</Text>
          <Para>{p.groundsP}</Para>
          <Text size={13} bold color={NAVY}>{p.payH}</Text>
          <Para>{p.payP}</Para>
          <Text size={13} bold color={NAVY}>{p.nightH}</Text>
          <Para>{p.nightP}</Para>
        </Col>
        <Col flex={1} gap={10}>
          <Text size={13} bold color={NAVY}>{p.passH}</Text>
          <Para>{p.passP}</Para>
          <Text size={13} bold color={NAVY}>{p.noPenaltyH}</Text>
          <Para>{p.noPenaltyP}</Para>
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
          <Text size={13} bold color={NAVY}>{p.boardingH}</Text>
          <Para>{p.boardingP}</Para>
        </Col>
        <Col flex={1} gap={10}>
          <Text size={13} bold color={NAVY}>{p.assistH}</Text>
          <Para>{p.assistP}</Para>
          <Para>{p.assistContact}</Para>
        </Col>
      </Row>
      <Text size={10} color="muted" align="right">{p.revised}</Text>
    </Page>
  );
}

const example: FeatureExample = {
  id: 'sample-02-transit-charter-poster',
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
