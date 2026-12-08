/**
 * Guide example 03 — Flow
 *
 * A multi-page document that shows every prop of <Flow>, in the same order as docs/en/03-flow.md:
 *  1. content flows onto new pages      2. margin           3. gap
 *  4. header + PageStampInfo            5. footer page/totalPages
 *  6. watermark behind the content
 * The cards describe each prop; the effect itself is visible on every page (margin, header, footer, watermark).
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Document, Flow, type PageStampInfo, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 03 — Flow',
  heading: '03 · Flow',
  intro: 'Flow는 내용이 길어지면 스스로 다음 페이지를 여는 영역입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 번호와 같고, 그 효과는 모든 페이지의 가장자리에서 볼 수 있습니다.',
  cap1: '1. Flow 안의 내용은 한 장을 넘으면 자동으로 다음 페이지로 이어집니다',
  body1: '이 문서는 Page가 아니라 Flow 하나로 만들었습니다. 아래 문단이 많아서 여러 장이 나오지만, 어디서 나눌지는 적지 않았습니다.',
  cap2: '2. margin={{ x: 56, top: 48, bottom: 56 }} — 페이지 가장자리 여백',
  body2: '좌우 56px, 위 48px, 아래 56px입니다. 숫자 하나만 주면 네 변이 같아지고, 생략한 변은 40px입니다.',
  cap3: '3. gap={12} — 블록 사이의 세로 간격',
  body3: 'Flow의 직계 자식(블록) 사이가 모두 12px입니다. 기본값은 0이므로 보통 직접 적습니다.',
  cap4: '4. header={(info) => …} — 매 페이지 위쪽, PageStampInfo를 받습니다',
  body4: '맨 위 줄의 왼쪽은 info.sectionTitle(Flow의 sectionTitle 속성), 오른쪽은 info.flowPage(이 Flow 안의 페이지 번호)입니다.',
  cap5: '5. footer={(info) => …} — 매 페이지 아래쪽, page / totalPages',
  body5: '맨 아래 줄의 오른쪽 숫자가 info.page / info.totalPages입니다. 전체 페이지 수는 그리기 전에 확정되므로 첫 페이지에도 바르게 찍힙니다.',
  cap6: '6. watermark={<Text …>DRAFT</Text>} — 내용 뒤에 가운데 정렬',
  body6: '페이지 가운데의 연한 "DRAFT" 글자가 워터마크입니다. 내용보다 먼저 그려져서 글자 뒤에 깔립니다.',
  sectionTitle: 'Flow 둘러보기',
  flowPage: (n: number) => `Flow ${n}쪽`,
  footerLeft: 'behavon-jspdfex guide 03 · Flow',
  watermark: 'DRAFT',
  para: (n: number) =>
    `문단 ${n}. Flow의 자식은 하나하나가 블록입니다. 블록이 남은 공간에 들어가지 않으면 다음 페이지 맨 위로 옮겨 가고, 머리글·바닥글·워터마크는 새 페이지에도 같은 자리에 다시 그려집니다. 이 문단은 그 동작을 보여 주기 위한 채우기 글입니다.`,
  exampleTitle: '03 · Flow',
  exampleDescription: 'margin·gap·header·footer·watermark와 PageStampInfo, 자동으로 이어지는 여러 장',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 03 — Flow',
  heading: '03 · Flow',
  intro: 'A Flow is an area that opens new pages on its own as the content grows. The cards below follow the "Step by step" numbers of the manual page, and their effect is visible at the edges of every page.',
  cap1: '1. Content inside a Flow continues on the next page when a sheet is full',
  body1: 'This document is one Flow, not a Page. The paragraphs below are long enough for several pages, yet nothing says where to break.',
  cap2: '2. margin={{ x: 56, top: 48, bottom: 56 }} — space at the paper edge',
  body2: '56 px left and right, 48 px top, 56 px bottom. A single number sets all four sides; a side you leave out is 40 px.',
  cap3: '3. gap={12} — vertical space between blocks',
  body3: 'Every direct child of the Flow (a block) is 12 px from the next. The default is 0, so you usually set it.',
  cap4: '4. header={(info) => …} — top of every page, receives PageStampInfo',
  body4: 'The left side of the top line is info.sectionTitle (the sectionTitle prop of the Flow); the right side is info.flowPage (the page number inside this Flow).',
  cap5: '5. footer={(info) => …} — bottom of every page, page / totalPages',
  body5: 'The number at the right of the bottom line is info.page / info.totalPages. The total is known before painting, so it is right on the first page too.',
  cap6: '6. watermark={<Text …>DRAFT</Text>} — centered behind the content',
  body6: 'The faint "DRAFT" in the middle of the page is the watermark. It is painted first, so it sits behind the text.',
  sectionTitle: 'A tour of Flow',
  flowPage: (n: number) => `Flow page ${n}`,
  footerLeft: 'behavon-jspdfex guide 03 · Flow',
  watermark: 'DRAFT',
  para: (n: number) =>
    `Paragraph ${n}. Each child of a Flow is a block. When a block does not fit in the remaining space it moves to the top of the next page, and the header, footer and watermark are drawn again in the same place on that page. This paragraph is filler text that exists to show that behaviour.`,
  exampleTitle: '03 · Flow',
  exampleDescription: 'margin, gap, header, footer, watermark and PageStampInfo across several automatic pages',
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

function buildFlowGuide(lang: Lang) {
  const s = STR[lang];
  const header = (info: PageStampInfo) => (
    <Row justify="between" borderBottom="1 solid border" pb={6}>
      <Text size={10} color="muted">{info.sectionTitle}</Text>
      <Text size={10} color="muted">{s.flowPage(info.flowPage)}</Text>
    </Row>
  );
  const footer = (info: PageStampInfo) => (
    <Row justify="between" borderTop="1 solid border" pt={6}>
      <Text size={10} color="muted">{s.footerLeft}</Text>
      <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
    </Row>
  );
  const watermark = <Text size={110} bold color="primary/6">{s.watermark}</Text>;
  return (
    <Document title={s.docTitle}>
      <Flow margin={{ x: 56, top: 48, bottom: 56 }} gap={12} sectionTitle={s.sectionTitle} header={header} footer={footer} watermark={watermark}>
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}><Text size={12}>{s.body1}</Text></Card>
        <Card caption={s.cap2}><Text size={12}>{s.body2}</Text></Card>
        <Card caption={s.cap3}><Text size={12}>{s.body3}</Text></Card>
        <Card caption={s.cap4}><Text size={12}>{s.body4}</Text></Card>
        <Card caption={s.cap5}><Text size={12}>{s.body5}</Text></Card>
        <Card caption={s.cap6}><Text size={12}>{s.body6}</Text></Card>

        {Array.from({ length: 72 }, (_, i) => (
          <Text size={12} lineHeight={1.5}>{s.para(i + 1)}</Text>
        ))}
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-03-flow',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildFlowGuide(lang),
};

export default example;
