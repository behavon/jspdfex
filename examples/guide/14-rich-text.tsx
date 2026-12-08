/**
 * Guide example 14 — Rich text
 *
 * One page that walks through inline spans inside <Text>, in the same order as docs/en/14-rich-text.md:
 *  1. a nested <Text> span        2. inheritance and overrides     3. underline
 *  4. link (URL and #id)          5. the t tagged template (DSL)
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Text, t, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 14 — Rich text',
  heading: '14 · Rich text',
  intro: 'Text 안에 Text를 넣으면 몇 단어만 바꾸는 스팬이 됩니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. 중첩 <Text bold color="good"> — 문장 안의 몇 단어만 바꾸기',
  cap2: '2. 상속 — 부모의 size · color · underline을 스팬이 물려받고, 적은 것만 바꾼다',
  cap3: '3. underline — 문장 전체 또는 스팬에만',
  cap4: '4. link — URL은 외부 링크, "#id"는 같은 문서 안의 노드로 이동',
  cap5: '5. t 태그드 템플릿 — JSX 없이 스팬 섞기 (t.bold · t.muted · t.link)',
  s1a: '지난달 평균 p95 지연 시간은 ',
  s1b: '142 ms',
  s1c: '로, 전월보다 ',
  s1d: '18.4%',
  s1e: ' 줄었습니다.',
  s2a: '부모: size={12} color="muted" underline. ',
  s2b: '이 스팬은 bold color="danger"만 바꿨고 밑줄과 크기는 그대로입니다. ',
  s2c: '이 스팬은 size={9}만 바꿨습니다.',
  s3a: '문장 전체에 underline을 준 경우입니다.',
  s3b: '이 문장에서는 ',
  s3c: '이 단어들만',
  s3d: ' 밑줄이 있습니다.',
  s4a: '자세한 내용은 ',
  s4b: 'jsPDF 홈페이지',
  s4c: '에서 보거나, ',
  s4d: '이 페이지 아래의 참고 상자',
  s4e: '로 이동하세요.',
  s5a: '합계 ',
  s5b: '42',
  s5c: ' 건 · ',
  s5d: '전월 대비 +3',
  s5e: ' · ',
  s5f: '자세히',
  targetTitle: '참고 상자 (id="guide-14-target")',
  targetBody: '4번 카드의 "#guide-14-target" 링크가 이 상자로 이동합니다. 어떤 노드든 id를 주면 링크 대상이 됩니다.',
  exampleTitle: '14 · Rich text',
  exampleDescription: '중첩 Text 스팬과 상속, underline, link(URL·#id), t 태그드 템플릿',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 14 — Rich text',
  heading: '14 · Rich text',
  intro: 'A Text inside a Text is a span that changes a few words. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. Nested <Text bold color="good"> — change a few words inside a sentence',
  cap2: '2. Inheritance — a span keeps the parent\'s size · color · underline and overrides only what it sets',
  cap3: '3. underline — on the whole sentence or on one span',
  cap4: '4. link — a URL opens a web page, "#id" jumps to a node in this document',
  cap5: '5. The t tagged template — spans without JSX (t.bold · t.muted · t.link)',
  s1a: 'Average p95 latency last month was ',
  s1b: '142 ms',
  s1c: ', down ',
  s1d: '18.4%',
  s1e: ' from the month before.',
  s2a: 'Parent: size={12} color="muted" underline. ',
  s2b: 'This span sets only bold color="danger" and keeps the underline and size. ',
  s2c: 'This span sets only size={9}.',
  s3a: 'This sentence has underline on the whole Text.',
  s3b: 'In this sentence ',
  s3c: 'only these words',
  s3d: ' are underlined.',
  s4a: 'Read more on ',
  s4b: 'the jsPDF home page',
  s4c: ', or jump to ',
  s4d: 'the reference box at the bottom of this page',
  s4e: '.',
  s5a: 'Total ',
  s5b: '42',
  s5c: ' items · ',
  s5d: '+3 vs last month',
  s5e: ' · ',
  s5f: 'details',
  targetTitle: 'Reference box (id="guide-14-target")',
  targetBody: 'The "#guide-14-target" link in card 4 jumps here. Any node with an id can be a link target.',
  exampleTitle: '14 · Rich text',
  exampleDescription: 'nested Text spans and inheritance, underline, link (URL and #id), the t tagged template',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildRichTextGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Text size={13}>
            {s.s1a}<Text bold color="good">{s.s1b}</Text>{s.s1c}<Text bold color="danger">{s.s1d}</Text>{s.s1e}
          </Text>
        </Card>

        <Card caption={s.cap2}>
          <Text size={12} color="muted" underline>
            {s.s2a}<Text bold color="danger">{s.s2b}</Text><Text size={9}>{s.s2c}</Text>
          </Text>
        </Card>

        <Card caption={s.cap3}>
          <Text size={12} underline>{s.s3a}</Text>
          <Text size={12}>
            {s.s3b}<Text underline>{s.s3c}</Text>{s.s3d}
          </Text>
        </Card>

        <Card caption={s.cap4}>
          <Text size={12}>
            {s.s4a}<Text link="https://parall.ax/products/jspdf" underline color="primary">{s.s4b}</Text>{s.s4c}
            <Text link="#guide-14-target" underline color="primary">{s.s4d}</Text>{s.s4e}
          </Text>
        </Card>

        <Card caption={s.cap5}>
          {t`${s.s5a}${t.bold(20, 'good')(s.s5b)}${s.s5c}${t.muted(11)(s.s5d)}${s.s5e}${t.link('https://parall.ax/products/jspdf')(s.s5f)}`}
        </Card>

        <Col id="guide-14-target" p={14} gap={4} bg="primary/10" radius={8}>
          <Text size={11} bold>{s.targetTitle}</Text>
          <Text size={10} color="muted">{s.targetBody}</Text>
        </Col>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-14-rich-text',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildRichTextGuide(lang),
};

export default example;
