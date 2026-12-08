/**
 * Guide example 20 — Svg
 *
 * One page that walks through <Svg> in the same order as docs/en/20-svg.md:
 *  1. src + w + h (basic shapes)                      2. mode="vector": transforms and stroke-dasharray
 *  3. <text> with text-anchor and font-weight          4. what changes in vector mode: gradient → first stop, opacity, clipPath
 *  5. the viewBox is stretched to w × h                (mode="raster" and svgAdapter are explained in the manual only)
 * Every card uses mode="vector", so the example also renders in Node, where no canvas exists.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Svg, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 20 — Svg',
  heading: '20 · Svg',
  intro: 'SVG 마크업 문자열을 PDF 벡터로 바꿔 그리는 노드입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. src + w + h — rect·circle·line·polygon·path',
  cap2: '2. mode="vector" — transform(rotate)과 stroke-dasharray로 만든 도넛',
  cap3: '3. <text> — text-anchor와 font-weight, 글자도 벡터로 남는다',
  cap4: '4. 벡터 모드의 근사 — 그라디언트는 첫 stop 색, opacity와 clipPath(사각형 1개)는 유지',
  cap5: '5. viewBox는 w × h에 맞춰 늘어난다 — 왼쪽 200×100(원본 비율), 오른쪽 200×50(눌림)',
  exampleTitle: '20 · Svg',
  exampleDescription: 'src·w·h, mode="vector", 도형·transform·dasharray·text, 그라디언트 근사·opacity·clipPath, viewBox와 w/h 비율',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 20 — Svg',
  heading: '20 · Svg',
  intro: 'A node that converts an SVG markup string into PDF vectors. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. src + w + h — rect, circle, line, polygon, path',
  cap2: '2. mode="vector" — a donut built with transform(rotate) and stroke-dasharray',
  cap3: '3. <text> — text-anchor and font-weight; the text stays vector too',
  cap4: '4. What vector mode approximates — a gradient becomes its first stop color; opacity and a one-rect clipPath are kept',
  cap5: '5. The viewBox is stretched to w × h — left 200×100 (source ratio), right 200×50 (squashed)',
  exampleTitle: '20 · Svg',
  exampleDescription: 'src, w, h, mode="vector", shapes, transform, dasharray, text, gradient approximation, opacity, clipPath, viewBox vs w/h ratio',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// SVG strings are plain template literals: no library needed.
const SHAPES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
  <rect x="8" y="12" width="48" height="76" rx="8" fill="#2E5DCC"/>
  <circle cx="92" cy="50" r="26" fill="none" stroke="#16A34A" stroke-width="6"/>
  <line x1="130" y1="88" x2="190" y2="12" stroke="#DC2626" stroke-width="4"/>
  <polygon points="150,80 170,40 190,80" fill="#F59E0B"/>
  <path d="M 130 20 Q 150 0 170 20 T 190 20" fill="none" stroke="#1E293B" stroke-width="3"/>
</svg>`;

const DONUT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <g transform="rotate(-90 60 60)">
    <circle cx="60" cy="60" r="44" fill="none" stroke="#E2E8F0" stroke-width="16"/>
    <circle cx="60" cy="60" r="44" fill="none" stroke="#2E5DCC" stroke-width="16" stroke-dasharray="180 276"/>
  </g>
  <circle cx="60" cy="60" r="30" fill="#FFFFFF"/>
</svg>`;

const LABELS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80">
  <rect x="0" y="0" width="240" height="80" rx="10" fill="#F1F5F9"/>
  <text x="12" y="30" font-size="12" fill="#64748B">text-anchor="start"</text>
  <text x="120" y="56" font-size="22" font-weight="700" text-anchor="middle" fill="#1E293B">65%</text>
  <text x="228" y="30" font-size="12" text-anchor="end" fill="#64748B">text-anchor="end"</text>
</svg>`;

const APPROX = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80">
  <defs>
    <linearGradient id="g"><stop offset="0" stop-color="#2E5DCC"/><stop offset="1" stop-color="#DC2626"/></linearGradient>
    <clipPath id="c"><rect x="130" y="0" width="60" height="80"/></clipPath>
  </defs>
  <rect x="10" y="10" width="70" height="60" rx="6" fill="url(#g)"/>
  <circle cx="130" cy="40" r="40" fill="#16A34A" clip-path="url(#c)"/>
  <rect x="170" y="10" width="60" height="60" rx="6" fill="#2E5DCC"/>
  <rect x="190" y="30" width="40" height="40" rx="6" fill="#DC2626" opacity="0.5"/>
</svg>`;

const RATIO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50">
  <rect x="2" y="2" width="96" height="46" rx="6" fill="none" stroke="#2E5DCC" stroke-width="2"/>
  <circle cx="50" cy="25" r="18" fill="#2E5DCC"/>
</svg>`;

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildSvgGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Svg src={SHAPES} w={240} h={120} mode="vector" />
          </Card>
          <Card caption={s.cap2}>
            <Row justify="center">
              <Svg src={DONUT} w={120} h={120} mode="vector" />
            </Row>
          </Card>
          <Card caption={s.cap3}>
            <Svg src={LABELS} w={240} h={80} mode="vector" />
          </Card>
          <Card caption={s.cap4}>
            <Svg src={APPROX} w={240} h={80} mode="vector" />
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Row gap={24} align="start">
            <Svg src={RATIO} w={200} h={100} mode="vector" />
            <Svg src={RATIO} w={200} h={50} mode="vector" />
          </Row>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-20-svg',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildSvgGuide(lang),
};

export default example;
