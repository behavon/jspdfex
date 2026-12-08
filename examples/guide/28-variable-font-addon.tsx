/**
 * Guide example 28 — Variable font add-on
 *
 * One page whose only font source is a single variable TrueType file, in the same order as docs/en/28-variable-font-addon.md:
 *  1. `import 'behavon-jspdfex/variable-font'` + one URL for the family → the used weights are generated from it
 *  2. five weights (light / normal / medium / semibold / bold) from one file, including Light, which the preset lacks
 *  3. what is embedded: one static font per weight used, nothing for weights not on the page
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import 'behavon-jspdfex/variable-font';
import { Col, Row, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const VARIABLE_TTF = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/public/variable/PretendardVariable.ttf';

const KO = {
  docTitle: 'behavon-jspdfex guide 28 — Variable font add-on',
  heading: '28 · Variable font add-on',
  intro: '이 페이지의 폰트 소스는 가변 폰트 파일 하나(PretendardVariable.ttf)입니다. import \'behavon-jspdfex/variable-font\' 한 줄이 그 파일에서 쓰인 웨이트를 만들어 냅니다.',
  cap1: '1. import \'behavon-jspdfex/variable-font\' + families.Pretendard = URL 하나 (가변 .ttf)',
  cap2: '2. 파일 하나에서 다섯 웨이트 — light(300) / normal(400) / medium(500) / semibold(600) / bold(700)',
  cap3: '3. PDF에는 쓰인 웨이트마다 정적 폰트 하나가 들어갑니다. 쓰지 않은 웨이트는 만들지 않습니다',
  sample: '다람쥐 헌 쳇바퀴에 타고파 — The quick brown fox',
  wLight: 'weight={300}',
  wNormal: 'normal',
  wMedium: 'weight="medium"',
  wSemibold: 'semibold',
  wBold: 'bold',
  note1: '가변 폰트는 굵기(wght) 축을 따라 글자 모양이 연속으로 바뀌는 파일입니다. PDF 뷰어는 가변 축을 읽지 못하므로 behavon-jspdfex가 웨이트별 정적 폰트를 만들어 넣습니다.',
  note2: '프리셋에는 Light 파일이 없지만, 가변 폰트는 300에서 인스턴스를 만들 수 있어 첫 줄이 실제로 더 가늡니다.',
  note3: '이 페이지는 다섯 웨이트를 쓰므로 정적 폰트 다섯 개가 임베드됩니다. 같은 파일은 한 번만 내려받고, 웨이트별 변환 결과는 다음 렌더에 다시 씁니다.',
  exampleTitle: '28 · Variable font add-on',
  exampleDescription: 'import \'behavon-jspdfex/variable-font\' — 가변 폰트 URL 하나에서 쓰인 웨이트(300~700)의 정적 인스턴스를 만들어 임베드',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 28 — Variable font add-on',
  heading: '28 · Variable font add-on',
  intro: 'The only font source on this page is one variable font file (PretendardVariable.ttf). The single line import \'behavon-jspdfex/variable-font\' generates the weights used from that file.',
  cap1: '1. import \'behavon-jspdfex/variable-font\' + families.Pretendard = one URL (a variable .ttf)',
  cap2: '2. Five weights from one file — light(300) / normal(400) / medium(500) / semibold(600) / bold(700)',
  cap3: '3. The PDF embeds one static font per weight used. Weights not on the page are never generated',
  sample: 'The quick brown fox — 다람쥐 헌 쳇바퀴에 타고파',
  wLight: 'weight={300}',
  wNormal: 'normal',
  wMedium: 'weight="medium"',
  wSemibold: 'semibold',
  wBold: 'bold',
  note1: 'A variable font is one file whose letter shapes change continuously along a weight (wght) axis. PDF viewers cannot read that axis, so behavon-jspdfex generates a static font per weight and embeds those.',
  note2: 'The preset has no Light file, but a variable font can be instanced at 300, so the first line really is thinner.',
  note3: 'This page uses five weights, so five static fonts are embedded. The file is downloaded once, and each per-weight result is reused on the next render.',
  exampleTitle: '28 · Variable font add-on',
  exampleDescription: 'import \'behavon-jspdfex/variable-font\' — one variable font URL yields static instances of the weights used (300 to 700)',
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

function Weight({ label, sample, ...props }: { label: string; sample: string; weight?: number | 'medium'; bold?: boolean; semibold?: boolean }) {
  return (
    <Row gap={12} align="baseline">
      <Text w={110} size={10} color="muted">{label}</Text>
      <Text size={16} {...props}>{sample}</Text>
    </Row>
  );
}

function buildVariableFontGuide(lang: Lang) {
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
          <Weight label={s.wLight} sample={s.sample} weight={300} />
          <Weight label={s.wNormal} sample={s.sample} />
          <Weight label={s.wMedium} sample={s.sample} weight="medium" />
          <Weight label={s.wSemibold} sample={s.sample} semibold />
          <Weight label={s.wBold} sample={s.sample} bold />
          <Text size={10} color="muted">{s.note2}</Text>
        </Card>

        <Card caption={s.cap3}>
          <Text size={12}>{s.note3}</Text>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-28-variable-font-addon',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildVariableFontGuide(lang),
  config: {
    webFonts: {
      families: {
        Pretendard: VARIABLE_TTF,
      },
    },
  },
};

export default example;
