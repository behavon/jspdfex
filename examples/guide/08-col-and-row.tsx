/**
 * Guide example 08 — Col and Row
 *
 * One page that walks through the layout props of <Col> and <Row>, in the same order as docs/en/08-col-and-row.md:
 *  1. Col gap                 2. Row: w, flex             3. justify
 *  4. align (+ baseline)      5. wrap / rowGap            6. reverse
 *  7. divider
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 08 — Col and Row',
  heading: '08 · Col and Row',
  intro: 'Col은 자식을 위에서 아래로, Row는 왼쪽에서 오른쪽으로 쌓습니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. <Col gap={8}> — 자식이 세로로 쌓이고, 너비는 부모에 맞춰 늘어난다',
  cap2: '2. <Row gap={8}> 안의 w={120} · flex={1} · flex={3} — 고정 너비 뒤 남는 공간을 1:3으로',
  cap3: '3. justify="start" | "center" | "end" | "between" — 남는 주축 공간을 어디에 둘지',
  cap4: '4. align="start" | "center" | "end" | "stretch"(기본) — 교차축 정렬. 마지막 줄은 align="baseline"',
  cap5: '5. <Row wrap gap={6} rowGap={6}> — 넘치면 다음 줄로',
  cap6: '6. reverse — 주축을 뒤집는다 (Row: 오른쪽에서 왼쪽으로)',
  cap7: '7. divider="1 solid border" — 자식 사이 gap 가운데에 선을 그린다 (Row는 세로선, Col은 가로선)',
  fixed: 'w=120',
  flex1: 'flex=1',
  flex3: 'flex=3',
  baselineBig: '큰 글자',
  baselineSmall: '작은 글자가 같은 기준선에',
  tags: ['레이아웃', 'Col', 'Row', 'gap', 'flex', 'justify', 'align', 'wrap', 'reverse', 'divider', '가상 px', 'behavon-jspdfex'],
  divA: '첫째',
  divB: '둘째',
  divC: '셋째',
  exampleTitle: '08 · Col and Row',
  exampleDescription: 'Col/Row의 gap·w·flex·justify·align(baseline)·wrap·rowGap·reverse·divider',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 08 — Col and Row',
  heading: '08 · Col and Row',
  intro: 'Col stacks children top to bottom, Row left to right. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. <Col gap={8}> — children stack vertically and stretch to the parent width',
  cap2: '2. w={120} · flex={1} · flex={3} inside <Row gap={8}> — fixed first, free space split 1:3',
  cap3: '3. justify="start" | "center" | "end" | "between" — where the free main-axis space goes',
  cap4: '4. align="start" | "center" | "end" | "stretch" (default) — cross-axis placement. Last line: align="baseline"',
  cap5: '5. <Row wrap gap={6} rowGap={6}> — children that do not fit move to the next line',
  cap6: '6. reverse — mirror the main axis (Row: right to left)',
  cap7: '7. divider="1 solid border" — a line in the middle of each gap (vertical in a Row, horizontal in a Col)',
  fixed: 'w=120',
  flex1: 'flex=1',
  flex3: 'flex=3',
  baselineBig: 'Big',
  baselineSmall: 'small text on the same baseline',
  tags: ['layout', 'Col', 'Row', 'gap', 'flex', 'justify', 'align', 'wrap', 'reverse', 'divider', 'virtual px', 'behavon-jspdfex'],
  divA: 'First',
  divB: 'Second',
  divC: 'Third',
  exampleTitle: '08 · Col and Row',
  exampleDescription: 'gap, w, flex, justify, align (baseline), wrap, rowGap, reverse, and divider on Col and Row',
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

/** A small tinted block with a label in the middle. Width/height/flex are passed through. */
function Block({ label, w, h, flex, bg = 'primary/15' }: { label: string; w?: number; h?: number; flex?: number; bg?: string }) {
  return (
    <Row w={w} h={h} flex={flex} bg={bg} radius={4} justify="center" align="center" px={6} py={4}>
      <Text size={10} color="primary">{label}</Text>
    </Row>
  );
}

function JustifyRow({ justify }: { justify: 'start' | 'center' | 'end' | 'between' }) {
  return (
    <Row gap={8} justify={justify} bg="surface" radius={4} p={4}>
      <Block label="A" w={60} />
      <Block label="B" w={60} />
      <Block label={justify} w={80} />
    </Row>
  );
}

function AlignRow({ align }: { align: 'start' | 'center' | 'end' | 'stretch' }) {
  return (
    <Row gap={8} h={56} align={align} bg="surface" radius={4} p={4}>
      <Block label="h=24" w={60} h={24} />
      <Block label="h=40" w={60} h={40} />
      <Block label={align} w={80} />
    </Row>
  );
}

function buildColRowGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Col gap={8}>
              <Block label="1" />
              <Block label="2" />
              <Block label="3" />
            </Col>
          </Card>
          <Card caption={s.cap2}>
            <Row gap={8}>
              <Block label={s.fixed} w={120} />
              <Block label={s.flex1} flex={1} />
              <Block label={s.flex3} flex={3} bg="good/15" />
            </Row>
          </Card>
        </Grid>

        <Card caption={s.cap3}>
          <Col gap={6}>
            <JustifyRow justify="start" />
            <JustifyRow justify="center" />
            <JustifyRow justify="end" />
            <JustifyRow justify="between" />
          </Col>
        </Card>

        <Card caption={s.cap4}>
          <Grid cols="repeat(2, 1fr)" gap={8}>
            <AlignRow align="start" />
            <AlignRow align="center" />
            <AlignRow align="end" />
            <AlignRow align="stretch" />
          </Grid>
          <Row gap={8} align="baseline" bg="surface" radius={4} p={6}>
            <Text size={26} bold>{s.baselineBig}</Text>
            <Text size={12} color="muted">{s.baselineSmall}</Text>
            <Text size={9} color="muted">9px</Text>
          </Row>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap5}>
            <Row wrap gap={6} rowGap={6} bg="surface" radius={4} p={6}>
              {s.tags.map((t) => (
                <Row bg="#FFFFFF" border="1 solid border" radius={10} px={8} py={3}>
                  <Text size={10}>{t}</Text>
                </Row>
              ))}
            </Row>
          </Card>
          <Card caption={s.cap6}>
            <Row gap={8} bg="surface" radius={4} p={4}>
              <Block label="1" w={60} />
              <Block label="2" w={60} />
              <Block label="3" w={60} />
            </Row>
            <Row gap={8} reverse bg="surface" radius={4} p={4}>
              <Block label="1" w={60} bg="caution/20" />
              <Block label="2" w={60} bg="caution/20" />
              <Block label="3" w={60} bg="caution/20" />
            </Row>
          </Card>
        </Grid>

        <Card caption={s.cap7}>
          <Row gap={16} divider="1 solid border">
            <Text flex={1} size={11}>{s.divA}</Text>
            <Text flex={1} size={11}>{s.divB}</Text>
            <Text flex={1} size={11}>{s.divC}</Text>
          </Row>
          <Col gap={8} divider="1 dashed border" w={240}>
            <Text size={11}>{s.divA}</Text>
            <Text size={11}>{s.divB}</Text>
            <Text size={11}>{s.divC}</Text>
          </Col>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-08-col-and-row',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildColRowGuide(lang),
};

export default example;
