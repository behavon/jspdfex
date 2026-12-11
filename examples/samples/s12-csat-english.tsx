/**
 * A3, three fixed pages inspired by the layout of a Korean English entrance exam.
 * All questions, passages and vector illustrations are original fictional sample content.
 * Explicit Text fonts keep typography stable when a playground theme is selected.
 */
import {
  Document, Page, Col, Row, Grid, Text, Custom, Svg,
  type PdfChild, type TextProps,
} from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from '../features/types';
import { ENGLISH_FONT, EXAM_ID, KOREAN_FONT, examFonts } from './csat-english/fonts';

const INK = '#111111';
const LINE = '0.6 solid #333333';
const COPY = {
  ko: {
    title: '영어 영역', year: '공개 폰트로 만드는 영어 연습 문제지', period: '제 3 교시',
    badge: '연습형', note: '이 문서는 라이브러리 예제용 창작 문제지입니다. 실제 수능 문제를 수록하지 않았습니다.',
    listening: '1번부터 4번까지는 듣기 문항의 지면 구성 예시입니다. 음원은 포함하지 않습니다. 각 문항의 지시를 읽고 답을 고르십시오.',
    listeningEnd: '이제 독해 문항입니다. 지문을 읽고 물음에 답하십시오.',
    footer: '공개 폰트 · 나눔명조 / Liberation Serif · 창작 연습 문항',
    final: '확인 사항', finalNote: '답안지에 필요한 내용을 정확히 기입했는지 확인하십시오.',
  },
  en: {
    title: 'ENGLISH', year: 'English Practice Paper with Open Fonts', period: 'SESSION 3',
    badge: 'PRACTICE', note: 'Original sample questions for the library. This is not an official examination paper.',
    listening: 'Questions 1–4 demonstrate a listening-test layout. No audio is included. Read the instructions for each question and choose the best answer.',
    listeningEnd: 'Continue with the reading questions. Read each passage carefully.',
    footer: 'Open fonts · Nanum Myeongjo / Liberation Serif · Original practice questions',
    final: 'Before you finish', finalNote: 'Check that your answers and candidate details are entered correctly.',
  },
};

function K({ children, ...props }: TextProps) {
  return <Text font={KOREAN_FONT} size={11.3} lineHeight={1.5} color={INK} {...props}>{children}</Text>;
}
function E({ children, ...props }: TextProps) {
  return <Text font={ENGLISH_FONT} size={12.1} lineHeight={1.42} color={INK} {...props}>{children}</Text>;
}
function Question({ n, ko, en, lang, children }: { n: number; ko: string; en: string; lang: Lang; children?: PdfChild }) {
  return <Col gap={8}>
    <Row gap={6} align="start">
      <E w={22} bold>{`${n}.`}</E>
      <K flex={1} bold>{lang === 'ko' ? ko : en}</K>
    </Row>
    <Col pl={12} gap={8}>{children}</Col>
  </Col>;
}
function Choices({ items, korean = false, cols = 1 }: { items: string[]; korean?: boolean; cols?: number }) {
  return <Grid cols={`repeat(${cols}, 1fr)`} gap={3}>
    {items.map((item, i) => <Row gap={5} align="start">
      <ChoiceMark n={i + 1} />
      {korean ? <K flex={1} size={10.9}>{item}</K> : <E flex={1} size={11.6}>{item}</E>}
    </Row>)}
  </Grid>;
}
// Neither substitute family covers every circled-number glyph. Draw the marker
// as a vector circle plus an ordinary digit so selection labels never disappear.
function ChoiceMark({ n }: { n: number }) {
  return <Col w={12} h={12} border="0.45 solid #333333" radius={6} align="center" justify="center">
    <E w={10} size={8} lineHeight={1} align="center">{n}</E>
  </Col>;
}
function Passage({ children }: { children?: PdfChild }) {
  return <E align="justify">{children}</E>;
}
function Box({ children }: { children?: PdfChild }) {
  return <Col border={LINE} p={10} gap={7}>{children}</Col>;
}
function Vocab({ children }: { children?: PdfChild }) {
  return <E size={9.5} align="right">{children}</E>;
}
function Gap({ h = 16 }: { h?: number }) { return <Col h={h} />; }

function Header({ page, lang }: { page: number; lang: Lang }) {
  const s = COPY[lang];
  return <Col h={page === 1 ? 106 : 54} justify="between" pb={7} borderBottom="1 solid #111111">
    {page === 1 ? <K size={16} align="center">{s.year}</K> : null}
    <Row align="center" gap={10}>
      {page === 1 ? <Col w={108} border={LINE} radius={14} p={3}><K align="center" bold>{s.period}</K></Col> : <E w={108} size={29} bold>{page}</E>}
      <Text flex={1} font="ExamNanumTitle" size={page === 1 ? 35 : 26} align="center" color={INK}>{s.title}</Text>
      <Col w={108} border={LINE} radius={2} p={4}><K align="center" bold size={lang === 'ko' ? 17 : 10}>{s.badge}</K></Col>
    </Row>
  </Col>;
}
function Footer({ page, lang }: { page: number; lang: Lang }) {
  return <Col gap={4} align="center">
    <Row w={48} h={22} border={LINE} align="center">
      <E w={22} size={11} align="center">{page}</E>
      <Custom w={4} h={20} paint={(doc, r, ctx) => {
        doc.setDrawColor(40); doc.setLineWidth(ctx.coords.tx(0.4));
        doc.line(ctx.coords.tx(r.x - 20), ctx.coords.tx(r.y + 20), ctx.coords.tx(r.x + 24), ctx.coords.tx(r.y));
      }} />
      <E w={20} size={11} align="center">3</E>
    </Row>
    <K size={7.5} color="#555555">{COPY[lang].footer}</K>
  </Col>;
}
function Sheet({ page, variant, lang, left, right }: { page: number; variant: PaperVariant; lang: Lang; left: PdfChild; right: PdfChild }) {
  // jsPDF's default px unit has scaleFactor=96/72; use its inverse here.
  // This keeps the physical paper A3 even when the playground selects px.
  const scale = variant.unit === 'mm' ? 25.4 / 72 : variant.unit === 'px' ? 72 / 96 : 1;
  return <Page paper={[842 * scale, 1191 * scale]} orientation="portrait" designWidth={842} p={64} pt={58} pb={32} gap={12} bg="#FFFFFF">
    <Header page={page} lang={lang} />
    <Row h={page === 1 ? 925 : 977} gap={28} divider={LINE} align="stretch">
      <Col flex={1} gap={17}>{left}</Col>
      <Col flex={1} gap={17}>{right}</Col>
    </Row>
    <Footer page={page} lang={lang} />
  </Page>;
}

// Self-contained vector illustration; no source-PDF extraction or image download.
const GARDEN = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="170" viewBox="0 0 320 170">
<rect x="1" y="1" width="318" height="168" fill="#fafafa" stroke="#555"/>
<path d="M20 140 L300 140 M45 140 L45 65 L125 65 L125 140 M55 65 L85 28 L115 65" fill="none" stroke="#555" stroke-width="2"/>
<rect x="68" y="94" width="34" height="46" fill="#ddd" stroke="#555"/>
<path d="M155 132 L155 92 M155 108 C120 96 130 68 155 92 M155 101 C186 90 185 65 155 92 M223 132 L223 87 M223 104 C195 91 193 67 223 87 M223 97 C249 84 254 64 223 87" fill="#ddd" stroke="#555" stroke-width="2"/>
<rect x="137" y="130" width="38" height="18" fill="#bbb" stroke="#555"/><rect x="204" y="130" width="38" height="18" fill="#bbb" stroke="#555"/>
<path d="M264 137 L264 96 L287 96 L287 137 M260 96 L291 96 M271 137 L271 151 M280 137 L280 151" fill="none" stroke="#555" stroke-width="2"/>
</svg>`;

function GardenTable({ lang }: { lang: Lang }) {
  const rows = [
    ['A', '$18', '2 kg', 'Small'], ['B', '$24', '4 kg', 'Medium'],
    ['C', '$31', '6 kg', 'Large'], ['D', '$36', '8 kg', 'Large'], ['E', '$42', '10 kg', 'Extra large'],
  ];
  return <Col gap={4}>
    <E align="center" bold>Garden Starter Kits</E>
    <Grid cols="28 1fr 1fr 1fr 1.4fr" borderTop="1 solid #111111" borderBottom="1 solid #111111">
      {['', 'Kit', 'Price', 'Soil', 'Planter'].map(x => <Col bg="#E9E9E9" py={5} borderBottom={LINE}><E size={10.6} align="center" bold>{x}</E></Col>)}
      {rows.flatMap((row, i) => ['', ...row].map((x, j) => <Col py={4} align={j === 0 ? 'center' : 'stretch'} borderBottom={i < 4 ? '0.3 solid #999999' : undefined} borderRight={j > 0 && j < 4 ? '0.3 solid #999999' : undefined}>
        {j === 0 ? <ChoiceMark n={i + 1} /> : <E size={10.6} align="center">{x}</E>}
      </Col>))}
    </Grid>
    <K size={9} align="right">{lang === 'ko' ? '※ 문항용 가상 상품입니다.' : 'Fictional products for this question.'}</K>
  </Col>;
}
function BarChart() {
  const groups = [{ name: 'North', values: [22, 31, 40] }, { name: 'East', values: [18, 26, 34] }, { name: 'South', values: [15, 23, 29] }, { name: 'West', values: [12, 19, 25] }];
  return <Col border={LINE} p={9} gap={7}>
    <E size={11} bold align="center">Residents Visiting a Library Each Month</E>
    <E size={9} align="center">2022 / 2023 / 2024 · Percentage of residents</E>
    <Row gap={8} align="end">
      <Col w={20} h={120} justify="between">{['50', '40', '30', '20', '10', '0'].map(x => <E size={8} align="right">{x}</E>)}</Col>
      {groups.map(g => <Col flex={1} gap={5}>
        <Row h={120} gap={3} align="end" borderBottom={LINE}>
          {g.values.map((v, i) => <Col flex={1} gap={2} justify="end"><E size={8} align="center">{v}</E><Col h={v * 2} bg={['#DDDDDD', '#999999', '#444444'][i]} /></Col>)}
        </Row>
        <E size={9} align="center">{g.name}</E>
      </Col>)}
    </Row>
  </Col>;
}

function buildExam(variant: PaperVariant, lang: Lang) {
  const s = COPY[lang];
  return <Document title={lang === 'ko' ? '공개 폰트 영어 연습 문제지' : 'Open-font English Practice Paper'} author="behavon-jspdfex · original sample">
    <Sheet page={1} variant={variant} lang={lang} left={<>
      <Box><K size={10.6}>{s.listening}</K></Box>
      <Question n={1} lang={lang} ko="다음을 듣고, 여자가 하는 말의 목적으로 가장 적절한 것을 고르시오." en="Choose the purpose of the woman's announcement.">
        <Choices korean={lang === 'ko'} items={lang === 'ko' ? ['도서관의 새로운 운영 시간을 안내하려고', '독서 모임의 참가자를 모집하려고', '분실한 도서를 찾는 방법을 설명하려고', '지역 작가의 강연 취소를 알리려고', '새로운 도서 기부 방법을 소개하려고'] : ['To announce new library opening hours', 'To invite people to a reading group', 'To explain how to find a missing book', 'To cancel a local author’s lecture', 'To introduce a book donation service']} />
      </Question>
      <Gap h={12} />
      <Question n={2} lang={lang} ko="대화를 듣고, 남자의 의견으로 가장 적절한 것을 고르시오." en="Choose the statement that best represents the man's opinion.">
        <Choices korean={lang === 'ko'} items={lang === 'ko' ? ['새로운 기술은 천천히 배워야 한다.', '함께 일할 때는 질문을 나누는 것이 중요하다.', '계획은 가능한 한 자세하게 작성해야 한다.', '개인의 성과는 시간을 기준으로 평가해야 한다.', '어려운 일은 경험이 많은 사람에게 맡겨야 한다.'] : ['New skills should always be learned slowly.', 'Sharing questions helps people work together.', 'Every plan should describe all possible details.', 'Personal success should be measured by time.', 'Difficult tasks should be left to experienced people.']} />
      </Question>
      <Gap h={13} />
      <Question n={3} lang={lang} ko="그림을 보고, 정원의 모습과 일치하지 않는 것을 고르시오." en="Look at the garden illustration and choose the incorrect description.">
        <Svg src={GARDEN} w={320} h={170} mode="vector" />
        <Choices items={['There is a small house on the left.', 'Two plants are growing in pots.', 'A chair stands to the right of the plants.', 'The house has a triangular roof.', 'Three people are standing by the door.']} />
      </Question>
      <Box><K size={9.5}>{s.note}</K></Box>
    </>} right={<>
      <Question n={4} lang={lang} ko="다음 표를 보고, 여자가 구입할 정원 용품 세트를 고르시오." en="Use the table to choose the garden starter kit the woman will buy.">
        <GardenTable lang={lang} />
        <E size={10.6} italic>She needs a large planter and at least 6 kg of soil. Her budget is $35.</E>
      </Question>
      <Box><K size={10.5} bold>{s.listeningEnd}</K></Box>
      <Question n={5} lang={lang} ko="다음 글의 목적으로 가장 적절한 것은?" en="What is the main purpose of the following notice?">
        <Box>
          <E bold align="center" size={13}>Riverside Library Repair Café</E>
          <Passage>Do you have a lamp that no longer works or a bag with a broken handle? Bring it to our repair café this Saturday. Local volunteers will help you understand the problem and show you how to fix it. Tools are provided, and beginners are welcome. Please book a free place before Friday. Together, we can give useful things a longer life.</Passage>
          <E bold italic size={10.5}>Saturday, 10 a.m.–2 p.m. · Community Room</E>
        </Box>
        <Choices items={['To ask volunteers to buy new tools', 'To invite residents to a repair event', 'To advertise a new furniture shop', 'To describe changes to library rules', 'To announce a room booking system']} />
      </Question>
      <Gap h={14} />
      <Question n={6} lang={lang} ko="다음 글에 드러난 Mina의 심경 변화로 가장 적절한 것은?" en="How does Mina's feeling change in the passage?">
        <Passage>Mina stood outside the workshop, holding the small radio her grandfather had given her. She had never repaired anything and worried that the volunteers would laugh at her questions. Inside, a volunteer smiled and cleared a space at the table. “Let’s find out together,” he said. As the radio began to play again, Mina was already planning what she would bring next time.</Passage>
        <Choices cols={2} items={['anxious → confident', 'bored → disappointed', 'proud → embarrassed', 'excited → impatient', 'calm → frightened']} />
      </Question>
    </>} />
    <Sheet page={2} variant={variant} lang={lang} left={<>
      <Question n={7} lang={lang} ko="다음 도표의 내용과 일치하지 않는 것은?" en="Which statement is NOT consistent with the graph?">
        <BarChart />
        <Passage>The graph compares the percentage of residents who visited a library each month in four districts. (1) In every district, the percentage increased each year. (2) North had the highest percentage in 2024. (3) East rose from 18 percent to 34 percent. (4) South recorded a smaller increase than West between 2022 and 2024. (5) West remained below South in all three years.</Passage>
      </Question>
      <Gap h={18} />
      <Question n={8} lang={lang} ko="다음 글의 제목으로 가장 적절한 것은?" en="Which title best fits the passage?">
        <Passage>A city map often looks complete because every street has a name and every park has a boundary. Yet the map leaves out much of what makes a place meaningful. It cannot show the bench where neighbours exchange news or the corner where a musician plays on rainy afternoons. These details exist in the memories and habits of the people who live there. When residents draw their own maps, they often begin with such places rather than with major roads. Their maps remind us that a city is more than a set of routes: it is also a collection of shared experiences.</Passage>
        <Vocab>* boundary: 경계  ** route: 경로</Vocab>
        <Choices items={['Why Every City Needs Wider Roads', 'The Places Missing from an Ordinary Map', 'How to Choose a Reliable Navigation App', 'The History of Naming Public Parks', 'A Faster Way to Draw Street Boundaries']} />
      </Question>
    </>} right={<>
      <Question n={9} lang={lang} ko="다음 안내문의 내용과 일치하지 않는 것은?" en="Which statement does NOT match the announcement?">
        <Box>
          <E size={14} bold align="center">Night at the Community Observatory</E>
          <E>Discover the night sky with local astronomy volunteers.</E>
          <E><Text bold>Dates:</Text> Fridays in September</E>
          <E><Text bold>Time:</Text> 7:30–9:00 p.m.</E>
          <E><Text bold>Place:</Text> Hilltop Science Centre</E>
          <E bold>Before your visit</E>
          <E>• Book online at least two days in advance.</E>
          <E>• Children under 12 must come with an adult.</E>
          <E>• Bring a warm jacket. Equipment is provided.</E>
          <E>• If the sky is cloudy, an indoor talk replaces the outdoor observation.</E>
          <E bold italic size={11}>Admission is free. Places are limited to 20 visitors.</E>
        </Box>
        <Choices korean={lang === 'ko'} items={lang === 'ko' ? ['9월 금요일에 진행된다.', '방문 이틀 전까지 예약해야 한다.', '12세 미만은 어른과 함께 와야 한다.', '관측 장비는 참가자가 가져와야 한다.', '날씨에 따라 실내 강연으로 대체된다.'] : ['It takes place on Fridays in September.', 'Visitors must book two days in advance.', 'Children under 12 need an adult.', 'Visitors must bring their own equipment.', 'Cloudy weather leads to an indoor talk.']} />
      </Question>
      <Gap h={16} />
      <Question n={10} lang={lang} ko="밑줄 친 부분이 다음 글에서 의미하는 바로 가장 적절한 것은?" en="What does the underlined phrase mean in the passage?">
        <Passage>A good question can be <Text underline>a doorway rather than a destination</Text>. When a teacher asks why a bridge is shaped in a certain way, the purpose is not always to collect one correct sentence. The question may lead students to compare materials, observe a nearby river, or build a small model. Each discovery creates another question. Learning becomes richer when an answer helps us begin an investigation instead of ending the conversation.</Passage>
        <Choices items={['a way to begin further exploration', 'a reason to avoid difficult subjects', 'a method of memorising fixed answers', 'a tool for finishing a discussion quickly', 'a sign that practical work is unnecessary']} />
      </Question>
    </>} />
    <Sheet page={3} variant={variant} lang={lang} left={<>
      <K bold>{lang === 'ko' ? '[11–12] 다음 글을 읽고, 물음에 답하시오.' : '[11–12] Read the passage and answer the questions.'}</K>
      <Box>
        <Passage>Many community projects begin with an ambitious plan. Organisers imagine a large garden, a busy workshop, or a festival that fills an entire street. But a plan becomes useful only when people can see how to take part. A single table with seeds to share may invite more conversation than a detailed report. A short repair session may reveal which tools a neighbourhood actually needs.</Passage>
        <Passage>These small beginnings do not mean that the larger vision has been abandoned. Instead, they allow the project to learn from its participants. People can test an idea, notice what is missing, and suggest changes before too much time is spent. In this sense, starting small is not the opposite of thinking big. It is a practical way to make a big idea <Text underline>responsive to the people it is meant to serve</Text>.</Passage>
        <Vocab>* ambitious: 야심 찬  ** responsive: 반응하는</Vocab>
      </Box>
      <Question n={11} lang={lang} ko="윗글의 제목으로 가장 적절한 것은?" en="Which is the best title for the passage?">
        <Choices items={['Small Beginnings, Better Community Projects', 'Why Public Festivals Need More Funding', 'The Hidden Cost of Sharing Garden Tools', 'How to Write a Detailed Project Report', 'Large Teams Always Make Faster Decisions']} />
      </Question>
      <Question n={12} lang={lang} ko="윗글의 밑줄 친 부분의 의미로 가장 적절한 것은?" en="What does the underlined phrase suggest?">
        <Choices items={['avoiding all changes after a project starts', 'adapting a project to participants’ needs', 'choosing experts instead of local residents', 'measuring success only by project size', 'replacing practical work with discussion']} />
      </Question>
    </>} right={<>
      <K bold>{lang === 'ko' ? '[13–14] 주어진 글을 읽고, 물음에 답하시오.' : '[13–14] Read the text and answer the questions.'}</K>
      <E align="center">(A)</E>
      <Box><Passage>On the first day of the neighbourhood seed exchange, Leo placed five small envelopes on a table. He had saved the seeds from the tomatoes on his balcony. He expected visitors to take an envelope and leave. Instead, a woman stopped to ask how much sunlight the plants needed.</Passage></Box>
      <E align="center">(B)</E>
      <Box><Passage>A week later, Leo returned with a notebook. He wrote down the advice that visitors shared and left blank pages for their own observations. By the end of the morning, the notebook contained drawings, questions, and a list of people willing to help new gardeners.</Passage></Box>
      <E align="center">(C)</E>
      <Box><Passage>Her question started a conversation. Another visitor explained how he reused old containers, while a child drew a picture of the tomatoes she hoped to grow. Leo realised that the table offered something more valuable than seeds: a reason for neighbours to learn from one another.</Passage></Box>
      <Question n={13} lang={lang} ko="주어진 글 (A)에 이어질 글의 순서로 가장 적절한 것은?" en="Which sequence best follows paragraph (A)?">
        <Choices cols={2} items={['(B) – (C)', '(C) – (B)']} />
      </Question>
      <Question n={14} lang={lang} ko="다음 글의 빈칸에 들어갈 말로 가장 적절한 것은?" en="Choose the phrase that best completes the summary.">
        <Box>
          <E>By sharing seeds, the neighbours also created an opportunity to</E>
          <Row gap={3} align="end">
            <Custom w={205} h={14} paint={(doc, r, ctx) => {
              doc.setDrawColor(30); doc.setLineWidth(ctx.coords.tx(0.5));
              doc.line(ctx.coords.tx(r.x), ctx.coords.tx(r.y + r.h - 2), ctx.coords.tx(r.x + r.w), ctx.coords.tx(r.y + r.h - 2));
            }} />
            <E>.</E>
          </Row>
        </Box>
        <Choices items={['exchange knowledge and build connections', 'compete to sell the largest crop', 'avoid learning unfamiliar skills', 'replace gardens with public buildings', 'finish a project without discussion']} />
      </Question>
      <Col border={LINE} p={8} gap={4}><K bold size={10}>{s.final}</K><K size={9.5}>{s.finalNote}</K></Col>
    </>} />
  </Document>;
}

const example: FeatureExample = {
  id: EXAM_ID,
  title: { en: '12 · English practice exam (A3, open fonts)', ko: '12 · 영어 연습 문제지 (A3, 공개 폰트)' },
  description: {
    en: 'Three A3 pages: fixed two-column exam layout, bundled Nanum Myeongjo / Liberation Serif, vector illustration, product table, graph and rich text.',
    ko: 'A3 3쪽: 고정 2단 시험지, 로컬 나눔명조 / Liberation Serif, 벡터 그림·상품표·그래프·리치 텍스트.',
  },
  build: buildExam,
  config: { webFonts: examFonts() },
};
export default example;
