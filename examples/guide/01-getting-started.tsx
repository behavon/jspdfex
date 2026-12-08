/**
 * Guide example 01 — Getting started
 *
 * One A4 page with a single "Hello" greeting, in the same order as docs/en/01-getting-started.md:
 *  3. Document → Page → Text (the smallest tree)      5. Korean text needs no font setup
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 01 — Getting started',
  heading: '01 · Getting started',
  intro: 'Document 하나, Page 하나, Text 하나로 만든 첫 PDF입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 번호와 같습니다.',
  cap3: '3. Document → Page → Text — 가장 작은 트리',
  hello: 'Hello, behavon-jspdfex',
  helloSub: '이 페이지는 A4 한 장이고, 모든 크기는 가상 px로 적혀 있습니다.',
  cap5: '5. 한글은 설정 없이 그대로 나옵니다',
  korean: '안녕하세요. 트리에 한글이 있으면 한글 폰트 프리셋이 자동으로 붙습니다.',
  exampleTitle: '01 · Getting started',
  exampleDescription: '설치 뒤 처음 만드는 PDF: Document, Page, Text 한 장',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 01 — Getting started',
  heading: '01 · Getting started',
  intro: 'Your first PDF: one Document, one Page, one Text. The cards below follow the "Step by step" numbers of the manual page.',
  cap3: '3. Document → Page → Text — the smallest tree',
  hello: 'Hello, behavon-jspdfex',
  helloSub: 'This is a single A4 page, and every size is written in virtual px.',
  cap5: '5. Korean text works with no font setup',
  korean: '안녕하세요. When the tree contains Korean, the Korean font preset is added for you.',
  exampleTitle: '01 · Getting started',
  exampleDescription: 'The first PDF after installing: one page with Document, Page and Text',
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

function buildGettingStartedGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap3}>
          <Text size={32} bold color="primary">{s.hello}</Text>
          <Text size={12} color="muted">{s.helloSub}</Text>
        </Card>

        <Card caption={s.cap5}>
          <Text size={14}>{s.korean}</Text>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-01-getting-started',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildGettingStartedGuide(lang),
};

export default example;
