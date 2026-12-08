/**
 * Guide example 32 — Debug flags
 *
 * One page whose boxes declare `flag` names, rendered with `config.flags` switched on so that the
 * wireframe layers are visible, in the same order as docs/en/32-debug-flags.md:
 *  1. flag="section" + label           2. flag="slot"                 3. flag="leaf"
 *  4. flag="print-guide" (underlay)    5. inline flagStyle            6. config.flagStyles for a custom name
 * In the playground the "flags" checkboxes decide which layers are drawn; `npm run examples:render` uses config.flags.
 * Flag badges are drawn with the built-in Helvetica font, so every `label` is ASCII in both languages.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 32 — Debug flags',
  heading: '32 · Debug flags',
  intro: '노드에 flag 이름을 적어 두고, 렌더링할 때 flags로 켜면 와이어프레임이 덧그려집니다. 끄면 PDF에 아무것도 남지 않습니다.',
  cap1: '1. flag="section" label="KPI grid" — 파란 실선 테두리, 배지에 이름과 크기',
  cap2: '2. flag="slot" — 초록 점선 테두리와 연한 배경, 배지',
  cap3: '3. flag="leaf" — 보라 점선 테두리만, 배지 없음',
  cap4: '4. flag="print-guide" — 회색 점선, 배경 아래(underlay)에 그려진다',
  cap5: '5. flagStyle={{ border, bg, showLabel }} — 이 노드만의 스타일',
  cap6: '6. flag="focus" + config.flagStyles.focus — 내 이름의 플래그를 문서 전체에서 한 번에 꾸민다',
  kpi: ['매출', '주문', '방문자'],
  kpiValue: ['₩12.4M', '1,284', '58.3K'],
  slotText: '이 자리에 차트가 들어갑니다',
  leafText: '잎 노드(Text)에도 flag를 붙일 수 있습니다',
  guideText: '인쇄 가이드는 배경 뒤에 깔립니다',
  styleText: '인라인 flagStyle',
  focusText: 'focus 플래그',
  exampleTitle: '32 · Debug flags',
  exampleDescription: 'flag·label·flagStyle 선언과 flags·flagStyles 설정, 다섯 프리셋 와이어프레임',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 32 — Debug flags',
  heading: '32 · Debug flags',
  intro: 'Give nodes a flag name, then switch the names on with flags when you render: a wireframe is drawn over them. Switched off, nothing is left in the PDF.',
  cap1: '1. flag="section" label="KPI grid" — solid blue border, badge with name and size',
  cap2: '2. flag="slot" — dashed green border with a light tint, badge',
  cap3: '3. flag="leaf" — dashed violet border only, no badge',
  cap4: '4. flag="print-guide" — dashed grey, drawn under the background (underlay)',
  cap5: '5. flagStyle={{ border, bg, showLabel }} — a style for this node only',
  cap6: '6. flag="focus" + config.flagStyles.focus — style a flag name of your own for the whole document',
  kpi: ['Revenue', 'Orders', 'Visitors'],
  kpiValue: ['$9.2M', '1,284', '58.3K'],
  slotText: 'A chart goes here',
  leafText: 'A leaf node (Text) can carry a flag too',
  guideText: 'The print guide sits behind the background',
  styleText: 'Inline flagStyle',
  focusText: 'The focus flag',
  exampleTitle: '32 · Debug flags',
  exampleDescription: 'Declaring flag, label and flagStyle, the flags and flagStyles config, and the five preset wireframes',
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

function buildFlagsGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Grid cols="repeat(3, 1fr)" gap={12} p={12} flag="section" label="KPI grid">
            {s.kpi.map((k, i) => (
              <Col gap={2} p={10} bg="primary/5" radius={6}>
                <Text size={10} color="muted">{k}</Text>
                <Text size={18} bold>{s.kpiValue[i]}</Text>
              </Col>
            ))}
          </Grid>
        </Card>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap2}>
            <Col h={80} p={10} justify="center" align="center" flag="slot" label="chart slot">
              <Text size={10} color="muted">{s.slotText}</Text>
            </Col>
          </Card>
          <Card caption={s.cap3}>
            <Col h={80} justify="center">
              <Text size={11} flag="leaf">{s.leafText}</Text>
            </Col>
          </Card>
          <Card caption={s.cap4}>
            <Col h={80} p={10} justify="center" bg="caution/10" radius={6} flag="print-guide" label="safe area">
              <Text size={10}>{s.guideText}</Text>
            </Col>
          </Card>
          <Card caption={s.cap5}>
            <Col h={80} p={10} justify="center" flag="slot" label="custom" flagStyle={{ border: '1.5 solid #F59E0B', bg: '#F59E0B/10', showLabel: true }}>
              <Text size={10}>{s.styleText}</Text>
            </Col>
          </Card>
        </Grid>

        <Card caption={s.cap6}>
          <Row gap={12}>
            {[1, 2, 3].map((n) => (
              <Col flex={1} h={60} p={10} justify="center" flag="focus" label={`focus ${n}`}>
                <Text size={10}>{s.focusText}</Text>
              </Col>
            ))}
          </Row>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-32-debug-flags',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildFlagsGuide(lang),
  // Switch the layers on so that the wireframes are visible in the rendered PDF.
  config: {
    flags: ['section', 'slot', 'leaf', 'print-guide', 'focus'],
    flagStyles: { focus: { border: '1 dashed #DB2777', bg: '#DB2777/8', showLabel: true, showSize: true } },
  },
};

export default example;
