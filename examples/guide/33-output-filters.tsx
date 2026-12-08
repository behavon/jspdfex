/**
 * Guide example 33 — Output filters
 *
 * One page that shows the three ways a node can be left out of the output, in the same order as
 * docs/en/33-output-filters.md:
 *  1. hidden (collapse)            — the node is removed and its siblings move up
 *  2. hidden="placeholder"         — the node keeps its space but paints nothing
 *  3. tag + config.excludeTags     — nodes tagged "internal" are removed by the render config
 * Page ranges (`pages`) need a multi-page document and are described in the manual page only.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 33 — Output filters',
  heading: '33 · Output filters',
  intro: '같은 트리에서 일부 노드를 빼고 출력하는 세 가지 방법입니다. 각 카드의 위 줄은 원본, 아래 줄은 필터가 적용된 결과입니다.',
  cap1: '1. hidden — 가운데 상자가 제거되고 오른쪽 상자가 당겨진다',
  cap2: '2. hidden="placeholder" — 가운데 상자는 자리를 지키고 그려지지만 않는다',
  cap3: '3. tag="internal" + config.excludeTags: ["internal"] — 태그가 붙은 상자가 설정으로 제거된다',
  original: '원본',
  filtered: '결과',
  box: ['A', 'B', 'C'],
  internalNote: '내부 메모',
  exampleTitle: '33 · Output filters',
  exampleDescription: 'hidden·hidden="placeholder"·tag와 excludeTags의 결과 비교',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 33 — Output filters',
  heading: '33 · Output filters',
  intro: 'Three ways to leave nodes out of the output of the same tree. In each card the top row is the original and the bottom row is the filtered result.',
  cap1: '1. hidden — the middle box is removed and the right box moves up',
  cap2: '2. hidden="placeholder" — the middle box keeps its space but is not painted',
  cap3: '3. tag="internal" + config.excludeTags: ["internal"] — the tagged box is removed by the render config',
  original: 'Original',
  filtered: 'Result',
  box: ['A', 'B', 'C'],
  internalNote: 'Internal note',
  exampleTitle: '33 · Output filters',
  exampleDescription: 'hidden, hidden="placeholder", and tag with excludeTags, each next to the unfiltered original',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;
const BOX = { w: 140, h: 40, p: 8, radius: 4, justify: 'center', align: 'center' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function Box({ text, bg }: { text: string; bg: string }) {
  return (
    <Col {...BOX} bg={bg}>
      <Text size={11} bold>{text}</Text>
    </Col>
  );
}

function Labeled({ label, children }: { label: string; children?: PdfChild }) {
  return (
    <Row gap={12} align="center">
      <Text size={9} color="muted" w={44}>{label}</Text>
      {children}
    </Row>
  );
}

function buildFiltersGuide(lang: Lang) {
  const s = STR[lang];
  const [a, b, c] = s.box;
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Labeled label={s.original}>
            <Row gap={12}>
              <Box text={a!} bg="primary/10" />
              <Box text={b!} bg="caution/15" />
              <Box text={c!} bg="primary/10" />
            </Row>
          </Labeled>
          <Labeled label={s.filtered}>
            <Row gap={12}>
              <Box text={a!} bg="primary/10" />
              {/* Removed before measuring: C moves into B's place. */}
              <Col {...BOX} bg="caution/15" hidden>
                <Text size={11} bold>{b}</Text>
              </Col>
              <Box text={c!} bg="primary/10" />
            </Row>
          </Labeled>
        </Card>

        <Card caption={s.cap2}>
          <Labeled label={s.original}>
            <Row gap={12}>
              <Box text={a!} bg="primary/10" />
              <Box text={b!} bg="caution/15" />
              <Box text={c!} bg="primary/10" />
            </Row>
          </Labeled>
          <Labeled label={s.filtered}>
            <Row gap={12}>
              <Box text={a!} bg="primary/10" />
              {/* Measured as usual, painted as nothing: C stays where it was. */}
              <Col {...BOX} bg="caution/15" hidden="placeholder">
                <Text size={11} bold>{b}</Text>
              </Col>
              <Box text={c!} bg="primary/10" />
            </Row>
          </Labeled>
        </Card>

        <Card caption={s.cap3}>
          <Labeled label={s.original}>
            <Row gap={12}>
              <Box text={a!} bg="primary/10" />
              <Box text={s.internalNote} bg="danger/10" />
              <Box text={c!} bg="primary/10" />
            </Row>
          </Labeled>
          <Labeled label={s.filtered}>
            <Row gap={12}>
              <Box text={a!} bg="primary/10" />
              {/* config.excludeTags: ['internal'] removes this one; the default hideMode is 'collapse'. */}
              <Col {...BOX} bg="danger/10" tag="internal">
                <Text size={11} bold>{s.internalNote}</Text>
              </Col>
              <Box text={c!} bg="primary/10" />
            </Row>
          </Labeled>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-33-output-filters',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildFiltersGuide(lang),
  // Card 3 depends on this: nodes tagged "internal" are left out.
  config: { excludeTags: ['internal'] },
};

export default example;
