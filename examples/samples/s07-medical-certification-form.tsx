/**
 * Sample 07 — 가족돌봄휴가 의료 확인서 (Letter 4페이지, AcroForm)
 *
 * 재현한 양식: 좌측 3줄 제목 + 우측 부처명/로고, 굵은 주의 문구 + 서식 번호 상자, 회색 띠 섹션 제목("제1부 — 사용자 기재", "제2부 — 의료 제공자 기재"),
 * 번호 항목마다 밑줄 입력란, 체크박스 선택지, 쪽 번호/서식 번호 푸터. 부처·법령·문구는 가상으로 새로 썼다.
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
  docTitle: '가족돌봄휴가 의료 확인서 (근로자 본인)',
  docAuthor: '고용노동부 근로기준정책관(가상)',
  formNo: '서식 NL-380-K, 2026년 6월 개정',
  footerPage: (n: number) => `${n} / 4 쪽`,
  empName: '근로자 성명:',
  p1: {
    title: ['가족돌봄휴가 의료 확인서', '근로자 본인의 중증 건강상태에 관하여', '(「가족돌봄휴가법」 제10조에 따른 확인)'],
    agency: ['고용노동부', '근로기준정책관'],
    notice: ['완성된 확인서를 고용노동부로 보내지 마십시오.', '근로자 본인에게 돌려주십시오.'],
    controlNo: '서식 관리번호: 1235-0003',
    expires: '유효기간: 2029-08-31',
    intro:
      '「가족돌봄휴가법」은 근로자가 본인의 중증 건강상태를 이유로 휴가를 신청할 때 사용자가 의료 제공자의 확인서를 요구할 수 있도록 허용합니다(같은 법 제10조, 시행규칙 제13조·제15조). 사용자는 확인서 제출에 최소 15일의 기간을 주어야 하며, 근로자가 완전하고 충분한 확인서를 제출하지 못하면 휴가 신청이 거부될 수 있습니다(시행규칙 제16조). 이 법에 관한 안내는 고용노동부 누리집(www.moel.example/family-leave)에서 볼 수 있습니다.',
    band1: '제1부 — 사용자 기재',
    part1a:
      '사용자 또는 근로자가 제1부를 작성합니다. 이 부분은 선택 사항이지만, 의료 제공자가 완전하고 충분한 확인서를 작성하는 데 필요한 정보를 담고 있습니다(시행규칙 제13조 참조). 사용자는 시행규칙이 허용하는 범위를 넘는 정보를 요구할 수 없으며, 근로자에게 특정 의료 제공자의 확인서를 요구하거나 양식 사용을 강제할 수 없습니다.',
    part1b:
      '사용자는 가족돌봄휴가와 관련해 작성·수령한 의료 기록과 서류를 통상의 인사 기록과 분리된 비밀 의료 기록으로 보관해야 하며, 「개인정보 보호법」과 「장애인차별금지법」의 관련 규정을 함께 준수해야 합니다.',
    q1: '(1) 근로자 성명:',
    phName: '성명',
    phId: '사번',
    phDept: '부서',
    q2: '(2) 사업장명:',
    dateIssued: '작성일:',
    dateNote: '(확인서를 요청한 날짜)',
    q3: '(3) 확인서 반납 기한:',
    dueNote: '(요청일로부터 최소 15일. 성실히 노력했음에도 기한 내 제출이 어려운 경우에는 연장 가능)',
    q4: '(4) 근로자 직무명:',
    jd: '직무기술서',
    jdAttached: '첨부함',
    jdNotAttached: '첨부하지 않음',
    schedule: '근로자의 통상 근무 일정:',
    phSchedule: '예: 주 5일, 09:00–18:00',
    essential: '근로자 직무의 핵심 기능:',
    essentialNote: '(핵심 기능은 근로자가 휴가를 신청한 시점 또는 휴가가 시작된 시점 중 빠른 때를 기준으로 판단합니다.)',
    essentialNote2: '직무기술서를 첨부하거나 위에 직접 적어도 됩니다.',
    band2: '제2부 — 의료 제공자 기재',
    part2a:
      '의료 제공자의 연락처를 적고 이 부분의 모든 해당 항목을 작성한 뒤 서명하십시오. 환자(근로자)는 가족돌봄휴가를 신청하기 위해 귀하에게 이 확인서를 요청했습니다. 법은 사용자가 근로자에게 시기적절하고 완전하며 충분한 의료 확인서를 요구할 수 있도록 허용합니다.',
    part2b:
      '답변은 간결하되 구체적이어야 합니다. 이 법에서 "무능력"이란 중증 건강상태, 그 치료 또는 회복으로 인해 근무하거나 통상의 일상 활동을 수행할 수 없는 상태를 뜻합니다. 치료에 필요한 진료·검사·처치와 그 이동 시간을 포함할 수 있습니다. 유전 정보(가족력 포함)는 적지 마십시오.',
  },
  p2: {
    hcpName: '의료 제공자 성명 (정자로):',
    hcpAddress: '의료기관 명칭 · 주소:',
    hcpSpecialty: '진료 과목 · 전문 분야:',
    tel: '전화:',
    fax: '팩스:',
    email: '이메일:',
    secA: 'A항 — 의학적 정보',
    introA:
      '이 환자가 휴가를 신청한 건강상태에 한정해 답하십시오. 귀하의 답변은 귀하의 의학적 지식·경험과 환자 진찰에 근거한 최선의 추정이어야 합니다. A항을 마친 뒤 B항에서 필요한 휴가의 양을 적으십시오. "무능력"은 건강상태·치료·회복 때문에 근무 또는 통상의 일상 활동을 할 수 없는 상태를 뜻합니다. 유전 정보, 환자 가족의 질병 정보, 질병 발현 여부에 관한 정보는 적지 마십시오.',
    q1: '(1) 건강상태가 시작되었거나 시작될 것으로 보이는 대략적인 날짜:',
    q2: '(2) 건강상태가 지속되었거나 지속될 것으로 보이는 기간(최선의 추정):',
    q3: '(3) 아래 질문 중 해당하는 모든 항목에 표시하십시오. 표시한 항목마다 B항에 필요한 휴가의 양을 적어야 합니다.',
    inpatientB: '입원 치료:',
    inpatientT: ' 환자는 병원·요양병원·거주형 의료시설에 1박 이상 입원했거나 (예정일: ',
    inpatientFrom: '부터',
    inpatientTo: '까지)',
    incapB: '무능력 + 치료:',
    incapT: ' (예: 외래 수술, 심한 감염) 건강상태 때문에 환자는 연속 3일을 초과하는 기간 동안 무능력 상태였거나 그럴 예정이며,',
    incapFrom: '부터',
    incapTo: '까지 아래 날짜에 진료를 받았거나 받을 예정임:',
    regimen: '건강상태로 인해 의료 제공자의 감독 아래 처방약 또는 특수 치료(예: 물리치료)를 포함한 지속적인 치료 과정이',
    regimenYes: '있었음 / 있을 예정임',
    regimenNo: '없음',
    pregnancyB: '임신:',
    pregnancyT: ' 건강상태는 임신입니다. 출산 예정일:',
    chronicB: '만성 질환:',
    chronicT: ' (예: 천식, 편두통) 건강상태 때문에 환자는 1년에 2회 이상 진료를 받아야 합니다.',
    permanentB: '영구적 또는 장기적 건강상태:',
    permanentT: ' (예: 퇴행성 신경질환, 말기 암) 건강상태 때문에 무능력 상태가 영구적이거나 장기적이며, 의료 제공자의 지속적인 감독이 필요합니다(적극적 치료가 효과적이지 않더라도).',
    multipleB: '복수의 치료를 요하는 건강상태:',
    multipleT: ' (예: 항암 화학요법, 재활 수술) 건강상태 때문에 환자는 복수의 치료를 받아야 합니다.',
    noneB: '해당 없음:',
    noneT: ' 위 항목 중 어느 것에도 해당하지 않으면 (즉, 입원, 무능력 + 치료, 임신 등에 표시하지 않았다면) 추가 정보가 필요하지 않습니다. 4쪽으로 가서 서명하고 날짜를 적으십시오.',
  },
  p3: {
    secB: 'B항 — 필요한 휴가의 양',
    introB:
      'A항에서 표시한 건강상태에 근거하여, 환자가 근무할 수 없는 기간을 최선의 추정으로 적으십시오. 아래 각 항목에서 필요한 휴가의 양을 모두 적어야 합니다. 치료 일정을 조정할 수 있다면 사업장 운영에 지장이 적은 시간으로 조정하도록 환자와 상의해 주십시오.',
    contTitle: '(1) 연속 휴가:',
    cont: ['환자는', '부터', '까지 연속으로 근무할 수 없습니다.'],
    reducedTitle: '(2) 단축 근무:',
    reduced: ['환자는', '부터', '까지 하루', '시간, 주', '일로 단축 근무가 필요합니다.'],
    apptTitle: '(3) 치료를 위한 간헐적 휴가 (예정된 진료):',
    appt: ['환자는', '회 /', '(주 · 월) 간격으로 진료가 필요하며, 1회당', '시간이 소요됩니다.'],
    apptDates: '예정된 진료 날짜(알고 있는 경우):',
    flareTitle: '(4) 증상 악화로 인한 간헐적 휴가 (예측 불가):',
    flareIntro: '건강상태로 인해 환자가 근무할 수 없는 증상 악화가 주기적으로 발생할 수 있습니다. 최선의 추정에 근거하여:',
    flare: ['빈도:', '회 /', '(주 · 월 · 6개월) · 1회 지속 기간:', '(시간 · 일)'],
    secC: 'C항 — 직무 수행 가능 여부',
    qC: '환자는 건강상태로 인해 제1부에 적힌 직무의 핵심 기능 중 일부를 수행할 수 없습니까?',
    efNo: '아니오. 모든 핵심 기능을 수행할 수 있음',
    efYes: '예. 수행할 수 없는 기능과 기간은 아래와 같음:',
    efNote: '(어떤 기능을 수행할 수 없는지만 적고, 진단명이나 증상은 적을 필요가 없습니다.)',
    addlTitle: '추가 정보',
    addl: '휴가의 의학적 필요성에 관해 사용자가 알아야 할 다른 정보가 있다면 적으십시오. 선택 사항이며, 유전 정보는 적지 마십시오.',
  },
  p4: {
    secD: 'D항 — 의료 제공자 서명',
    attest:
      '본인은 위 기재 내용이 본인의 의학적 지식과 환자 진찰에 근거한 사실임을 확인합니다. 필요한 경우 환자의 동의를 받아 사용자의 인사 담당자(직속 상사 제외)가 기재 내용의 진위 또는 명확화를 위해 연락할 수 있음을 이해합니다.',
    sigHcp: '의료 제공자 서명',
    date: '날짜',
    license: '면허 종류 · 번호',
    contact: '연락처',
    empTitle: '근로자 확인 (선택)',
    empText: '본인은 이 확인서를 사용자에게 제출하며, 기재 내용의 진위 확인을 위해 사용자가 위 의료 제공자에게 연락하는 것에 대하여:',
    consentYes: '동의함',
    consentNo: '동의하지 않음',
    sigEmp: '근로자 서명',
    privacyTitle: '개인정보 처리 및 서식 작성 부담 고지',
    privacy1:
      '「가족돌봄휴가법」 제10조와 시행규칙 제13조에 따라 사용자는 중증 건강상태를 이유로 한 휴가 신청에 대해 의료 확인서를 요구할 수 있습니다. 이 서식의 사용은 의무가 아니며, 사용자는 시행규칙이 허용하는 범위의 정보를 담은 다른 서식을 받아들여야 합니다. 이 서식에 적힌 의료 정보는 사용자의 비밀 의료 기록으로 분리 보관되어야 하며, 법이 허용하는 경우를 제외하고 제3자에게 제공할 수 없습니다.',
    privacy2:
      '이 서식을 작성하는 데 드는 시간은 의료 제공자 기준 평균 20분으로 추정됩니다. 작성 부담을 줄이기 위한 의견은 고용노동부 근로기준정책관(세종특별자치시 한누리대로 000, 서식개선 담당)으로 보내 주십시오. 완성된 확인서는 이 주소로 보내지 마십시오.',
  },
};

const EN: typeof KO = {
  docTitle: 'Family Care Leave Medical Certification (Employee’s Own Condition)',
  docAuthor: 'Ministry of Labour, Labour Standards Division (fictional)',
  formNo: 'Form NL-380-K, rev. June 2026',
  footerPage: (n: number) => `Page ${n} of 4`,
  empName: 'Employee’s name:',
  p1: {
    title: ['Family Care Leave Medical Certification', 'Employee’s Own Serious Health Condition', '(Certification under Section 10 of the Family Care Leave Act)'],
    agency: ['Ministry of Labour', 'Labour Standards Division'],
    notice: ['Do not send the completed certification to the Ministry of Labour.', 'Return it to the employee.'],
    controlNo: 'Form control no.: 1235-0003',
    expires: 'Expires: 2029-08-31',
    intro:
      'The Family Care Leave Act allows an employer to require a certification from a health care provider when an employee requests leave for the employee’s own serious health condition (Section 10 of the Act; Rules 13 and 15). The employer must allow at least 15 days to provide the certification, and a request for leave may be denied if the employee does not provide a complete and sufficient certification (Rule 16). Guidance on the Act is available on the Ministry of Labour website (www.moel.example/family-leave).',
    band1: 'Part 1 — Employer Section',
    part1a:
      'Part 1 is completed by the employer or the employee. This part is optional, but it contains information the health care provider needs to prepare a complete and sufficient certification (see Rule 13). An employer may not request information beyond what the Rules allow, may not require a certification from a particular health care provider, and may not require the use of this form.',
    part1b:
      'Medical records and documents created or received in connection with Family Care Leave must be kept as confidential medical records, separate from the usual personnel files, and the employer must also comply with the relevant provisions of the Personal Information Protection Act and the Disability Discrimination Act.',
    q1: '(1) Employee’s name:',
    phName: 'Full name',
    phId: 'Employee ID',
    phDept: 'Department',
    q2: '(2) Employer:',
    dateIssued: 'Date:',
    dateNote: '(Date the certification was requested)',
    q3: '(3) Return certification by:',
    dueNote: '(At least 15 days from the request. May be extended when timely return is not practicable despite diligent efforts.)',
    q4: '(4) Employee’s job title:',
    jd: 'Job description',
    jdAttached: 'attached',
    jdNotAttached: 'not attached',
    schedule: 'Employee’s regular work schedule:',
    phSchedule: 'e.g. 5 days/week, 09:00–18:00',
    essential: 'Essential functions of the employee’s job:',
    essentialNote: '(Essential functions are determined as of the time the employee requested leave or the leave began, whichever is earlier.)',
    essentialNote2: 'You may attach a job description or write it in above.',
    band2: 'Part 2 — Health Care Provider Section',
    part2a:
      'Provide your contact information, complete all applicable items in this part, and sign the form. The patient (employee) has asked you to complete this certification to request Family Care Leave. The Act allows an employer to require a timely, complete and sufficient medical certification from the employee.',
    part2b:
      'Answers should be brief but specific. Under the Act, "incapacity" means being unable to work or perform regular daily activities because of a serious health condition, its treatment or recovery from it. It may include the visits, tests and procedures needed for treatment and the travel time involved. Do not provide genetic information (including family medical history).',
  },
  p2: {
    hcpName: 'Provider’s name (print):',
    hcpAddress: 'Practice name · address:',
    hcpSpecialty: 'Type of practice · specialty:',
    tel: 'Tel:',
    fax: 'Fax:',
    email: 'Email:',
    secA: 'Section A — Medical Information',
    introA:
      'Limit your answers to the condition for which the patient is requesting leave. Your answers should be your best estimate based on your medical knowledge, experience and examination of the patient. After completing Section A, state the amount of leave needed in Section B. "Incapacity" means being unable to work or perform regular daily activities because of the condition, its treatment or recovery from it. Do not provide genetic information, information about the illnesses of the patient’s family members, or information about whether a disease has manifested.',
    q1: '(1) Approximate date the condition began or is expected to begin:',
    q2: '(2) Probable duration of the condition (best estimate):',
    q3: '(3) Check all that apply. For each item checked, you must state the amount of leave needed in Section B.',
    inpatientB: 'Inpatient care:',
    inpatientT: ' The patient has had or is expected to have an overnight stay in a hospital, hospice or residential medical facility (expected dates: from',
    inpatientFrom: 'through',
    inpatientTo: ')',
    incapB: 'Incapacity plus treatment:',
    incapT: ' (e.g. outpatient surgery, severe infection) Because of the condition, the patient was or will be incapacitated for more than three consecutive days, from',
    incapFrom: 'through',
    incapTo: ', and was or will be treated on the following dates:',
    regimen: 'A continuing regimen of treatment (e.g. prescription drugs, physical therapy) under the provider’s supervision',
    regimenYes: 'was / will be required',
    regimenNo: 'was not required',
    pregnancyB: 'Pregnancy:',
    pregnancyT: ' The condition is pregnancy. Expected delivery date:',
    chronicB: 'Chronic condition:',
    chronicT: ' (e.g. asthma, migraines) Because of the condition, the patient must visit a health care provider at least twice a year.',
    permanentB: 'Permanent or long-term condition:',
    permanentT: ' (e.g. degenerative neurological disease, terminal cancer) Because of the condition, incapacity is permanent or long-term and requires continuing supervision by a health care provider (even if active treatment is not effective).',
    multipleB: 'Condition requiring multiple treatments:',
    multipleT: ' (e.g. chemotherapy, restorative surgery) Because of the condition, the patient must receive multiple treatments.',
    noneB: 'None of the above:',
    noneT: ' If none of the above apply (i.e. you did not check inpatient care, incapacity plus treatment, pregnancy, etc.), no further information is needed. Go to page 4 to sign and date the form.',
  },
  p3: {
    secB: 'Section B — Amount of Leave Needed',
    introB:
      'Based on the condition you checked in Section A, give your best estimate of the period during which the patient will be unable to work. State the full amount of leave needed under each item below. If treatment can be scheduled, please discuss with the patient scheduling it at times that are least disruptive to the employer’s operations.',
    contTitle: '(1) Continuous leave:',
    cont: ['The patient is unable to work from', 'through', 'without interruption.'],
    reducedTitle: '(2) Reduced schedule:',
    reduced: ['Reduced schedule from', 'to', ':', 'hrs/day,', 'days/week.'],
    apptTitle: '(3) Intermittent leave for treatment (scheduled appointments):',
    appt: ['The patient needs treatment', 'time(s) per', '(week · month); each visit takes', 'hour(s).'],
    apptDates: 'Scheduled appointment dates (if known):',
    flareTitle: '(4) Intermittent leave for flare-ups (unpredictable):',
    flareIntro: 'The condition may cause periodic flare-ups that prevent the patient from working. Based on your best estimate:',
    flare: ['Frequency:', 'per', '(week · month · 6 months), each lasting', '(hours · days)'],
    secC: 'Section C — Ability to Perform Job Functions',
    qC: 'Is the patient unable to perform any of the essential job functions listed in Part 1 because of the condition?',
    efNo: 'No. The patient can perform all essential functions',
    efYes: 'Yes. The functions and period are described below:',
    efNote: '(State only which functions cannot be performed; a diagnosis or symptoms are not required.)',
    addlTitle: 'Additional Information',
    addl: 'Provide any other information the employer needs about the medical necessity of the leave. This is optional; do not include genetic information.',
  },
  p4: {
    secD: 'Section D — Health Care Provider Signature',
    attest:
      'I certify that the information above is true to the best of my medical knowledge and based on my examination of the patient. I understand that, with the patient’s consent, the employer’s human resources staff (but not the direct supervisor) may contact me to authenticate or clarify this certification.',
    sigHcp: 'Signature of health care provider',
    date: 'Date',
    license: 'License type · number',
    contact: 'Contact',
    empTitle: 'Employee Acknowledgement (optional)',
    empText: 'I am submitting this certification to my employer. With regard to the employer contacting the health care provider above to authenticate its contents, I:',
    consentYes: 'consent',
    consentNo: 'do not consent',
    sigEmp: 'Signature of employee',
    privacyTitle: 'Privacy and Paperwork Burden Notice',
    privacy1:
      'Under Section 10 of the Family Care Leave Act and Rule 13, an employer may require a medical certification for a leave request based on a serious health condition. Use of this form is not mandatory; the employer must accept any other form that contains the information the Rules allow. Medical information on this form must be kept separately as the employer’s confidential medical record and may not be disclosed to third parties except as permitted by law.',
    privacy2:
      'Completing this form is estimated to take a health care provider an average of 20 minutes. Send comments on reducing this burden to the Ministry of Labour, Labour Standards Division (Forms Improvement Officer, 000 Hannuri-daero, Sejong). Do not send the completed certification to this address.',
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
          <Text size={9}>{t.controlNo}</Text>
          <Text size={9}>{t.expires}</Text>
        </Col>
      </Row>
      <P>{t.intro}</P>

      <Band>{t.band1}</Band>
      <P>{t.part1a}</P>
      <P>{t.part1b}</P>

      <Row gap={10} align="end" pt={6}>
        <Label>{t.q1}</Label>
        <Line name="emp_name" flex={1} placeholder={t.phName} />
        <Line name="emp_id" w={140} placeholder={t.phId} />
        <Line name="emp_dept" w={160} placeholder={t.phDept} />
      </Row>
      <Row gap={10} align="end">
        <Label>{t.q2}</Label>
        <Line name="employer" flex={1} />
        <Label>{t.dateIssued}</Label>
        <Line name="date_issued" w={130} placeholder="yyyy-mm-dd" />
      </Row>
      <Text size={8.5} color="muted">{t.dateNote}</Text>
      <Row gap={10} align="end">
        <Label>{t.q3}</Label>
        <Line name="due" w={130} placeholder="yyyy-mm-dd" />
        <Text size={8.5} color="muted" flex={1}>{t.dueNote}</Text>
      </Row>
      <Row gap={10} align="end">
        <Label>{t.q4}</Label>
        <Line name="job_title" flex={1} />
        <Label>{t.jd}</Label>
        <Check name="jd_attached" label={t.jdAttached} />
        <Check name="jd_not_attached" label={t.jdNotAttached} />
      </Row>
      <Row gap={10} align="end">
        <Label>{t.schedule}</Label>
        <Line name="schedule" flex={1} placeholder={t.phSchedule} />
      </Row>
      <Col gap={4}>
        <Label>{t.essential}</Label>
        <TextField name="essential_functions" h={64} multiline fontSize={10} border="0.5 solid #6B7280" />
      </Col>
      <Text size={8.5} color="muted">{t.essentialNote}</Text>
      <Col pb={4}><Text size={8.5} color="muted">{t.essentialNote2}</Text></Col>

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
        <Text size={11} bold>{s.empName}</Text>
        <Line name="emp_name_p2" flex={1} />
      </Row>
      <Row gap={10} align="end" pt={6}><Label w={190}>{t.hcpName}</Label><Line name="hcp_name" flex={1} /></Row>
      <Row gap={10} align="end"><Label w={190}>{t.hcpAddress}</Label><Line name="hcp_address" flex={1} /></Row>
      <Row gap={10} align="end"><Label w={190}>{t.hcpSpecialty}</Label><Line name="hcp_specialty" flex={1} /></Row>
      <Row gap={10} align="end">
        <Label w={60}>{t.tel}</Label><Line name="hcp_tel" flex={1} />
        <Label w={40}>{t.fax}</Label><Line name="hcp_fax" flex={1} />
        <Label w={60}>{t.email}</Label><Line name="hcp_email" flex={1} />
      </Row>

      <Col pb={0}><Text size={11} bold>{t.secA}</Text></Col>
      <P>{t.introA}</P>
      <Row gap={10} align="end"><Label>{t.q1}</Label><Line name="onset" w={130} placeholder="yyyy-mm-dd" /></Row>
      <Row gap={10} align="end"><Label>{t.q2}</Label><Line name="duration" flex={1} /></Row>
      <Text size={10.5}>{t.q3}</Text>

      <Col gap={8} pl={6}>
        <Row gap={8} align="start">
          <CheckBox name="inpatient" w={13} h={13} />
          <Col flex={1} gap={4}>
            <Text size={10.5}><Text bold>{t.inpatientB}</Text>{t.inpatientT}</Text>
            <Row gap={8} align="end"><Line name="inpatient_from" w={120} /><Text size={10.5}>{t.inpatientFrom}</Text><Line name="inpatient_to" w={120} /><Text size={10.5}>{t.inpatientTo}</Text></Row>
          </Col>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="incapacity" w={13} h={13} />
          <Col flex={1} gap={4}>
            <Text size={10.5}><Text bold>{t.incapB}</Text>{t.incapT}</Text>
            <Row gap={8} align="end"><Line name="incap_from" w={120} /><Text size={10.5}>{t.incapFrom}</Text><Line name="incap_to" w={120} /><Text size={10.5}>{t.incapTo}</Text></Row>
            <Line name="incap_visits" flex={1} />
            <Row gap={8} align="center">
              <Text size={10.5}>{t.regimen}</Text>
            </Row>
            <Row gap={14}><Check name="regimen_yes" label={t.regimenYes} /><Check name="regimen_no" label={t.regimenNo} /></Row>
          </Col>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="pregnancy" w={13} h={13} />
          <Row gap={8} align="end" flex={1}><Text size={10.5}><Text bold>{t.pregnancyB}</Text>{t.pregnancyT}</Text><Line name="edd" w={130} placeholder="yyyy-mm-dd" /></Row>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="chronic" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.chronicB}</Text>{t.chronicT}</Text>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="permanent" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.permanentB}</Text>{t.permanentT}</Text>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="multiple" w={13} h={13} />
          <Text size={10.5} flex={1}><Text bold>{t.multipleB}</Text>{t.multipleT}</Text>
        </Row>
        <Row gap={8} align="start">
          <CheckBox name="none" w={13} h={13} />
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
        <Text size={11} bold>{s.empName}</Text>
        <Line name="emp_name_p3" flex={1} />
      </Row>
      <Text size={11} bold>{t.secB}</Text>
      <P>{t.introB}</P>

      <Col gap={6}>
        <Text size={10.5} bold>{t.contTitle}</Text>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.cont[0]}</Text><Line name="cont_from" w={120} placeholder="yyyy-mm-dd" /><Text size={10.5}>{t.cont[1]}</Text><Line name="cont_to" w={120} placeholder="yyyy-mm-dd" /><Text size={10.5}>{t.cont[2]}</Text>
        </Row>
      </Col>
      <Col gap={6}>
        <Text size={10.5} bold>{t.reducedTitle}</Text>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.reduced[0]}</Text><Line name="reduced_from" w={120} /><Text size={10.5}>{t.reduced[1]}</Text><Line name="reduced_to" w={120} /><Text size={10.5}>{t.reduced[2]}</Text><Line name="reduced_hours" w={60} /><Text size={10.5}>{t.reduced[3]}</Text><Line name="reduced_days" w={60} /><Text size={10.5}>{t.reduced[4]}</Text>
        </Row>
      </Col>
      <Col gap={6}>
        <Text size={10.5} bold>{t.apptTitle}</Text>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.appt[0]}</Text><Line name="appt_freq" w={70} /><Text size={10.5}>{t.appt[1]}</Text><Line name="appt_per" w={70} /><Text size={10.5}>{t.appt[2]}</Text><Line name="appt_hours" w={60} /><Text size={10.5}>{t.appt[3]}</Text>
        </Row>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.apptDates}</Text><Line name="appt_dates" flex={1} />
        </Row>
      </Col>
      <Col gap={6}>
        <Text size={10.5} bold>{t.flareTitle}</Text>
        <Col pl={16}><Text size={10.5}>{t.flareIntro}</Text></Col>
        <Row gap={8} align="end" pl={16}>
          <Text size={10.5}>{t.flare[0]}</Text><Line name="flare_freq" w={70} /><Text size={10.5}>{t.flare[1]}</Text><Line name="flare_per" w={70} /><Text size={10.5}>{t.flare[2]}</Text><Line name="flare_dur" w={70} /><Text size={10.5}>{t.flare[3]}</Text>
        </Row>
      </Col>

      <Col pt={8}><Text size={11} bold>{t.secC}</Text></Col>
      <Text size={10.5}>{t.qC}</Text>
      <Row gap={20} pl={16}><Check name="ef_no" label={t.efNo} /><Check name="ef_yes" label={t.efYes} /></Row>
      <Col pl={16}><TextField name="ef_detail" h={56} multiline fontSize={10} border="0.5 solid #6B7280" /></Col>
      <Col pl={16}><Text size={9} color="muted">{t.efNote}</Text></Col>

      <Col pt={8}><Text size={11} bold>{t.addlTitle}</Text></Col>
      <Text size={10.5}>{t.addl}</Text>
      <TextField name="additional" h={56} multiline fontSize={10} border="0.5 solid #6B7280" />
      <Footer n={3} s={s} />
    </Page>
  );
}

function page4(s: Strings) {
  const t = s.p4;
  return (
    <Page paper="letter" p={36} gap={10}>
      <Row gap={10} align="end">
        <Text size={11} bold>{s.empName}</Text>
        <Line name="emp_name_p4" flex={1} />
      </Row>
      <Text size={11} bold>{t.secD}</Text>
      <P size={10.5}>{t.attest}</P>
      <Row gap={16} align="end" pt={10}>
        <Col flex={2} gap={4}><Line name="sig_hcp" h={34} /><Text size={9} color="muted">{t.sigHcp}</Text></Col>
        <Col flex={1} gap={4}><Line name="sig_date" h={34} placeholder="yyyy-mm-dd" /><Text size={9} color="muted">{t.date}</Text></Col>
      </Row>
      <Row gap={16} align="end">
        <Col flex={2} gap={4}><Line name="sig_license" h={28} /><Text size={9} color="muted">{t.license}</Text></Col>
        <Col flex={1} gap={4}><Line name="sig_tel" h={28} /><Text size={9} color="muted">{t.contact}</Text></Col>
      </Row>

      <Col pt={14}><Text size={11} bold>{t.empTitle}</Text></Col>
      <P size={10.5}>{t.empText}</P>
      <Row gap={20} pl={16}><Check name="consent_yes" label={t.consentYes} /><Check name="consent_no" label={t.consentNo} /></Row>
      <Row gap={16} align="end">
        <Col flex={2} gap={4}><Line name="sig_emp" h={34} /><Text size={9} color="muted">{t.sigEmp}</Text></Col>
        <Col flex={1} gap={4}><Line name="sig_emp_date" h={34} placeholder="yyyy-mm-dd" /><Text size={9} color="muted">{t.date}</Text></Col>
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
  id: 'sample-07-medical-certification-form',
  title: {
    en: 'Sample 07 · Medical Certification Form (Letter, 4-page form)',
    ko: 'Sample 07 · 의료 확인서 서식 (Letter 4p 폼)',
  },
  description: {
    en: 'Government form reproduction: grey section bands, underlined TextField inputs, checkbox options, multiline inputs, signature lines, page-number footer. About 70 form fields.',
    ko: '정부 서식 재현: 회색 띠 섹션, 밑줄 TextField 입력란, 체크박스 선택지, 다중행 입력, 서명란, 쪽 번호 푸터. 폼 필드 70여 개.',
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
