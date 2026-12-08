/**
 * Guide example 10 — Background, border and radius
 *
 * One page that walks through the box decoration props, in the same order as docs/en/10-background-border-radius.md:
 *  1. bg: solid color            2. bg: color/alpha          3. bg: gradients
 *  4. border                     5. borderTop / Right / Bottom / Left
 *  6. radius                     7. overflow="hidden"
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 10 — Background, border and radius',
  heading: '10 · Background, border and radius',
  intro: 'bg·border·radius·overflow는 Col·Row·Grid·ZBox가 공유하는 꾸밈 속성입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. bg — 단색: 색 토큰("primary"), 16진수("#0F172A"), 테마 토큰("surface")',
  cap2: '2. bg="색/알파" — 같은 색을 10 · 30 · 60% 불투명도로',
  cap3: '3. bg 그라디언트 — linear-gradient(각도 또는 방향, 색 정지점…), radial-gradient(색, 색)',
  cap4: '4. border="두께 스타일 색" — solid(기본) · dashed · dotted, 두께는 px',
  cap5: '5. borderLeft / borderBottom / borderTop — 한 변만 그리기',
  cap6: '6. radius — 숫자 하나, [대각선 쌍], [tl, tr, br, bl]. 너무 크면 상자에 맞게 줄어든다',
  cap7: '7. overflow="hidden" — 자식을 둥근 모서리 모양으로 잘라낸다 (왼쪽: hidden, 오른쪽: 기본 visible)',
  white: '흰 글자',
  dark: '#0F172A',
  surface: 'surface',
  alpha: (a: number) => `primary/${a}`,
  grad1: '135deg',
  grad2: 'to right',
  grad3: 'radial',
  b1: '1 solid border',
  b2: '2 dashed primary',
  b3: '1 dotted danger',
  b4: '0.5 solid muted',
  callout: 'borderLeft="4 solid primary" — 인용·강조 상자',
  underline: 'borderBottom="1 solid border" — 목록 행 아래 밑줄',
  topBottom: 'borderTop·borderBottom="1 solid primary" — 위아래만',
  r8: 'radius={8}',
  rPair: 'radius={[16, 4]}',
  rFour: 'radius={[20, 0, 20, 0]}',
  rPill: 'radius={999}',
  clipped: 'hidden',
  visible: 'visible',
  exampleTitle: '10 · Background, border and radius',
  exampleDescription: 'bg 단색·색/알파·그라디언트, border와 borderTop/Right/Bottom/Left, radius 숫자·배열, overflow="hidden"',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 10 — Background, border and radius',
  heading: '10 · Background, border and radius',
  intro: 'bg, border, radius and overflow are the decoration props shared by Col, Row, Grid and ZBox. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. bg — solid: a color token ("primary"), hex ("#0F172A"), a theme token ("surface")',
  cap2: '2. bg="color/alpha" — the same color at 10, 30 and 60% opacity',
  cap3: '3. bg gradients — linear-gradient(angle or direction, color stops…), radial-gradient(color, color)',
  cap4: '4. border="width style color" — solid (default), dashed, dotted; width in px',
  cap5: '5. borderLeft / borderBottom / borderTop — one side only',
  cap6: '6. radius — one number, [diagonal pair], or [tl, tr, br, bl]. Too large is clamped to the box',
  cap7: '7. overflow="hidden" — children are clipped to the rounded shape (left: hidden, right: default visible)',
  white: 'white text',
  dark: '#0F172A',
  surface: 'surface',
  alpha: (a: number) => `primary/${a}`,
  grad1: '135deg',
  grad2: 'to right',
  grad3: 'radial',
  b1: '1 solid border',
  b2: '2 dashed primary',
  b3: '1 dotted danger',
  b4: '0.5 solid muted',
  callout: 'borderLeft="4 solid primary" — a callout box',
  underline: 'borderBottom="1 solid border" — an underlined list row',
  topBottom: 'borderTop and borderBottom="1 solid primary" — top and bottom only',
  r8: 'radius={8}',
  rPair: 'radius={[16, 4]}',
  rFour: 'radius={[20, 0, 20, 0]}',
  rPill: 'radius={999}',
  clipped: 'hidden',
  visible: 'visible',
  exampleTitle: '10 · Background, border and radius',
  exampleDescription: 'Solid, color/alpha and gradient bg; border and borderTop/Right/Bottom/Left; radius as a number or array; overflow="hidden"',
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

/** A 44px-tall swatch with a centered label. Decoration props are passed through. */
function Swatch({ label, color = 'text', ...box }: { label: string; color?: string; bg?: string; border?: string; borderTop?: string; borderRight?: string; borderBottom?: string; borderLeft?: string; radius?: number | [number, number] | [number, number, number, number]; overflow?: 'visible' | 'hidden' }) {
  return (
    <Row {...box} flex={1} h={44} justify="center" align="center" px={8}>
      <Text size={10} color={color}>{label}</Text>
    </Row>
  );
}

function buildChromeGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Row gap={8}>
              <Swatch label={s.white} bg="primary" color="inverse" radius={4} />
              <Swatch label={s.dark} bg="#0F172A" color="inverse" radius={4} />
              <Swatch label={s.surface} bg="surface" radius={4} />
            </Row>
          </Card>
          <Card caption={s.cap2}>
            <Row gap={8}>
              <Swatch label={s.alpha(10)} bg="primary/10" radius={4} />
              <Swatch label={s.alpha(30)} bg="primary/30" radius={4} />
              <Swatch label={s.alpha(60)} bg="primary/60" color="inverse" radius={4} />
            </Row>
          </Card>
          <Card caption={s.cap3}>
            <Row gap={8}>
              <Swatch label={s.grad1} bg="linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)" color="inverse" radius={6} />
              <Swatch label={s.grad2} bg="linear-gradient(to right, primary, good)" color="inverse" radius={6} />
              <Swatch label={s.grad3} bg="radial-gradient(#FFFFFF, primary/40)" radius={6} />
            </Row>
          </Card>
          <Card caption={s.cap4}>
            <Row gap={8}>
              <Swatch label={s.b1} border="1 solid border" radius={4} />
              <Swatch label={s.b2} border="2 dashed primary" radius={4} />
            </Row>
            <Row gap={8}>
              <Swatch label={s.b3} border="1 dotted danger" radius={4} />
              <Swatch label={s.b4} border="0.5 solid muted" radius={4} />
            </Row>
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Col gap={8}>
            <Col borderLeft="4 solid primary" bg="primary/8" pl={12} py={8} pr={8}>
              <Text size={11}>{s.callout}</Text>
            </Col>
            <Col borderBottom="1 solid border" pb={6}>
              <Text size={11}>{s.underline}</Text>
            </Col>
            <Col borderTop="1 solid primary" borderBottom="1 solid primary" py={6}>
              <Text size={11}>{s.topBottom}</Text>
            </Col>
          </Col>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap6}>
            <Row gap={8}>
              <Swatch label={s.r8} bg="primary/15" radius={8} />
              <Swatch label={s.rPair} bg="primary/15" radius={[16, 4]} />
            </Row>
            <Row gap={8}>
              <Swatch label={s.rFour} bg="primary/15" radius={[20, 0, 20, 0]} />
              <Swatch label={s.rPill} bg="primary/15" radius={999} />
            </Row>
          </Card>
          <Card caption={s.cap7}>
            <Row gap={8}>
              <Col flex={1} radius={16} border="1 solid primary" overflow="hidden" gap={0}>
                <Row bg="primary" h={28} justify="center" align="center">
                  <Text size={10} color="inverse">{s.clipped}</Text>
                </Row>
                <Row h={32} justify="center" align="center">
                  <Text size={10} color="muted">radius=16</Text>
                </Row>
              </Col>
              <Col flex={1} radius={16} border="1 solid primary" gap={0}>
                <Row bg="primary" h={28} justify="center" align="center">
                  <Text size={10} color="inverse">{s.visible}</Text>
                </Row>
                <Row h={32} justify="center" align="center">
                  <Text size={10} color="muted">radius=16</Text>
                </Row>
              </Col>
            </Row>
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-10-background-border-radius',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildChromeGuide(lang),
};

export default example;
