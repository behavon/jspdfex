/**
 * Guide example 13 — Text
 *
 * One page that walks through the basic props of <Text>, in the same order as docs/en/13-text.md:
 *  1. size + color            2. bold / semibold / weight       3. align (left, center, right, justify)
 *  4. valign in a fixed-height Row   5. lineHeight             6. maxLines + ellipsis
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 13 — Text',
  heading: '13 · Text',
  intro: '글자를 그리는 기본 노드입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. size · color — 크기(px)와 색(토큰 또는 16진수)',
  cap2: '2. bold · semibold · weight={500} · weight={700} — 굵기',
  cap3: '3. align="left | center | right | justify" — 가로 정렬',
  cap4: '4. valign="top | middle | bottom" — 높이가 고정된 Row 안에서의 세로 위치',
  cap5: '5. lineHeight={1.2} 와 lineHeight={1.8} — 줄 높이 배수',
  cap6: '6. maxLines={1} · maxLines={2} ellipsis="…" — 줄 수 제한과 말줄임',
  size10: 'size={10} color="muted" — 설명 글',
  size14: 'size={14} — 본문 기본 크기',
  size20: 'size={20} color="primary" — 제목',
  normal: '기본 굵기 (weight="normal")',
  bold: 'bold — 굵게',
  semibold: 'semibold — 중간 굵기',
  w500: 'weight={500} — medium',
  w700: 'weight={700} — bold와 같음',
  para: '지난달 평균 p95 지연 시간은 142 ms로 전월보다 18.4% 줄었습니다. 서울 리전은 109 ms, 버지니아 리전은 263 ms를 기록했습니다.',
  left: 'left (기본)',
  center: 'center',
  right: 'right',
  justify: 'justify',
  top: 'top (기본)',
  middle: 'middle',
  bottom: 'bottom',
  lh12: 'lineHeight={1.2}',
  lh18: 'lineHeight={1.8}',
  long: '이 문장은 카드 너비보다 훨씬 길어서 여러 줄로 감깁니다. maxLines를 주면 그 줄 수에서 멈추고 마지막 줄 끝에 말줄임을 붙입니다. 기본 말줄임은 점 세 개(...)이고 ellipsis로 바꿀 수 있습니다.',
  ml1: 'maxLines={1}',
  ml2: 'maxLines={2} ellipsis="…"',
  exampleTitle: '13 · Text',
  exampleDescription: 'size, bold/semibold/weight, color, align, valign, lineHeight, maxLines/ellipsis',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 13 — Text',
  heading: '13 · Text',
  intro: 'The basic node that draws words. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. size · color — size in px and color (token or hex)',
  cap2: '2. bold · semibold · weight={500} · weight={700} — weight',
  cap3: '3. align="left | center | right | justify" — horizontal alignment',
  cap4: '4. valign="top | middle | bottom" — vertical position inside a fixed-height Row',
  cap5: '5. lineHeight={1.2} and lineHeight={1.8} — line height multiplier',
  cap6: '6. maxLines={1} · maxLines={2} ellipsis="…" — line limit and ellipsis',
  size10: 'size={10} color="muted" — a caption',
  size14: 'size={14} — the default body size',
  size20: 'size={20} color="primary" — a heading',
  normal: 'default weight (weight="normal")',
  bold: 'bold — heavy',
  semibold: 'semibold — in between',
  w500: 'weight={500} — medium',
  w700: 'weight={700} — same as bold',
  para: 'Average p95 latency last month was 142 ms, down 18.4% from the month before. The Seoul region recorded 109 ms and the Virginia region 263 ms.',
  left: 'left (default)',
  center: 'center',
  right: 'right',
  justify: 'justify',
  top: 'top (default)',
  middle: 'middle',
  bottom: 'bottom',
  lh12: 'lineHeight={1.2}',
  lh18: 'lineHeight={1.8}',
  long: 'This sentence is much longer than the card and wraps onto several lines. With maxLines the text stops at that many lines and puts an ellipsis at the end of the last one. The default ellipsis is three dots (...) and ellipsis replaces it.',
  ml1: 'maxLines={1}',
  ml2: 'maxLines={2} ellipsis="…"',
  exampleTitle: '13 · Text',
  exampleDescription: 'size, bold/semibold/weight, color, align, valign, lineHeight, maxLines/ellipsis',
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

/** Label above a sample, so the reader can match the prop to what they see. */
function Labeled({ label, children }: { label: string; children?: PdfChild }) {
  return (
    <Col gap={3}>
      <Text size={9} color="muted">{label}</Text>
      {children}
    </Col>
  );
}

function buildTextGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Text size={10} color="muted">{s.size10}</Text>
            <Text size={14}>{s.size14}</Text>
            <Text size={20} color="primary">{s.size20}</Text>
          </Card>
          <Card caption={s.cap2}>
            <Text size={12}>{s.normal}</Text>
            <Text size={12} bold>{s.bold}</Text>
            <Text size={12} semibold>{s.semibold}</Text>
            <Text size={12} weight={500}>{s.w500}</Text>
            <Text size={12} weight={700}>{s.w700}</Text>
          </Card>
        </Grid>

        <Card caption={s.cap3}>
          <Grid cols="repeat(2, 1fr)" gap={12}>
            <Labeled label={s.left}><Text size={11}>{s.para}</Text></Labeled>
            <Labeled label={s.center}><Text size={11} align="center">{s.para}</Text></Labeled>
            <Labeled label={s.right}><Text size={11} align="right">{s.para}</Text></Labeled>
            <Labeled label={s.justify}><Text size={11} align="justify">{s.para}</Text></Labeled>
          </Grid>
        </Card>

        <Card caption={s.cap4}>
          <Row gap={12}>
            <Row flex={1} h={64} px={10} bg="surface" radius={6}>
              <Text size={11} valign="top">{s.top}</Text>
            </Row>
            <Row flex={1} h={64} px={10} bg="surface" radius={6}>
              <Text size={11} valign="middle">{s.middle}</Text>
            </Row>
            <Row flex={1} h={64} px={10} bg="surface" radius={6}>
              <Text size={11} valign="bottom">{s.bottom}</Text>
            </Row>
          </Row>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap5}>
            <Labeled label={s.lh12}><Text size={11} lineHeight={1.2}>{s.para}</Text></Labeled>
            <Labeled label={s.lh18}><Text size={11} lineHeight={1.8}>{s.para}</Text></Labeled>
          </Card>
          <Card caption={s.cap6}>
            <Labeled label={s.ml1}><Text size={11} maxLines={1}>{s.long}</Text></Labeled>
            <Labeled label={s.ml2}><Text size={11} maxLines={2} ellipsis="…">{s.long}</Text></Labeled>
          </Card>
        </Grid>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-13-text',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildTextGuide(lang),
};

export default example;
