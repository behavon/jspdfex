/**
 * Sample 08 — 도서관 메이커스페이스 안내 포스터 (11×17 in, 1페이지)
 *
 * 쪽 구성: 두 줄 초대형 보라색 제목, 2단 본문(큰 소제목 + 단락 + 불릿, 굵은 강조 스팬), 하단 기관 인장 + QR 상자, 우하단 서식 번호.
 * 기관·규칙·문구는 가상의 "새솔시립도서관 메이커스페이스" 안내로 새로 썼다.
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
  docTitle: '새솔시립도서관 메이커스페이스 — 처음 오는 메이커를 위한 안내',
  docAuthor: '새솔시립도서관 창작공간운영팀(가상)',
  headline: ['도서관 메이커스페이스에서', '직접 만들어 보세요'],
  what: {
    h: '여기서 무엇을 만들 수 있나요?',
    p1: ['새솔시립도서관은 옛 정기간행물실을 ', { b: '장비 열한 대' }, '와 수공구 작업대 두 줄을 갖춘 작업실로 바꾸었습니다. 도서관 직원과 자원봉사 멘토가 관리하며, 도서관 회원증이 있으면 누구나 들어올 수 있습니다.'] as Piece[],
    p2: ['가장 많이 찾는 장비는 ', { b: '다음 네 가지' }, '입니다.'] as Piece[],
    machines: ['PLA·PETG를 쓰는 3D 프린터 두 대', '6mm 이하 목재·아크릴·판지용 레이저 절단기', '컴퓨터로 움직이는 재봉·자수 기계', '납땜인두와 오실로스코프가 있는 전자 코너'],
    p3: ['목요일 저녁은 ', { b: '조용한 만들기' }, ' 시간입니다. 시끄러운 장비 없이 21시까지 재봉, 납땜, 스케치만 합니다.'] as Piece[],
    p4: ['처음이라도 괜찮습니다. 작업대마다 첫 작품을 차근차근 안내하는 ', { b: '한 장짜리 카드' }, '가 있고, 토요일 10시에는 멘토가 ', { b: '무료 맛보기 시간' }, '을 엽니다. 맛보기는 예약하지 않아도 됩니다.'] as Piece[],
    p5: [{ b: '발을 감싸는 신발' }, '을 신고 긴 머리는 묶어 주십시오. 보안경, 앞치마, 귀마개는 안내 데스크에서 빌려 드립니다.'] as Piece[],
  },
  who: {
    h: '첫 작품을 만들기 전에',
    p1: ['시작 준비는 ', { b: '한 시간쯤' }, ' 걸립니다. 회원증을 가지고 와서:'] as Piece[],
    setup: ['안내 데스크에서 짧은 안전 영상을 봄', '멘토에게 장비마다 비상 정지 버튼이 어디 있는지 배움', '메이커스페이스 약속 카드에 서명함', '만들던 작품을 둘 사물함을 고름'],
    kids: '14세 미만 어린이는 토요일 가족 시간에 어른과 함께 오면 됩니다.',
    p2: ['설계가 막히면 ', { b: '세 가지' }, ' 방법으로 도움을 받을 수 있습니다.'] as Piece[],
    help: ['화–토 오후, 도움 데스크에 있는 멘토', '도서관 누리집에 올린 장비별 영상 안내', '메이커끼리 요령·자투리 재료·여분 부품을 나누는 게시판'],
  },
  how: {
    h: '장비 시간은 어떻게 쓰나요?',
    p1: ['큰 장비는 한 번에 ', { b: '90분' }, '씩 씁니다. 쓰려면:'] as Piece[],
    steps: ['장비 옆 당일 명단에 이름을 적음', '멘토에게 설계 파일을 보여 주고 간단히 확인받음', '작업을 시작하고 끝날 때까지 곁을 지킴'],
    p2: ['긴 출력은 멘토가 ', { b: '미리 동의하고' }, ' 프린터에 웹캠이 있으면 문 닫는 시간 뒤에도 이어 갈 수 있습니다. 레진, 금속, 음식에 닿는 물건은 이곳에서 ', { b: '아예 만들 수 없습니다' }, '.'] as Piece[],
    p3: ['연기가 나거나 냄새가 이상하거나 작업대가 흔들리는 작업은 멘토가 ', { b: '잠시 멈출 수 있습니다' }, '. 문제를 고친 뒤 다시 시작하면 됩니다.'] as Piece[],
    p4: '떠나기 전에 작업대를 쓸고, 공구를 제자리 그림판에 걸고, 레이저 받침판을 비워 주십시오.',
    p5: '작업실에는 문턱이 없고, 휠체어 이용자를 위해 낮출 수 있는 작업대가 하나 있으며, 공구 이름표는 큰 글자와 점자로 되어 있습니다. 그 밖에 필요한 것은 안내 데스크에 알려 주십시오.',
  },
  cost: {
    h: '비용은 얼마인가요?',
    p1: ['장비 이용은 ', { b: '무료' }, '이고 재료값만 냅니다.'] as Piece[],
    prices: ['3D 프린팅 필라멘트: 1g에 50원', '레이저용 합판·아크릴: A4 한 장에 1,000원', '나눔 상자의 자투리 천과 실: 무료'],
    p2: [{ b: '생계 지원' }, '을 받는 회원은 한 달 1만 원어치까지 재료를 무료로 씁니다. 안내 데스크에서 수급 증명을 보여 주십시오. 학교와 청소년 동아리는 학기마다 재료 지원을 신청할 수 있습니다.'] as Piece[],
    p3: ['장비 탓으로 출력이 실패하면 재료값은 ', { b: '도서관이 냅니다' }, '. 멘토가 무엇이 잘못됐는지 함께 찾아 다시 출력해 줍니다. 영수증에는 ', { b: '두 가지' }, '가 적힙니다.'] as Piece[],
    receipt: ['쓴 재료의 무게 또는 장 수', '적용된 할인이나 지원'],
  },
  more: {
    h: '더 함께하고 싶으신가요?',
    p1: ['1800-0000번으로 전화하거나 ', { b: 'library.example/makerspace' }, '를 찾아 주십시오.'] as Piece[],
    p2: ['경험 많은 메이커는 한 달에 두 시간 멘토로 참여하고, 그 대신 사물함을 무료로 받을 수 있습니다. ', { b: 'QR 코드를 찍으면 멘토 신청서가 열립니다.' }] as Piece[],
  },
  sealDivision: '창작공간운영팀',
  sealOrg: '새솔시립도서관',
  scan: '멘토 신청',
  revision: 'MS-207 개정 2026-11',
};

const EN: typeof KO = {
  docTitle: 'Saesol City Library Makerspace — A Guide for New Makers',
  docAuthor: 'Saesol City Library, Makerspace Services Team (fictional)',
  headline: ['Make Something at the', 'Library Makerspace'],
  what: {
    h: 'What can you make here?',
    p1: ['Saesol City Library turned its old periodicals room into a workshop with ', { b: 'eleven machines' }, ' and two long benches of hand tools. Library staff and volunteer mentors look after it, and anyone with a library card can come in.'],
    p2: ['The machines people ask for most are ', { b: 'these four' }, '.'],
    machines: ['Two 3D printers that work in PLA and PETG', 'A laser cutter for wood, acrylic and card up to 6 mm thick', 'A computer-controlled sewing and embroidery machine', 'An electronics corner with soldering irons and an oscilloscope'],
    p3: ['Thursday evenings are kept for ', { b: 'quiet making' }, ': no roaring machines, just sewing, soldering and sketching until 21:00.'],
    p4: ['New to all this? Every bench has a ', { b: 'one-page card' }, ' that walks you through a first project, and mentors run a ', { b: 'free taster hour' }, ' every Saturday at 10:00. The taster needs no booking.'],
    p5: ['Please wear ', { b: 'closed shoes' }, ' and tie back long hair. Goggles, aprons and ear defenders are lent at the desk.'],
  },
  who: {
    h: 'Before your first project',
    p1: ['Getting started takes ', { b: 'about an hour' }, '. Bring your library card, then:'],
    setup: ['Watch the short safety film at the desk', 'Let a mentor show you where each machine’s emergency stop is', 'Sign the Makerspace promise card', 'Pick a locker for your work in progress'],
    kids: 'Children under 14 are welcome at the Saturday family session with a grown-up.',
    p2: ['Stuck on a design? Help comes in ', { b: 'three' }, ' forms.'],
    help: ['Mentors at the help desk, Tuesday to Saturday afternoons', 'Video guides for every machine on the library website', 'A pin-board where makers swap tips, offcuts and spare parts'],
  },
  how: {
    h: 'How do machine slots work?',
    p1: ['Slots on the big machines last ', { b: '90 minutes' }, '. To claim one:'],
    steps: ['Write your name on the day sheet beside the machine', 'Show your design file to a mentor for a quick check', 'Start the job and stay with it until it finishes'],
    p2: ['Long prints may run past closing time if a mentor ', { b: 'agrees beforehand' }, ' and the printer has a webcam. Resin, metal and anything that will touch food are ', { b: 'not made here at all' }, '.'],
    p3: ['Mentors ', { b: 'may pause any job' }, ' that smokes, smells odd or shakes the bench. Restart it once the problem is fixed.'],
    p4: 'Sweep your bench, hang tools back on their shadow board and empty the laser tray before you leave.',
    p5: 'The room is step-free, one bench lowers for wheelchair users, and tool labels come in large print and braille. Tell the desk about anything else that would help.',
  },
  cost: {
    h: 'What does it cost?',
    p1: ['Machine time is ', { b: 'free' }, '. You pay only for materials:'],
    prices: ['3D printing filament: 50 won per gram', 'Plywood or acrylic for the laser: 1,000 won per A4 sheet', 'Fabric scraps and thread from the share box: free'],
    p2: ['Members on ', { b: 'income support' }, ' get up to 10,000 won of materials a month for free; show your card at the desk. Schools and youth clubs can apply for a materials grant each term.'],
    p3: ['If a print fails because of the machine, the material is ', { b: 'on the library' }, '. A mentor will help you find what went wrong and print it again. Your receipt lists ', { b: 'two things' }, ':'],
    receipt: ['The grams or sheets you used', 'Any discount or grant applied'],
  },
  more: {
    h: 'Want to get more involved?',
    p1: ['Call 1800-0000 or visit ', { b: 'library.example/makerspace' }, '.'],
    p2: ['Experienced makers can join the mentor rota for two hours a month and get a free locker in return. ', { b: 'The QR code opens the mentor sign-up form.' }],
  },
  sealDivision: 'Makerspace Services Team',
  sealOrg: 'Saesol City Library',
  scan: 'Mentor sign-up',
  revision: 'MS-207 rev. 2026-11',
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
            <Bullets size={14} gap={7} items={s.what.machines} />
            <P>{rich(s.what.p3)}</P>
            <P>{rich(s.what.p4)}</P>
            <P>{rich(s.what.p5)}</P>

            <H>{s.who.h}</H>
            <P>{rich(s.who.p1)}</P>
            <Bullets size={14} gap={7} items={s.who.setup} />
            <P>{s.who.kids}</P>
            <P>{rich(s.who.p2)}</P>
            <Bullets size={14} gap={7} items={s.who.help} />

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

            <H>{s.cost.h}</H>
            <P>{rich(s.cost.p1)}</P>
            <Bullets size={14} gap={7} items={s.cost.prices} />
            <P>{rich(s.cost.p2)}</P>
            <P>{rich(s.cost.p3)}</P>
            <Bullets size={14} gap={7} items={s.cost.receipt} />

            <H>{s.more.h}</H>
            <P>{rich(s.more.p1)}</P>
            <P>{rich(s.more.p2)}</P>

            <Row gap={28} align="center" justify="center" pt={14}>
              <Col align="center" gap={6}>
                <Svg src={emblemSvg(PURPLE, 120)} w={110} h={110} mode="vector" />
                <Text size={11} bold align="center">{s.sealDivision}</Text>
                <Text size={10} align="center">{s.sealOrg}</Text>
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
    en: 'Sample 08 · Makerspace Poster (11×17)',
    ko: 'Sample 08 · 메이커스페이스 안내 포스터 (11×17)',
  },
  description: {
    en: 'Custom paper size (792×1224pt) with an oversized title, two-column body with bold emphasis spans, seal + QR box. Paper size is converted to the current unit.',
    ko: '임의 치수 용지(792×1224pt)에 초대형 제목, 2단 본문과 굵은 강조 스팬, 인장 + QR 상자. 용지 치수는 현재 단위로 환산.',
  },
  build,
  config: { designWidth: CSS_PX.tabloid },
};
export default example;
