/**
 * Guide example 04 — Section and bookmarks
 *
 * A multi-page Flow that shows <Section>, bookmarks and internal links, in the same order as docs/en/04-section-and-bookmarks.md:
 *  2. bookmark on a Section            3. nested Sections → nested bookmarks
 *  4. id + Text link="#id"             5. link on a box (the whole card is clickable)
 * Open the bookmark panel of your PDF viewer to see the tree.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Section, Document, Flow, type PageStampInfo } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 04 — Section and bookmarks',
  heading: '04 · Section and bookmarks',
  intro: 'Section은 장(章) 하나를 묶는 상자이고, bookmark를 주면 PDF 뷰어의 책갈피 패널에 항목이 생깁니다. 아래 번호는 매뉴얼의 "하나씩 살펴보기"와 같습니다.',
  cap2: '2. <Section bookmark="1. 개요"> — 책갈피 패널의 첫 항목',
  cap3: '3. Section 안의 Section — 책갈피가 한 단계 안으로 들어갑니다',
  cap4a: '4. <Section id="data"> — 아래 링크가 뛰어가는 자리',
  cap4b: '4. <Text link="#data"> — 글자를 누르면 "2. 데이터"로 이동',
  cap5: '5. <Col link="#top"> — 카드 전체를 누르면 첫 페이지 제목으로 이동',
  s1: '1. 개요',
  s11: '1.1 책갈피가 필요한 이유',
  s12: '1.2 책갈피가 보이는 곳',
  s2: '2. 데이터',
  s21: '2.1 자세히',
  s3: '3. 링크',
  link: '→ 2. 데이터로 이동',
  cardLink: '맨 위로',
  cardLinkSub: '이 카드 전체가 하나의 링크입니다. 어느 곳을 눌러도 첫 페이지로 갑니다.',
  footerLeft: 'behavon-jspdfex guide 04 · Section and bookmarks',
  para: (n: number) =>
    `문단 ${n}. 긴 보고서에서는 뷰어의 책갈피 패널이 목차 역할을 합니다. 항목을 누르면 그 장이 시작하는 페이지로 바로 갑니다. Section은 페이지 경계에서 자식 단위로 나뉘므로, 장이 길어도 페이지가 저절로 이어집니다. 이 문단은 그 동작을 보여 주기 위한 채우기 글입니다.`,
  exampleTitle: '04 · Section and bookmarks',
  exampleDescription: 'Section bookmark 중첩, id와 link="#id" 내부 링크',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 04 — Section and bookmarks',
  heading: '04 · Section and bookmarks',
  intro: 'A Section is a box that groups one chapter; give it a bookmark and an entry appears in the bookmark panel of the PDF viewer. The numbers below follow the "Step by step" of the manual page.',
  cap2: '2. <Section bookmark="1. Overview"> — the first entry in the bookmark panel',
  cap3: '3. A Section inside a Section — the bookmark moves one level in',
  cap4a: '4. <Section id="data"> — where the link below jumps to',
  cap4b: '4. <Text link="#data"> — click the words to jump to "2. Data"',
  cap5: '5. <Col link="#top"> — click anywhere on the card to jump to the first-page heading',
  s1: '1. Overview',
  s11: '1.1 Why bookmarks',
  s12: '1.2 Where they show',
  s2: '2. Data',
  s21: '2.1 Details',
  s3: '3. Links',
  link: '→ Go to 2. Data',
  cardLink: 'Back to top',
  cardLinkSub: 'This whole card is one link. Click anywhere on it to return to the first page.',
  footerLeft: 'behavon-jspdfex guide 04 · Section and bookmarks',
  para: (n: number) =>
    `Paragraph ${n}. In a long report the bookmark panel of the viewer works as a table of contents. Click an entry and the viewer jumps to the page where that chapter starts. A Section splits at child boundaries at a page edge, so a long chapter simply continues on the next page.`,
  exampleTitle: '04 · Section and bookmarks',
  exampleDescription: 'Nested Section bookmarks, id and link="#id" internal links',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

function Caption({ text }: { text: string }) {
  return <Text size={10} color="muted">{text}</Text>;
}

function Paras({ from, count, s }: { from: number; count: number; s: typeof KO }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Text size={12} lineHeight={1.5}>{s.para(from + i)}</Text>
      ))}
    </>
  );
}

function buildSectionGuide(lang: Lang) {
  const s = STR[lang];
  const footer = (info: PageStampInfo) => (
    <Row justify="between" borderTop="1 solid border" pt={6}>
      <Text size={10} color="muted">{s.footerLeft}</Text>
      <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
    </Row>
  );
  return (
    <Document title={s.docTitle}>
      <Flow margin={48} gap={12} footer={footer}>
        <Text size={24} bold id="top">{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Section bookmark={s.s1} gap={8}>
          <Caption text={s.cap2} />
          <Text size={20} bold>{s.s1}</Text>
          <Paras from={1} count={10} s={s} />
          <Section bookmark={s.s11} gap={6} pt={6}>
            <Caption text={s.cap3} />
            <Text size={15} bold>{s.s11}</Text>
            <Paras from={11} count={8} s={s} />
          </Section>
          <Section bookmark={s.s12} gap={6} pt={6}>
            <Text size={15} bold>{s.s12}</Text>
            <Paras from={19} count={8} s={s} />
          </Section>
        </Section>

        <Section bookmark={s.s2} id="data" gap={8} pt={8}>
          <Caption text={s.cap4a} />
          <Text size={20} bold>{s.s2}</Text>
          <Paras from={27} count={12} s={s} />
          <Section bookmark={s.s21} gap={6} pt={6}>
            <Text size={15} bold>{s.s21}</Text>
            <Paras from={39} count={12} s={s} />
          </Section>
        </Section>

        <Section bookmark={s.s3} gap={8} pt={8}>
          <Text size={20} bold>{s.s3}</Text>
          <Caption text={s.cap4b} />
          <Text size={13} color="primary" underline link="#data">{s.link}</Text>
          <Caption text={s.cap5} />
          <Col p={14} gap={4} border="1 solid primary/40" radius={8} bg="primary/5" link="#top">
            <Text size={14} bold color="primary">{s.cardLink}</Text>
            <Text size={11} color="muted">{s.cardLinkSub}</Text>
          </Col>
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-04-section-and-bookmarks',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildSectionGuide(lang),
};

export default example;
