/**
 * Phase 3 — <Table>: 2-Stage 동적 행 높이 · 'auto'/'1fr' 트랙 · zebra · footer · afterRender · autoPageBreak 헤더 반복
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, Flow, Table, Column, Text, renderPdfToBytes, renderPdf, type TableSliceGeometry } from 'behavon-jspdfex';
import { latin1, RAW } from './helpers';

interface Row { name: string; qty: number; note: string }
const rows = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ name: `Item ${i + 1}`, qty: (i + 1) * 3, note: i % 2 ? 'short' : 'a considerably longer note that must wrap inside the cell' }));

describe('Table 기본', () => {
  it('헤더·셀·footer 텍스트가 출력되고 zebra 배경이 홀수 행에 칠해진다', async () => {
    const geoms: TableSliceGeometry[] = [];
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table
              data={rows(4)}
              columns={[
                { header: 'Name', field: 'name', w: '1fr' },
                { header: 'Qty', field: 'qty', w: 80, align: 'right', footer: (d: Row[]) => String(d.reduce((s, r) => s + r.qty, 0)) },
              ]}
              afterRender={(_doc, g) => geoms.push(g)}
            />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(text).toContain('(Name) Tj');
    expect(text).toContain('(Qty) Tj');
    expect(text).toContain('(Item 4) Tj');
    expect(text).toContain('(30) Tj');
    expect((text.match(/0\.98 0\.98 0\.99 rg/g) ?? []).length).toBe(2);
    expect(geoms).toHaveLength(1);
    const g = geoms[0]!;
    expect(g.rowRange).toEqual([0, 4]);
    expect(g.rowOffsets).toHaveLength(5);
    expect(g.colOffsets).toEqual([0, 1200 - 80, 1200]);
    expect(g.bounds.top).toBe(0);
    expect(g.page).toBe(1);
  });

  it('긴 셀은 줄바꿈되어 그 행만 높아진다 (2-Stage)', async () => {
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rows(2)} w={400} columns={[{ header: 'Name', field: 'name', w: 200 }, { header: 'Note', field: 'note', w: '1fr', wrap: true }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    const ro = geoms[0]!.rowOffsets;
    const h1 = ro[1]! - ro[0]!;
    const h2 = ro[2]! - ro[1]!;
    expect(h1).toBeGreaterThan(h2);
    expect(h2).toBe(30);
  });

  it("'auto' 열은 내용 폭(패딩 포함)만 차지하고 1fr이 나머지를 받는다", async () => {
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rows(3)} columns={[{ header: 'Qty', field: 'qty', w: 'auto' }, { header: 'Name', field: 'name', w: '1fr' }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    const co = geoms[0]!.colOffsets;
    expect(co[1]!).toBeGreaterThan(16);
    expect(co[1]!).toBeLessThan(80);
    expect(co[2]).toBe(1200);
  });

  it('<Column> 자식 JSX도 columns 배열과 같은 결과를 낸다', async () => {
    const a = latin1(await renderPdfToBytes(<Document><Page p={0}><Table data={rows(2)} columns={[{ header: 'Name', field: 'name' }, { header: 'Qty', field: 'qty', align: 'right' }]} /></Page></Document>, RAW));
    const b = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={rows(2)}>
              <Column header="Name" field="name" />
              <Column header="Qty" field="qty" align="right" />
            </Table>
          </Page>
        </Document>,
        RAW,
      ),
    );
    const body = (s: string) => s.slice(s.indexOf('stream'), s.indexOf('endstream'));
    expect(body(a)).toBe(body(b));
  });

  it('format·cell 커스텀 셀', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table
              data={rows(1)}
              columns={[
                { header: 'Qty', field: 'qty', format: (v: unknown) => `${v as number} pcs` },
                { header: 'Custom', cell: (r: Row) => <Text bold>{`<${r.name}>`}</Text> },
              ]}
            />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(text).toContain('(3 pcs) Tj');
    expect(text).toContain('(<Item 1>) Tj');
  });
});

describe('Table autoPageBreak (Flow)', () => {
  it('150행은 여러 페이지로 나뉘고 조각마다 헤더가 반복되며 footer는 마지막 조각에만 붙는다', async () => {
    const geoms: TableSliceGeometry[] = [];
    const result = await renderPdf(
      <Document>
        <Flow margin={40}>
          <Table data={rows(150)} columns={[{ header: 'Name', field: 'name', w: '1fr' }, { header: 'Qty', field: 'qty', w: 100, footer: 'SUM' }]} afterRender={(_d, g) => geoms.push(g)} />
        </Flow>
      </Document>,
      { ...RAW, onOverflow: () => {} },
    );
    expect(result.pageCount).toBeGreaterThanOrEqual(3);
    expect(geoms).toHaveLength(result.pageCount);
    expect(geoms[0]!.rowRange[0]).toBe(0);
    expect(geoms[geoms.length - 1]!.rowRange[1]).toBe(150);
    for (let i = 1; i < geoms.length; i++) expect(geoms[i]!.rowRange[0]).toBe(geoms[i - 1]!.rowRange[1]);
    expect(geoms.map((g) => g.page)).toEqual(geoms.map((_, i) => i + 1));
    const text = latin1(new Uint8Array(await result.blob.arrayBuffer()));
    expect((text.match(/\(Name\) Tj/g) ?? []).length).toBe(result.pageCount);
    expect((text.match(/\(SUM\) Tj/g) ?? []).length).toBe(1);
    expect(result.hasOverflow).toBe(false);
  });

  it('autoPageBreak=false면 keepTogether로 취급되어 넘치면 UNBREAKABLE_OVERFLOW', async () => {
    const result = await renderPdf(
      <Document>
        <Flow margin={40}>
          <Table data={rows(150)} autoPageBreak={false} columns={[{ header: 'Name', field: 'name' }]} />
        </Flow>
      </Document>,
      { ...RAW, onOverflow: () => {} },
    );
    expect(result.pageCount).toBe(1);
    expect(result.diagnostics.some((d) => d.code === 'UNBREAKABLE_OVERFLOW')).toBe(true);
  });
});
