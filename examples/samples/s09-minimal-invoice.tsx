/**
 * Sample 09 — 미니멀 인보이스 (A4 1페이지)
 *
 * 재현한 양식: 큰 제목 + 번호/날짜, 청구 대상·발행자 2단, 두 줄 설명 품목 표, "무상" 배지, 소계·할인·합계, 감사 문구 푸터.
 * 회사·품목·금액은 모두 가상이다.
 *  - 표 테두리를 없애고 행 구분선만 남겨 여백 중심으로 조판
 *  - 품목 셀은 cell 렌더러로 이름 + 설명 2줄 (2-Stage 행 높이)
 */
import { Col, Row, Text, Table, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from '../features/types';
import { designHeight, CSS_PX } from './shared';

interface Strings {
  docTitle: string;
  author: string;
  heading: string;
  invoiceNo: string;
  issued: string;
  due: string;
  billTo: string;
  client: { name: string; addr: string; contact: string };
  issuer: string;
  studio: { name: string; addr: string; reg: string };
  items: Array<{ name: string; desc: string }>;
  free: string;
  cols: { item: string; qty: string; unit: string; amount: string };
  subtotal: string;
  discount: string;
  total: string;
  thanks: string;
  bank: string;
  contact: string;
}

const KO: Strings = {
  docTitle: '청구서 2026-0142',
  author: '미르 디자인 스튜디오',
  heading: '청구서',
  invoiceNo: 'Invoice No. 2026-0142',
  issued: '발행일 2026년 12월 8일',
  due: '지급 기한 2026년 12월 22일',
  billTo: '청구 대상',
  client: { name: '보라책방 주식회사', addr: '서울특별시 마포구 양화로 00길 12, 3층', contact: '담당 윤보라 · accounts@borabooks.example' },
  issuer: '발행자',
  studio: { name: '미르 디자인 스튜디오', addr: '경기도 파주시 회동길 000, 2층', reg: '사업자등록번호 000-00-00000 · hello@mireu.example' },
  items: [
    { name: '브랜드 아이덴티티 디자인', desc: '로고 3안 · 컬러 시스템 · 타이포그래피 가이드' },
    { name: '웹사이트 UI 디자인 (6화면)', desc: '메인 · 소개 · 제품 목록/상세 · 문의 · 404' },
    { name: 'SNS 템플릿 세트', desc: '인스타그램 피드 12종 · 스토리 6종' },
    { name: '1차 수정 (2회)', desc: '계약에 포함된 수정 2회분' },
    { name: '명함 · 봉투 인쇄 데이터', desc: '인쇄소 전달용 CMYK 데이터, 재단선 포함' },
  ],
  free: '무상',
  cols: { item: '항목', qty: '수량', unit: '단가', amount: '금액' },
  subtotal: '소계',
  discount: '할인 (장기 고객 10%)',
  total: '합계 (부가세 포함)',
  thanks: '감사합니다.',
  bank: '입금 계좌: 한울은행 000-000000-00000 (예금주 미르디자인스튜디오)',
  contact: 'mireu.example · 031-000-0000',
};

const EN: Strings = {
  docTitle: 'Invoice 2026-0142',
  author: 'Mireu Design Studio',
  heading: 'Invoice',
  invoiceNo: 'Invoice No. 2026-0142',
  issued: 'Issued December 8, 2026',
  due: 'Due December 22, 2026',
  billTo: 'Bill to',
  client: { name: 'Bora Books Co., Ltd.', addr: '12 Yanghwa-ro 00-gil, 3F, Mapo-gu, Seoul', contact: 'Attn. Bora Yoon · accounts@borabooks.example' },
  issuer: 'From',
  studio: { name: 'Mireu Design Studio', addr: '000 Hoedong-gil, 2F, Paju-si, Gyeonggi-do', reg: 'Business Reg. No. 000-00-00000 · hello@mireu.example' },
  items: [
    { name: 'Brand Identity Design', desc: 'Logo (3 concepts) · color system · typography guide' },
    { name: 'Website UI Design (6 screens)', desc: 'Home · About · Product list/detail · Contact · 404' },
    { name: 'Social Media Template Set', desc: '12 Instagram feed posts · 6 stories' },
    { name: 'First Revision Round (2 rounds)', desc: 'Two revision rounds included in the contract' },
    { name: 'Business Card & Envelope Print Files', desc: 'CMYK print-ready files with crop marks' },
  ],
  free: 'Free',
  cols: { item: 'Item', qty: 'Qty', unit: 'Unit price', amount: 'Amount' },
  subtotal: 'Subtotal',
  discount: 'Discount (loyal client 10%)',
  total: 'Total (VAT included)',
  thanks: 'Thank you.',
  bank: 'Bank transfer: Hanul Bank 000-000000-00000 (Mireu Design Studio)',
  contact: 'mireu.example · 031-000-0000',
};

const STR: Record<Lang, Strings> = { en: EN, ko: KO };

interface Item { name: string; desc: string; qty: number; unit: number; free?: boolean }

/** 수량·단가는 언어와 무관 — 이름·설명은 STR[lang].items에서 같은 순서로 합친다 */
const ITEM_NUMS: Array<Pick<Item, 'qty' | 'unit' | 'free'>> = [
  { qty: 1, unit: 2400000 },
  { qty: 6, unit: 350000 },
  { qty: 1, unit: 480000 },
  { qty: 2, unit: 0, free: true },
  { qty: 1, unit: 150000 },
];

const krw = (n: number) => `₩${n.toLocaleString('ko-KR')}`;

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const items: Item[] = ITEM_NUMS.map((it, i) => ({ ...it, name: s.items[i]?.name ?? '', desc: s.items[i]?.desc ?? '' }));
  const subtotal = items.reduce((acc, it) => acc + it.qty * it.unit, 0);
  const discount = Math.round(subtotal * 0.1);
  const total = subtotal - discount;
  const PAD = 60;
  const footerH = 80;
  const bodyH = designHeight(v, CSS_PX.a4) - PAD * 2 - footerH;

  return (
    <Document title={s.docTitle} author={s.author}>
      <Page p={PAD} gap={0}>
        <Col h={bodyH} gap={30}>
          <Row justify="between" align="end">
            <Col gap={6}>
              <Text size={54} weight="normal" color="#111827">{s.heading}</Text>
              <Text size={13} color="muted">{s.invoiceNo}</Text>
            </Col>
            <Col gap={4} align="end">
              <Text size={12} color="muted">{s.issued}</Text>
              <Text size={12} color="muted">{s.due}</Text>
            </Col>
          </Row>

          <Row gap={40}>
            <Col flex={1} gap={6}>
              <Text size={11} bold color="muted">{s.billTo}</Text>
              <Text size={14} semibold>{s.client.name}</Text>
              <Text size={12} color="#374151">{s.client.addr}</Text>
              <Text size={12} color="#374151">{s.client.contact}</Text>
            </Col>
            <Col flex={1} gap={6}>
              <Text size={11} bold color="muted">{s.issuer}</Text>
              <Text size={14} semibold>{s.studio.name}</Text>
              <Text size={12} color="#374151">{s.studio.addr}</Text>
              <Text size={12} color="#374151">{s.studio.reg}</Text>
            </Col>
          </Row>

          <Table<Item>
            data={items}
            headerBg="#FFFFFF"
            headerColor="#6B7280"
            headerSize={11}
            headerDivider="1 solid #111827"
            rowDivider="0.5 solid #E5E7EB"
            minRowH={52}
            columns={[
              {
                header: s.cols.item,
                w: '1fr',
                cell: (it) => (
                  <Row gap={10} align="center" py={6}>
                    <Col gap={3} flex={1}>
                      <Text size={13} semibold>{it.name}</Text>
                      <Text size={11} color="muted">{it.desc}</Text>
                    </Col>
                    {it.free ? (
                      <Row bg="#DCFCE7" radius={10} px={10} py={3}>
                        <Text size={10} bold color="#15803D">{s.free}</Text>
                      </Row>
                    ) : null}
                  </Row>
                ),
              },
              { header: s.cols.qty, field: 'qty', w: 60, align: 'right', size: 12 },
              { header: s.cols.unit, field: 'unit', w: 110, align: 'right', size: 12, format: (n: number) => krw(n) },
              { header: s.cols.amount, field: (it) => it.qty * it.unit, w: 120, align: 'right', size: 12, bold: true, format: (n: number) => krw(n) },
            ]}
          />

          <Row justify="end">
            <Col w={300} gap={10}>
              <Row justify="between"><Text size={12} color="muted">{s.subtotal}</Text><Text size={12}>{krw(subtotal)}</Text></Row>
              <Row justify="between"><Text size={12} color="muted">{s.discount}</Text><Text size={12} color="#B91C1C">{`- ${krw(discount)}`}</Text></Row>
              <Col h={1} bg="#111827" />
              <Row justify="between" align="end"><Text size={13} bold>{s.total}</Text><Text size={24} bold>{krw(total)}</Text></Row>
            </Col>
          </Row>
        </Col>

        <Col h={footerH} justify="end" gap={8}>
          <Col h={1} bg="#E5E7EB" />
          <Row justify="between" align="end">
            <Col gap={2}>
              <Text size={13} semibold>{s.thanks}</Text>
              <Text size={11} color="muted">{s.bank}</Text>
            </Col>
            <Text size={11} color="muted">{s.contact}</Text>
          </Row>
        </Col>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-09-minimal-invoice',
  title: { en: 'Sample 09 · Minimal Invoice', ko: 'Sample 09 · 미니멀 인보이스' },
  description: {
    en: 'Whitespace-led one-page invoice: large title, two-column parties block, borderless item table (two-line descriptions + Free badge), totals block, bottom footer.',
    ko: '여백 중심 1페이지 청구서: 큰 제목, 2단 당사자 블록, 테두리 없는 품목 표(2줄 설명 + 무상 배지), 합계 블록, 바닥 푸터.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
