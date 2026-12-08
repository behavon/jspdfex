/**
 * 종합 Showcase B — B2B 거래명세서 / 인보이스 (Phase 3)
 *
 *  - <Flow> + <Table autoPageBreak>: 품목 수에 따라 1p / 2p / 5p로 자연 분할, 조각마다 헤더 복제, 합계는 마지막 조각
 *  - header(info): 첫 페이지에만 공급자/공급받는자 블록, 이후 페이지는 "(계속 · n/N)" · footer 1/N 스탬프 + 입금 계좌
 *  - 2-Stage 행: 품목 셀은 품목명 + 상세 설명 두 줄(Col)이라 행 높이가 셀 측정 뒤 확정된다
 *  - ZBox + Anchor 직인 오버레이: 합계·서명 블록 위에 벡터로 그린 붉은 원형 "직인"을 반투명으로 겹친다
 *  - 프리셋 3종(5건/18건/120건)과 동적 JSON 템플릿: PdfNode는 순수 데이터이므로 JSON 문자열 템플릿에 `{{필드}}`를 바인딩해 그대로 렌더한다
 *  - 언어: 사용자에게 보이는 문자열은 모두 아래 STR 테이블(en/ko)에 있고, 레이아웃·숫자·props는 언어와 무관하다
 */
import { Col, Row, Grid, Text, ZBox, Anchor, Custom, Table, Document, Flow, Section, t, type PageStampInfo, type PdfNode, type PdfRenderContext, type Rect } from 'behavon-jspdfex';
import type { FeatureExample, Lang, Localized } from '../../features/types';

// ---------------------------------------------------------------------------
// 문자열 테이블 — ko가 원본, en은 같은 모양(typeof KO)을 강제한다
// ---------------------------------------------------------------------------

const KO = {
  // 데이터 (makeInvoice)
  products: [
    ['산업용 센서 모듈 SM-220', '온습도·진동 통합, IP67, RS-485/Modbus RTU'],
    ['게이트웨이 GW-1000', 'LTE Cat.M1 + Ethernet, 로컬 버퍼 72h'],
    ['방수 케이블 10m', 'M12 4핀, 할로겐 프리'],
    ['설치 서비스 (1인/일)', '현장 설치·배선·초기 설정 포함'],
    ['유지보수 구독 (월)', '펌웨어 업데이트·원격 진단·SLA 99.5%'],
    ['교육 패키지 (4h)', '운영자 교육 및 매뉴얼 제공'],
    ['라이선스 Enterprise', '무제한 디바이스, SSO, 감사 로그'],
    ['예비 배터리 팩', 'Li-SOCl2 3.6V 19Ah'],
  ] as Array<[string, string]>,
  specs: ['EA', 'SET', 'M', 'MD', 'MO', 'HR', 'USR', 'EA'],
  supplier: { name: '제이에스피디에프엑스 주식회사', ceo: '홍길동', address: '서울특별시 강남구 테헤란로 123, 7층', contact: 'billing@example.com · 02-000-0000' },
  buyer: { name: '가드브레인 유한회사', ceo: '김철수', address: '경기도 성남시 분당구 판교역로 45' },
  note: '본 거래명세서는 전자 발행본이며 직인 이미지는 벡터로 생성됩니다. 결제 기한은 발행일로부터 30일입니다.',

  // 문서 메타
  docTitle: (docNo: string) => `거래명세서 ${docNo}`,
  docSubject: 'Statement of transaction',

  // 헤더
  heading: '거래명세서',
  subheading: 'STATEMENT OF TRANSACTION / INVOICE',
  docNoLabel: '문서번호',
  issuedLabel: '발행일',
  continued: (page: number, total: number) => `(계속 · ${page}/${total})`,
  totalItems: (n: number) => `총 ${n}건`,
  supplierTitle: '공급자',
  buyerTitle: '공급받는자',
  ceoLabel: '대표',
  regNoLabel: '등록번호',

  // 푸터
  bankLine: (holder: string, contact: string) => `입금계좌: 국민은행 123456-78-901234 (예금주: ${holder}) · ${contact}`,

  // 표 헤더
  colNo: 'No',
  colItem: '품목 / 상세',
  colSpec: '규격',
  colQty: '수량',
  colUnit: '단가',
  colSupply: '공급가액',
  colVat: '세액',

  // 정보 카드
  paymentTitle: '결제 조건',
  paymentLine: (issued: string, due: string) => t`발행일 ${t.bold()(issued)} · 지급기한 ${t.bold()(due)} (Net 30)`,
  paymentNote: '기한 경과 시 연 6% 지연이자 가산. 부분 입금은 선입선출로 정산합니다.',
  deliveryTitle: '납품 · 보증',
  deliveryLine: (address: string) => t`납품지: ${t.bold()(address)}`,
  warrantyNote: '하드웨어 24개월 · 소프트웨어 구독 기간 중 무상 업데이트. 소모품 제외.',

  // 비고 + 합계
  noteTitle: '비고',
  vatNote: (total: string) => t`세액은 공급가액의 ${t.bold()('10%')}이며 원 단위 절사. 합계 ${t.bold()(total)}원.`,
  supplyLabel: '공급가액',
  vatLabel: '세액 (10%)',
  totalLabel: '합계금액',
  amount: (n: string) => `${n} 원`,
  confirmLabel: '공급자 확인',
  sealed: (name: string) => `${name} (인)`,
  sealText: '제이에스피디에프엑스 직인',
  roles: ['담당', '검토', '승인', '수신 확인'],
  signDate: '서명 / 날짜',
  terms1: '· 본 명세서에 이의가 있으면 발행일로부터 7일 이내에 통지하여 주십시오. 통지가 없으면 내용에 동의한 것으로 간주합니다.',
  terms2: '· 전자 발행본이므로 별도의 서명 없이 유효합니다. 직인은 벡터 Custom 노드로 생성되어 확대해도 깨지지 않습니다.',

  // JSON 템플릿 표지 (리터럴 문구만 — {{필드}} 바인딩은 그대로)
  coverTitle: '거래명세서 (JSON 템플릿 표지)',
  coverMeta: '문서번호 {{docNo}} · 발행일 {{issuedAt}} · 품목 {{itemCount}}건',
  coverNote: '이 표지는 JSON 문자열 템플릿을 JSON.parse → {{...}} 바인딩한 PdfNode 그대로다. 렌더러는 VNode가 JSX에서 왔는지 JSON에서 왔는지 구별하지 않는다.',

  // 예제 목록
  presetTitle: (count: number, pages: string) => `Showcase B · 거래명세서 ${count}건 (${pages})`,
  presetDesc: (count: number) => `B2B 거래명세서/인보이스: Flow header/footer 1/N, Table autoPageBreak(${count}행, 2줄 셀), 합계 블록 ZBox+Anchor 벡터 직인 오버레이`,
  pagesFull: '1p · 꽉 찬 한 장',
  jsonTitle: 'Showcase B · 동적 JSON 템플릿 표지 + 18건',
  jsonDesc: 'JSON 문자열 템플릿을 parse → {{필드}} 바인딩 → PdfNode 그대로 렌더. 순수 데이터 AST 증명',
};

const EN: typeof KO = {
  products: [
    ['Industrial Sensor Module SM-220', 'Temp/humidity + vibration, IP67, RS-485/Modbus RTU'],
    ['Gateway GW-1000', 'LTE Cat.M1 + Ethernet, 72h local buffer'],
    ['Waterproof Cable 10m', 'M12 4-pin, halogen-free'],
    ['Installation Service (1 person/day)', 'On-site installation, wiring and initial setup'],
    ['Maintenance Subscription (monthly)', 'Firmware updates, remote diagnostics, SLA 99.5%'],
    ['Training Package (4h)', 'Operator training and manuals'],
    ['Enterprise License', 'Unlimited devices, SSO, audit logs'],
    ['Spare Battery Pack', 'Li-SOCl2 3.6V 19Ah'],
  ],
  specs: ['EA', 'SET', 'M', 'MD', 'MO', 'HR', 'USR', 'EA'],
  supplier: { name: 'BEHAVON-JSPDFEX Co., Ltd.', ceo: 'Gil-dong Hong', address: '7F, 123 Teheran-ro, Gangnam-gu, Seoul', contact: 'billing@example.com · 02-000-0000' },
  buyer: { name: 'GuardBrain LLC', ceo: 'Chul-soo Kim', address: '45 Pangyoyeok-ro, Bundang-gu, Seongnam-si, Gyeonggi-do' },
  note: 'This statement is issued electronically and the seal image is generated as vector graphics. Payment is due within 30 days of the issue date.',

  docTitle: (docNo) => `Transaction Statement ${docNo}`,
  docSubject: 'Statement of transaction',

  heading: 'Transaction Statement',
  subheading: 'STATEMENT OF TRANSACTION / INVOICE',
  docNoLabel: 'Doc No.',
  issuedLabel: 'Issued',
  continued: (page, total) => `(continued · ${page}/${total})`,
  totalItems: (n) => `${n} items total`,
  supplierTitle: 'Supplier',
  buyerTitle: 'Buyer',
  ceoLabel: 'CEO',
  regNoLabel: 'Reg. No.',

  bankLine: (holder, contact) => `Remit to: KB Kookmin Bank 123456-78-901234 (Holder: ${holder}) · ${contact}`,

  colNo: 'No',
  colItem: 'Item / Description',
  colSpec: 'Unit',
  colQty: 'Qty',
  colUnit: 'Unit Price',
  colSupply: 'Amount',
  colVat: 'VAT',

  paymentTitle: 'Payment Terms',
  paymentLine: (issued, due) => t`Issued ${t.bold()(issued)} · Due ${t.bold()(due)} (Net 30)`,
  paymentNote: 'Overdue balances accrue 6% annual interest. Partial payments are applied first-in, first-out.',
  deliveryTitle: 'Delivery · Warranty',
  deliveryLine: (address) => t`Ship to: ${t.bold()(address)}`,
  warrantyNote: '24-month hardware warranty · free software updates during the subscription term. Consumables excluded.',

  noteTitle: 'Notes',
  vatNote: (total) => t`VAT is ${t.bold()('10%')} of the supply amount, truncated to the won. Total ${t.bold()(`₩${total}`)}.`,
  supplyLabel: 'Supply Amount',
  vatLabel: 'VAT (10%)',
  totalLabel: 'Total Due',
  amount: (n) => `₩${n}`,
  confirmLabel: 'Supplier Confirmation',
  sealed: (name) => `${name} (Seal)`,
  sealText: 'BEHAVON-JSPDFEX SEAL',
  roles: ['Prepared', 'Reviewed', 'Approved', 'Received'],
  signDate: 'Signature / Date',
  terms1: '· Any dispute regarding this statement must be notified within 7 days of the issue date. Absent notice, the contents are deemed accepted.',
  terms2: '· As an electronic issue, this statement is valid without a handwritten signature. The seal is drawn by a vector Custom node and stays crisp at any zoom.',

  coverTitle: 'Transaction Statement (JSON Template Cover)',
  coverMeta: 'Doc No. {{docNo}} · Issued {{issuedAt}} · {{itemCount}} items',
  coverNote: 'This cover page is the PdfNode produced by JSON.parse of a JSON string template followed by {{...}} binding, rendered as is. The renderer does not distinguish VNodes that came from JSX from those that came from JSON.',

  presetTitle: (count, pages) => `Showcase B · Transaction Statement, ${count} items (${pages})`,
  presetDesc: (count) => `B2B transaction statement / invoice: Flow header/footer 1/N, Table autoPageBreak (${count} rows, 2-line cells), totals block with ZBox+Anchor vector seal overlay`,
  pagesFull: '1p · one full page',
  jsonTitle: 'Showcase B · Dynamic JSON Template Cover + 18 items',
  jsonDesc: 'Parse a JSON string template → bind {{fields}} → render the PdfNode as is. Proof that the AST is pure data',
};

type Strings = typeof KO;
const STR: Record<Lang, Strings> = { en: EN, ko: KO };

export interface InvoiceItem { no: number; name: string; desc: string; spec: string; qty: number; unit: number }
export interface InvoiceData {
  docNo: string;
  issuedAt: string;
  dueAt: string;
  supplier: { name: string; ceo: string; regNo: string; address: string; contact: string };
  buyer: { name: string; ceo: string; regNo: string; address: string };
  items: InvoiceItem[];
  note: string;
}

export function makeInvoice(count: number, lang: Lang = 'en'): InvoiceData {
  const s = STR[lang];
  const items: InvoiceItem[] = Array.from({ length: count }, (_, i) => {
    const [name, desc] = s.products[i % s.products.length] as [string, string];
    return { no: i + 1, name, desc, spec: s.specs[i % s.specs.length] as string, qty: 1 + ((i * 7) % 12), unit: [185000, 920000, 12500, 450000, 99000, 600000, 2400000, 38000][i % 8] as number };
  });
  return {
    docNo: `INV-2026-${String(1000 + count).padStart(5, '0')}`,
    issuedAt: '2026-12-08',
    dueAt: '2027-01-07',
    supplier: { name: s.supplier.name, ceo: s.supplier.ceo, regNo: '123-45-67890', address: s.supplier.address, contact: s.supplier.contact },
    buyer: { name: s.buyer.name, ceo: s.buyer.ceo, regNo: '987-65-43210', address: s.buyer.address },
    items,
    note: s.note,
  };
}

const krw = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}`;

/** 벡터 직인: 바깥 원 + 안쪽 원 + 회사명. 이미지 없이 Custom 노드로 그린다 */
function Seal({ size, text }: { size: number; text: string }) {
  return (
    <Custom
      w={size}
      h={size}
      paint={(doc, rect: Rect, ctx: PdfRenderContext) => {
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        doc.saveGraphicsState();
        doc.setGState(doc.GState({ opacity: 0.78 }));
        doc.setDrawColor('#D7263D');
        doc.setLineWidth(ctx.tx(2.2));
        doc.circle(ctx.tx(cx), ctx.tx(cy), ctx.tx(size / 2 - 2), 'S');
        doc.setLineWidth(ctx.tx(1));
        doc.circle(ctx.tx(cx), ctx.tx(cy), ctx.tx(size / 2 - 7), 'S');
        doc.setTextColor('#D7263D');
        doc.setFontSize(ctx.coords.fontPt(size * 0.17));
        const fonts = doc.getFontList();
        const family = fonts.Pretendard ? 'Pretendard' : 'helvetica';
        doc.setFont(family, fonts[family]?.includes('bold') ? 'bold' : 'normal');
        const lines = text.split(' ');
        const lh = size * 0.2;
        lines.forEach((ln, i) => {
          const w = doc.getTextWidth(ln);
          doc.text(ln, ctx.tx(cx) - w / 2, ctx.tx(cy + (i - (lines.length - 1) / 2) * lh + size * 0.06), { baseline: 'alphabetic' });
        });
        doc.restoreGraphicsState();
      }}
    />
  );
}

function PartyBlock({ s, title, name, ceo, regNo, address, extra }: { s: Strings; title: string; name: string; ceo: string; regNo: string; address: string; extra?: string }) {
  return (
    <Col flex={1} gap={4} border="1 solid border" radius={6} p={12}>
      <Text size={10} color="muted" bold>{title}</Text>
      <Text size={14} bold>{name}</Text>
      <Row gap={16}>
        <Text size={10} color="muted">{s.ceoLabel} {ceo}</Text>
        <Text size={10} color="muted">{s.regNoLabel} {regNo}</Text>
      </Row>
      <Text size={10} color="muted">{address}</Text>
      {extra ? <Text size={10} color="muted">{extra}</Text> : null}
    </Col>
  );
}

function InfoCard({ title, children }: { title: string; children?: PdfNode | PdfNode[] | string }) {
  return (
    <Col flex={1} gap={4} bg="surface" radius={8} p={12}>
      <Text size={10} bold color="muted">{title}</Text>
      {children}
    </Col>
  );
}

export function buildInvoice(d: InvoiceData, lang: Lang = 'en'): PdfNode {
  const s = STR[lang];
  const supply = d.items.reduce((sum, it) => sum + it.qty * it.unit, 0);
  const vat = Math.round(supply * 0.1);
  const header = (info: PageStampInfo) => (
    <Col gap={12} pb={16}>
      <Row justify="between" align="end" borderBottom="2.5 solid #1E293B" pb={10}>
        <Col gap={2}>
          <Text size={26} bold>{s.heading}</Text>
          <Text size={11} color="muted">{s.subheading}</Text>
        </Col>
        <Col gap={2} align="end">
          <Text size={11} color="muted">{s.docNoLabel} <Text bold color="text">{d.docNo}</Text></Text>
          <Text size={11} color="muted">{s.issuedLabel} <Text bold color="text">{d.issuedAt}</Text></Text>
          <Text size={11} color="muted">{info.flowPage > 1 ? s.continued(info.page, info.totalPages) : s.totalItems(d.items.length)}</Text>
        </Col>
      </Row>
      {info.flowPage === 1 ? (
        <Row gap={12}>
          <PartyBlock s={s} title={s.supplierTitle} name={d.supplier.name} ceo={d.supplier.ceo} regNo={d.supplier.regNo} address={d.supplier.address} extra={d.supplier.contact} />
          <PartyBlock s={s} title={s.buyerTitle} name={d.buyer.name} ceo={d.buyer.ceo} regNo={d.buyer.regNo} address={d.buyer.address} />
        </Row>
      ) : null}
    </Col>
  );
  const footer = (info: PageStampInfo) => (
    <Col pt={12}>
      <Row justify="between" align="baseline" borderTop="1 solid border" pt={8} gap={16}>
        <Text flex={1} size={9} color="muted">{s.bankLine(d.supplier.name, d.supplier.contact)}</Text>
        <Text size={9} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
      </Row>
    </Col>
  );

  return (
    <Document title={s.docTitle(d.docNo)} author={d.supplier.name} subject={s.docSubject}>
      <Flow margin={{ x: 44, top: 36, bottom: 32 }} gap={14} header={header} footer={footer}>
        <Table<InvoiceItem>
          data={d.items}
          minRowH={48}
          headerH={34}
          headerBg="#1E293B"
          headerColor="inverse"
          zebra
          rowDivider="0.5 solid border"
          border="1 solid #1E293B"
          columns={[
            { header: s.colNo, field: 'no', w: 44, align: 'center', size: 10, color: 'muted' },
            {
              header: s.colItem,
              w: '1fr',
              py: 6,
              cell: (r) => (
                <Col gap={2}>
                  <Text size={11} bold>{r.name}</Text>
                  <Text size={9} color="muted">{r.desc}</Text>
                </Col>
              ),
            },
            { header: s.colSpec, field: 'spec', w: 'auto', align: 'center', size: 10, color: 'muted' },
            { header: s.colQty, field: 'qty', w: 60, align: 'right', size: 11, footer: (rows) => krw(rows.reduce((sum, r) => sum + r.qty, 0)) },
            { header: s.colUnit, field: 'unit', w: 104, align: 'right', size: 11, format: (u: number) => krw(u) },
            { header: s.colSupply, w: 116, align: 'right', size: 11, field: (r) => r.qty * r.unit, format: (v: number) => krw(v), footer: () => krw(supply) },
            { header: s.colVat, w: 96, align: 'right', size: 11, field: (r) => Math.round(r.qty * r.unit * 0.1), format: (v: number) => krw(v), footer: () => krw(vat) },
          ]}
        />

        <Row gap={12} align="start">
          <InfoCard title={s.paymentTitle}>
            <Text size={11}>{s.paymentLine(d.issuedAt, d.dueAt)}</Text>
            <Text size={10} color="muted">{s.paymentNote}</Text>
          </InfoCard>
          <InfoCard title={s.deliveryTitle}>
            <Text size={11}>{s.deliveryLine(d.buyer.address)}</Text>
            <Text size={10} color="muted">{s.warrantyNote}</Text>
          </InfoCard>
        </Row>

        {/* 합계 + 직인 오버레이: Col(keepTogether)이라 페이지 끝에 걸치면 통째로 다음 페이지로 간다 */}
        <Col gap={12}>
          <Row gap={16} align="start">
            <Col flex={1} gap={6} bg="surface" radius={8} p={14}>
              <Text size={11} bold color="muted">{s.noteTitle}</Text>
              <Text size={11} align="justify">{d.note}</Text>
              <Text size={10} color="muted">{s.vatNote(krw(supply + vat))}</Text>
            </Col>
            <ZBox w={420} border="1.5 solid #1E293B" radius={8} p={16}>
              <Col gap={8} w={388}>
                <Row justify="between"><Text size={12} color="muted">{s.supplyLabel}</Text><Text size={12}>{s.amount(krw(supply))}</Text></Row>
                <Row justify="between"><Text size={12} color="muted">{s.vatLabel}</Text><Text size={12}>{s.amount(krw(vat))}</Text></Row>
                <Row justify="between" borderTop="1 solid #1E293B" pt={8}>
                  <Text size={14} bold>{s.totalLabel}</Text>
                  <Text size={18} bold color="primary">{s.amount(krw(supply + vat))}</Text>
                </Row>
                <Row justify="between" align="end" pt={10}>
                  <Text size={10} color="muted">{s.confirmLabel}</Text>
                  <Text size={12}>{s.sealed(d.supplier.name)}</Text>
                </Row>
              </Col>
              <Anchor align="bottom-right" offsetX={-6} offsetY={-4}>
                <Seal size={84} text={s.sealText} />
              </Anchor>
            </ZBox>
          </Row>
          <Grid cols="repeat(4, 1fr)" gap={10}>
            {s.roles.map((role) => (
              <Col gap={6} border="1 solid border" radius={6} p={10} h={88} justify="between">
                <Text size={10} color="muted" bold>{role}</Text>
                <Text size={9} color="muted">{s.signDate}</Text>
              </Col>
            ))}
          </Grid>
          <Section gap={4}>
            <Text size={9} color="muted">{s.terms1}</Text>
            <Text size={9} color="muted">{s.terms2}</Text>
          </Section>
        </Col>
      </Flow>
    </Document>
  );
}

// ---------------------------------------------------------------------------
// 동적 JSON 템플릿: PdfNode는 순수 데이터 → 문자열 템플릿 `{{path}}` 바인딩 후 그대로 렌더
// 템플릿의 리터럴 문구만 언어별로 다르고, `{{필드}}` 자리표시자와 구조는 같다
// ---------------------------------------------------------------------------

export function invoiceCoverTemplateJson(lang: Lang = 'en'): string {
  const s = STR[lang];
  return JSON.stringify(
    {
      type: 'page',
      props: { p: 56, gap: 18 },
      children: [
        { type: 'text', props: { size: 30, bold: true }, children: ['{{title}}'] },
        { type: 'text', props: { size: 12, color: 'muted' }, children: [s.coverMeta] },
        {
          type: 'row',
          props: { gap: 12, pt: 20 },
          children: [
            { type: 'col', props: { flex: 1, bg: 'surface', radius: 8, p: 16, gap: 4 }, children: [{ type: 'text', props: { size: 10, color: 'muted' }, children: [s.supplierTitle] }, { type: 'text', props: { size: 14, bold: true }, children: ['{{supplier.name}}'] }] },
            { type: 'col', props: { flex: 1, bg: 'surface', radius: 8, p: 16, gap: 4 }, children: [{ type: 'text', props: { size: 10, color: 'muted' }, children: [s.buyerTitle] }, { type: 'text', props: { size: 14, bold: true }, children: ['{{buyer.name}}'] }] },
          ],
        },
        { type: 'col', props: { pt: 30 }, children: [{ type: 'text', props: { size: 11, color: 'muted' }, children: [s.coverNote] }] },
      ],
    },
    null,
    2,
  );
}

/** 기본 언어(en) 템플릿. 언어별 템플릿은 invoiceCoverTemplateJson(lang) */
export const INVOICE_COVER_TEMPLATE_JSON = invoiceCoverTemplateJson('en');

function lookup(obj: unknown, path: string): string {
  const v = path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
  return v === undefined || v === null ? '' : String(v);
}

/** `{{a.b}}` 자리표시자를 data 값으로 치환한 새 노드를 만든다 (원본 불변). 모르는 경로는 빈 문자열 */
export function bindTemplate(node: PdfNode, data: Record<string, unknown>): PdfNode {
  const bindStr = (s: string) => s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p: string) => lookup(data, p));
  const bindProps = (props: object) => Object.fromEntries(Object.entries(props).map(([k, v]) => [k, typeof v === 'string' ? bindStr(v) : v]));
  return {
    type: node.type,
    props: bindProps(node.props),
    children: node.children.map((c) => (typeof c === 'string' ? bindStr(c) : bindTemplate(c, data))),
  };
}

export function buildInvoiceWithJsonCover(d: InvoiceData, lang: Lang = 'en'): PdfNode {
  const cover = bindTemplate(JSON.parse(invoiceCoverTemplateJson(lang)) as PdfNode, { ...d, title: STR[lang].coverTitle, itemCount: d.items.length });
  const doc = buildInvoice(d, lang);
  return { ...doc, children: [cover, ...doc.children] };
}

function preset(count: number, pages: Localized): FeatureExample {
  return {
    id: `showcase-b-invoice-${count}`,
    title: { en: EN.presetTitle(count, pages.en), ko: KO.presetTitle(count, pages.ko) },
    description: { en: EN.presetDesc(count), ko: KO.presetDesc(count) },
    build: (_v, lang) => buildInvoice(makeInvoice(count, lang), lang),
  };
}

export const invoiceExamples: FeatureExample[] = [
  preset(5, { en: '1p', ko: '1p' }),
  preset(18, { en: EN.pagesFull, ko: KO.pagesFull }),
  preset(120, { en: '5p', ko: '5p' }),
  {
    id: 'showcase-b-invoice-json-template',
    title: { en: EN.jsonTitle, ko: KO.jsonTitle },
    description: { en: EN.jsonDesc, ko: KO.jsonDesc },
    build: (_v, lang) => buildInvoiceWithJsonCover(makeInvoice(18, lang), lang),
  },
];

export default invoiceExamples;
