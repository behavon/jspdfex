/**
 * Guide example 22 — TextField
 *
 * One page that walks through every prop of <TextField>, in the same order as docs/en/22-text-field.md:
 *  1. name + h + placeholder          2. value + align               3. multiline
 *  4. maxLength / required / readOnly / fontSize
 *  5. border / bg / radius, and the underline look (border="0" inside a Col with borderBottom)
 *  6. a form laid out with Grid and with w / flex inside a Row
 * All strings come from the KO/EN tables below; layout, sizes and field names are shared by both languages.
 */
import { Col, Row, Grid, Text, TextField, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 22 — TextField',
  heading: '22 · TextField',
  intro: 'PDF 뷰어에서 직접 글자를 입력할 수 있는 칸입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. name + h + placeholder — 너비는 카드(Col)가 정한다',
  cap2: '2. value — 미리 채운 값, align="right"로 오른쪽 맞춤',
  cap3: '3. multiline — 여러 줄 입력, h를 넉넉히',
  cap4: '4. maxLength={5} · required · readOnly · fontSize={11}',
  cap5: '5. border / bg / radius — 상자 모양, border="0"으로 밑줄형',
  cap6: '6. Grid cols="110 1fr"와 Row의 w / flex로 양식 배치',
  nameLabel: '이름',
  namePh: '이름을 입력하세요',
  companyValue: '(주)제이에스피디에프',
  amountValue: '1,250,000',
  notesPh: '특이 사항을 여러 줄로 적습니다',
  zipPh: '우편번호',
  emailPh: '이메일 (필수)',
  issuedValue: '발급: behavon-jspdfex (읽기 전용)',
  styleA: 'border="1.5 solid primary" bg="primary/6" radius={8}',
  styleB: 'border="0" bg="surface"',
  styleC: 'border="0" + Col borderBottom',
  form: { name: '성명', dept: '부서', phone: '전화', address: '주소' },
  exampleTitle: '22 · TextField',
  exampleDescription: 'name·h·placeholder·value·align·multiline·maxLength·required·readOnly·fontSize·border·bg·radius, Grid/Row 양식 배치',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 22 — TextField',
  heading: '22 · TextField',
  intro: 'A box the reader can type into in a PDF viewer. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. name + h + placeholder — the card (Col) decides the width',
  cap2: '2. value — pre-filled text, align="right" for numbers',
  cap3: '3. multiline — several lines; give it a taller h',
  cap4: '4. maxLength={5} · required · readOnly · fontSize={11}',
  cap5: '5. border / bg / radius — the box look, border="0" for an underline',
  cap6: '6. A form laid out with Grid cols="110 1fr" and w / flex inside a Row',
  nameLabel: 'Full name',
  namePh: 'Type your name',
  companyValue: 'Acme Paper Co.',
  amountValue: '1,250,000',
  notesPh: 'Notes, as many lines as you need',
  zipPh: 'ZIP',
  emailPh: 'Email (required)',
  issuedValue: 'Issued by behavon-jspdfex (read only)',
  styleA: 'border="1.5 solid primary" bg="primary/6" radius={8}',
  styleB: 'border="0" bg="surface"',
  styleC: 'border="0" + Col borderBottom',
  form: { name: 'Name', dept: 'Department', phone: 'Phone', address: 'Address' },
  exampleTitle: '22 · TextField',
  exampleDescription: 'name, h, placeholder, value, align, multiline, maxLength, required, readOnly, fontSize, border, bg, radius, and a form laid out with Grid and Row',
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

function buildTextFieldGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Text size={12} color="muted">{s.nameLabel}</Text>
            <TextField name="fullName" h={32} placeholder={s.namePh} />
          </Card>
          <Card caption={s.cap2}>
            <TextField name="company" h={32} value={s.companyValue} />
            <TextField name="amount" h={32} value={s.amountValue} align="right" />
          </Card>
          <Card caption={s.cap3}>
            <TextField name="notes" h={88} multiline placeholder={s.notesPh} />
          </Card>
          <Card caption={s.cap4}>
            <Row gap={10}>
              <TextField name="zip" h={32} w={110} maxLength={5} placeholder={s.zipPh} />
              <TextField name="email" h={32} flex={1} required placeholder={s.emailPh} />
            </Row>
            <TextField name="issuedBy" h={32} readOnly fontSize={11} value={s.issuedValue} />
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Row gap={14}>
            <Col flex={1} gap={4}>
              <Text size={9} color="muted">{s.styleA}</Text>
              <TextField name="styleA" h={32} border="1.5 solid primary" bg="primary/6" radius={8} />
            </Col>
            <Col flex={1} gap={4}>
              <Text size={9} color="muted">{s.styleB}</Text>
              <TextField name="styleB" h={32} border="0" bg="surface" />
            </Col>
            <Col flex={1} gap={4}>
              <Text size={9} color="muted">{s.styleC}</Text>
              <Col borderBottom="1 solid text" justify="end">
                <TextField name="styleC" h={28} border="0" />
              </Col>
            </Col>
          </Row>
        </Card>

        <Card caption={s.cap6}>
          <Grid cols="110 1fr" gap={8} align="center">
            <Text size={12} color="muted">{s.form.name}</Text>
            <TextField name="formName" h={30} />
            <Text size={12} color="muted">{s.form.dept}</Text>
            <TextField name="formDept" h={30} />
            <Text size={12} color="muted">{s.form.phone}</Text>
            <TextField name="formPhone" h={30} w={220} />
            <Text size={12} color="muted">{s.form.address}</Text>
            <Row gap={8}>
              <TextField name="formCity" h={30} flex={2} />
              <TextField name="formState" h={30} flex={1} />
              <TextField name="formZip" h={30} w={110} maxLength={5} />
            </Row>
          </Grid>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-22-text-field',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildTextFieldGuide(lang),
};

export default example;
