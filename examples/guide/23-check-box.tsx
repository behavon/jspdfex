/**
 * Guide example 23 — CheckBox
 *
 * One page that walks through every prop of <CheckBox>, in the same order as docs/en/23-check-box.md:
 *  1. name next to a Text label        2. checked                 3. w / h / radius (size and shape)
 *  4. border / bg · readOnly · required
 *  5. a group of boxes built from an array, one unique name each
 * All strings come from the KO/EN tables below; layout, sizes and field names are shared by both languages.
 */
import { Col, Row, Grid, Text, CheckBox, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 23 — CheckBox',
  heading: '23 · CheckBox',
  intro: 'PDF 뷰어에서 클릭해 켜고 끄는 네모 칸입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. name — Row 안에서 글자와 나란히 (한 변 기본 18)',
  cap2: '2. checked — 처음부터 체크된 상태',
  cap3: '3. w={12} · w={24} · w={28} radius={14} — 크기와 모서리',
  cap4: '4. border / bg · readOnly · required — 모양과 상태',
  cap5: '5. 배열로 여러 개 — name은 하나씩 다르게',
  agree: '이용 약관에 동의합니다',
  newsletter: '소식지를 받겠습니다 (기본 체크)',
  small: 'w={12}',
  medium: 'w={24}',
  round: 'w={28} radius={14}',
  styled: 'border="1.5 solid primary" bg="primary/8"',
  locked: 'readOnly checked — 바꿀 수 없음',
  must: 'required',
  options: { design: '디자인 검토', dev: '개발 완료', qa: 'QA 통과', ops: '운영 배포' },
  exampleTitle: '23 · CheckBox',
  exampleDescription: 'name·checked·w/h·radius·border·bg·readOnly·required, 배열로 만든 체크박스 묶음',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 23 — CheckBox',
  heading: '23 · CheckBox',
  intro: 'A square the reader can click on and off in a PDF viewer. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. name — next to a Text label inside a Row (side defaults to 18)',
  cap2: '2. checked — starts ticked',
  cap3: '3. w={12} · w={24} · w={28} radius={14} — size and shape',
  cap4: '4. border / bg · readOnly · required — look and state',
  cap5: '5. A group from an array — one unique name each',
  agree: 'I agree to the terms',
  newsletter: 'Send me the newsletter (checked by default)',
  small: 'w={12}',
  medium: 'w={24}',
  round: 'w={28} radius={14}',
  styled: 'border="1.5 solid primary" bg="primary/8"',
  locked: 'readOnly checked — cannot be changed',
  must: 'required',
  options: { design: 'Design reviewed', dev: 'Development done', qa: 'QA passed', ops: 'Deployed' },
  exampleTitle: '23 · CheckBox',
  exampleDescription: 'name, checked, w/h, radius, border, bg, readOnly, required, and a group of boxes built from an array',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// Field names and initial states are shared by both languages; only the labels change.
const OPTIONS = [
  { key: 'design', checked: true },
  { key: 'dev', checked: true },
  { key: 'qa', checked: false },
  { key: 'ops', checked: false },
] as const;

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function Labeled({ text, children }: { text: string; children?: PdfChild }) {
  return (
    <Row gap={8} align="center">
      {children}
      <Text size={12}>{text}</Text>
    </Row>
  );
}

function buildCheckBoxGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Labeled text={s.agree}>
              <CheckBox name="agree" />
            </Labeled>
          </Card>
          <Card caption={s.cap2}>
            <Labeled text={s.newsletter}>
              <CheckBox name="newsletter" checked />
            </Labeled>
          </Card>
          <Card caption={s.cap3}>
            <Row gap={20} align="center">
              <Labeled text={s.small}>
                <CheckBox name="sizeSmall" w={12} />
              </Labeled>
              <Labeled text={s.medium}>
                <CheckBox name="sizeMedium" w={24} />
              </Labeled>
              <Labeled text={s.round}>
                <CheckBox name="sizeRound" w={28} radius={14} />
              </Labeled>
            </Row>
          </Card>
          <Card caption={s.cap4}>
            <Labeled text={s.styled}>
              <CheckBox name="styled" checked border="1.5 solid primary" bg="primary/8" />
            </Labeled>
            <Labeled text={s.locked}>
              <CheckBox name="locked" checked readOnly />
            </Labeled>
            <Labeled text={s.must}>
              <CheckBox name="must" required />
            </Labeled>
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Grid cols="repeat(2, 1fr)" gap={8}>
            {OPTIONS.map((o) => (
              <Labeled text={s.options[o.key]}>
                <CheckBox name={`opt_${o.key}`} checked={o.checked} />
              </Labeled>
            ))}
          </Grid>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-23-check-box',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildCheckBoxGuide(lang),
};

export default example;
