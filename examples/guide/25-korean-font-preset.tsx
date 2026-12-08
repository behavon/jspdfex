/**
 * Guide example 25 — Korean font preset
 *
 * One page rendered with `webFonts` omitted, in the same order as docs/en/25-korean-font-preset.md:
 *  1. Korean text + no webFonts → the Pretendard preset loads by itself
 *  2. only the weights that appear on the page are downloaded (normal / medium / semibold / bold)
 *  3. Latin-only text uses jsPDF's built-in Helvetica (font="helvetica" here, because this page also has Korean)
 *  4. Korean and English mix in one line; each character is drawn by the font that has its glyph
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 * The example sets no `config`, so the preset rule is exactly what a reader gets with no settings.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 25 — Korean font preset',
  heading: '25 · Korean font preset',
  intro: '이 페이지는 webFonts를 지정하지 않고 그렸습니다. 본문에 한글이 있으므로 Pretendard 프리셋이 jsDelivr에서 자동으로 로드되었습니다.',
  cap1: '1. webFonts 생략 + 한글 → Pretendard 프리셋 자동 로드',
  cap2: '2. 쓰인 웨이트만 내려받음 — normal / medium / semibold / bold',
  cap3: '3. 라틴 문자만 쓰는 줄 — font="helvetica"는 내장 폰트라 내려받지 않음',
  cap4: '4. 한글과 영문이 한 줄에 — 글리프가 있는 폰트가 글자별로 그림',
  sample: '다람쥐 헌 쳇바퀴에 타고파 — The quick brown fox',
  bigKo: '한글 보고서',
  bigEn: 'Korean report',
  wNormal: 'normal',
  wMedium: 'weight="medium"',
  wSemibold: 'semibold',
  wBold: 'bold',
  note2: 'Light·ExtraBold는 페이지에 없으므로 내려받지 않습니다. weight={300}을 써도 프리셋에 Light가 없어 normal로 대체됩니다.',
  helv: 'This line is drawn with Helvetica, a font built into every PDF viewer. No download happened for it.',
  note3: '문서 전체가 라틴 문자만 쓰면 behavon-jspdfex는 폰트를 전혀 내려받지 않고 Helvetica로 그립니다.',
  mix1: '2026년 4분기 매출은 ₩1,240,000,000(전년 대비 +12.4%)이며, Pretendard와 Helvetica 두 폰트가 이 문장을 나눠 그립니다.',
  mix2: 'Pretendard는 한글·라틴·기호를 모두 갖고 있어 한 폰트로 끝납니다. 두 번째 렌더부터는 CacheStorage(behavon-jspdfex-fonts-v1)에서 읽습니다.',
  exampleTitle: '25 · Korean font preset',
  exampleDescription: 'webFonts를 생략했을 때 한글이 있으면 Pretendard 프리셋이 자동 로드되는 규칙, 쓰인 웨이트만 로드, 내장 Helvetica와의 차이',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 25 — Korean font preset',
  heading: '25 · Korean font preset',
  intro: 'This page was rendered with no webFonts setting. Because the text contains Korean, the Pretendard preset was loaded from jsDelivr automatically.',
  cap1: '1. webFonts omitted + Korean text → the Pretendard preset loads by itself',
  cap2: '2. Only the weights used on the page are downloaded — normal / medium / semibold / bold',
  cap3: '3. A Latin-only line — font="helvetica" is a built-in font, nothing is downloaded',
  cap4: '4. Korean and English in one line — each character is drawn by the font that has its glyph',
  sample: 'The quick brown fox — 다람쥐 헌 쳇바퀴에 타고파',
  bigKo: '한글 보고서',
  bigEn: 'Korean report',
  wNormal: 'normal',
  wMedium: 'weight="medium"',
  wSemibold: 'semibold',
  wBold: 'bold',
  note2: 'Light and ExtraBold are not on this page, so they are not downloaded. weight={300} would also fall back to normal because the preset has no Light file.',
  helv: 'This line is drawn with Helvetica, a font built into every PDF viewer. No download happened for it.',
  note3: 'A document that uses only Latin characters downloads no font at all and is drawn with Helvetica.',
  mix1: 'Q4 2026 revenue was ₩1,240,000,000 (+12.4% year over year) — 한글과 영문이 섞인 이 문장은 Pretendard 한 폰트로 그려집니다.',
  mix2: 'Pretendard covers Hangul, Latin and symbols, so one font is enough. From the second render on, the files come from CacheStorage (behavon-jspdfex-fonts-v1).',
  exampleTitle: '25 · Korean font preset',
  exampleDescription: 'The rule that loads the Pretendard preset when webFonts is omitted and Korean is present, per-weight loading, and the built-in Helvetica',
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
      <Text w={110} size={10} color="muted">{label}</Text>
      <Text size={16} {...props}>{sample}</Text>
    </Row>
  );
}

function buildKoreanPresetGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Row gap={16} align="baseline">
            <Text size={34} bold color="primary">{s.bigKo}</Text>
            <Text size={34} bold color="muted">{s.bigEn}</Text>
          </Row>
        </Card>

        <Card caption={s.cap2}>
          <Weight label={s.wNormal} sample={s.sample} />
          <Weight label={s.wMedium} sample={s.sample} weight="medium" />
          <Weight label={s.wSemibold} sample={s.sample} semibold />
          <Weight label={s.wBold} sample={s.sample} bold />
          <Text size={10} color="muted">{s.note2}</Text>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap3}>
            <Text size={13} font="helvetica">{s.helv}</Text>
            <Text size={10} color="muted">{s.note3}</Text>
          </Card>
          <Card caption={s.cap4}>
            <Text size={13}>{s.mix1}</Text>
            <Text size={10} color="muted">{s.mix2}</Text>
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-25-korean-font-preset',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildKoreanPresetGuide(lang),
};

export default example;
