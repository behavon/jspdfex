/**
 * Guide example 16 — Table
 *
 * Page 1 walks through the props of <Table> in the same order as docs/en/16-table.md:
 *  1. data + columns (header / field)      2. column widths: 'auto' / px / 'Nfr'
 *  3. align + format                       4. <Column> children instead of the columns array
 *  5. zebra / rowDivider / colDivider / headerBg / headerColor
 *  6. footer (text or a function of all rows)
 *  7. conditional color / bg functions     8. cell renderer (any node in a cell)
 * The Flow after it holds one long table so that autoPageBreak and the repeated header are visible (step 9).
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Grid, Text, Table, Column, Sparkline, ProgressBar, Document, Page, Flow, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 16 — Table',
  heading: '16 · Table',
  intro: '데이터 배열과 열 정의로 그리는 표입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. data + columns — header와 field만',
  cap2: "2. w: 'auto' / 60 / '1fr' — 열 너비 세 가지",
  cap3: '3. align="right" + format — 숫자 열 정렬과 표시 형식',
  cap4: '4. <Column> 자식 — columns 배열과 같은 결과',
  cap5: '5. zebra · rowDivider · colDivider · headerBg/headerColor',
  cap6: '6. footer — 문자열 또는 (rows) => 합계',
  cap7: '7. color / bg 함수 — 값에 따라 글자색·배경색',
  cap8: '8. cell — 셀 안에 Sparkline·ProgressBar',
  cap9: '9. Flow 안의 긴 표 — autoPageBreak로 행 단위 분할, 헤더는 페이지마다 반복',
  col: { name: '품목', sku: '코드', qty: '수량', unit: '단가', amount: '금액', stock: '재고', trend: '12주 추세', progress: '진행률', no: '번호' },
  items: { 'SM-220': '온습도 센서', 'GW-1000': '게이트웨이', 'CB-05': '케이블 5m' } as Record<string, string>,
  stock: { ok: '정상', low: '부족', out: '품절' } as Record<string, string>,
  total: '합계',
  part: '부품',
  exampleTitle: '16 · Table',
  exampleDescription: 'data·columns·Column 자식, 열 너비 auto/px/fr, align·format, zebra·divider, footer, 조건부 color/bg, cell 렌더러, Flow 안 autoPageBreak',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 16 — Table',
  heading: '16 · Table',
  intro: 'A table drawn from an array of rows and a list of columns. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. data + columns — header and field only',
  cap2: "2. w: 'auto' / 60 / '1fr' — three kinds of column width",
  cap3: '3. align="right" + format — number columns aligned and formatted',
  cap4: '4. <Column> children — the same result as the columns array',
  cap5: '5. zebra · rowDivider · colDivider · headerBg/headerColor',
  cap6: '6. footer — a string or (rows) => total',
  cap7: '7. color / bg functions — text and background color per value',
  cap8: '8. cell — a Sparkline and a ProgressBar inside cells',
  cap9: '9. A long table inside Flow — autoPageBreak splits by row; the header repeats on every page',
  col: { name: 'Item', sku: 'Code', qty: 'Qty', unit: 'Unit price', amount: 'Amount', stock: 'Stock', trend: '12-week trend', progress: 'Progress', no: 'No.' },
  items: { 'SM-220': 'Humidity sensor', 'GW-1000': 'Gateway', 'CB-05': 'Cable 5 m' } as Record<string, string>,
  stock: { ok: 'OK', low: 'Low', out: 'Out' } as Record<string, string>,
  total: 'Total',
  part: 'Part',
  exampleTitle: '16 · Table',
  exampleDescription: 'data, columns and Column children, auto/px/fr widths, align and format, zebra and dividers, footer, conditional color/bg, cell renderers, autoPageBreak inside Flow',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface Item {
  sku: string;
  name: string;
  qty: number;
  unit: number;
  stock: 'ok' | 'low' | 'out';
  trend: number[];
  done: number;
}

interface Part {
  no: number;
  sku: string;
  name: string;
  qty: number;
  unit: number;
}

// Fixed data so that both languages and every render look the same.
const BASE = [
  { sku: 'SM-220', qty: 12, unit: 48000, stock: 'ok', trend: [88, 92, 90, 97, 95, 101, 99, 104, 108, 106, 111, 109], done: 80 },
  { sku: 'GW-1000', qty: 3, unit: 390000, stock: 'low', trend: [240, 228, 251, 262, 247, 236, 255, 269, 258, 244, 251, 263], done: 45 },
  { sku: 'CB-05', qty: 0, unit: 2500, stock: 'out', trend: [120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164], done: 10 },
] as const;

function itemsOf(lang: Lang): Item[] {
  return BASE.map((b) => ({ ...b, trend: [...b.trend], name: STR[lang].items[b.sku] as string }));
}

function partsOf(lang: Lang): Part[] {
  const skus = ['SM', 'GW', 'CB', 'PS', 'AN'];
  return Array.from({ length: 60 }, (_, i) => ({
    no: i + 1,
    sku: `${skus[i % 5]}-${100 + i}`,
    name: `${STR[lang].part} ${i + 1}`,
    qty: ((i * 7) % 23) + 1,
    unit: 1500 + ((i * 37) % 40) * 250,
  }));
}

const money = (v: number) => v.toLocaleString('en-US');

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildTableGuide(lang: Lang) {
  const s = STR[lang];
  const rows = itemsOf(lang);
  const parts = partsOf(lang);
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Table<Item>
              data={rows}
              columns={[
                { header: s.col.name, field: 'name' },
                { header: s.col.qty, field: 'qty' },
              ]}
            />
          </Card>
          <Card caption={s.cap2}>
            <Table<Item>
              data={rows}
              columns={[
                { header: s.col.sku, field: 'sku', w: 'auto' },
                { header: s.col.qty, field: 'qty', w: 60 },
                { header: s.col.name, field: 'name', w: '1fr' },
              ]}
            />
          </Card>
          <Card caption={s.cap3}>
            <Table<Item>
              data={rows}
              columns={[
                { header: s.col.name, field: 'name', w: '1fr' },
                { header: s.col.qty, field: 'qty', w: 60, align: 'right' },
                { header: s.col.unit, field: 'unit', w: 90, align: 'right', format: (v: number) => money(v) },
              ]}
            />
          </Card>
          <Card caption={s.cap4}>
            <Table<Item> data={rows}>
              <Column<Item> header={s.col.name} field="name" w="1fr" />
              <Column<Item> header={s.col.qty} field="qty" w={60} align="right" />
            </Table>
          </Card>
          <Card caption={s.cap5}>
            <Table<Item>
              data={rows}
              zebra="#F3F6FF"
              rowDivider="0.5 solid border"
              colDivider="0.5 solid border"
              headerBg="#1E293B"
              headerColor="inverse"
              columns={[
                { header: s.col.sku, field: 'sku', w: 'auto' },
                { header: s.col.name, field: 'name', w: '1fr' },
                { header: s.col.qty, field: 'qty', w: 60, align: 'right' },
              ]}
            />
          </Card>
          <Card caption={s.cap6}>
            <Table<Item>
              data={rows}
              columns={[
                { header: s.col.name, field: 'name', w: '1fr', footer: s.total },
                { header: s.col.qty, field: 'qty', w: 60, align: 'right', footer: (all) => String(all.reduce((acc, r) => acc + r.qty, 0)) },
                { header: s.col.amount, field: (r) => r.qty * r.unit, w: 90, align: 'right', format: (v: number) => money(v), footer: (all) => money(all.reduce((acc, r) => acc + r.qty * r.unit, 0)) },
              ]}
            />
          </Card>
          <Card caption={s.cap7}>
            <Table<Item>
              data={rows}
              columns={[
                { header: s.col.name, field: 'name', w: '1fr' },
                { header: s.col.qty, field: 'qty', w: 60, align: 'right', bold: true, color: (v: number) => (v < 5 ? 'danger' : undefined) },
                { header: s.col.stock, field: (r) => s.stock[r.stock], w: 70, align: 'center', bg: (_v, r) => (r.stock === 'ok' ? 'good/15' : r.stock === 'low' ? 'caution/20' : 'danger/15') },
              ]}
            />
          </Card>
          <Card caption={s.cap8}>
            <Table<Item>
              data={rows}
              columns={[
                { header: s.col.sku, field: 'sku', w: 'auto' },
                { header: s.col.trend, w: '1fr', py: 6, cell: (r) => <Sparkline data={r.trend} h={18} /> },
                { header: s.col.progress, w: 90, py: 8, cell: (r) => <ProgressBar h={10} total={100} segments={[{ value: r.done, color: 'primary' }]} /> },
              ]}
            />
          </Card>
        </Grid>
      </Page>

      <Flow margin={48} gap={12}>
        <Text size={11} color="muted">{s.cap9}</Text>
        <Table<Part>
          data={parts}
          rowDivider="0.5 solid border"
          columns={[
            { header: s.col.no, field: 'no', w: 50, align: 'right' },
            { header: s.col.sku, field: 'sku', w: 'auto' },
            { header: s.col.name, field: 'name', w: '1fr', footer: s.total },
            { header: s.col.qty, field: 'qty', w: 70, align: 'right', footer: (all) => String(all.reduce((acc, r) => acc + r.qty, 0)) },
            { header: s.col.unit, field: 'unit', w: 100, align: 'right', format: (v: number) => money(v) },
            { header: s.col.amount, field: (r) => r.qty * r.unit, w: 110, align: 'right', format: (v: number) => money(v), footer: (all) => money(all.reduce((acc, r) => acc + r.qty * r.unit, 0)) },
          ]}
        />
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-16-table',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildTableGuide(lang),
};

export default example;
