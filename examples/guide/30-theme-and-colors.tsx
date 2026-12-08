/**
 * Guide example 30 — Theme and colors
 *
 * One page rendered with `config.theme` set to a theme built by createTheme on top of reportTheme,
 * in the same order as docs/en/30-theme-and-colors.md:
 *  1. Text without size / color follows the theme (body size, line height, text token)
 *  2. the color tokens, used as bg
 *  3. the `color/alpha` form
 *  4. tokens in border, bg, text and chart colors on one card
 *  5. the three presets, with their values read from the preset objects
 * The playground's Theme selector replaces config.theme; `npm run examples:render` uses it as written.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Table, Sparkline, Document, Page, createTheme, cleanTheme, reportTheme, compactTheme, type PdfChild, type PdfTheme } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 30 — Theme and colors',
  heading: '30 · Theme and colors',
  intro: 'config.theme 하나로 글자 크기·행간·색 토큰의 기본값이 바뀝니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. size·color 없는 Text — 테마의 body 크기·lineHeight·text 색을 따른다',
  cap2: '2. 색 토큰 — bg="primary" 처럼 이름으로 쓴다',
  cap3: '3. 색/알파 — primary/10 … primary (0~100 백분율)',
  cap4: '4. 한 카드 안의 토큰 — border="1 solid border" bg="surface" color="primary" stroke="primary"',
  cap5: '5. 프리셋 셋 — cleanTheme · reportTheme · compactTheme 객체에서 읽은 값',
  body: '이 문단은 size·lineHeight·color를 모두 생략했습니다. 지금 적용된 테마는 reportTheme 위에 primary 색과 body 크기만 바꾼 것이어서, 본문은 13px, 행간은 1.45배, 글자색은 #1F2937입니다.',
  bodyNote: 'size={10} color="muted" — 직접 준 값은 테마보다 우선합니다.',
  kpiLabel: 'p95 지연 시간, 최근 12주',
  kpiValue: '142 ms',
  badgeGood: '정상',
  badgeCaution: '주의',
  badgeDanger: '위험',
  col: { name: '프리셋', body: 'body', small: 'small', heading: 'heading', lineHeight: 'lineHeight', primary: 'primary', border: 'border' },
  exampleTitle: '30 · Theme and colors',
  exampleDescription: 'config.theme에 createTheme 결과 적용, 색 토큰, 색/알파 표기, 프리셋 세 가지의 값',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 30 — Theme and colors',
  heading: '30 · Theme and colors',
  intro: 'One config.theme changes the default text size, line height and color tokens. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. Text without size or color — follows the theme: body size, lineHeight, the text token',
  cap2: '2. Color tokens — used by name, as in bg="primary"',
  cap3: '3. color/alpha — primary/10 … primary (a percentage 0–100)',
  cap4: '4. Tokens on one card — border="1 solid border" bg="surface" color="primary" stroke="primary"',
  cap5: '5. The three presets — values read from the cleanTheme · reportTheme · compactTheme objects',
  body: 'This paragraph sets no size, lineHeight or color. The theme in use is reportTheme with only the primary color and the body size changed, so the text is 13 px, the line height 1.45 and the color #1F2937.',
  bodyNote: 'size={10} color="muted" — a value you set wins over the theme.',
  kpiLabel: 'p95 latency, last 12 weeks',
  kpiValue: '142 ms',
  badgeGood: 'OK',
  badgeCaution: 'Watch',
  badgeDanger: 'Alert',
  col: { name: 'Preset', body: 'body', small: 'small', heading: 'heading', lineHeight: 'lineHeight', primary: 'primary', border: 'border' },
  exampleTitle: '30 · Theme and colors',
  exampleDescription: 'config.theme with a createTheme result, the color tokens, the color/alpha form, and the values of the three presets',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

/** The theme this example renders with: reportTheme, with a purple primary and a 13 px body. */
const GUIDE_THEME: PdfTheme = createTheme({ name: 'guide', colors: { primary: '#7C3AED' }, font: { body: 13 } }, reportTheme);

const TOKENS = ['primary', 'good', 'caution', 'danger', 'muted', 'text', 'surface', 'border', 'inverse'];
const ALPHAS = ['primary/10', 'primary/25', 'primary/50', 'primary/75', 'primary'];
const TREND = [120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164];
const PRESETS = [cleanTheme, reportTheme, compactTheme].map((th) => ({
  name: th.name,
  body: th.font.body,
  small: th.font.small,
  heading: th.font.heading,
  lineHeight: th.font.lineHeight,
  primary: th.colors.primary ?? '',
  border: th.colors.border ?? '',
}));

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <Col flex={1} gap={4}>
      <Col h={28} bg={color} radius={6} border="1 solid border" />
      <Text size={9} color="muted">{label}</Text>
    </Col>
  );
}

function Badge({ color, text }: { color: string; text: string }) {
  return (
    <Col px={8} py={3} bg={`${color}/12`} radius={6}>
      <Text size={10} bold color={color}>{text}</Text>
    </Col>
  );
}

function buildThemeGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Text>{s.body}</Text>
          <Text size={10} color="muted">{s.bodyNote}</Text>
        </Card>

        <Card caption={s.cap2}>
          <Row gap={8}>
            {TOKENS.map((tk) => <Swatch color={tk} label={tk} />)}
          </Row>
        </Card>

        <Card caption={s.cap3}>
          <Row gap={8}>
            {ALPHAS.map((c) => <Swatch color={c} label={c} />)}
          </Row>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap4}>
            <Col p={14} gap={8} bg="surface" border="1 solid border" radius={10}>
              <Text size={11} color="muted">{s.kpiLabel}</Text>
              <Text size={26} bold color="primary">{s.kpiValue}</Text>
              <Sparkline data={TREND} h={34} stroke="primary" fill="primary/10" />
              <Row gap={8}>
                <Badge color="good" text={s.badgeGood} />
                <Badge color="caution" text={s.badgeCaution} />
                <Badge color="danger" text={s.badgeDanger} />
              </Row>
            </Col>
          </Card>
          <Card caption={s.cap5}>
            <Table
              data={PRESETS}
              zebra={false}
              columns={[
                { header: s.col.name, field: 'name', w: 'auto', bold: true },
                { header: s.col.body, field: 'body', align: 'right', w: '1fr' },
                { header: s.col.small, field: 'small', align: 'right', w: '1fr' },
                { header: s.col.heading, field: 'heading', align: 'right', w: '1fr' },
                { header: s.col.lineHeight, field: 'lineHeight', align: 'right', w: '1fr' },
                { header: s.col.primary, field: 'primary', w: 'auto', color: (v) => String(v) },
              ]}
            />
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-30-theme-and-colors',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildThemeGuide(lang),
  config: { theme: GUIDE_THEME },
};

export default example;
