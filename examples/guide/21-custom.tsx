/**
 * Guide example 21 — Custom
 *
 * One page that walks through <Custom>, in the same order as docs/en/21-custom.md:
 *  1. h + paint(doc, rect, ctx): lines converted with ctx.tx       2. w / flex inside a Row
 *  3. text: ctx.coords.fontPt, ctx.applyFont, ctx.measureText        4. ctx.drawLine and ctx.tokens (theme colors)
 * Strings drawn with doc.text are ASCII on purpose: a Custom node chooses its own font, and the standard fonts
 * have Latin glyphs only (see the manual page). Captions are ordinary Text nodes.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Custom, Document, Page, type PdfChild, type PdfRenderContext, type Rect } from 'behavon-jspdfex';
import type { jsPDF } from 'jspdf';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 21 — Custom',
  heading: '21 · Custom',
  intro: 'jsPDF에 직접 그리는 노드입니다. rect는 px, jsPDF에 넘기는 값은 ctx.tx()로 바꿉니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. h={40} + paint — 눈금자: 50px마다 선, 좌표는 전부 ctx.tx()로 변환',
  cap2: '2. w={120} / flex={1} — Row 안에서 너비 정하기 (게이지 두 개)',
  cap3: '3. 글자 — ctx.applyFont + ctx.measureText로 가운데 맞춤, 크기는 ctx.coords.fontPt',
  cap4: '4. ctx.drawLine("1 dashed …") + ctx.tokens.primary — 테마 색과 선 단축 문법',
  exampleTitle: '21 · Custom',
  exampleDescription: 'paint(doc, rect, ctx) 직접 그리기, h·w·flex, ctx.tx·fontPt·applyFont·measureText·drawLine·tokens',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 21 — Custom',
  heading: '21 · Custom',
  intro: 'A node that draws straight onto jsPDF. rect is in px; every value handed to jsPDF goes through ctx.tx(). The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. h={40} + paint — a ruler: a tick every 50 px, every coordinate converted with ctx.tx()',
  cap2: '2. w={120} / flex={1} — sizing inside a Row (two gauges)',
  cap3: '3. Text — centered with ctx.applyFont + ctx.measureText; size via ctx.coords.fontPt',
  cap4: '4. ctx.drawLine("1 dashed …") + ctx.tokens.primary — theme colors and the line shorthand',
  exampleTitle: '21 · Custom',
  exampleDescription: 'paint(doc, rect, ctx) direct drawing, h/w/flex, ctx.tx, fontPt, applyFont, measureText, drawLine, tokens',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

/** 1. A ruler. Every length and coordinate is in px until it passes through ctx.tx(). */
function paintRuler(doc: jsPDF, rect: Rect, ctx: PdfRenderContext): void {
  doc.setDrawColor('#64748B');
  doc.setLineWidth(ctx.tx(0.75));
  doc.line(ctx.tx(rect.x), ctx.tx(rect.y + rect.h), ctx.tx(rect.x + rect.w), ctx.tx(rect.y + rect.h));
  doc.setFontSize(ctx.coords.fontPt(8));
  doc.setTextColor('#64748B');
  for (let x = 0; x <= rect.w; x += 50) {
    const px = rect.x + x;
    const tick = x % 100 === 0 ? rect.h : rect.h / 2;
    doc.line(ctx.tx(px), ctx.tx(rect.y + rect.h - tick), ctx.tx(px), ctx.tx(rect.y + rect.h));
    if (x % 100 === 0 && x < rect.w) doc.text(String(x), ctx.tx(px + 3), ctx.tx(rect.y), { baseline: 'top' });
  }
}

/** 2. A gauge: a track and a filled part. The width comes from rect.w, so w and flex both work. */
function paintGauge(ratio: number, color: string) {
  return (doc: jsPDF, rect: Rect, ctx: PdfRenderContext): void => {
    const r = ctx.tx(rect.h / 2);
    doc.setFillColor('#E2E8F0');
    doc.roundedRect(ctx.tx(rect.x), ctx.tx(rect.y), ctx.tx(rect.w), ctx.tx(rect.h), r, r, 'F');
    doc.setFillColor(color);
    doc.roundedRect(ctx.tx(rect.x), ctx.tx(rect.y), ctx.tx(rect.w * ratio), ctx.tx(rect.h), r, r, 'F');
  };
}

/** 3. Centered text. ctx.applyFont picks the document font; ctx.measureText returns px, like rect. */
function paintBadge(doc: jsPDF, rect: Rect, ctx: PdfRenderContext): void {
  const label = '42 ms';
  const sizePx = 20;
  doc.setFillColor(ctx.tokens.primary as string);
  doc.roundedRect(ctx.tx(rect.x), ctx.tx(rect.y), ctx.tx(rect.w), ctx.tx(rect.h), ctx.tx(8), ctx.tx(8), 'F');
  ctx.applyFont({ family: ctx.defaultFontFamily, style: 'bold', sizePx });
  const textW = ctx.measureText(label);
  const ascent = ctx.fontMetrics({ family: ctx.defaultFontFamily, style: 'bold', sizePx }).ascent;
  doc.setTextColor('#FFFFFF');
  doc.text(label, ctx.tx(rect.x + (rect.w - textW) / 2), ctx.tx(rect.y + rect.h / 2 + (sizePx * ascent) / 2), { baseline: 'alphabetic' });
}

/** 4. ctx.drawLine takes px coordinates and the same '1 dashed color' shorthand as border props. */
function paintCrosshair(doc: jsPDF, rect: Rect, ctx: PdfRenderContext): void {
  const primary = ctx.tokens.primary as string;
  ctx.drawLine(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, `1 dashed ${primary}`);
  ctx.drawLine(rect.x, rect.y + rect.h, rect.x + rect.w, rect.y, `1 dashed ${primary}`);
  ctx.drawLine(rect.x, rect.y + rect.h / 2, rect.x + rect.w, rect.y + rect.h / 2, '0.5 solid border');
  doc.setFillColor(primary);
  doc.circle(ctx.tx(rect.x + rect.w / 2), ctx.tx(rect.y + rect.h / 2), ctx.tx(5), 'F');
}

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildCustomGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Custom h={40} paint={paintRuler} />
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap2}>
            <Row gap={12} align="center">
              <Custom w={120} h={12} paint={paintGauge(0.35, '#F59E0B')} />
              <Custom flex={1} h={12} paint={paintGauge(0.7, '#2E5DCC')} />
            </Row>
          </Card>
          <Card caption={s.cap3}>
            <Row justify="center">
              <Custom w={160} h={44} paint={paintBadge} />
            </Row>
          </Card>
        </Grid>

        <Card caption={s.cap4}>
          <Custom h={80} paint={paintCrosshair} />
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-21-custom',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildCustomGuide(lang),
};

export default example;
