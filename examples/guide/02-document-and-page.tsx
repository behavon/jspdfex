/**
 * Guide example 02 — Document and Page
 *
 * One A4 page that shows the props of <Document> and <Page>, in the same order as docs/en/02-document-and-page.md:
 *  1–2. Document title / author / subject (PDF properties)   3. Page p (the page margin)
 *  4. Page gap                                              5. Page bg and a card border
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 02 — Document and Page',
  author: 'behavon-jspdfex guide',
  subject: 'Document and Page props',
  heading: '02 · Document and Page',
  intro: 'Document는 PDF 파일 하나, Page는 고정된 한 장입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 번호와 같습니다.',
  cap12: '1–2. Document title / author / subject — PDF 뷰어의 문서 속성에 보입니다',
  metaTitle: 'title',
  metaAuthor: 'author',
  metaSubject: 'subject',
  cap3: '3. Page p={48} — 페이지 가장자리와 내용 사이의 여백',
  pBody: '이 페이지의 모든 내용은 가장자리에서 48px 안쪽에 있습니다. Page에는 margin이 없고 안쪽 여백 p가 그 역할을 합니다.',
  cap4: '4. Page gap={14} — 자식 사이의 세로 간격',
  gapBody: '제목, 설명, 카드 사이의 빈 공간이 모두 14px입니다. Page는 Col처럼 자식을 위에서 아래로 쌓습니다.',
  cap5: '5. Page bg="#F8FAFC" + 카드 border — 페이지 배경과 상자 테두리',
  bgBody: '페이지 전체가 연한 회색이고, 각 카드는 흰 배경에 1px 테두리를 둘렀습니다.',
  exampleTitle: '02 · Document and Page',
  exampleDescription: 'Document 메타데이터, Page의 p·gap·bg, 고정 한 장',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 02 — Document and Page',
  author: 'behavon-jspdfex guide',
  subject: 'Document and Page props',
  heading: '02 · Document and Page',
  intro: 'Document is one PDF file; Page is one fixed sheet. The cards below follow the "Step by step" numbers of the manual page.',
  cap12: '1–2. Document title / author / subject — shown in the PDF viewer\'s document properties',
  metaTitle: 'title',
  metaAuthor: 'author',
  metaSubject: 'subject',
  cap3: '3. Page p={48} — the space between the paper edge and the content',
  pBody: 'Everything on this page sits 48 px inside the paper edge. A Page has no margin prop; its padding p plays that role.',
  cap4: '4. Page gap={14} — vertical space between children',
  gapBody: 'The empty space between the heading, the intro and the cards is 14 px everywhere. A Page stacks its children top to bottom like a Col.',
  cap5: '5. Page bg="#F8FAFC" + card border — page background and box border',
  bgBody: 'The whole page is light gray, and each card has a white background with a 1 px border.',
  exampleTitle: '02 · Document and Page',
  exampleDescription: 'Document metadata, Page p, gap and bg, one fixed sheet',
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

function MetaRow({ name, value }: { name: string; value: string }) {
  return (
    <Row gap={12}>
      <Text w={70} size={11} color="muted">{name}</Text>
      <Text flex={1} size={11}>{value}</Text>
    </Row>
  );
}

function buildDocumentAndPageGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle} author={s.author} subject={s.subject}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap12}>
          <MetaRow name={s.metaTitle} value={s.docTitle} />
          <MetaRow name={s.metaAuthor} value={s.author} />
          <MetaRow name={s.metaSubject} value={s.subject} />
        </Card>

        <Card caption={s.cap3}>
          <Text size={12}>{s.pBody}</Text>
        </Card>

        <Card caption={s.cap4}>
          <Text size={12}>{s.gapBody}</Text>
        </Card>

        <Card caption={s.cap5}>
          <Text size={12}>{s.bgBody}</Text>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-02-document-and-page',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildDocumentAndPageGuide(lang),
};

export default example;
