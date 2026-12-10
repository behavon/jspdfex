/**
 * Sample 07 — 가상의 유소년 축구리그 경기 복귀 허가서 (Letter 4페이지, AcroForm)
 *
 * 양식 구성: 좌측 3줄 제목 + 우측 기관명/로고, 굵은 주의 문구 + 서식 번호 상자, 회색 띠 섹션 제목(제1부·제2부),
 * 번호 항목마다 밑줄 입력란, 체크박스 선택지, 쪽 번호/서식 번호 푸터. 기관·규정·문구는 모두 가상으로 새로 썼다.
 *  - 입력란은 밑줄만 보이도록 TextField border="0"을 borderBottom이 있는 Col로 감쌌다
 *  - 4쪽 모두 <Page paper="letter">. 페이지마다 같은 Header/Footer 컴포넌트를 재사용한다
 *  - 사용자에게 보이는 문자열은 모두 STR[lang]에서 꺼낸다 (레이아웃·필드 name은 언어와 무관)
 */
import { Col, Row, Text, Svg, TextField, CheckBox, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { emblemSvg, CSS_PX } from './shared';

const INK = '#111827';

// ---------------------------------------------------------------------------
// 문자열 테이블 — ko가 원문, en은 같은 모양으로 번역
// ---------------------------------------------------------------------------

const KO = {
  docTitle: '경기 복귀 허가서 (선수 부상·질병)',
  docAuthor: '강변 유소년 축구리그 선수보호실(가상)',
  formNo: '서식 PW-07, 2026–27 시즌',
  footerPage: (n: number) => `${n} / 4 장`,
  playerName: '선수 이름:',
  p1: {
    title: ['경기 복귀 허가서', '선수 부상·질병 이후 복귀 판단', '(리그 선수보호 규칙 제12조)'],
    agency: ['강변 유소년 축구리그', '선수보호실'],
    notice: ['다음 훈련 때 이 서식을 가져오십시오.', '이 서식이 없으면 정규 훈련에 돌아갈 수 없습니다.'],
    fileRef: '보호 기록 번호: PW-0712',
    validFor: '유효 기간: 2026–27 시즌',
    intro:
      '부상이나 질병으로 7일 넘게 훈련·경기에 빠졌거나 머리에 충격을 받은 선수는 정규 훈련에 돌아가기 전에 이 허가서를 내야 합니다(리그 선수보호 규칙 제12조). 선수를 직접 진찰한 의사, 물리치료사 또는 스포츠의학 담당자가 작성합니다. 클럽은 서식을 보관하고, 리그 감독관이 요청하면 보여 줍니다. 제12조와 단계별 복귀 안내는 www.riverside-league.example/welfare 에 있습니다.',
    band1: '제1부 — 선수와 클럽 정보',
    part1a:
      '제1부는 진료 전에 선수, 보호자 또는 클럽 선수보호 담당자가 채웁니다. 선수의 포지션, 팀의 훈련 횟수, 평소 훈련 내용을 진찰하는 사람에게 알려 주어, 복귀 계획이 실제 경기에서 몸이 받는 부담에 맞게 짜이도록 돕습니다.',
    part1b:
      '훈련량은 다치기 전을 기준으로 적으십시오. 학교 팀이나 다른 클럽에서도 뛰고 있다면 그 일정도 주간 일정 칸에 함께 적어, 진찰하는 사람이 한 주 전체를 볼 수 있게 해 주십시오.',
    q1: '(1) 선수 이름:',
    phName: '이름',
    phLeagueId: '리그 등록번호',
    phTeam: '팀 / 연령대',
    q2: '(2) 소속 클럽:',
    injuryDate: '다친 날:',
    injuryDateNote: '(선수가 다치거나 아프기 시작한 경기·훈련 날)',
    q3: '(3) 희망 복귀일:',
    returnDateNote: '(선수가 다시 훈련하고 싶은 날. 진찰한 사람이 B항에서 더 늦은 날을 정할 수 있음)',
    q4: '(4) 포지션:',
    healthCard: '클럽 건강 카드',
    healthCardAttached: '첨부함',
    healthCardNotAttached: '첨부하지 않음',
    schedule: '평소 주간 훈련·경기 일정:',
    phSchedule: '예: 화·목 18:00–19:30, 토 경기',
    demands: '이 포지션에서 몸이 받는 주요 부담:',
    demandsNote: '(예: 전력 질주, 헤딩, 골키퍼의 다이빙, 태클, 오래 달리기)',
    demandsNote2: '코치가 최근 훈련량에 관한 메모를 덧붙여도 됩니다.',
    band2: '제2부 — 진찰한 사람이 작성',
    part2a:
      '선수를 진찰한 뒤 해당하는 항목을 채우고 D항에 서명해 주십시오. 리그는 다친 선수가 곧바로 정식 경기에 나서지 않고, 몸이 견딜 수 있는 속도로 단계를 밟아 돌아가도록 이 서식을 받습니다.',
    part2b:
      '자원봉사 코치도 알아볼 수 있는 쉬운 말로 적어 주십시오. 제한을 둘 때는 막연한 조언 대신 분, 횟수, 날짜로 적어 주십시오. 클럽은 선수가 할 수 있는 것과 없는 것만 알면 되므로 진단명은 적지 않아도 됩니다.',
  },
  p2: {
    examinerName: '진찰한 사람 성명:',
    examinerClinic: '진료 기관:',
    examinerProfession: '직종 (의사·물리치료사·기타):',
    tel: '전화:',
    fax: '팩스:',
    email: '이메일:',
    secA: 'A항 — 무슨 일이 있었나',
    introA:
      '선수가 운동을 쉬게 된 문제를 적어 주십시오. 해당하는 칸에 모두 표시하고, 표시한 칸마다 B항의 복귀 계획에 단계를 하나씩 두십시오. 머리에 충격을 받았다면 지금 증상이 없더라도 첫 칸에 표시하십시오.',
    q1: '(1) 선수를 진찰한 날:',
    q2: '(2) 부상 또는 질병의 짧은 설명:',
    q3: '(3) 해당하는 칸에 모두 표시하십시오:',
    headB: '머리 충격:',
    headT: ' 선수가 머리를 부딪쳐 리그의 뇌진탕 단계를 따라야 함 (증상 없이 쉬는 기간: ',
    headFrom: '부터',
    headTo: '까지)',
    injuryB: '근육·관절·뼈 부상:',
    injuryT: ' (예: 햄스트링 손상, 발목 염좌) 다친 부위를 쉬어야 하는 기간은',
    injuryFrom: '부터',
    injuryTo: '까지이며, 예약된 물리치료 날짜는 아래와 같음:',
    homeExercise: '근력과 균형을 되찾기 위해 집에서 하는 운동 프로그램을',
    homeExerciseYes: '받았음',
    homeExerciseNo: '받지 않았음',
    heartB: '심장 검사:',
    heartT: ' 운동 중 가슴 통증이나 실신이 있어 심전도를 찍은 날:',
    asthmaB: '운동 유발 천식:',
    asthmaT: ' (또는 비슷하게 이어지는 질환) 선수가 증상 완화 흡입기를 가지고 다니며, 코치에게 서면 대처 계획 사본이 있음.',
    fractureB: '골절 또는 수술:',
    fractureT: ' 선수가 뼈가 부러졌거나 수술을 받았으며, 담당 외과의가 몸싸움이 있는 훈련을 시작할 날짜에 동의함.',
    feverB: '열이 나는 질병:',
    feverT: ' (예: 독감, 선열) 열 없이 하루가 꼬박 지나기 전에는 훈련하지 말고, 그 뒤로 운동량을 차츰 늘려야 함.',
    noneB: '제한 없음:',
    noneT: ' 선수가 곧바로 정규 훈련과 경기에 돌아가도 됨. B항은 비워 두고, 장비를 바꿔야 할 때만 C항에 답한 뒤 D항에 서명하십시오.',
  },
  p3: {
    secB: 'B항 — 단계별 복귀 계획',
    introB:
      '선수가 밟을 단계를 적어 주십시오. 각 단계는 다음 단계로 넘어가기 전에 증상 없는 날이 적어도 하루 있어야 합니다. 해당하는 줄만 채우면 되고, 코치는 적힌 순서대로 따릅니다.',
    restTitle: '(1) 완전한 휴식:',
    rest: ['선수는', '부터', '까지 훈련과 경기를 모두 쉽니다.'],
    lightTitle: '(2) 몸싸움 없는 가벼운 훈련:',
    light: ['기간:', '부터', '까지, 1회', '분 이내로 주', '회 훈련합니다.'],
    reviewTitle: '(3) 몸싸움 훈련 전 점검:',
    review: ['선수를', '회 /', '(주 · 월) 꼴로 점검하며, 한 번에', '분쯤 걸립니다.'],
    reviewDates: '이미 잡힌 점검 날짜:',
    stepBackTitle: '(4) 증상이 다시 나타나면:',
    stepBackIntro: '어느 단계에서든 통증, 부기, 어지럼, 두통이 다시 생기면 선수는 멈추고 한 단계 뒤로 돌아갑니다. 권장 한도:',
    stepBack: ['되돌아가기', '회 /', '(주 · 월)까지 허용하고 그 뒤에는 다시 진찰, 매번 쉬는 기간:', '(시간 또는 일)'],
    secC: 'C항 — 장비와 경기 조건',
    qC: '선수가 경기에 돌아갈 때 장비나 경기 조건을 바꿀 필요가 있습니까?',
    kitNo: '아니오. 평소 장비와 규칙대로 함',
    kitYes: '예. 보호대·패드 등 바꿀 것을 아래에 적음:',
    kitNote: '(클럽이 그 장비가 리그 장비 규정에 맞는지 확인합니다.)',
    coachTitle: '코치에게 남길 말',
    coachNote: '복귀 뒤 첫 몇 주 동안 코치진이 눈여겨볼 점을 적어 주십시오. 덧붙일 것이 없으면 비워 두어도 됩니다.',
  },
  p4: {
    secD: 'D항 — 복귀 허가',
    attest:
      '본인은 A항에 적은 날 이 선수를 진찰했으며, 그 진찰에 따라 선수가 이 서식의 복귀 계획을 따라도 된다고 판단합니다. 클럽 선수보호 담당자가 이 허가서에 본인이 서명했는지 전화로 확인할 수 있습니다.',
    sigExaminer: '진찰한 사람 서명',
    date: '날짜',
    registration: '면허·등록 기관 · 번호',
    contact: '전화번호',
    agreeTitle: '선수 또는 보호자 동의',
    agreeText: '본인은 이 서식을 클럽 선수보호 담당자에게 직접 내며, 담당자가 복귀 계획을 감독과 팀 물리치료사에게 알리는 것에:',
    consentYes: '동의함',
    consentNo: '동의하지 않음',
    sigPlayer: '선수 서명 (18세 미만은 보호자)',
    privacyTitle: '클럽이 이 서식을 쓰는 방법',
    privacy1:
      '클럽 선수보호 담당자는 이 서식을 잠긴 보관함에 두 시즌 동안 둔 뒤 파쇄합니다. 담당자, 감독, 팀 물리치료사만 읽을 수 있으며, 선수의 경기 복귀를 계획하는 데만 씁니다. 선수 본인(18세 미만이면 보호자)의 서면 허락 없이는 다른 클럽이나 스카우트에게 알리지 않습니다.',
    privacy2:
      '서식을 더 쓰기 쉽게 만들 의견은 welfare@riverside-league.example 로 보내 주십시오. 다 쓴 서식은 리그 사무실이 아니라 소속 클럽에 내십시오.',
  },
};

const EN: typeof KO = {
  docTitle: 'Return-to-Play Clearance (Player Injury or Illness)',
  docAuthor: 'Riverside Youth Football League, Player Welfare Office (fictional)',
  formNo: 'Form PW-07, season 2026–27',
  footerPage: (n: number) => `Sheet ${n} of 4`,
  playerName: 'Player’s name:',
  p1: {
    title: ['Return-to-Play Clearance', 'After a Player Injury or Illness', '(Required under League Welfare Rule 12)'],
    agency: ['Riverside Youth Football League', 'Player Welfare Office'],
    notice: ['Bring this form to your next training session.', 'No return to full training without it.'],
    fileRef: 'Welfare file ref.: PW-0712',
    validFor: 'Valid for: 2026–27 season',
    intro:
      'A player who misses training or matches through injury or illness for more than seven days, or who takes any knock to the head, must hand in this clearance before going back to full training (League Welfare Rule 12). A doctor, physiotherapist or sports clinician who has examined the player fills it in. Clubs keep the form on file and show it to a league inspector on request. Rule 12 and the step-by-step return guide are at www.riverside-league.example/welfare.',
    band1: 'Part 1 — Player and Club Details',
    part1a:
      'The player, a parent or the club welfare officer fills in Part 1 before the appointment. It tells the examiner what position the player plays, how often the team trains and what a normal session involves, so that the return plan fits what the sport really asks of the body.',
    part1b:
      'Give the training load from before the injury. If the player also plays for a school side or another club, add those sessions to the weekly schedule too, so the examiner can see the whole week.',
    q1: '(1) Player’s name:',
    phName: 'Full name',
    phLeagueId: 'League ID',
    phTeam: 'Team / age group',
    q2: '(2) Club:',
    injuryDate: 'Injury date:',
    injuryDateNote: '(Day of the match or session when the player was hurt or fell ill)',
    q3: '(3) Hoped-for return date:',
    returnDateNote: '(The day the player would like to train again. The examiner may set a later date in Section B.)',
    q4: '(4) Playing position:',
    healthCard: 'Club health card',
    healthCardAttached: 'attached',
    healthCardNotAttached: 'not attached',
    schedule: 'Usual weekly training and matches:',
    phSchedule: 'e.g. Tue and Thu 18:00–19:30, match on Sat',
    demands: 'Main physical demands of the player’s position:',
    demandsNote: '(For example sprinting, heading the ball, diving saves, tackling or long spells of running.)',
    demandsNote2: 'Coaches may add a note on recent training load.',
    band2: 'Part 2 — For the Examiner',
    part2a:
      'Please examine the player, complete the sections that apply and sign Section D. The league asks for this form so that injured players come back in stages, at a pace the body can take, instead of going straight into a full match.',
    part2b:
      'Use plain words a volunteer coach can follow. Where you set limits, give them as minutes, sessions or dates rather than general advice. The club only needs to know what the player can and cannot do, so a diagnosis is optional.',
  },
  p2: {
    examinerName: 'Examiner’s full name:',
    examinerClinic: 'Practice or clinic:',
    examinerProfession: 'Profession (doctor, physio, other):',
    tel: 'Tel:',
    fax: 'Fax:',
    email: 'Email:',
    secA: 'Section A — What Happened',
    introA:
      'Describe the problem that kept the player out of sport. Tick every box that fits, and give each ticked box a step in the return plan in Section B. If the player took any blow to the head, tick the first box even if no symptoms remain.',
    q1: '(1) Date you examined the player:',
    q2: '(2) Short description of the injury or illness:',
    q3: '(3) Tick every box that fits:',
    headB: 'Head knock:',
    headT: ' The player took a blow to the head and must follow the league’s concussion steps (symptom-free rest: from',
    headFrom: 'until',
    headTo: ')',
    injuryB: 'Muscle, joint or bone injury:',
    injuryT: ' (such as a hamstring strain or a sprained ankle) The injured part must be rested from',
    injuryFrom: 'until',
    injuryTo: ', and physiotherapy is booked for these dates:',
    homeExercise: 'A home exercise programme to rebuild strength and balance',
    homeExerciseYes: 'has been given',
    homeExerciseNo: 'has not been given',
    heartB: 'Heart check:',
    heartT: ' The player had chest pain or fainted during sport, and an ECG was taken on:',
    asthmaB: 'Exercise-induced asthma:',
    asthmaT: ' (or a similar long-running condition) The player carries a reliever inhaler, and the coach holds a copy of the written action plan.',
    fractureB: 'Broken bone or surgery:',
    fractureT: ' The player had a fracture or an operation, and the treating surgeon has agreed the date on which contact training may start.',
    feverB: 'Illness with fever:',
    feverT: ' (such as flu or glandular fever) No training until a full day has passed without fever, then a gradual build-up.',
    noneB: 'No restrictions:',
    noneT: ' The player may go back to full training and matches at once. Leave Section B blank, answer Section C only if kit needs to change, then sign Section D.',
  },
  p3: {
    secB: 'Section B — Step-by-Step Return Plan',
    introB:
      'Set out the steps the player should follow. Each step needs at least one full symptom-free day before the next one starts. Fill in only the lines that apply; the coach will work through them in order.',
    restTitle: '(1) Complete rest:',
    rest: ['No training or matches from', 'until', 'inclusive.'],
    lightTitle: '(2) Light, non-contact training:',
    light: ['From', 'to', ', sessions of up to', 'minutes,', 'times a week.'],
    reviewTitle: '(3) Reviews before contact training:',
    review: ['Review the player', 'time(s) per', '(week · month); each review takes about', 'minutes.'],
    reviewDates: 'Reviews already booked:',
    stepBackTitle: '(4) If symptoms come back:',
    stepBackIntro: 'If pain, swelling, dizziness or headache returns at any step, the player stops and drops back one step. Suggested limits:',
    stepBack: ['Allow', 'step-backs per', '(week · month) before a fresh review; rest after each for', '(hours or days)'],
    secC: 'Section C — Kit and Playing Conditions',
    qC: 'Does the player need any change to kit or playing conditions when returning to matches?',
    kitNo: 'No. Normal kit and rules apply',
    kitYes: 'Yes. Describe the brace, padding or other change:',
    kitNote: '(The club will check that the item is allowed under the league’s kit rules.)',
    coachTitle: 'Notes for the Coach',
    coachNote: 'Anything the coaching staff should watch for in the first weeks back. Leave this blank if there is nothing to add.',
  },
  p4: {
    secD: 'Section D — Clearance',
    attest:
      'I examined the player on the date given in Section A. On the basis of that examination, the player may follow the return plan in this form. The club welfare officer may phone me to confirm that I signed this clearance.',
    sigExaminer: 'Examiner’s signature',
    date: 'Date',
    registration: 'Registration body · no.',
    contact: 'Phone no.',
    agreeTitle: 'Player or Parent Agreement',
    agreeText: 'I will hand this form to the club welfare officer myself. For the officer to share the return plan with the head coach and the team physiotherapist, I:',
    consentYes: 'agree',
    consentNo: 'do not agree',
    sigPlayer: 'Player’s signature (parent or guardian if under 18)',
    privacyTitle: 'How the Club Uses This Form',
    privacy1:
      'The club welfare officer keeps this form in a locked file for two seasons and then shreds it. Only the officer, the head coach and the team physiotherapist may read it, and it is used to plan the player’s return to sport and for nothing else. Nothing on it goes to other clubs or to scouts without written permission from the player, or from a parent if the player is under 18.',
    privacy2:
      'Ideas for making the form easier to use are welcome at welfare@riverside-league.example. Hand completed forms to your own club, not to the league office.',
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };
type Strings = typeof KO;

/** 밑줄 입력란 */
function Line({ name, w, flex, h = 22, placeholder }: { name: string; w?: number; flex?: number; h?: number; placeholder?: string }) {
  return (
    <Col w={w} flex={flex} borderBottom="0.75 solid #111827" justify="end">
      <TextField name={name} h={h} fontSize={10} border="0" placeholder={placeholder} />
    </Col>
  );
}

function Check({ name, label, size = 10.5 }: { name: string; label: string; size?: number }) {
  return (
    <Row gap={6} align="center">
      <CheckBox name={name} w={13} h={13} />
      <Text size={size}>{label}</Text>
    </Row>
  );
}

function Band({ children }: { children: string }) {
  return (
    <Row bg="#D1D5DB" px={8} py={4}>
      <Text size={11} bold>{children}</Text>
    </Row>
  );
}

const P = ({ children, size = 9.5 }: { children: string; size?: number }) => <Text size={size} align="justify">{children}</Text>;

function Footer({ n, s }: { n: number; s: Strings }) {
  return (
    <Row justify="between" pt={10}>
      <Text size={9}>{s.footerPage(n)}</Text>
      <Text size={9}>{s.formNo}</Text>
    </Row>
  );
}

function Label({ children, w }: { children: string; w?: number }) {
  return <Text size={10.5} w={w}>{children}</Text>;
}

function page1(s: Strings) {
  const t = s.p1;
  return (
    <Page paper="letter" p={36} gap={9}>
      <Row justify="between" align="start">
        <Col gap={0}>
          <Text size={15}>{t.title[0]}</Text>
          <Text size={15}>{t.title[1]}</Text>
          <Text size={15}>{t.title[2]}</Text>
        </Col>
        <Row gap={10} align="center">
          <Col align="end">
            <Text size={11}>{t.agency[0]}</Text>
            <Text size={11}>{t.agency[1]}</Text>
          </Col>
          <Svg src={emblemSvg('#1D4ED8', 100)} w={58} h={58} mode="vector" />
        </Row>
      </Row>
      <Row justify="between" align="start" pt={6}>
        <Col>
          <Text size={10} bold>{t.notice[0]}</Text>
          <Text size={10} bold>{t.notice[1]}</Text>
        </Col>
        <Col align="end">
          <Text size={9}>{t.fileRef}</Text>
          <Text size={9}>{t.validFor}</Text>
        </Col>
      </Row>
      <P>{t.intro}</P>

      <Band>{t.band1}</Band>
      <P>{t.part1a}</P>
      <P>{t.part1b}</P>

      <Row gap={10} align="end" pt={6}>
        <Label>{t.q1}</Label>
        <Line name="player_name" flex={1} placeholder={t.phName} />
        <Line name="league_id" w={140} placeholder={t.phLeagueId} />
        <Line name="team" w={160} placeholder={t.phTeam} />
      </Row>
      <Row gap={10} align="end">
        <Label>{t.q2}</Label>
        <Line name="club" flex={1} />
        <Label>{t.injuryDate}</Label>
        <Line name="injury_date" w={130} placeholder="yyyy-mm-dd" />
      </Row>
      <Text size={8.5} color="muted">{t.injuryDateNote}</Text>
      <Row gap={10} align="end">
        <Label>{t.q3}</Label>
        <Line name="return_date" w={130} placeholder="yyyy-mm-dd" />
        <Text size={8.5} color="muted" flex={1}>{t.returnDateNote}</Text>
      </Row>
      <Row gap={10} align="end">
        <Label>{t.q4}</Label>
        <Line name="position" flex={1} />
        <Label>{t.healthCard}</Label>
        <Check name="health_card_attached" label={t.healthCardAttached} />
        <Check name="health_card_not_attached" label={t.healthCardNotAttached} />
      </Row>
      <Row gap={10} align="end">
        <Label>{t.schedule}</Label>
        <Line name="schedule" flex={1} placeholder={t.phSchedule} />
      </Row>
      <Col gap={4}>
        <Label>{t.demands}</Label>
        <TextField name="physical_demands" h={64} multiline fontSize={10} border="0.5 solid #6B7280" />
      </Col>
      <Text size={8.5} color="muted">{t.demandsNote}</Text>
      <Col pb={4}><Text size={8.5} color="muted">{t.demandsNote2}</Text></Col>

      <Band>{t.band2}</Band>
      <P>{t.part2a}</P>
      <P>{t.part2b}</P>
      <Footer n={1} s={s} />
    </Page>
  );
}

function page2(s: Strings) {
  const t = s.p2;
  return (
    <Page paper="letter" p={36} gap={10}>
      <Row gap={10} align="end">
        <Text size={11} bold>{s.playerName}</Text>
        <Line name="player_name_p2" flex={1} />
      </Row>
      <Row gap={10} align="end" pt={6}><Label w={190}>{t.examinerName}</Label><Line name="examiner_name" flex={1} /></Row>
      <Row gap={10} align="end"><Label w={190}>{t.examinerClinic}</Label><Line name="examiner_clinic" flex={1} /></Row>
      <Row gap={10} align="end"><Label w={190}>{t.examinerProfession}</Label><Line name="examiner_profession" flex={1} /></Row>
      <Row gap={10} align="end">
        <Label w={60}>{t.tel}</Label><Line name="examiner_tel" flex={1} />
        <Label w={40}>{t.fax}</Label><Line name="examiner_fax" flex={1} />
        <Label w={60}>{t.email}</Label><Line name="examiner_email" flex={1} />
      </Row>

      <Col pb={0}><Text size={11} bold>{t.secA}</Text></Col>
      <P>{t.introA}</P>
      <Row gap={10} align="end"><Label>{t.q1}</Label><Line name="exam_date" w={130} placeholder="yyyy-mm-dd" /></Row>
      <Row gap={10} align="end"><Label>{t.q2}</Label><Line name="description" flex={1} /></Row>
      <Text size={10.5}>{t.q3}</Text>

      <Col gap={8} pl={6}>
        <Row gap={8} align="start">
          <CheckBox name="head_knock" w={13} h={13} />
          <Col flex={1} gap={4}>
            <Text size={10.5}><Text bold>{t.headB}</Text>{t.headT}</Text>
            <Row gap={8} align="end"><Line name="head_rest_from" w={120} /><Text size={10.5}>{t.headFrom}</Text><Line name="head_rest_to" w={120} /><Text size={10.5}>{t.headTo}</Text></Row>
          </Col>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="injury" w={13} h={13} />
          <Col flex={1} gap={4}>
            <Text size={10.5}><Text bold>{t.injuryB}</Text>{t.injuryT}</Text>
            <Row gap={8} align="end"><Line name="injury_rest_from" w={120} /><Text size={10.5}>{t.injuryFrom}</Text><Line name="injury_rest_to" w={120} /><Text size={10.5}>{t.injuryTo}</Text></Row>
            <Line name="physio_dates" flex={1} />
            <Row gap={8} align="center">
              <Text size={10.5}>{t.homeExercise}</Text>
            </Row>
            <Row gap={14}><Check name="home_exercise_yes" label={t.homeExerciseYes} /><Check name="home_exercise_no" label={t.homeExerciseNo} /></Row>
          </Col>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="heart_check" w={13} h={13} />
          <Row gap={8} align="end" flex={1}><Text size={10.5}><Text bold>{t.heartB}</Text>{t.heartT}</Text><Line name="ecg_date" w={130} placeholder="yyyy-mm-dd" /></Row>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="asthma" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.asthmaB}</Text>{t.asthmaT}</Text>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="fracture_surgery" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.fractureB}</Text>{t.fractureT}</Text>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="fever_illness" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.feverB}</Text>{t.feverT}</Text>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="no_restrictions" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.noneB}</Text>{t.noneT}</Text>
        </Row>
      </Col>
      <Footer n={2} s={s} />
    </Page>
  );
}

function page3(s: Strings) {
  const t = s.p3;
  return (
    <Page paper="letter" p={36} gap={10}>
      <Row gap={10} align="end">
        <Text size={11} bold>{s.playerName}</Text>
        <Line name="player_name_p3" flex={1} />
      </Row>
      <Text size={11} bold>{t.secB}</Text>
      <P>{t.introB}</P>

      <Col gap={6}>
        <Text size={10.5} bold>{t.restTitle}</Text>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.rest[0]}</Text><Line name="rest_from" w={120} placeholder="yyyy-mm-dd" /><Text size={10.5}>{t.rest[1]}</Text><Line name="rest_to" w={120} placeholder="yyyy-mm-dd" /><Text size={10.5}>{t.rest[2]}</Text>
        </Row>
      </Col>
      <Col gap={6}>
        <Text size={10.5} bold>{t.lightTitle}</Text>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.light[0]}</Text><Line name="light_from" w={120} /><Text size={10.5}>{t.light[1]}</Text><Line name="light_to" w={120} /><Text size={10.5}>{t.light[2]}</Text><Line name="light_minutes" w={60} /><Text size={10.5}>{t.light[3]}</Text><Line name="light_per_week" w={60} /><Text size={10.5}>{t.light[4]}</Text>
        </Row>
      </Col>
      <Col gap={6}>
        <Text size={10.5} bold>{t.reviewTitle}</Text>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.review[0]}</Text><Line name="review_count" w={70} /><Text size={10.5}>{t.review[1]}</Text><Line name="review_per" w={70} /><Text size={10.5}>{t.review[2]}</Text><Line name="review_minutes" w={60} /><Text size={10.5}>{t.review[3]}</Text>
        </Row>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.reviewDates}</Text><Line name="review_dates" flex={1} />
        </Row>
      </Col>
      <Col gap={6}>
        <Text size={10.5} bold>{t.stepBackTitle}</Text>
        <Col pl={16}><Text size={10.5}>{t.stepBackIntro}</Text></Col>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.stepBack[0]}</Text><Line name="step_back_count" w={70} /><Text size={10.5}>{t.stepBack[1]}</Text><Line name="step_back_per" w={70} /><Text size={10.5}>{t.stepBack[2]}</Text><Line name="step_back_rest" w={70} /><Text size={10.5}>{t.stepBack[3]}</Text>
        </Row>
      </Col>

      <Col pt={8}><Text size={11} bold>{t.secC}</Text></Col>
      <Text size={10.5}>{t.qC}</Text>
      <Row gap={20} pl={16}><Check name="kit_change_no" label={t.kitNo} /><Check name="kit_change_yes" label={t.kitYes} /></Row>
      <Col pl={16}><TextField name="kit_change_detail" h={56} multiline fontSize={10} border="0.5 solid #6B7280" /></Col>
      <Col pl={16}><Text size={9} color="muted">{t.kitNote}</Text></Col>

      <Col pt={8}><Text size={11} bold>{t.coachTitle}</Text></Col>
      <Text size={10.5}>{t.coachNote}</Text>
      <TextField name="coach_notes" h={56} multiline fontSize={10} border="0.5 solid #6B7280" />
      <Footer n={3} s={s} />
    </Page>
  );
}

function page4(s: Strings) {
  const t = s.p4;
  return (
    <Page paper="letter" p={36} gap={10}>
      <Row gap={10} align="end">
        <Text size={11} bold>{s.playerName}</Text>
        <Line name="player_name_p4" flex={1} />
      </Row>
      <Text size={11} bold>{t.secD}</Text>
      <P size={10.5}>{t.attest}</P>
      <Row gap={16} align="end" pt={10}>
        <Col flex={2} gap={4}><Line name="examiner_signature" h={34} /><Text size={9} color="muted">{t.sigExaminer}</Text></Col>
        <Col flex={1} gap={4}><Line name="examiner_sign_date" h={34} placeholder="yyyy-mm-dd" /><Text size={9} color="muted">{t.date}</Text></Col>
      </Row>
      <Row gap={16} align="end">
        <Col flex={2} gap={4}><Line name="examiner_registration" h={28} /><Text size={9} color="muted">{t.registration}</Text></Col>
        <Col flex={1} gap={4}><Line name="examiner_phone" h={28} /><Text size={9} color="muted">{t.contact}</Text></Col>
      </Row>

      <Col pt={14}><Text size={11} bold>{t.agreeTitle}</Text></Col>
      <P size={10.5}>{t.agreeText}</P>
      <Row gap={20} pl={16}><Check name="consent_yes" label={t.consentYes} /><Check name="consent_no" label={t.consentNo} /></Row>
      <Row gap={16} align="end">
        <Col flex={2} gap={4}><Line name="player_signature" h={34} /><Text size={9} color="muted">{t.sigPlayer}</Text></Col>
        <Col flex={1} gap={4}><Line name="player_sign_date" h={34} placeholder="yyyy-mm-dd" /><Text size={9} color="muted">{t.date}</Text></Col>
      </Row>

      <Col gap={6} pt={18} borderTop="0.5 solid #9CA3AF">
        <Col pt={8}><Text size={10} bold>{t.privacyTitle}</Text></Col>
        <P size={9}>{t.privacy1}</P>
        <P size={9}>{t.privacy2}</P>
      </Col>
      <Footer n={4} s={s} />
    </Page>
  );
}

const example: FeatureExample = {
  id: 'sample-07-return-to-play-form',
  title: {
    en: 'Sample 07 · Medical Certification Form (Letter, 4-page form)',
    ko: 'Sample 07 · 의료 확인서 서식 (Letter 4p 폼)',
  },
  description: {
    en: 'Sports-league form: grey section bands, underlined TextField inputs, checkbox options, multiline inputs, signature lines, page-number footer. About 70 form fields.',
    ko: '스포츠 리그 서식: 회색 띠 섹션, 밑줄 TextField 입력란, 체크박스 선택지, 다중행 입력, 서명란, 쪽 번호 푸터. 폼 필드 70여 개.',
  },
  config: { designWidth: CSS_PX.letter },
  build: (_variant, lang) => {
    const s = STR[lang];
    return (
      <Document title={s.docTitle} author={s.docAuthor}>
        {page1(s)}
        {page2(s)}
        {page3(s)}
        {page4(s)}
      </Document>
    );
  },
};
export default example;
