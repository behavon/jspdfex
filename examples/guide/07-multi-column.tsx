/**
 * Guide example 07 — Multi-column (MultiCol and Flow cols)
 *
 * Page 1 walks through <MultiCol> in the same order as docs/en/07-multi-column.md:
 *  1. cols={2} (balanced by default)     2. cols={3} colGap colDivider
 *  3. span="all" child                   4. h + fill="sequential"
 * Page 2 onward is a <Flow cols={2}> with a span="all" heading and a column divider (step 5).
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Section, Document, Page, Flow, MultiCol, type PdfChild, type PageStampInfo } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 07 — Multi-column',
  heading: '07 · Multi-column',
  intro: 'MultiCol은 자식을 여러 단으로 흘려 넣는 상자이고, Flow의 cols는 페이지 전체를 다단으로 만듭니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. <MultiCol cols={2} gap={8}> — 기본 fill="balance": 두 단 높이를 맞춘다',
  cap2: '2. cols={3} colGap={20} colDivider="0.5 solid border" — 단 사이 간격과 구분선',
  cap3: '3. span="all" 자식 — 띠를 끊고 전체 폭을 차지한다',
  cap4: '4. h={80} fill="sequential" gap={6} — 첫 단을 h까지 채우고 다음 단으로',
  cap5: '5. <Flow cols={2} colGap={28} colDivider fill="balance"> — 페이지 전체 다단',
  spanAll: '전체 폭 제목 — span="all"',
  item: (n: number) => `항목 ${n}`,
  flowTitle: '다단 Flow',
  flowIntro: '이 제목은 span="all"이라 두 단 위에 전체 폭으로 놓이고, 아래 문단은 왼쪽 단부터 차례로 흐릅니다. 마지막 띠는 fill="balance"로 두 단 높이가 맞춰집니다.',
  footer: 'behavon-jspdfex guide 07',
  para: '다단은 짧은 문단이 많은 글에 어울립니다. 글은 왼쪽 단을 위에서 아래로 채운 뒤 오른쪽 단으로 넘어갑니다. 단 너비는 cols 트랙과 colGap으로 한 번 정해지고, 모든 페이지에서 같게 유지됩니다.',
  short: '짧은 문단입니다. 두 줄 정도로 끝납니다.',
  exampleTitle: '07 · Multi-column',
  exampleDescription: 'MultiCol cols·colGap·colDivider·gap·fill·span="all"과 Flow cols 다단',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 07 — Multi-column',
  heading: '07 · Multi-column',
  intro: 'MultiCol is a box that flows its children through columns; cols on a Flow makes whole pages multi-column. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. <MultiCol cols={2} gap={8}> — default fill="balance": both columns end at the same height',
  cap2: '2. cols={3} colGap={20} colDivider="0.5 solid border" — gap and divider between columns',
  cap3: '3. a span="all" child — ends the band and takes the full width',
  cap4: '4. h={80} fill="sequential" gap={6} — fill the first column up to h, then the next',
  cap5: '5. <Flow cols={2} colGap={28} colDivider fill="balance"> — whole pages in two columns',
  spanAll: 'Full-width heading — span="all"',
  item: (n: number) => `Item ${n}`,
  flowTitle: 'A two-column Flow',
  flowIntro: 'This heading has span="all", so it sits above both columns at full width; the paragraphs below flow from the left column to the right. The last band is balanced with fill="balance".',
  footer: 'behavon-jspdfex guide 07',
  para: 'Columns suit text with many short paragraphs. Text fills the left column from top to bottom, then moves to the right column. Column widths come from the cols tracks and colGap once, and stay the same on every page.',
  short: 'A short paragraph. It ends after about two lines.',
  exampleTitle: '07 · Multi-column',
  exampleDescription: 'MultiCol cols, colGap, colDivider, gap, fill, span="all", and Flow cols',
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

function Para({ text }: { text: string }) {
  return <Text size={11} align="justify">{text}</Text>;
}

function buildMultiColGuide(lang: Lang) {
  const s = STR[lang];
  const footer = (info: PageStampInfo) => (
    <Row justify="between" pt={8} borderTop="0.5 solid border">
      <Text size={10} color="muted">{s.footer}</Text>
      <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
    </Row>
  );
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <MultiCol cols={2} gap={8}>
            <Para text={s.para} />
            <Para text={s.short} />
            <Para text={s.para} />
            <Para text={s.short} />
          </MultiCol>
        </Card>

        <Card caption={s.cap2}>
          <MultiCol cols={3} colGap={20} colDivider="0.5 solid border" gap={8}>
            <Para text={s.para} />
            <Para text={s.short} />
            <Para text={s.para} />
            <Para text={s.short} />
            <Para text={s.para} />
            <Para text={s.short} />
          </MultiCol>
        </Card>

        <Card caption={s.cap3}>
          <MultiCol cols={2} gap={8}>
            <Para text={s.para} />
            <Para text={s.short} />
            <Col span="all" py={6} borderBottom="1 solid primary">
              <Text size={14} semibold color="primary">{s.spanAll}</Text>
            </Col>
            <Para text={s.para} />
            <Para text={s.short} />
          </MultiCol>
        </Card>

        <Card caption={s.cap4}>
          <MultiCol cols={2} h={80} fill="sequential" gap={6} colDivider="0.5 dashed border">
            {Array.from({ length: 6 }, (_, i) => (
              <Row bg="primary/8" radius={4} px={8}>
                <Text size={11}>{s.item(i + 1)}</Text>
              </Row>
            ))}
          </MultiCol>
        </Card>
      </Page>

      {/* 5. A Flow with cols: every page is two columns; span="all" blocks take the full width. */}
      <Flow margin={48} gap={10} cols={2} colGap={28} colDivider="0.5 solid border" fill="balance" footer={footer}>
        <Section span="all" gap={6} pb={8}>
          <Text size={10} color="muted">{s.cap5}</Text>
          <Text size={22} bold>{s.flowTitle}</Text>
          <Text size={12} color="muted">{s.flowIntro}</Text>
        </Section>
        {Array.from({ length: 10 }, (_, i) => (
          <Text size={12} align="justify">{`§${i + 1}. ${s.para}`}</Text>
        ))}
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-07-multi-column',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildMultiColGuide(lang),
};

export default example;
