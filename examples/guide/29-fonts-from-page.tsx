/**
 * Guide example 29 — Fonts from the page
 *
 * One page rendered with `webFonts: 'from-page'`, in the same order as docs/en/29-fonts-from-page.md:
 *  1. the web page's own @font-face rules become the PDF fonts (the playground declares Pretendard 400/500/600/700)
 *  2. one weight sample per @font-face rule that was picked up
 *  3. where it does not work: Node and Web Workers have no document, so `npm run examples:render` swaps in the preset
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 29 — Fonts from the page',
  heading: '29 · Fonts from the page',
  intro: '이 페이지는 webFonts: \'from-page\'로 그렸습니다. 브라우저에서는 지금 보고 있는 웹 페이지의 @font-face 규칙이 그대로 PDF 폰트가 됩니다.',
  cap1: '1. webFonts: \'from-page\' — 페이지의 @font-face를 읽어 PDF에 임베드',
  cap2: '2. 플레이그라운드 페이지가 선언한 Pretendard 400 / 500 / 600 / 700이 그대로 네 웨이트가 됨',
  cap3: '3. Node·Web Worker에는 document가 없음 — npm run examples:render는 이 예제를 프리셋으로 바꿔 그림',
  sample: '다람쥐 헌 쳇바퀴에 타고파 — The quick brown fox',
  wNormal: 'normal (font-weight: 400)',
  wMedium: 'weight="medium" (500)',
  wSemibold: 'semibold (600)',
  wBold: 'bold (700)',
  note1: '폰트 파일을 따로 준비하지 않습니다. 웹 앱이 화면에 쓰는 폰트가 PDF에서도 같은 모양으로 나옵니다. unicode-range로 나눠진 서브셋은 문서에 실제 쓰인 글자가 있는 조각만 내려받습니다.',
  note2: '같은 출처이거나 CORS를 허용한 스타일시트만 읽을 수 있습니다. 읽지 못한 시트는 건너뛰고 콘솔에 경고 한 줄을 남깁니다.',
  note3: '쓸 수 있는 @font-face가 하나도 없으면 webFonts를 생략한 것과 같이 동작합니다. 한글이 있으면 Pretendard 프리셋이 로드됩니다.',
  exampleTitle: '29 · Fonts from the page',
  exampleDescription: 'webFonts: \'from-page\' — 웹 페이지의 @font-face를 unicode-range별로 골라 PDF에 재사용 (브라우저 메인 스레드 전용)',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 29 — Fonts from the page',
  heading: '29 · Fonts from the page',
  intro: 'This page was rendered with webFonts: \'from-page\'. In the browser, the @font-face rules of the web page you are looking at become the PDF fonts.',
  cap1: '1. webFonts: \'from-page\' — read the page\'s @font-face rules and embed those fonts',
  cap2: '2. The playground page declares Pretendard 400 / 500 / 600 / 700, so those are the four weights here',
  cap3: '3. Node and Web Workers have no document — npm run examples:render swaps in the preset for this example',
  sample: 'The quick brown fox — 다람쥐 헌 쳇바퀴에 타고파',
  wNormal: 'normal (font-weight: 400)',
  wMedium: 'weight="medium" (500)',
  wSemibold: 'semibold (600)',
  wBold: 'bold (700)',
  note1: 'No font files to prepare: the fonts your web app shows on screen appear the same way in the PDF. Subsets split by unicode-range are downloaded only for the pieces that contain characters the document uses.',
  note2: 'Only same-origin stylesheets, or cross-origin ones served with CORS, can be read. A sheet that cannot be read is skipped with one warning line in the console.',
  note3: 'If no usable @font-face is found, the behavior is the same as omitting webFonts: the Pretendard preset loads when Korean is present.',
  exampleTitle: '29 · Fonts from the page',
  exampleDescription: 'webFonts: \'from-page\' — reuse the web page\'s @font-face rules in the PDF, picked by unicode-range (browser main thread only)',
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

function Weight({ label, sample, ...props }: { label: string; sample: string; weight?: 'medium'; bold?: boolean; semibold?: boolean }) {
  return (
    <Row gap={12} align="baseline">
      <Text w={150} size={10} color="muted">{label}</Text>
      <Text size={16} {...props}>{sample}</Text>
    </Row>
  );
}

function buildFromPageGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Text size={13}>{s.note1}</Text>
          <Text size={11} color="muted">{s.note2}</Text>
        </Card>

        <Card caption={s.cap2}>
          <Weight label={s.wNormal} sample={s.sample} />
          <Weight label={s.wMedium} sample={s.sample} weight="medium" />
          <Weight label={s.wSemibold} sample={s.sample} semibold />
          <Weight label={s.wBold} sample={s.sample} bold />
        </Card>

        <Card caption={s.cap3}>
          <Text size={12}>{s.note3}</Text>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-29-fonts-from-page',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildFromPageGuide(lang),
  config: { webFonts: 'from-page' },
};

export default example;
