/**
 * Guide example 24 — SelectField
 *
 * One page that walks through every prop of <SelectField>, in the same order as docs/en/24-select-field.md:
 *  1. name + h + options              2. value (preselected)         3. editable (free text allowed)
 *  4. fontSize · readOnly · required · border / bg / radius
 *  5. a form laid out with Grid and with w / flex inside a Row
 * All strings come from the KO/EN tables below; layout, sizes and field names are shared by both languages.
 */
import { Col, Row, Grid, Text, SelectField, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 24 — SelectField',
  heading: '24 · SelectField',
  intro: 'PDF 뷰어에서 목록을 열어 하나를 고르는 칸입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. name + h + options — 너비는 카드(Col)가 정한다',
  cap2: '2. value — 미리 선택된 항목',
  cap3: '3. editable — 목록에 없는 값도 직접 입력',
  cap4: '4. fontSize={11} · readOnly · required · border / bg / radius',
  cap5: '5. Grid cols="110 1fr"와 Row의 w / flex로 양식 배치',
  planLabel: '요금제',
  plans: ['Basic', 'Pro', 'Enterprise'],
  regions: ['서울', '부산', '대전', '광주'],
  regionValue: '부산',
  cities: ['강남구', '마포구', '송파구'],
  cityValue: '마포구',
  styled: 'border="1.5 solid primary" bg="primary/6" radius={8}',
  locked: 'readOnly — 바꿀 수 없음',
  must: 'required · fontSize={11}',
  form: { dept: '부서', grade: '직급', period: '기간' },
  depts: ['영업', '개발', '디자인', '운영'],
  grades: ['사원', '대리', '과장', '차장', '부장'],
  years: ['2024', '2025', '2026'],
  quarters: ['1분기', '2분기', '3분기', '4분기'],
  exampleTitle: '24 · SelectField',
  exampleDescription: 'name·h·options·value·editable·fontSize·readOnly·required·border·bg·radius, Grid/Row 양식 배치',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 24 — SelectField',
  heading: '24 · SelectField',
  intro: 'A box that opens a list to pick one item from, in a PDF viewer. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. name + h + options — the card (Col) decides the width',
  cap2: '2. value — an item selected in advance',
  cap3: '3. editable — the reader may also type a value that is not in the list',
  cap4: '4. fontSize={11} · readOnly · required · border / bg / radius',
  cap5: '5. A form laid out with Grid cols="110 1fr" and w / flex inside a Row',
  planLabel: 'Plan',
  plans: ['Basic', 'Pro', 'Enterprise'],
  regions: ['Seoul', 'Busan', 'Daejeon', 'Gwangju'],
  regionValue: 'Busan',
  cities: ['Gangnam', 'Mapo', 'Songpa'],
  cityValue: 'Mapo',
  styled: 'border="1.5 solid primary" bg="primary/6" radius={8}',
  locked: 'readOnly — cannot be changed',
  must: 'required · fontSize={11}',
  form: { dept: 'Department', grade: 'Grade', period: 'Period' },
  depts: ['Sales', 'Engineering', 'Design', 'Operations'],
  grades: ['Associate', 'Senior', 'Manager', 'Director', 'VP'],
  years: ['2024', '2025', '2026'],
  quarters: ['Q1', 'Q2', 'Q3', 'Q4'],
  exampleTitle: '24 · SelectField',
  exampleDescription: 'name, h, options, value, editable, fontSize, readOnly, required, border, bg, radius, and a form laid out with Grid and Row',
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

function buildSelectFieldGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Text size={12} color="muted">{s.planLabel}</Text>
            <SelectField name="plan" h={32} options={s.plans} />
          </Card>
          <Card caption={s.cap2}>
            <SelectField name="region" h={32} options={s.regions} value={s.regionValue} />
          </Card>
          <Card caption={s.cap3}>
            <SelectField name="city" h={32} options={s.cities} value={s.cityValue} editable />
          </Card>
          <Card caption={s.cap4}>
            <Text size={9} color="muted">{s.styled}</Text>
            <SelectField name="styled" h={32} options={s.plans} value="Pro" border="1.5 solid primary" bg="primary/6" radius={8} />
            <Row gap={10}>
              <Col flex={1} gap={4}>
                <Text size={9} color="muted">{s.locked}</Text>
                <SelectField name="locked" h={32} options={s.plans} value="Enterprise" readOnly />
              </Col>
              <Col flex={1} gap={4}>
                <Text size={9} color="muted">{s.must}</Text>
                <SelectField name="must" h={32} options={s.plans} required fontSize={11} />
              </Col>
            </Row>
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Grid cols="110 1fr" gap={8} align="center">
            <Text size={12} color="muted">{s.form.dept}</Text>
            <SelectField name="formDept" h={30} options={s.depts} />
            <Text size={12} color="muted">{s.form.grade}</Text>
            <SelectField name="formGrade" h={30} w={220} options={s.grades} />
            <Text size={12} color="muted">{s.form.period}</Text>
            <Row gap={8}>
              <SelectField name="formYear" h={30} w={140} options={s.years} value={s.years[2]} />
              <SelectField name="formQuarter" h={30} flex={1} options={s.quarters} />
            </Row>
          </Grid>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-24-select-field',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildSelectFieldGuide(lang),
};

export default example;
