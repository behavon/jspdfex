/**
 * Guide example 35 — Rendering API
 *
 * One page with a table of the five render functions, in the same order as docs/en/35-rendering-api.md:
 *  1. downloadPdf   2. renderPdf   3. renderPdfToBlob   4. renderPdfToBytes   5. measurePdf
 *  6. the fields of the result object they share
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Text, Table, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 35 — Rendering API',
  heading: '35 · Rendering API',
  intro: '같은 트리와 같은 설정을 받는 다섯 함수입니다. 무엇을 돌려주는지와 어디서 쓰는지만 다릅니다.',
  cap1: '1–5. 다섯 함수 — 돌려주는 값과 쓰는 자리',
  cap2: '6. 결과 객체의 필드 — renderPdf는 blob을 더해 돌려준다',
  col: { fn: '함수', returns: '돌려주는 값', pdf: 'PDF 생성', where: '어디서 쓰나' },
  rows: [
    { n: '1', fn: 'downloadPdf(tree, fileName, config?)', returns: 'MeasurePdfResult', pdf: '예 — 바로 다운로드', where: '브라우저에서 "PDF 저장" 버튼' },
    { n: '2', fn: 'renderPdf(tree, config?)', returns: 'RenderPdfResult (blob + 결과 필드)', pdf: '예', where: '브라우저에서 미리보기(iframe)와 진단을 함께 볼 때' },
    { n: '3', fn: 'renderPdfToBlob(tree, config?)', returns: 'Blob', pdf: '예', where: 'Blob만 필요할 때 (업로드, URL.createObjectURL)' },
    { n: '4', fn: 'renderPdfToBytes(tree, config?)', returns: 'Uint8Array', pdf: '예', where: 'Node(파일 저장)·Web Worker(postMessage 전송)' },
    { n: '5', fn: 'measurePdf(tree, config?)', returns: 'MeasurePdfResult', pdf: '아니오 — 레이아웃만', where: '테스트·CI에서 페이지 수와 넘침 확인' },
  ],
  fieldCol: { field: '필드', type: '타입', meaning: '뜻', who: '있는 함수' },
  fields: [
    { field: 'pageCount', type: 'number', meaning: '출력된 페이지 수 (pages 필터 적용 후)', who: '1 · 2 · 5' },
    { field: 'totalPages', type: 'number', meaning: '레이아웃이 만든 전체 페이지 수 (pages 필터 전)', who: '1 · 2 · 5' },
    { field: 'diagnostics', type: 'LayoutDiagnostic[]', meaning: '넘침(error)과 경고(warning) 진단 목록. 비어 있으면 모두 들어맞고 경고도 없는 것', who: '1 · 2 · 5' },
    { field: 'hasOverflow', type: 'boolean', meaning: "severity가 'error'인 진단이 있으면 true (경고는 세지 않음)", who: '1 · 2 · 5' },
    { field: 'blob', type: 'Blob', meaning: 'application/pdf 바이트', who: '2' },
  ],
  exampleTitle: '35 · Rendering API',
  exampleDescription: 'downloadPdf·renderPdf·renderPdfToBlob·renderPdfToBytes·measurePdf의 반환값과 용도 표',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 35 — Rendering API',
  heading: '35 · Rendering API',
  intro: 'Five functions that take the same tree and the same config. They differ only in what they return and where you use them.',
  cap1: '1–5. The five functions — what they return and where they belong',
  cap2: '6. Fields of the result object — renderPdf adds the blob',
  col: { fn: 'Function', returns: 'Returns', pdf: 'Makes a PDF', where: 'Where to use it' },
  rows: [
    { n: '1', fn: 'downloadPdf(tree, fileName, config?)', returns: 'MeasurePdfResult', pdf: 'Yes — downloads at once', where: 'A "Save PDF" button in the browser' },
    { n: '2', fn: 'renderPdf(tree, config?)', returns: 'RenderPdfResult (blob + result fields)', pdf: 'Yes', where: 'Browser preview (iframe) together with the diagnostics' },
    { n: '3', fn: 'renderPdfToBlob(tree, config?)', returns: 'Blob', pdf: 'Yes', where: 'When only a Blob is needed (upload, URL.createObjectURL)' },
    { n: '4', fn: 'renderPdfToBytes(tree, config?)', returns: 'Uint8Array', pdf: 'Yes', where: 'Node (write a file) and Web Workers (postMessage)' },
    { n: '5', fn: 'measurePdf(tree, config?)', returns: 'MeasurePdfResult', pdf: 'No — layout only', where: 'Tests and CI: page count and overflow checks' },
  ],
  fieldCol: { field: 'Field', type: 'Type', meaning: 'Meaning', who: 'Returned by' },
  fields: [
    { field: 'pageCount', type: 'number', meaning: 'Pages in the output (after the pages filter)', who: '1 · 2 · 5' },
    { field: 'totalPages', type: 'number', meaning: 'Pages the layout produced (before the pages filter)', who: '1 · 2 · 5' },
    { field: 'diagnostics', type: 'LayoutDiagnostic[]', meaning: 'Overflow (error) and warning diagnostics. Empty means everything fit and there is no warning', who: '1 · 2 · 5' },
    { field: 'hasOverflow', type: 'boolean', meaning: "true when a diagnostic has severity 'error' (warnings are not counted)", who: '1 · 2 · 5' },
    { field: 'blob', type: 'Blob', meaning: 'The application/pdf bytes', who: '2' },
  ],
  exampleTitle: '35 · Rendering API',
  exampleDescription: 'A table of downloadPdf, renderPdf, renderPdfToBlob, renderPdfToBytes and measurePdf: return values and where to use each',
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

function buildRenderingGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Table
            data={s.rows}
            zebra
            columns={[
              { header: '#', field: 'n', w: 30, align: 'center', color: 'muted' },
              { header: s.col.fn, field: 'fn', w: 300, bold: true },
              { header: s.col.returns, field: 'returns', w: 220 },
              { header: s.col.pdf, field: 'pdf', w: 170 },
              { header: s.col.where, field: 'where', w: '1fr' },
            ]}
          />
        </Card>

        <Card caption={s.cap2}>
          <Table
            data={s.fields}
            zebra
            columns={[
              { header: s.fieldCol.field, field: 'field', w: 130, bold: true },
              { header: s.fieldCol.type, field: 'type', w: 180, color: 'muted' },
              { header: s.fieldCol.meaning, field: 'meaning', w: '1fr' },
              { header: s.fieldCol.who, field: 'who', w: 110, align: 'center' },
            ]}
          />
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-35-rendering-api',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildRenderingGuide(lang),
};

export default example;
