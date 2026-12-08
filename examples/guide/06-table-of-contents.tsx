/**
 * Guide example 06 — TableOfContents
 *
 * A cover Page that holds four <TableOfContents> variations, followed by a Flow whose Section bookmarks
 * fill those tables. Cards follow the "Step by step" order of docs/en/06-table-of-contents.md:
 *  1. default <TableOfContents />          2. size / rowGap / indent
 *  3. leader="none" + color / pageColor    4. exclude={[...]}
 *  5. the Flow with nested Section bookmarks that the tables list
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Section, Document, Page, Flow, PageBreak, TableOfContents, type PdfChild, type PageStampInfo } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 06 — TableOfContents',
  heading: '06 · TableOfContents',
  intro: '표지의 목차는 뒤따르는 Flow의 Section 북마크로 채워집니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cover: '표지',
  cap1: '1. <TableOfContents /> — 기본값: 점선 리더, 본문 크기, 들여쓰기 18',
  cap2: '2. size={12} rowGap={6} indent={28} — 더 작고 촘촘하게, 깊이별 들여쓰기 크게',
  cap3: '3. leader="none" color="primary" pageColor="caution" — 리더 없이 색만',
  cap4: '4. exclude={["표지", "부록"]} — 표지와 부록 항목을 숨김',
  footer: 'behavon-jspdfex guide 06',
  s1: { bookmark: '1. 개요', heading: '1. 개요', sub1: '1.1 배경', sub2: '1.2 목표' },
  s2: { bookmark: '2. 방법', heading: '2. 방법', sub1: '2.1 데이터 수집' },
  s3: { bookmark: '3. 결과', heading: '3. 결과' },
  appendix: { bookmark: '부록', heading: '부록 — 용어' },
  para: '이 문단은 Flow 안에서 자동으로 페이지를 넘어갑니다. 각 Section의 bookmark가 어느 페이지에 놓이는지는 레이아웃이 끝난 뒤 확정되고, 표지의 목차는 그 번호를 그대로 찍습니다. 문단을 여러 번 반복해서 목차가 두 페이지 이상을 가리키게 했습니다.',
  exampleTitle: '06 · TableOfContents',
  exampleDescription: '표지 Page의 TableOfContents 네 가지(기본·size/rowGap/indent·leader/color·exclude)와 Section 북마크가 있는 Flow',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 06 — TableOfContents',
  heading: '06 · TableOfContents',
  intro: 'The tables on this cover are filled from the Section bookmarks in the Flow that follows. The cards follow the "Step by step" order of the manual page.',
  cover: 'Cover',
  cap1: '1. <TableOfContents /> — defaults: dotted leader, body size, indent 18',
  cap2: '2. size={12} rowGap={6} indent={28} — smaller and tighter, deeper indent per level',
  cap3: '3. leader="none" color="primary" pageColor="caution" — no leader, custom colors',
  cap4: '4. exclude={["Cover", "Appendix"]} — hide the cover and appendix entries',
  footer: 'behavon-jspdfex guide 06',
  s1: { bookmark: '1. Overview', heading: '1. Overview', sub1: '1.1 Background', sub2: '1.2 Goals' },
  s2: { bookmark: '2. Method', heading: '2. Method', sub1: '2.1 Data collection' },
  s3: { bookmark: '3. Results', heading: '3. Results' },
  appendix: { bookmark: 'Appendix', heading: 'Appendix — Glossary' },
  para: 'This paragraph flows across pages automatically. The page of each Section bookmark is fixed after layout finishes, and the tables on the cover print those numbers as they are. The paragraph is repeated several times so that the table points at more than one page.',
  exampleTitle: '06 · TableOfContents',
  exampleDescription: 'Four TableOfContents variations on a cover Page (defaults, size/rowGap/indent, leader/color, exclude) and a Flow with Section bookmarks',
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

function Paragraphs({ text, count }: { text: string; count: number }) {
  return (
    <Col gap={10}>
      {Array.from({ length: count }, () => (
        <Text size={12} align="justify">{text}</Text>
      ))}
    </Col>
  );
}

function buildTocGuide(lang: Lang) {
  const s = STR[lang];
  const footer = (info: PageStampInfo) => (
    <Row justify="between" pt={8} borderTop="0.5 solid border">
      <Text size={10} color="muted">{s.footer}</Text>
      <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
    </Row>
  );
  return (
    <Document title={s.docTitle}>
      {/* Cover: a fixed Page. The page numbers are known because layout finishes before painting. */}
      <Page p={48} gap={14} bg="#F8FAFC" bookmark={s.cover}>
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <TableOfContents />
          </Card>
          <Card caption={s.cap2}>
            <TableOfContents size={12} rowGap={6} indent={28} />
          </Card>
          <Card caption={s.cap3}>
            <TableOfContents leader="none" color="primary" pageColor="caution" />
          </Card>
          <Card caption={s.cap4}>
            <TableOfContents exclude={[s.cover, s.appendix.bookmark]} />
          </Card>
        </Grid>
      </Page>

      {/* 5. The Flow whose Section bookmarks become the rows above. */}
      <Flow margin={48} gap={14} footer={footer}>
        <Section bookmark={s.s1.bookmark} gap={10}>
          <Text size={22} bold breakPolicy="avoidBreakAfter">{s.s1.heading}</Text>
          <Paragraphs text={s.para} count={3} />
          <Section bookmark={s.s1.sub1} gap={6} pt={6}>
            <Text size={16} semibold breakPolicy="avoidBreakAfter">{s.s1.sub1}</Text>
            <Paragraphs text={s.para} count={3} />
          </Section>
          <Section bookmark={s.s1.sub2} gap={6} pt={6}>
            <Text size={16} semibold breakPolicy="avoidBreakAfter">{s.s1.sub2}</Text>
            <Paragraphs text={s.para} count={3} />
          </Section>
        </Section>

        <Section bookmark={s.s2.bookmark} gap={10} pt={10}>
          <Text size={22} bold breakPolicy="avoidBreakAfter">{s.s2.heading}</Text>
          <Paragraphs text={s.para} count={3} />
          <Section bookmark={s.s2.sub1} gap={6} pt={6}>
            <Text size={16} semibold breakPolicy="avoidBreakAfter">{s.s2.sub1}</Text>
            <Paragraphs text={s.para} count={4} />
          </Section>
        </Section>

        <PageBreak />

        <Section bookmark={s.s3.bookmark} gap={10}>
          <Text size={22} bold breakPolicy="avoidBreakAfter">{s.s3.heading}</Text>
          <Paragraphs text={s.para} count={4} />
        </Section>

        <Section bookmark={s.appendix.bookmark} gap={10} pt={10}>
          <Text size={22} bold breakPolicy="avoidBreakAfter">{s.appendix.heading}</Text>
          <Paragraphs text={s.para} count={2} />
        </Section>
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-06-table-of-contents',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildTocGuide(lang),
};

export default example;
