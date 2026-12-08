/**
 * Guide example 27 — woff2 add-on
 *
 * One page whose fonts are `.woff2` files, in the same order as docs/en/27-woff2-addon.md:
 *  1. `import 'behavon-jspdfex/woff2'` + .woff2 URLs in the manifest → Node unpacks them with its built-in Brotli
 *  2. normal / bold come from two separate .woff2 files
 *  3. what the browser needs: installWoff2({ decodeBrotli }) with a Brotli decoder of your choice
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 * In the browser playground this page draws only after a Brotli decoder has been installed (see the manual page).
 */
import 'behavon-jspdfex/woff2';
import { Col, Row, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const WOFF2 = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff2/';

const KO = {
  docTitle: 'behavon-jspdfex guide 27 — woff2 add-on',
  heading: '27 · woff2 add-on',
  intro: '이 페이지의 폰트는 .woff2 파일 두 개(Pretendard Regular·Bold)입니다. 예제 파일 맨 위의 import \'behavon-jspdfex/woff2\' 한 줄이 .woff2를 풀어 주는 애드온을 켭니다.',
  cap1: '1. import \'behavon-jspdfex/woff2\' + families에 .woff2 URL — Node는 내장 Brotli로 자동 복원',
  cap2: '2. normal과 bold는 각각 다른 .woff2 파일에서 왔습니다',
  cap3: '3. 브라우저에서는 installWoff2({ decodeBrotli })로 Brotli 디코더를 넘겨야 합니다',
  sample: '다람쥐 헌 쳇바퀴에 타고파 — The quick brown fox',
  wNormal: 'normal',
  wBold: 'bold',
  note1: '.woff2는 .woff보다 약 30% 작습니다. Pretendard Regular는 .woff 1.1MB, .woff2 0.77MB입니다.',
  note2: 'medium·semibold는 목록에 없으므로 가까운 웨이트로 대체됩니다. 이 페이지는 두 웨이트만 씁니다.',
  browser1: '브라우저의 DecompressionStream에는 Brotli가 없습니다. 디코더 없이 .woff2를 만나면 "no Brotli decoder in this runtime" 오류가 납니다.',
  browser2: 'brotli-dec-wasm 같은 패키지의 decompress 함수를 installWoff2({ decodeBrotli })로 넘기면 같은 설정이 브라우저에서도 동작합니다.',
  exampleTitle: '27 · woff2 add-on',
  exampleDescription: 'import \'behavon-jspdfex/woff2\'로 .woff2 폰트 쓰기 — Node는 자동, 브라우저는 installWoff2({ decodeBrotli })',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 27 — woff2 add-on',
  heading: '27 · woff2 add-on',
  intro: 'The fonts on this page are two .woff2 files (Pretendard Regular and Bold). The single line import \'behavon-jspdfex/woff2\' at the top of the example file turns on the add-on that unpacks .woff2.',
  cap1: '1. import \'behavon-jspdfex/woff2\' + .woff2 URLs in families — Node unpacks them with its built-in Brotli',
  cap2: '2. normal and bold come from two separate .woff2 files',
  cap3: '3. In the browser, pass a Brotli decoder with installWoff2({ decodeBrotli })',
  sample: 'The quick brown fox — 다람쥐 헌 쳇바퀴에 타고파',
  wNormal: 'normal',
  wBold: 'bold',
  note1: '.woff2 is about 30% smaller than .woff. Pretendard Regular is 1.1 MB as .woff and 0.77 MB as .woff2.',
  note2: 'medium and semibold are not in the list, so they fall back to the nearest weight. This page uses only two weights.',
  browser1: 'The browser DecompressionStream has no Brotli. A .woff2 met without a decoder fails with "no Brotli decoder in this runtime".',
  browser2: 'Pass the decompress function of a package such as brotli-dec-wasm through installWoff2({ decodeBrotli }) and the same manifest works in the browser.',
  exampleTitle: '27 · woff2 add-on',
  exampleDescription: 'Using .woff2 fonts with import \'behavon-jspdfex/woff2\' — automatic in Node, installWoff2({ decodeBrotli }) in the browser',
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

function Weight({ label, sample, bold }: { label: string; sample: string; bold?: boolean }) {
  return (
    <Row gap={12} align="baseline">
      <Text w={110} size={10} color="muted">{label}</Text>
      <Text size={16} bold={bold}>{sample}</Text>
    </Row>
  );
}

function buildWoff2Guide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Text size={13}>{s.note1}</Text>
        </Card>

        <Card caption={s.cap2}>
          <Weight label={s.wNormal} sample={s.sample} />
          <Weight label={s.wBold} sample={s.sample} bold />
          <Text size={10} color="muted">{s.note2}</Text>
        </Card>

        <Card caption={s.cap3}>
          <Text size={12}>{s.browser1}</Text>
          <Text size={12}>{s.browser2}</Text>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-27-woff2-addon',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildWoff2Guide(lang),
  config: {
    webFonts: {
      families: {
        Pretendard: {
          normal: `${WOFF2}Pretendard-Regular.woff2`,
          bold: `${WOFF2}Pretendard-Bold.woff2`,
        },
      },
    },
  },
};

export default example;
