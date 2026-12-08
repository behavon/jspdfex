/**
 * Guide example 26 — Font manifest
 *
 * One page rendered with an explicit `webFonts: { families, cacheStorageName }`, in the same order as docs/en/26-font-manifest.md:
 *  1. a family given as one object with a URL per weight (Pretendard .woff from jsDelivr)
 *  2. only the (family, weight) pairs used on the page are downloaded — Light is listed but never fetched
 *  3. `font="Pretendard"` names a family key of the manifest; without `font` the first family is used
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 * `npm run examples:render` replaces every example's webFonts with the preset, so the manifest is exercised in the playground.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const PRETENDARD = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/';

const KO = {
  docTitle: 'behavon-jspdfex guide 26 — Font manifest',
  heading: '26 · Font manifest',
  intro: '이 페이지는 webFonts에 패밀리 목록(매니페스트)을 직접 적어 그렸습니다. Pretendard 한 패밀리에 웨이트별 .woff URL 다섯 개를 적었습니다.',
  cap1: '1. families.Pretendard = { light, normal, medium, semibold, bold } — 웨이트별 URL',
  cap2: '2. 쓰인 (패밀리, 웨이트)만 내려받음 — Light는 목록에 있지만 이 페이지에 없어 받지 않음',
  cap3: '3. font="Pretendard" — families의 키 이름으로 패밀리를 고름. font가 없으면 첫 패밀리',
  sample: '다람쥐 헌 쳇바퀴에 타고파 — The quick brown fox',
  wNormal: 'normal',
  wMedium: 'weight="medium"',
  wSemibold: 'semibold',
  wBold: 'bold',
  note1: '첫 패밀리가 기본 폰트가 됩니다. font 속성이 없는 모든 글자는 Pretendard로 그려집니다.',
  note2: '이 페이지가 쓰는 네 웨이트의 .woff 네 개만 내려받습니다. cacheStorageName을 적었으므로 브라우저는 그 파일을 CacheStorage에 보관하고 다음 렌더에서 다시 씁니다.',
  named: 'font="Pretendard"를 명시한 줄 — 매니페스트 키와 같은 이름을 씁니다.',
  note3: '패밀리가 둘 이상이면 font로 고릅니다. 한 패밀리에 없는 글자는 매니페스트의 다른 패밀리가 글자별로 대신 그립니다.',
  exampleTitle: '26 · Font manifest',
  exampleDescription: 'webFonts: { families, cacheStorageName } — 웨이트별 URL 객체, 쓰인 웨이트만 로드, font로 패밀리 고르기',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 26 — Font manifest',
  heading: '26 · Font manifest',
  intro: 'This page was rendered with an explicit list of families (a manifest) in webFonts. One family, Pretendard, with five .woff URLs, one per weight.',
  cap1: '1. families.Pretendard = { light, normal, medium, semibold, bold } — one URL per weight',
  cap2: '2. Only the (family, weight) pairs used are downloaded — Light is listed but not on this page, so it is not fetched',
  cap3: '3. font="Pretendard" — picks a family by its key in families. Without font, the first family is used',
  sample: 'The quick brown fox — 다람쥐 헌 쳇바퀴에 타고파',
  wNormal: 'normal',
  wMedium: 'weight="medium"',
  wSemibold: 'semibold',
  wBold: 'bold',
  note1: 'The first family is the default font. Every character without a font prop is drawn with Pretendard.',
  note2: 'Only the four .woff files for the four weights on this page are downloaded. Because cacheStorageName is set, the browser keeps them in CacheStorage and reuses them on the next render.',
  named: 'A line with an explicit font="Pretendard" — the same name as the manifest key.',
  note3: 'With two or more families, font picks one. A character missing from one family is drawn, character by character, by another family of the manifest.',
  exampleTitle: '26 · Font manifest',
  exampleDescription: 'webFonts: { families, cacheStorageName } — a URL per weight, only used weights loaded, picking a family with font',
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

function buildFontManifestGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Weight label={s.wNormal} sample={s.sample} />
          <Weight label={s.wMedium} sample={s.sample} weight="medium" />
          <Weight label={s.wSemibold} sample={s.sample} semibold />
          <Weight label={s.wBold} sample={s.sample} bold />
          <Text size={10} color="muted">{s.note1}</Text>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap2}>
            <Text size={12}>{s.note2}</Text>
          </Card>
          <Card caption={s.cap3}>
            <Text size={13} font="Pretendard">{s.named}</Text>
            <Text size={10} color="muted">{s.note3}</Text>
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-26-font-manifest',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildFontManifestGuide(lang),
  config: {
    webFonts: {
      cacheStorageName: 'behavon-jspdfex-guide-26',
      families: {
        Pretendard: {
          light: `${PRETENDARD}Pretendard-Light.woff`,
          normal: `${PRETENDARD}Pretendard-Regular.woff`,
          medium: `${PRETENDARD}Pretendard-Medium.woff`,
          semibold: `${PRETENDARD}Pretendard-SemiBold.woff`,
          bold: `${PRETENDARD}Pretendard-Bold.woff`,
        },
      },
    },
  },
};

export default example;
