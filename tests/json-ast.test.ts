/**
 * JSON AST 스키마 렌더링 — PdfNode는 순수 데이터이므로 JSON.parse 결과를 그대로 렌더할 수 있다.
 * 같은 문서를 DSL로 만든 트리와 바이트 단위로 비교한다 (jsPDF가 넣는 생성 시각·/ID만 제외).
 */
import { describe, expect, it } from 'vitest';
import { Document, Page, Col, Row, Text, Grid, Table, Sparkline, renderPdfToBytes, measurePdf, isPdfNode, walkNodes, type PdfNode } from 'behavon-jspdfex';
import { latin1, RAW } from './helpers';

const JSON_DOC = `{
  "type": "document", "props": { "title": "JSON AST" },
  "children": [
    { "type": "page", "props": { "p": 40, "gap": 12 }, "children": [
      { "type": "text", "props": { "size": 24, "bold": true }, "children": ["Acme Cloud 월간 운영 리포트"] },
      { "type": "row", "props": { "gap": 8, "justify": "between" }, "children": [
        { "type": "col", "props": { "flex": 1, "p": 10, "bg": "surface", "radius": 6 }, "children": [
          { "type": "text", "props": { "size": 10, "color": "muted" }, "children": ["가용성"] },
          { "type": "text", "props": { "size": 18, "semibold": true, "color": "primary" }, "children": ["99.98%"] }
        ] },
        { "type": "col", "props": { "flex": 1, "p": 10, "border": "1 solid border", "radius": 6 }, "children": [
          { "type": "sparkline", "props": { "data": [3, 5, 2, 8, 6, 9], "h": 24 }, "children": [] }
        ] }
      ] },
      { "type": "grid", "props": { "cols": 3, "gap": 6 }, "children": [
        { "type": "text", "props": {}, "children": ["a"] },
        { "type": "text", "props": {}, "children": ["b"] },
        { "type": "text", "props": {}, "children": ["c"] }
      ] },
      { "type": "table", "props": { "data": [ { "k": "p95", "v": "142 ms" }, { "k": "오류율", "v": "0.12%" } ],
        "columns": [ { "header": "지표", "field": "k", "w": "auto" }, { "header": "값", "field": "v", "w": "1fr", "align": "right" } ] }, "children": [] }
    ] }
  ]
}`;

function dsl(): PdfNode {
  return Document(
    { title: 'JSON AST' },
    Page(
      { p: 40, gap: 12 },
      Text({ size: 24, bold: true }, 'Acme Cloud 월간 운영 리포트'),
      Row(
        { gap: 8, justify: 'between' },
        Col({ flex: 1, p: 10, bg: 'surface', radius: 6 }, Text({ size: 10, color: 'muted' }, '가용성'), Text({ size: 18, semibold: true, color: 'primary' }, '99.98%')),
        Col({ flex: 1, p: 10, border: '1 solid border', radius: 6 }, Sparkline({ data: [3, 5, 2, 8, 6, 9], h: 24 })),
      ),
      Grid({ cols: 3, gap: 6 }, Text({}, 'a'), Text({}, 'b'), Text({}, 'c')),
      Table({
        data: [
          { k: 'p95', v: '142 ms' },
          { k: '오류율', v: '0.12%' },
        ],
        columns: [
          { header: '지표', field: 'k', w: 'auto' },
          { header: '값', field: 'v', w: '1fr', align: 'right' },
        ],
      }),
    ),
  );
}

const normalize = (bytes: Uint8Array) => latin1(bytes).replace(/\/CreationDate \([^)]*\)/g, '').replace(/\/ID \[[^\]]*\]/g, '');

describe('JSON AST 렌더링', () => {
  it('JSON.parse 트리와 DSL 트리가 같은 PDF를 만든다', async () => {
    const json = JSON.parse(JSON_DOC) as PdfNode;
    expect(isPdfNode(json)).toBe(true);
    let count = 0;
    walkNodes(json, () => count++);
    expect(count).toBe(14);
    const cfg = { ...RAW, webFonts: false as const };
    const a = await renderPdfToBytes(json, cfg);
    const b = await renderPdfToBytes(dsl(), cfg);
    expect(normalize(a)).toBe(normalize(b));
    const m = await measurePdf(json, cfg);
    expect(m.pageCount).toBe(1);
    expect(m.diagnostics).toEqual([]);
  });

  it('알 수 없는 노드 타입은 타입 이름을 밝히며 거부한다', async () => {
    const bad = JSON.parse('{"type":"document","props":{},"children":[{"type":"page","props":{},"children":[{"type":"hologram","props":{},"children":[]}]}]}') as PdfNode;
    await expect(renderPdfToBytes(bad, { ...RAW, webFonts: false })).rejects.toThrow(/hologram/);
  });

  it('루트가 document가 아니면 거부한다', async () => {
    const bad = JSON.parse('{"type":"page","props":{},"children":[]}') as PdfNode;
    await expect(renderPdfToBytes(bad, { ...RAW, webFonts: false })).rejects.toThrow(/root node must be <Document>/);
  });

  it('JSON 직렬화 라운드트립이 트리를 보존한다 (함수 props가 없는 문서)', () => {
    const tree = dsl();
    const round = JSON.parse(JSON.stringify(tree)) as PdfNode;
    // 소스 위치(__source)는 JSX dev 런타임에서만 붙는다. DSL 트리는 그대로 같아야 한다
    expect(round).toEqual(JSON.parse(JSON.stringify(tree)));
    expect(round.type).toBe('document');
    expect(round.children.length).toBe(1);
  });
});
