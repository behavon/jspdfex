/**
 * Guide example 05 — PageBreak, breakPolicy and boxBreak
 *
 * A multi-page Flow, in the same order as docs/en/05-page-break.md:
 *  1. PageBreak ends the page            2. PageBreak sectionTitle changes the header
 *  3. keepTogether (default) moves whole  4. breakPolicy="split" cuts at child boundaries
 *  5. avoidBreakAfter keeps a heading with the next block
 *  6. boxBreak="slice" (default)          7. boxBreak="clone"
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Section, Document, Flow, PageBreak, type PageStampInfo, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 05 — PageBreak',
  heading: '05 · PageBreak',
  intro: '어디서 페이지를 끊을지, 끊기면 블록을 어떻게 나눌지를 정합니다. 아래 번호는 매뉴얼의 "하나씩 살펴보기"와 같습니다.',
  cap1: '1. <PageBreak /> — 이 카드 다음에서 페이지가 끝납니다',
  body1: 'PageBreak는 크기가 없는 블록입니다. 이 페이지의 남은 공간은 비워 두고 다음 블록은 새 페이지 맨 위에서 시작합니다.',
  cap2: '2. <PageBreak sectionTitle="2. breakPolicy" /> — 다음 페이지부터 머리글 제목이 바뀝니다',
  body2: '지금 머리글은 Flow의 sectionTitle인 "1. PageBreak"입니다. 다음 페이지부터는 "2. breakPolicy"로 바뀝니다.',
  cap3: '3. 기본 breakPolicy="keepTogether" — 이 카드는 통째로 다음 페이지로 갑니다',
  body3: '카드가 남은 공간에 들어가지 않으면 잘리지 않고 전체가 다음 페이지로 옮겨 갑니다. 그래서 이 카드 앞에 빈 공간이 남을 수 있습니다.',
  row3: (n: number) => `keepTogether 행 ${n}`,
  cap4: '4. <Col breakPolicy="split"> — 자식 경계에서 나뉩니다',
  row4: (n: number) => `split 행 ${n} · 이 행들은 페이지 경계에서 행 단위로 나뉩니다.`,
  cap5: '5. <Text breakPolicy="avoidBreakAfter"> — 제목이 다음 블록과 함께 움직입니다',
  heading5: '제목은 혼자 남지 않습니다',
  body5: '위 제목에는 avoidBreakAfter가 있습니다. 제목은 들어가는데 이 문단이 들어가지 않으면, 제목도 함께 다음 페이지로 갑니다.',
  cap6: '6. <Section boxBreak="slice"> — 기본값. 카드가 페이지 경계에서 열리고 다음 페이지에서 이어집니다',
  row6: (n: number) => `slice 행 ${n}`,
  rowLong6: '페이지 경계에서는 아래 테두리와 아래 모서리가 생기지 않고, 다음 페이지 조각에는 위 테두리와 위 모서리가 없습니다.',
  cap7: '7. <Section boxBreak="clone"> — 조각마다 테두리·모서리·안쪽 여백을 모두 갖춘 카드',
  row7: (n: number) => `clone 행 ${n} · 조각마다 위아래 안쪽 여백이 다시 들어갑니다.`,
  section1: '1. PageBreak',
  section2: '2. breakPolicy',
  section3: '3. boxBreak',
  footerLeft: 'behavon-jspdfex guide 05 · PageBreak',
  filler: (n: number) => `채우기 문단 ${n}. 이 문단들은 다음 카드가 페이지 아래쪽에 닿게 하기 위한 글입니다. 블록 하나하나는 기본 keepTogether이므로 문단은 줄 단위로 나뉘지 않습니다.`,
  exampleTitle: '05 · PageBreak',
  exampleDescription: 'PageBreak와 sectionTitle, breakPolicy keepTogether/split/avoidBreakAfter, boxBreak slice/clone',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 05 — PageBreak',
  heading: '05 · PageBreak',
  intro: 'Decide where a page ends and how a block is divided when it is cut. The numbers below follow the "Step by step" of the manual page.',
  cap1: '1. <PageBreak /> — the page ends after this card',
  body1: 'A PageBreak is a block with no size. The rest of this page stays empty and the next block starts at the top of a new page.',
  cap2: '2. <PageBreak sectionTitle="2. breakPolicy" /> — the header title changes from the next page on',
  body2: 'The header now shows the sectionTitle of the Flow, "1. PageBreak". From the next page it reads "2. breakPolicy".',
  cap3: '3. Default breakPolicy="keepTogether" — this card moves to the next page as a whole',
  body3: 'When the card does not fit in the remaining space it is not cut; the whole card moves to the next page. That is why empty space may be left before it.',
  row3: (n: number) => `keepTogether row ${n}`,
  cap4: '4. <Col breakPolicy="split"> — cut at child boundaries',
  row4: (n: number) => `split row ${n} · these rows are divided row by row at the page edge.`,
  cap5: '5. <Text breakPolicy="avoidBreakAfter"> — the heading travels with the next block',
  heading5: 'A heading is never left alone',
  body5: 'The heading above has avoidBreakAfter. If the heading fits but this paragraph does not, the heading moves to the next page too.',
  cap6: '6. <Section boxBreak="slice"> — the default. The card opens at the page edge and continues on the next page',
  row6: (n: number) => `slice row ${n}`,
  rowLong6: 'At the page edge there is no bottom border and no bottom corner; the fragment on the next page has no top border and no top corner.',
  cap7: '7. <Section boxBreak="clone"> — every fragment is a complete card with border, corners and padding',
  row7: (n: number) => `clone row ${n} · top and bottom padding are applied again on every fragment.`,
  section1: '1. PageBreak',
  section2: '2. breakPolicy',
  section3: '3. boxBreak',
  footerLeft: 'behavon-jspdfex guide 05 · PageBreak',
  filler: (n: number) => `Filler paragraph ${n}. These paragraphs exist so that the next card reaches the bottom of the page. Each block is keepTogether by default, so a paragraph is not divided line by line.`,
  exampleTitle: '05 · PageBreak',
  exampleDescription: 'PageBreak and sectionTitle, breakPolicy keepTogether/split/avoidBreakAfter, boxBreak slice/clone',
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

function buildPageBreakGuide(lang: Lang) {
  const s = STR[lang];
  const header = (info: PageStampInfo) => (
    <Row justify="between" borderBottom="1 solid border" pb={6}>
      <Text size={10} color="muted">{info.sectionTitle}</Text>
      <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
    </Row>
  );
  const footer = () => (
    <Row justify="start" borderTop="1 solid border" pt={6}>
      <Text size={10} color="muted">{s.footerLeft}</Text>
    </Row>
  );
  return (
    <Document title={s.docTitle}>
      <Flow margin={48} gap={12} sectionTitle={s.section1} header={header} footer={footer}>
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap2}><Text size={12}>{s.body2}</Text></Card>
        <Card caption={s.cap1}><Text size={12}>{s.body1}</Text></Card>

        <PageBreak sectionTitle={s.section2} />

        {Array.from({ length: 9 }, (_, i) => (
          <Text size={12} lineHeight={1.5}>{s.filler(i + 1)}</Text>
        ))}

        {/* 3. keepTogether: a Col is never cut; it moves whole */}
        <Card caption={s.cap3}>
          <Text size={12}>{s.body3}</Text>
          {Array.from({ length: 14 }, (_, i) => (
            <Col borderBottom="0.5 solid border" pb={3}><Text size={12}>{s.row3(i + 1)}</Text></Col>
          ))}
        </Card>

        {/* 4. split: a Col cut at child boundaries */}
        <Col breakPolicy="split" gap={6}>
          <Text size={10} color="muted">{s.cap4}</Text>
          {Array.from({ length: 36 }, (_, i) => (
            <Col borderBottom="0.5 solid border" pb={4}><Text size={12}>{s.row4(i + 1)}</Text></Col>
          ))}
        </Col>

        {/* 5. avoidBreakAfter: heading stays with the next block */}
        <Text size={10} color="muted">{s.cap5}</Text>
        <Text size={18} bold breakPolicy="avoidBreakAfter">{s.heading5}</Text>
        <Col {...CARD}><Text size={12}>{s.body5}</Text></Col>

        <PageBreak sectionTitle={s.section3} />

        {/* 6. boxBreak="slice" (default) */}
        <Section bg="surface" border="1 solid primary/40" radius={14} p={16} gap={8} boxBreak="slice">
          <Text size={10} color="muted">{s.cap6}</Text>
          {Array.from({ length: 60 }, (_, i) => (
            <Col borderBottom="0.5 solid border" pb={4}><Text size={12}>{i % 10 === 9 ? s.rowLong6 : s.row6(i + 1)}</Text></Col>
          ))}
        </Section>

        {/* 7. boxBreak="clone" */}
        <Section bg="#FFF7ED" border="1 solid caution" radius={14} p={16} gap={8} boxBreak="clone">
          <Text size={10} color="muted">{s.cap7}</Text>
          {Array.from({ length: 40 }, (_, i) => (
            <Text size={12}>{s.row7(i + 1)}</Text>
          ))}
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-05-page-break',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildPageBreakGuide(lang),
};

export default example;
