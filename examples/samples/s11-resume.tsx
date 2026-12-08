/**
 * Sample 11 — 이력서 (A4 1페이지)
 *
 * 재현한 양식: 원형 사진 + 이름/직함 헤더, 좌측 좁은 단(연락처 · 산업 지식 · 도구 · 기타 역량 · 언어 · 소셜), 우측 회색 카드(경력 4건 · 학력 2건).
 * 인물·경력·사진은 모두 가상이다. 사진은 makePng()로 그린 추상 아바타(배경 그라디언트 + 머리/어깨 실루엣).
 *  - 원형 사진은 Col radius=75 overflow="hidden" 안의 <Image>
 *  - 언어 숙련도는 <ProgressBar> 벡터 막대
 */
import { Col, Row, Text, Image, ProgressBar, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang as UiLang, PaperVariant } from '../features/types';
import { Bullets, makePng, mix, valueNoise, CSS_PX, type Rgb } from './shared';

interface Strings {
  docTitle: string;
  author: string;
  name: string;
  altName: string;
  role: string;
  summary: string;
  sections: { contact: string; industry: string; tools: string; skills: string; languages: string; social: string; experience: string; education: string };
  contact: { phone: string; email: string; city: string; site: string };
  industry: string[];
  tools: string[];
  skills: string[];
  languages: Array<{ name: string; level: string }>;
  social: string[];
  experience: Array<{ org: string; role: string; period: string; items: string[] }>;
  education: Array<{ degree: string; school: string; note: string }>;
}

const KO: Strings = {
  docTitle: '김하늘 — 프로덕트 디자이너 이력서',
  author: '김하늘',
  name: '김하늘',
  altName: 'Haneul Kim',
  role: '프로덕트 디자이너 · 7년차',
  summary: '데이터 제품과 B2B 대시보드를 주로 설계해 왔습니다. 디자인 시스템 구축, 사용자 리서치, 프런트엔드 협업에 강점이 있으며, 숫자가 많은 화면을 읽기 쉽게 만드는 일을 좋아합니다.',
  sections: { contact: '연락처', industry: '산업 지식', tools: '도구', skills: '기타 역량', languages: '언어', social: '소셜', experience: '경력', education: '학력' },
  contact: { phone: '010-0000-0000', email: 'haneul.kim@example.com', city: '서울특별시 성동구', site: 'haneulkim.example' },
  industry: ['SaaS 대시보드 · 데이터 시각화', '핀테크 온보딩 · 규제 화면', '사내 운영 도구(Back-office)', '접근성(WCAG 2.2 AA)'],
  tools: ['Figma · FigJam (변수 · 컴포넌트 속성)', 'Protopie · Principle', 'Notion · Linear · Jira', 'HTML/CSS · 기본 React · Storybook'],
  skills: ['정량·정성 리서치 설계와 인터뷰 진행', '디자인 토큰 설계와 다크 모드 대응', '워크숍 퍼실리테이션', '기술 문서 · 릴리스 노트 작성'],
  languages: [
    { name: '한국어', level: '모국어' },
    { name: '영어', level: '업무 가능 (C1)' },
    { name: '일본어', level: '일상 회화 (N3)' },
  ],
  social: ['LinkedIn · /in/haneul-kim-design', 'Behance · /haneulkim', 'GitHub · @haneul-ds'],
  experience: [
    {
      org: '누리데이터 주식회사',
      role: '시니어 프로덕트 디자이너',
      period: '2023.03 – 현재',
      items: ['관제 대시보드 2.0 리디자인을 주도해 핵심 화면의 과업 완료 시간을 34% 단축', '디자인 시스템 "Nuri DS" 토큰 3계층·컴포넌트 72종 구축, 4개 제품에 적용', '디자이너 3명 멘토링과 주간 디자인 리뷰 운영'],
    },
    {
      org: '바로페이 (핀테크)',
      role: '프로덕트 디자이너',
      period: '2020.07 – 2023.02',
      items: ['신규 가입 온보딩 개편으로 전환율 12.4% → 18.9%', '규제 요건(전자금융 고지)을 반영한 동의 화면 패턴 표준화', 'A/B 테스트 설계와 결과 해석을 데이터팀과 공동 수행'],
    },
    {
      org: '스튜디오 모눈',
      role: 'UI 디자이너',
      period: '2018.09 – 2020.06',
      items: ['에이전시 환경에서 커머스·미디어 웹 프로젝트 9건 수행', '반응형 가이드와 아이콘 세트 제작, 프런트엔드 핸드오프 담당'],
    },
    {
      org: '오픈소스 · 사이드 프로젝트',
      role: '기여자 · 메이커',
      period: '2019 – 현재',
      items: ['차트 접근성 체크리스트(한국어) 공개, GitHub 스타 600+', '지역 서점 재고 공유 앱 디자인·출시 (사용자 2,000명)'],
    },
  ],
  education: [
    { degree: '시각디자인학 석사', school: '한울대학교 디자인대학원', note: '2016.03 – 2018.08 · 논문: 데이터 밀도가 높은 화면의 시선 흐름' },
    { degree: '산업디자인학 학사', school: '미르대학교', note: '2012.03 – 2016.02 · 우등 졸업' },
  ],
};

const EN: Strings = {
  docTitle: 'Haneul Kim — Product Designer Résumé',
  author: 'Haneul Kim',
  name: 'Haneul Kim',
  altName: '김하늘',
  role: 'Product Designer · 7 years',
  summary: 'I design data products and B2B dashboards. My strengths are design systems, user research and front-end collaboration, and I enjoy making number-heavy screens easy to read.',
  sections: { contact: 'Contact', industry: 'Industry Knowledge', tools: 'Tools', skills: 'Other Skills', languages: 'Languages', social: 'Social', experience: 'Experience', education: 'Education' },
  contact: { phone: '010-0000-0000', email: 'haneul.kim@example.com', city: 'Seongdong-gu, Seoul', site: 'haneulkim.example' },
  industry: ['SaaS dashboards · data visualization', 'Fintech onboarding · regulatory screens', 'Internal back-office tools', 'Accessibility (WCAG 2.2 AA)'],
  tools: ['Figma · FigJam (variables · component props)', 'Protopie · Principle', 'Notion · Linear · Jira', 'HTML/CSS · basic React · Storybook'],
  skills: ['Quant/qual research design and interviews', 'Design tokens and dark-mode support', 'Workshop facilitation', 'Technical docs · release notes'],
  languages: [
    { name: 'Korean', level: 'Native' },
    { name: 'English', level: 'Professional (C1)' },
    { name: 'Japanese', level: 'Conversational (N3)' },
  ],
  social: ['LinkedIn · /in/haneul-kim-design', 'Behance · /haneulkim', 'GitHub · @haneul-ds'],
  experience: [
    {
      org: 'Nuri Data Co., Ltd.',
      role: 'Senior Product Designer',
      period: '2023.03 – Present',
      items: ['Led the Monitoring Dashboard 2.0 redesign, cutting task completion time on core screens by 34%', 'Built the "Nuri DS" design system: 3-tier tokens, 72 components, rolled out to 4 products', 'Mentored 3 designers and ran the weekly design review'],
    },
    {
      org: 'BaroPay (fintech)',
      role: 'Product Designer',
      period: '2020.07 – 2023.02',
      items: ['Reworked sign-up onboarding, lifting conversion from 12.4% to 18.9%', 'Standardized consent screen patterns to meet e-finance disclosure rules', 'Designed A/B tests and read results jointly with the data team'],
    },
    {
      org: 'Studio Monun',
      role: 'UI Designer',
      period: '2018.09 – 2020.06',
      items: ['Delivered 9 commerce and media web projects in an agency setting', 'Produced responsive guides and icon sets; owned front-end handoff'],
    },
    {
      org: 'Open Source · Side Projects',
      role: 'Contributor · Maker',
      period: '2019 – Present',
      items: ['Published a chart accessibility checklist (Korean), 600+ GitHub stars', 'Designed and launched a local bookstore inventory-sharing app (2,000 users)'],
    },
  ],
  education: [
    { degree: 'M.F.A. in Visual Design', school: 'Hanul University Graduate School of Design', note: '2016.03 – 2018.08 · Thesis: Gaze flow on data-dense screens' },
    { degree: 'B.F.A. in Industrial Design', school: 'Mireu University', note: '2012.03 – 2016.02 · Graduated with honors' },
  ],
};

const STR: Record<UiLang, Strings> = { en: EN, ko: KO };

const ACCENT = '#0F766E';
const CARD = '#F3F4F6';

async function portrait(): Promise<Uint8Array> {
  const S = 300;
  const noise = valueNoise(3, 40);
  const bgA: Rgb = [204, 236, 230];
  const bgB: Rgb = [15, 118, 110];
  const skin: Rgb = [232, 190, 160];
  const skinShade: Rgb = [196, 148, 118];
  const hair: Rgb = [48, 36, 32];
  const shirt: Rgb = [38, 56, 92];
  return makePng(S, S, (x, y) => {
    let c = mix(bgA, bgB, (y / S) * 0.7 + noise(x, y) * 0.3);
    const hx = S * 0.5;
    const hy = S * 0.42;
    const hr = S * 0.19;
    // 어깨 · 상의
    const sy = S * 0.78;
    const sw = S * 0.36;
    const shoulder = ((x - hx) / sw) ** 2 + ((y - sy) / (S * 0.22)) ** 2;
    if (y > S * 0.66 && shoulder < 1) c = mix(shirt, [20, 30, 54], (x / S) * 0.6);
    // 목
    if (Math.abs(x - hx) < S * 0.07 && y > hy + hr * 0.7 && y < S * 0.72) c = skinShade;
    // 머리(얼굴)
    const d = Math.hypot(x - hx, (y - hy) * 0.92);
    if (d < hr) c = mix(skin, skinShade, Math.max(0, (d - hr * 0.6) / (hr * 0.4)) * 0.5 + ((x - hx) / hr) * 0.15);
    // 머리카락 (윗부분 두꺼운 호)
    const hd = Math.hypot(x - hx, (y - (hy - hr * 0.1)) * 0.95);
    if (hd < hr * 1.08 && y < hy - hr * 0.18 + Math.abs(x - hx) * 0.35) c = hair;
    return c;
  });
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Col gap={4}>
      <Text size={11} bold color={ACCENT}>{children}</Text>
      <Col h={1.5} w={28} bg={ACCENT} />
    </Col>
  );
}

function Card({ org, role, period, items }: { org: string; role: string; period: string; items: string[] }) {
  return (
    <Col bg={CARD} radius={12} p={16} gap={8}>
      <Row justify="between" align="start">
        <Col gap={1}>
          <Text size={13} bold>{role}</Text>
          <Text size={11} color={ACCENT} semibold>{org}</Text>
        </Col>
        <Text size={10} color="muted">{period}</Text>
      </Row>
      <Bullets items={items} size={11.5} gap={4} color="#374151" />
    </Col>
  );
}

function Lang({ name, level, pct }: { name: string; level: string; pct: number }) {
  return (
    <Col gap={3}>
      <Row justify="between"><Text size={11.5}>{name}</Text><Text size={9.5} color="muted">{level}</Text></Row>
      <ProgressBar segments={[{ value: pct, color: ACCENT }]} total={100} h={6} radius={3} />
    </Col>
  );
}

/** 언어 숙련도 막대 값 — 언어와 무관, STR[lang].languages와 같은 순서 */
const LANG_PCT = [100, 82, 48];

async function build(_v: PaperVariant, lang: UiLang) {
  const s = STR[lang];
  const photo = await portrait();
  return (
    <Document title={s.docTitle} author={s.author}>
      <Page p={44} gap={22}>
        <Row gap={28} align="center">
          <Col w={140} h={140} radius={70} overflow="hidden" bg="#CCECE6">
            <Image src={photo} w={140} h={140} />
          </Col>
          <Col flex={1} gap={6}>
            <Row gap={12} align="baseline">
              <Text size={34} bold>{s.name}</Text>
              <Text size={16} color="muted">{s.altName}</Text>
            </Row>
            <Text size={15} color={ACCENT} semibold>{s.role}</Text>
            <Text size={11.5} color="#374151" lineHeight={1.45}>
              {s.summary}
            </Text>
          </Col>
        </Row>

        <Row gap={28} align="start">
          {/* 왼쪽 단 */}
          <Col w={225} gap={18}>
            <Col gap={8}>
              <SectionTitle>{s.sections.contact}</SectionTitle>
              <Text size={11.5}>{s.contact.phone}</Text>
              <Text size={11.5}>{s.contact.email}</Text>
              <Text size={11.5}>{s.contact.city}</Text>
              <Text size={11.5} color={ACCENT}>{s.contact.site}</Text>
            </Col>
            <Col gap={8}>
              <SectionTitle>{s.sections.industry}</SectionTitle>
              <Bullets size={11.5} gap={3} items={s.industry} />
            </Col>
            <Col gap={8}>
              <SectionTitle>{s.sections.tools}</SectionTitle>
              <Bullets size={11.5} gap={3} items={s.tools} />
            </Col>
            <Col gap={8}>
              <SectionTitle>{s.sections.skills}</SectionTitle>
              <Bullets size={11.5} gap={3} items={s.skills} />
            </Col>
            <Col gap={10}>
              <SectionTitle>{s.sections.languages}</SectionTitle>
              {s.languages.map((l, i) => (
                <Lang name={l.name} level={l.level} pct={LANG_PCT[i] ?? 0} />
              ))}
            </Col>
            <Col gap={8}>
              <SectionTitle>{s.sections.social}</SectionTitle>
              {s.social.map((line) => (
                <Text size={11.5}>{line}</Text>
              ))}
            </Col>
          </Col>

          {/* 오른쪽 단 */}
          <Col flex={1} gap={14}>
            <SectionTitle>{s.sections.experience}</SectionTitle>
            {s.experience.map((e) => (
              <Card org={e.org} role={e.role} period={e.period} items={e.items} />
            ))}

            <Col pt={6} gap={14}>
              <SectionTitle>{s.sections.education}</SectionTitle>
              {s.education.map((e) => (
                <Col bg={CARD} radius={12} p={16} gap={4}>
                  <Text size={13} bold>{e.degree}</Text>
                  <Text size={11} color={ACCENT} semibold>{e.school}</Text>
                  <Text size={10} color="muted">{e.note}</Text>
                </Col>
              ))}
            </Col>
          </Col>
        </Row>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-11-resume',
  title: { en: 'Sample 11 · Résumé', ko: 'Sample 11 · 이력서' },
  description: {
    en: 'Circular PNG avatar (code-generated) + two-column résumé: narrow left column (contact · skills · ProgressBar languages), grey experience/education cards on the right.',
    ko: '원형 PNG 아바타(코드 생성) + 2단 이력서: 좁은 왼쪽 단(연락처·역량·ProgressBar 언어), 오른쪽 회색 카드 경력/학력.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
