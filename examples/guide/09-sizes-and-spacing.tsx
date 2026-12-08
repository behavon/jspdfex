/**
 * Guide example 09 — Sizes and spacing
 *
 * One page that shows how virtual px, w/h and the padding shorthands behave, in the same order as
 * docs/en/09-sizes-and-spacing.md:
 *  1. virtual px ruler (designWidth 1200 = page width)   2. w / h, stretch and shrink-to-fit
 *  3. p / px / py                                         4. pt / pr / pb / pl override px / py / p
 *  5. minH                                                6. gap instead of margins
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 09 — Sizes and spacing',
  heading: '09 · Sizes and spacing',
  intro: '모든 숫자는 가상 px입니다. 페이지 너비가 designWidth(기본 1200)이고, 용지에 맞춰 전체가 비율대로 줄어듭니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. 가상 px — 이 페이지 너비가 1200px, 안쪽 여백 48을 뺀 1104px가 이 카드의 너비',
  ruler: (px: number) => `${px}px`,
  rulerNote: '같은 트리를 Letter 용지에 그려도 px 값은 그대로이고 비율만 달라집니다.',
  cap2: '2. w / h — w={200} h={60}은 고정, w 없는 Col은 부모 너비로 늘어나고, Row 안의 Col은 내용 너비로 줄어든다',
  fixed: 'w=200 h=60',
  stretch: 'w 없음 → 부모 너비(Col 안)',
  shrink: 'Row 안, w 없음 → 내용 너비',
  cap3: '3. p / px / py — p={16}은 네 변, px={24}는 좌우, py={6}은 상하',
  p16: 'p={16}',
  px24py6: 'px={24} py={6}',
  cap4: '4. 우선순위 — p={20} pt={4} pr={48}: 구체적인 pt·pr이 p를 덮어쓴다 (위 4, 오른쪽 48, 아래 20, 왼쪽 20)',
  prio: 'p={20} pt={4} pr={48}',
  cap5: '5. minH={72} — 내용이 짧아도 최소 높이를 지킨다 (왼쪽), 없으면 내용 높이 (오른쪽)',
  minH: 'minH={72}',
  noMinH: 'minH 없음',
  cap6: '6. 여백(margin) 속성은 없다 — 간격은 부모의 gap으로, 바깥 여백은 감싸는 Col의 p로 준다',
  gapNote: 'gap={12}',
  padNote: 'Col p={12}로 감싼 상자',
  exampleTitle: '09 · Sizes and spacing',
  exampleDescription: '가상 px와 designWidth, w/h, 늘어남·줄어듦, p/px/py/pt/pr/pb/pl 우선순위, minH, margin 대신 gap',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 09 — Sizes and spacing',
  heading: '09 · Sizes and spacing',
  intro: 'Every number is a virtual px. The page is designWidth (default 1200) wide and the whole tree is scaled to the paper. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. Virtual px — this page is 1200px wide; minus the 48px padding, this card is 1104px wide',
  ruler: (px: number) => `${px}px`,
  rulerNote: 'Render the same tree on Letter paper and the px values stay the same; only the scale changes.',
  cap2: '2. w / h — w={200} h={60} is fixed; a Col without w stretches to its parent; a Col inside a Row shrinks to its content',
  fixed: 'w=200 h=60',
  stretch: 'no w → parent width (inside a Col)',
  shrink: 'inside a Row, no w → content width',
  cap3: '3. p / px / py — p={16} pads all four sides, px={24} left and right, py={6} top and bottom',
  p16: 'p={16}',
  px24py6: 'px={24} py={6}',
  cap4: '4. Priority — p={20} pt={4} pr={48}: the specific pt and pr override p (top 4, right 48, bottom 20, left 20)',
  prio: 'p={20} pt={4} pr={48}',
  cap5: '5. minH={72} — keeps a minimum height even with short content (left); without it, content height (right)',
  minH: 'minH={72}',
  noMinH: 'no minH',
  cap6: '6. There is no margin prop — space between boxes comes from the parent gap, outer space from a wrapping Col with p',
  gapNote: 'gap={12}',
  padNote: 'box wrapped in Col p={12}',
  exampleTitle: '09 · Sizes and spacing',
  exampleDescription: 'Virtual px and designWidth, w/h, stretch and shrink-to-fit, p/px/py/pt/pr/pb/pl priority, minH, gap instead of margins',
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

/** A tinted box; the label sits in its top-left corner so padding is visible. */
function Box({ label, bg = 'primary/15', children }: { label: string; bg?: string; children?: PdfChild }) {
  return (
    <Col bg={bg} radius={4} p={6} gap={4}>
      <Text size={10} color="primary">{label}</Text>
      {children}
    </Col>
  );
}

/** Outer box with padding props spread in; the inner white box shows where the padding ends. */
function Padded({ label, ...pad }: { label: string; p?: number; px?: number; py?: number; pt?: number; pr?: number; pb?: number; pl?: number }) {
  return (
    <Col {...pad} bg="primary/15" radius={4}>
      <Col bg="#FFFFFF" radius={3} px={6} py={4}>
        <Text size={10} color="primary">{label}</Text>
      </Col>
    </Col>
  );
}

function buildSizesGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Col gap={6}>
            <Row gap={0}>
              {[100, 200, 300, 400].map((px, i) => (
                <Row w={px} h={22} bg={i % 2 === 0 ? 'primary/25' : 'primary/10'} justify="center" align="center">
                  <Text size={9} color="primary">{s.ruler(px)}</Text>
                </Row>
              ))}
            </Row>
            <Text size={10} color="muted">{s.rulerNote}</Text>
          </Col>
        </Card>

        <Card caption={s.cap2}>
          <Col gap={8}>
            <Row w={200} h={60} bg="primary/15" radius={4} align="center" justify="center">
              <Text size={10} color="primary">{s.fixed}</Text>
            </Row>
            <Box label={s.stretch} />
            <Row bg="surface" radius={4} p={6}>
              <Box label={s.shrink} bg="good/15" />
            </Row>
          </Col>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap3}>
            <Padded label={s.p16} p={16} />
            <Padded label={s.px24py6} px={24} py={6} />
          </Card>
          <Card caption={s.cap4}>
            <Padded label={s.prio} p={20} pt={4} pr={48} />
          </Card>
        </Grid>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap5}>
            <Row gap={8}>
              <Col flex={1} minH={72} bg="primary/15" radius={4} p={6}>
                <Text size={10} color="primary">{s.minH}</Text>
              </Col>
              <Col flex={1} bg="primary/15" radius={4} p={6}>
                <Text size={10} color="primary">{s.noMinH}</Text>
              </Col>
            </Row>
          </Card>
          <Card caption={s.cap6}>
            <Col gap={12} bg="surface" radius={4} p={6}>
              <Box label={s.gapNote} />
              <Box label={s.gapNote} />
              <Col p={12} bg="caution/15" radius={4}>
                <Box label={s.padNote} bg="#FFFFFF" />
              </Col>
            </Col>
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-09-sizes-and-spacing',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildSizesGuide(lang),
};

export default example;
