/**
 * Guide example 12 — ZBox and Anchor
 *
 * One page that walks through <ZBox> and <Anchor>, in the same order as docs/en/12-zbox-and-anchor.md:
 *  1. ZBox stacks children (first = bottom)   2. Anchor align: the nine points
 *  3. offsetX / offsetY                        4. a stamp over normal content
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, ZBox, Anchor, Text, Document, Page, type AnchorAlign, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 12 — ZBox and Anchor',
  heading: '12 · ZBox and Anchor',
  intro: 'ZBox는 자식을 같은 자리에 겹쳐 그리고, Anchor는 그 안의 아홉 지점 중 하나에 자식을 고정합니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. ZBox — 첫 자식이 맨 아래, 뒤의 자식이 그 위에 겹친다',
  cap2: '2. Anchor align — 아홉 지점 (top-left … bottom-right, center)',
  cap3: '3. offsetX={-12} offsetY={12} — 정렬한 뒤 안쪽으로 밀어 넣기',
  cap4: '4. 일반 내용 위에 도장 — Row는 그대로, Anchor만 겹친다',
  layer1: '1층: 배경 Col (bg="primary", h={80})',
  layer2: '2층: 그 위에 놓인 글자',
  badgeNew: 'NEW',
  badgeDraft: 'DRAFT',
  supplier: '공급자: ACME Cloud Inc.',
  invoice: '청구서 2026-11 · 합계 ₩4,250,000',
  paid: '입금\n완료',
  exampleTitle: '12 · ZBox and Anchor',
  exampleDescription: 'ZBox 겹치기, Anchor의 align 아홉 지점, offsetX/offsetY, 내용 위의 도장',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 12 — ZBox and Anchor',
  heading: '12 · ZBox and Anchor',
  intro: 'ZBox draws its children on top of each other; Anchor pins a child to one of nine points inside it. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. ZBox — the first child is at the bottom, later children are painted on top',
  cap2: '2. Anchor align — the nine points (top-left … bottom-right, center)',
  cap3: '3. offsetX={-12} offsetY={12} — nudge inward after alignment',
  cap4: '4. A stamp over normal content — the Row is untouched, only the Anchor overlaps',
  layer1: 'Layer 1: background Col (bg="primary", h={80})',
  layer2: 'Layer 2: text placed on top',
  badgeNew: 'NEW',
  badgeDraft: 'DRAFT',
  supplier: 'Supplier: ACME Cloud Inc.',
  invoice: 'Invoice 2026-11 · Total $3,200.00',
  paid: 'PAID',
  exampleTitle: '12 · ZBox and Anchor',
  exampleDescription: 'ZBox stacking, the nine Anchor align points, offsetX/offsetY, a stamp over content',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const POINTS: AnchorAlign[] = [
  'top-left', 'top-center', 'top-right',
  'center-left', 'center', 'center-right',
  'bottom-left', 'bottom-center', 'bottom-right',
];

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

/** Small filled label used as the anchored child. */
function Badge({ text, color = 'primary' }: { text: string; color?: string }) {
  return (
    <Col px={6} py={3} bg={color} radius={4}>
      <Text size={8} bold color="#FFFFFF">{text}</Text>
    </Col>
  );
}

function buildZBoxGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <ZBox radius={8} overflow="hidden">
            <Col h={80} bg="primary" />
            <Col p={14} gap={4}>
              <Text size={10} color="#FFFFFF">{s.layer1}</Text>
              <Text size={14} bold color="#FFFFFF">{s.layer2}</Text>
            </Col>
          </ZBox>
        </Card>

        <Card caption={s.cap2}>
          <ZBox h={150} bg="surface" radius={8} border="1 solid border">
            {POINTS.map((p) => (
              <Anchor align={p}>
                <Badge text={p} />
              </Anchor>
            ))}
          </ZBox>
        </Card>

        <Card caption={s.cap3}>
          <ZBox h={80} p={14} bg="primary/10" radius={8}>
            <Text size={14} bold>{s.badgeDraft}</Text>
            <Anchor align="top-right" offsetX={-12} offsetY={12}>
              <Badge text={s.badgeNew} color="danger" />
            </Anchor>
            <Anchor align="bottom-right" offsetX={-12} offsetY={-12}>
              <Badge text="offsetX={-12} offsetY={-12}" />
            </Anchor>
          </ZBox>
        </Card>

        <Card caption={s.cap4}>
          <ZBox p={16} border="1 solid border" radius={8}>
            <Row justify="between" align="center">
              <Col gap={4}>
                <Text size={14} bold>{s.supplier}</Text>
                <Text size={11} color="muted">{s.invoice}</Text>
              </Col>
            </Row>
            <Anchor align="center-right" offsetX={-24}>
              <Row w={64} h={64} radius={32} border="2 solid danger" justify="center">
                <Text size={10} bold color="danger" align="center" valign="middle">{s.paid}</Text>
              </Row>
            </Anchor>
          </ZBox>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-12-zbox-and-anchor',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildZBoxGuide(lang),
};

export default example;
