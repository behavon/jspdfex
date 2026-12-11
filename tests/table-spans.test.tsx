/**
 * plan/archive/07 — <Table> 헤더 col-span·row-span, row헤더 세로 합치기(왼쪽·오른쪽·가운데 블록), 푸터 단계, 90도 회전
 */
import { describe, it, expect } from 'vitest';
import { jsPDF } from 'jspdf';
import { Document, Page, Flow, Col, Table, Column, Text, TextField, Footnote, Custom, renderPdf, renderPdfToBytes, type PdfNode, type PdfRenderContext, type Rect, type TableSliceGeometry } from 'behavon-jspdfex';
import { latin1, makePageProbe, makeProbe, RAW } from './helpers';

const count = (text: string, s: string) => text.split(s).length - 1;

type Line = [number, number, number, number];
/** 같은 페이지 ctx의 drawLine을 기록한다 (표보다 먼저 그려지는 자리에 둔다) */
function lineSpy(lines: Line[]): PdfNode {
  return Custom({
    h: 0,
    paint: (_doc, _rect: Rect, ctx: PdfRenderContext) => {
      const orig = ctx.drawLine.bind(ctx);
      ctx.drawLine = (x1, y1, x2, y2, spec) => {
        lines.push([x1, y1, x2, y2]);
        orig(x1, y1, x2, y2, spec);
      };
    },
  });
}

describe('헤더 col-span·row-span (규칙 1~3)', () => {
  it('3단계 헤더: 같은 경로는 한 칸, 경로 없는 머리글은 전체 단계, 짧은 경로는 남은 단계, 위아래 같은 이름은 세로로 합친다', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ a: 1 }]} w={1200} afterRender={(_d, g) => geoms.push(g)}>
              <Column header={p.box('L')} field="a" />
              <Column header={p.box('M1')} group={['2025', 'H1']} field="a" />
              <Column header={p.box('M2')} group={['2025', 'H1']} field="a" />
              <Column header={p.box('M7')} group={['2025', 'H2']} field="a" />
              <Column header={p.box('S')} group={['Sum', 'Sum']} field="a" />
              <Column header={p.box('N')} group={['Memo']} field="a" />
            </Table>
          </Page>
        </Document>,
        RAW,
      ),
    );
    // 단계 높이 30 + 30 + 38
    expect(geoms[0]!.rowOffsets[0]).toBe(98);
    expect(count(text, '(2025) Tj')).toBe(1);
    expect(count(text, '(H1) Tj')).toBe(1);
    expect(count(text, '(H2) Tj')).toBe(1);
    expect(count(text, '(Sum) Tj')).toBe(1);
    expect(count(text, '(Memo) Tj')).toBe(1);
    // 칸 안쪽(높이 - padY*2) 가운데에 20px 상자
    expect(p.rects.get('L')!.y).toBe(39); // 0~98
    expect(p.rects.get('M1')!.y).toBe(69); // 60~98
    expect(p.rects.get('S')!.y).toBe(69); // Sum 칸이 0~60, 머리글은 60~98
    expect(p.rects.get('N')!.y).toBe(54); // Memo 0~30, 머리글 30~98
    expect(p.rects.get('M1')!.x).toBe(200 + 8);
  });

  it('떨어진 같은 이름은 두 칸, 엇갈린 경로는 합쳐지지 않는다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ a: 1 }]}>
              <Column header="a" group="G" field="a" />
              <Column header="b" field="a" />
              <Column header="c" group="G" field="a" />
              <Column header="d" group={['A', 'X']} field="a" />
              <Column header="e" group={['B', 'X']} field="a" />
            </Table>
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(count(text, '(G) Tj')).toBe(2);
    expect(count(text, '(X) Tj')).toBe(2);
  });

  it('여러 단계 칸이 걸친 단계 높이 합보다 크면 맨 아래 단계를 늘린다', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ a: 1 }]} afterRender={(_d, g) => geoms.push(g)}>
            <Column header={p.box('tall', { h: 200 })} field="a" />
            <Column header="x" group={['A', 'B']} field="a" />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.rowOffsets[0]).toBe(208);
  });

  it('쪽이 넘어가면 헤더 전체 단계가 반복되고, repeatHeader=false면 첫 조각만', async () => {
    const data = Array.from({ length: 70 }, (_, i) => ({ a: i }));
    const run = async (repeatHeader: boolean) => {
      const geoms: TableSliceGeometry[] = [];
      await renderPdfToBytes(
        <Document>
          <Flow>
            <Table data={data} repeatHeader={repeatHeader} afterRender={(_d, g) => geoms.push(g)}>
              <Column header="m" group={['Y', 'H']} field="a" />
              <Column header="n" group={['Y', 'H']} field="a" />
            </Table>
          </Flow>
        </Document>,
        RAW,
      );
      return geoms;
    };
    const on = await run(true);
    expect(on.length).toBeGreaterThanOrEqual(2);
    expect(on.map((g) => g.rowOffsets[0])).toEqual(on.map(() => 98));
    const off = await run(false);
    expect(off[0]!.rowOffsets[0]).toBe(98);
    expect(off[1]!.rowOffsets[0]).toBe(0);
  });

  it('colDivider는 그룹 칸 안쪽에서 끊긴다', async () => {
    const lines: Line[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Col>
            {lineSpy(lines)}
            <Table data={[{ a: 1 }]} w={400} colDivider="1 #000">
              <Column header="m" group="G" field="a" />
              <Column header="n" group="G" field="a" />
            </Table>
          </Col>
        </Page>
      </Document>,
      RAW,
    );
    const v = lines.filter(([x1, , x2]) => x1 === 200 && x2 === 200);
    // 그룹 단계(0~30)는 건너뛰고 머리글 단계부터 바닥까지 한 줄
    expect(v).toHaveLength(1);
    expect(v[0]![1]).toBe(30);
  });
});

describe('row헤더 세로 합치기 (규칙 4·5)', () => {
  const probeCol = (p: ReturnType<typeof makeProbe>, key: string, extra: Record<string, unknown> = {}) => (
    <Column header={key} field={key} merge cell={(_r: any, i: number) => p.box(`${key}${i}`)} {...extra} />
  );

  it('회귀(BUG-006): field 없는 cell 열에 merge를 줘도 행이 합쳐지지 않는다 (비교할 값이 없다)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ k: 'A' }, { k: 'A' }, { k: 'B' }]}>
            <Column header="c" merge cell={(_r: any, i: number) => p.box(`c${i}`)} />
            <Column header="v" field="k" />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    expect([...p.rects.keys()].sort()).toEqual(['c0', 'c1', 'c2']);
  });

  it('같은 값 3행이 한 칸 (묶음 첫 행 노드만 그려지고 묶음 가운데에 놓인다)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ k: 'A' }, { k: 'A' }, { k: 'A' }, { k: 'B' }]} headerH={40}>
            {probeCol(p, 'k')}
            <Column header="v" field="k" />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    expect(p.rects.has('k0')).toBe(true);
    expect(p.rects.has('k1')).toBe(false);
    expect(p.rects.has('k2')).toBe(false);
    expect(p.rects.has('k3')).toBe(true);
    // 묶음 40~130 (안쪽 44~126, 82px 가운데에 20px)
    expect(p.rects.get('k0')!.y).toBe(44 + 31);
  });

  const blockData = [
    { o: 'A', i: 'x' },
    { o: 'A', i: 'x' },
    { o: 'B', i: 'x' },
  ];
  const expectInnerCut = (p: ReturnType<typeof makeProbe>) => {
    expect(p.rects.has('i0')).toBe(true);
    expect(p.rects.has('i1')).toBe(false);
    expect(p.rects.has('i2')).toBe(true);
  };

  it('왼쪽 블록: 대분류가 바뀌는 곳에서 소분류가 끊긴다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={blockData}>
            {probeCol(p, 'o')}
            {probeCol(p, 'i')}
            <Column header="d" field="i" />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    expectInnerCut(p);
  });

  it('오른쪽(마지막 열) 블록: 오른쪽 열이 바깥', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={blockData}>
            <Column header="d" field="i" />
            {probeCol(p, 'i')}
            {probeCol(p, 'o')}
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    expectInnerCut(p);
  });

  it('가운데 블록: 양옆 데이터 열 사이에서 왼쪽 열이 바깥', async () => {
    const p = makeProbe();
    const lines: Line[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Col>
            {lineSpy(lines)}
            <Table data={blockData} w={400} rowDivider="1 #000">
              <Column header="c" field="i" />
              {probeCol(p, 'o')}
              {probeCol(p, 'i')}
              <Column header="p" field="i" />
            </Table>
          </Col>
        </Page>
      </Document>,
      RAW,
    );
    expectInnerCut(p);
    // 행 0|1 경계(y = 38 + 30): o·i 묶음이 이어지므로 가운데 블록(100~300)을 건너뛴다
    const atY = lines.filter(([, y1, , y2]) => y1 === 68 && y2 === 68).map(([x1, , x2]) => [x1, x2]);
    expect(atY).toEqual([
      [0, 100],
      [300, 400],
    ]);
    // 행 1|2 경계: o는 끊기고 i도 끊긴다 → 한 줄
    const at2 = lines.filter(([, y1, , y2]) => y1 === 98 && y2 === 98).map(([x1, , x2]) => [x1, x2]);
    expect(at2).toEqual([[0, 400]]);
  });

  it('합친 칸 글자가 행 높이 합보다 크면 묶음 마지막 행을 늘린다', async () => {
    const geoms: TableSliceGeometry[] = [];
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ k: 'A' }, { k: 'A' }]} afterRender={(_d, g) => geoms.push(g)}>
            <Column header="k" field="k" merge cell={(_r: any, i: number) => p.box(`t${i}`, { h: 200 })} />
            <Column header="v" field="k" />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    const ro = geoms[0]!.rowOffsets;
    expect(ro[1]! - ro[0]!).toBe(30);
    expect(ro[2]! - ro[1]!).toBe(208 - 30);
  });

  it('페이지에 걸린 묶음은 두 조각 모두에 값을 다시 그린다', async () => {
    const pp = makePageProbe();
    const data = Array.from({ length: 70 }, () => ({ k: 'Z' }));
    await renderPdfToBytes(
      <Document>
        <Flow>
          <Table data={data}>
            <Column header="k" field="k" merge cell={(_r: any, i: number) => pp.box(`z${i}`)} />
            <Column header="v" field="k" />
          </Table>
        </Flow>
      </Document>,
      RAW,
    );
    expect(pp.pagesOf('z0')).toEqual([1, 2]);
  });

  it('zebra 행에 걸친 합친 칸은 칸 안에 줄무늬가 보이지 않게 한 색으로 칠한다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ k: 'A' }, { k: 'A' }, { k: 'A' }]}>
              <Column header="k" field="k" merge />
              <Column header="v" field="k" />
            </Table>
          </Page>
        </Document>,
        RAW,
      ),
    );
    // 묶음 첫 행(짝수)은 zebra가 없으므로 흰색으로 덮는다
    expect(text).toContain('\n1. g\n');
  });
});

describe('푸터 단계 (규칙 6~8)', () => {
  it('배열은 단계, null은 왼쪽 칸에 합침, 맨 왼쪽 null은 오른쪽 칸에, 짧은 배열은 남은 단계를 차지한다', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ a: 1 }]} w={800} afterRender={(_d, g) => geoms.push(g)}>
            <Column header="a" field="a" footer={[p.box('F0'), null]} />
            <Column header="b" field="a" footer={[null, p.box('R1')]} />
            <Column header="c" field="a" footer={[p.box('P')]} />
            <Column header="d" field="a" footer={['x', 'y']} />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    const g = geoms[0]!;
    const footTop = g.rowOffsets[g.rowOffsets.length - 1]!;
    expect(g.bounds.bottom - g.bounds.top - footTop).toBe(60);
    // 0단계: F0이 a~b (null이 왼쪽에 합침)
    // 30px 단계 안쪽(22px) 가운데에 20px 상자 → 위 여백 4 + 1
    expect(p.rects.get('F0')).toMatchObject({ x: 8, w: 400 - 16, y: footTop + 5 });
    // 1단계: a는 null이고 맨 왼쪽이라 오른쪽 R1 칸에 합침
    expect(p.rects.get('R1')).toMatchObject({ x: 8, w: 400 - 16, y: footTop + 30 + 5 });
    // c는 항목 1개 → 0~1단계 차지
    expect(p.rects.get('P')).toMatchObject({ x: 408, y: footTop + 20 });
  });

  it('배열의 빈 자리(undefined)는 null과 달리 합치지 않는 빈 칸이다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ a: 1 }]} w={800}>
            <Column header="a" field="a" footer={[p.box('L')]} />
            {/* eslint-disable-next-line no-sparse-arrays */}
            <Column header="b" field="a" footer={[, 'y'] as never} />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    // L은 a 열 폭(400)만 차지한다 (b의 0단계는 합쳐지지 않은 빈 칸)
    expect(p.rects.get('L')).toMatchObject({ x: 8, w: 400 - 16 });
  });

  it('footer가 배열이 아니면 지금처럼 1단계이고 마지막 조각에만 그린다', async () => {
    const data = Array.from({ length: 70 }, (_, i) => ({ a: i }));
    const geoms: TableSliceGeometry[] = [];
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow>
            <Table data={data} afterRender={(_d, g) => geoms.push(g)}>
              <Column header="a" field="a" footer="Total" />
              <Column header="b" field="a" footer={['Sum', 'All']} />
            </Table>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect(count(text, '(Total) Tj')).toBe(1);
    expect(count(text, '(All) Tj')).toBe(1);
    expect(geoms.length).toBeGreaterThanOrEqual(2);
  });

  it('푸터 구간 colDivider는 합친 칸 안쪽에서 끊긴다', async () => {
    const lines: Line[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Col>
            {lineSpy(lines)}
            <Table data={[{ a: 1 }]} w={400} colDivider="1 #000">
              <Column header="a" field="a" footer="T" />
              <Column header="b" field="a" footer={[null]} />
            </Table>
          </Col>
        </Page>
      </Document>,
      RAW,
    );
    const v = lines.filter(([x1, , x2]) => x1 === 200 && x2 === 200);
    expect(v).toHaveLength(1);
    expect(v[0]![3]).toBe(38 + 30); // 헤더 + 행, 푸터(68~98) 앞에서 멈춤
  });
});

describe('회전 칸 (규칙 9)', () => {
  it('headerVertical 머리글은 글자 폭만큼 단계를 늘리고 칸마다 q … cm … Q로 돌린다', async () => {
    const geoms: TableSliceGeometry[] = [];
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ a: 1 }]} afterRender={(_d, g) => geoms.push(g)}>
              <Column header="A considerably long vertical header" w={24} headerVertical field="a" p={2} />
              <Column header="b" field="a" />
            </Table>
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(geoms[0]!.rowOffsets[0]).toBeGreaterThan(100);
    expect(text).toMatch(/\n0\. 1\. -1\. 0\. [\d.-]+ [\d.-]+ cm\n/);
  });

  it('{ text, vertical } 그룹 원소는 같은 이름 문자열 원소와 한 칸으로 합쳐지고 회전 칸이 된다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ a: 1 }]}>
              <Column header="a" group={[{ text: 'Grp', vertical: true }]} field="a" />
              <Column header="b" group="Grp" field="a" />
            </Table>
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(count(text, '(Grp) Tj')).toBe(1);
    expect(count(text, ' cm\n')).toBeGreaterThanOrEqual(1);
  });

  it('vertical merge 칸 글자가 묶음보다 길면 묶음 마지막 행이 늘어난다', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ k: 'A' }, { k: 'A' }]} afterRender={(_d, g) => geoms.push(g)}>
            <Column header="k" field="k" merge vertical cell={(_r: any, i: number) => p.box(`v${i}`, { w: 150, h: 20 })} />
            <Column header="v" field="k" />
          </Table>
        </Page>
      </Document>,
      RAW,
    );
    const ro = geoms[0]!.rowOffsets;
    expect(ro[2]! - ro[0]!).toBe(158);
  });
});

describe('표 회전 (규칙 10)', () => {
  const wide = Array.from({ length: 70 }, (_, i) => ({ r: `R${i}`, v: i }));
  const cols = Array.from({ length: 14 }, (_, k) => <Column header={`c${k}`} field={k === 0 ? 'r' : 'v'} w={110} footer={k === 0 ? 'end' : undefined} />);

  it('세로 쪽에 돌려 넣는다: 앞뒤로 쪽이 넘어가고 조각 하나가 쪽 하나, 조각 높이 ≤ 쪽 내용 폭', async () => {
    const pp = makePageProbe();
    const geoms: TableSliceGeometry[] = [];
    const res = await renderPdf(
      <Document>
        <Flow>
          {pp.box('before')}
          <Table data={wide} rotate afterRender={(_d, g) => geoms.push(g)}>
            {cols}
          </Table>
          {pp.box('after')}
        </Flow>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics).toEqual([]);
    expect(pp.pagesOf('before')).toEqual([1]);
    const pages = geoms.map((g) => g.page);
    expect(pages[0]).toBe(2);
    expect(new Set(pages).size).toBe(pages.length);
    expect(pp.pagesOf('after')).toEqual([pages[pages.length - 1]! + 1]);
    for (const g of geoms) {
      expect(g.rotated).toBe(true);
      // 돌리기 전 표 폭 = 쪽 내용 높이 (1617), 조각 높이 ≤ 쪽 내용 폭 (1200 - 80)
      expect(g.bounds.right - g.bounds.left).toBeCloseTo(1617, 0);
      expect(g.bounds.bottom - g.bounds.top).toBeLessThanOrEqual(1120 + 0.01);
    }
    expect(geoms.map((g) => g.rowRange[1] - g.rowRange[0]).reduce((s, x) => s + x, 0)).toBe(70);
    // 푸터는 마지막 돌린 쪽에만: 마지막 조각만 rowOffsets 끝과 바닥 사이에 푸터 높이가 있다
    const footH = geoms.map((g) => g.bounds.bottom - g.bounds.top - g.rowOffsets[g.rowOffsets.length - 1]!);
    expect(footH.slice(0, -1).every((h) => h === 0)).toBe(true);
    expect(footH[footH.length - 1]!).toBeGreaterThan(0);
  });

  it('다단 Flow 안에서는 돌리지 않고 TABLE_ROTATE_IN_COLUMNS(warning)를 남긴다', async () => {
    const geoms: TableSliceGeometry[] = [];
    const res = await renderPdf(
      <Document>
        <Flow cols={2}>
          <Table data={wide.slice(0, 5)} rotate afterRender={(_d, g) => geoms.push(g)}>
            <Column header="a" field="r" />
          </Table>
        </Flow>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics.map((d) => [d.code, d.severity])).toEqual([['TABLE_ROTATE_IN_COLUMNS', 'warning']]);
    expect(res.hasOverflow).toBe(false);
    expect(geoms[0]!.rotated).toBe(false);
  });
});

describe('회귀', () => {
  it('BUG-004: Flow에서 돌린 표 노드를 다른 문서의 Page에 다시 쓰면 돌리지 않고 경고를 남긴다 (이전 문서의 폭이 남지 않는다)', async () => {
    const geoms: TableSliceGeometry[] = [];
    const table = (
      <Table data={[{ a: 1 }, { a: 2 }]} rotate afterRender={(_d, g) => geoms.push(g)}>
        <Column header="a" field="a" />
      </Table>
    );
    await renderPdf(<Document><Flow>{table}</Flow></Document>, { onOverflow: () => {} });
    expect(geoms[0]!.rotated).toBe(true);
    geoms.length = 0;
    const res = await renderPdf(<Document><Page p={0}><Col>{table}</Col></Page></Document>, { onOverflow: () => {} });
    expect(geoms[0]!.rotated).toBe(false);
    expect(geoms[0]!.bounds.right - geoms[0]!.bounds.left).toBe(1200);
    expect(res.diagnostics.map((d) => d.code)).toEqual(['TABLE_ROTATE_IN_COLUMNS']);
  });

  it('BUG-005: 회전 칸에 폭 없는 Custom을 넣어도 행 높이가 100만 px이 되지 않는다 (칸 안쪽 폭으로 잰다)', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    const res = await renderPdf(
      <Document>
        <Page p={0}>
          <Table data={[{ a: 1 }]} headerH={40} afterRender={(_d, g) => geoms.push(g)}>
            <Column header={p.box('head')} headerVertical w={60} p={5} field="a" />
            <Column header="b" field="a" />
          </Table>
        </Page>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics).toEqual([]);
    expect(res.pageCount).toBe(1);
    // 머리글 높이 = 칸 안쪽 폭(60 − 5×2 = 50) + 위아래 여백(5×2)
    expect(geoms[0]!.rowOffsets[0]).toBe(60);
  });

  it('group·merge·회전 없고 footer가 배열이 아닌 표는 기존 높이 그대로 (헤더 38, 행 30, footer 30)', async () => {
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ a: 1 }, { a: 2 }]} afterRender={(_d, g) => geoms.push(g)}>
            <Column header="a" field="a" footer="t" />
            <Column header="b" field="a" />
          </Table>
          <Text>x</Text>
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.rowOffsets).toEqual([38, 68, 98]);
    expect(geoms[0]!.bounds.bottom).toBe(128);
    expect(geoms[0]!.rotated).toBe(false);
  });
});

describe('열 너비 합이 표 너비를 넘을 때 (06g 회귀)', () => {
  const rows = Array.from({ length: 3 }, (_, i) => ({ r: `R${i}`, v: i }));
  // 06g를 처음 만들 때의 열: 150 + 88 × 12 + 110 = 1316 > 가로 쪽 내용 폭 1120 (가로 쪽도 가상 폭 1200)
  const fixedCols = [
    <Column header="r" field="r" w={150} />,
    ...Array.from({ length: 12 }, (_, k) => <Column header={`m${k}`} field="v" w={88} />),
    <Column header="t" field="v" w={110} />,
  ];

  it('가로 쪽 Flow에서 고정 폭 열 합 1316 > 1120이면 HORIZONTAL_OVERFLOW(error)를 낸다', async () => {
    const res = await renderPdf(
      <Document>
        <Flow orientation="landscape">
          <Table data={rows}>{fixedCols}</Table>
        </Flow>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics.map((d) => [d.code, d.severity, d.measuredSize, d.limitSize])).toEqual([['HORIZONTAL_OVERFLOW', 'error', 1316, 1120]]);
    expect(res.hasOverflow).toBe(true);
  });

  it("'1fr'·'auto'로 맞춘 같은 표는 진단이 없고 열 합이 표 너비와 같다", async () => {
    const geoms: TableSliceGeometry[] = [];
    const res = await renderPdf(
      <Document>
        <Flow orientation="landscape">
          <Table data={rows} afterRender={(_d, g) => geoms.push(g)}>
            <Column header="r" field="r" w="auto" />
            {Array.from({ length: 12 }, (_, k) => <Column header={`m${k}`} field="v" w="1fr" />)}
            <Column header="t" field="v" w="auto" />
          </Table>
        </Flow>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics).toEqual([]);
    const g = geoms[0]!;
    expect(g.colOffsets[g.colOffsets.length - 1]).toBeCloseTo(g.bounds.right - g.bounds.left, 5);
  });

  it('돌린 표는 표 폭이 쪽 내용 높이(1617)라 같은 고정 폭 열이 넘치지 않는다', async () => {
    const res = await renderPdf(
      <Document>
        <Flow>
          <Table data={rows} rotate>{fixedCols}</Table>
        </Flow>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics).toEqual([]);
  });
});

describe('회귀(BUG-029): 회전 표·회전 칸 안의 링크·폼 영역은 그려진 자리를 따른다', () => {
  type M = [number, number, number, number, number, number];
  /** doc.text 위치를 그 때의 CTM으로 쪽 좌표(위 원점, 문서 단위)로 옮겨 모으고, doc.link 사각형을 모은다 */
  function spy() {
    const texts: Array<{ text: string; x: number; y: number }> = [];
    const links: Array<{ x: number; y: number; w: number; h: number }> = [];
    const factory = () => {
      const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: false });
      const k = doc.internal.scaleFactor;
      const H = doc.internal.pageSize.getHeight();
      let stack: M[] = [];
      const saved: M[][] = [];
      const d = doc as unknown as Record<string, (...a: unknown[]) => unknown>;
      const wrap = (name: string, before: (...a: unknown[]) => void) => {
        const orig = (d[name] as (...a: unknown[]) => unknown).bind(doc);
        d[name] = (...a: unknown[]) => {
          before(...a);
          return orig(...a);
        };
      };
      wrap('saveGraphicsState', () => saved.push([...stack]));
      wrap('restoreGraphicsState', () => (stack = saved.pop() ?? []));
      wrap('setCurrentTransformationMatrix', (m) => {
        const mm = m as { sx: number; shy: number; shx: number; sy: number; tx: number; ty: number };
        stack.push([mm.sx, mm.shy, mm.shx, mm.sy, mm.tx, mm.ty]);
      });
      wrap('text', (t, x, y) => {
        // 사용자 공간(PDF pt, 아래 원점) → 안쪽 cm부터 바깥으로
        let px = (x as number) * k;
        let py = (H - (y as number)) * k;
        for (let i = stack.length - 1; i >= 0; i--) {
          const [a, b, c, dd, e, f] = stack[i]!;
          [px, py] = [a * px + c * py + e, b * px + dd * py + f];
        }
        texts.push({ text: String(t), x: px / k, y: H - py / k });
      });
      wrap('link', (x, y, w, h) => links.push({ x: x as number, y: y as number, w: w as number, h: h as number }));
      return doc;
    };
    return { texts, links, factory };
  }
  const inside = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x - 0.5 && p.x <= r.x + r.w + 0.5 && p.y >= r.y - 0.5 && p.y <= r.y + r.h + 0.5;

  it('회전 표 칸과 회전 칸(vertical)의 링크 사각형이 글자 위치를 덮고 세로로 길다', async () => {
    const { texts, links, factory } = spy();
    const rows = [{ a: 'x' }, { a: 'y' }];
    await renderPdfToBytes(
      <Document>
        <Flow>
          <Table data={rows} rotate>
            <Column header="A" w={300} cell={() => <Text link="https://a.test">LinkA</Text>} />
            <Column header="B" w={120} vertical cell={() => <Text link="https://b.test">LinkB</Text>} />
          </Table>
        </Flow>
      </Document>,
      { paper: factory, onOverflow: () => {} },
    );
    // 바깥 Text의 link는 노드 상자(compiler.ts) 하나만 남는다 (BUG-036): 글자 4개
    expect(links.length).toBe(4);
    for (const name of ['LinkA', 'LinkB']) {
      const drawn = texts.filter((t) => t.text === name);
      expect(drawn.length).toBe(2);
      // 글자의 시작점(기준선 위 조금)이 어느 링크 사각형 안에 있다
      for (const t of drawn) expect(links.some((l) => inside(t, l))).toBe(true);
    }
    // 표 회전: 가로 글자 'LinkA'는 쪽에서 세로로 서므로 링크도 세로로 길다
    const a = links.filter((l) => texts.some((t) => t.text === 'LinkA' && inside(t, l)));
    for (const l of a) expect(l.h).toBeGreaterThan(l.w);
    // 표 회전 + 칸 회전(두 번 돌면 가로): 'LinkB' 링크는 가로로 길다
    const b = links.filter((l) => texts.some((t) => t.text === 'LinkB' && inside(t, l)));
    for (const l of b) expect(l.w).toBeGreaterThan(l.h);
  });

  it('회전 표 칸의 TextField 영역은 쪽에서 세로로 선다 (넓은 필드 → 높은 Rect)', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow>
            <Table data={[{ a: 1 }]} rotate>
              <Column header="F" w={400} cell={() => <TextField name="f1" w={300} h={30} />} />
            </Table>
          </Flow>
        </Document>,
        { ...RAW, onOverflow: () => {} },
      ),
    );
    const m = /\/T \(f1\)[\s\S]*?\/Rect \[([\d. -]+)\]|\/Rect \[([\d. -]+)\][\s\S]*?\/T \(f1\)/.exec(text);
    expect(m).not.toBeNull();
    const [x1, y1, x2, y2] = (m![1] ?? m![2])!.trim().split(/\s+/).map(Number) as [number, number, number, number];
    expect(Math.abs(y2 - y1)).toBeGreaterThan(Math.abs(x2 - x1));
  });

  it('회전 없는 표의 링크는 그대로다', async () => {
    const { texts, links, factory } = spy();
    await renderPdfToBytes(
      <Document>
        <Flow>
          <Table data={[{ a: 1 }]}>
            <Column header="A" w={300} cell={() => <Text link="https://a.test">LinkA</Text>} />
          </Table>
        </Flow>
      </Document>,
      { paper: factory },
    );
    expect(links.length).toBe(1);
    for (const l of links) {
      expect(inside(texts.find((t) => t.text === 'LinkA')!, l)).toBe(true);
      expect(l.w).toBeGreaterThan(l.h);
    }
  });
});

describe('회귀(BUG-034): 셀에 각주가 든 회전 표', () => {
  it('표 폭(돌리기 전)이 각주 예약을 뺀 쪽 내용 높이와 같아 각주 상자와 겹치지 않는다', async () => {
    const geoms: TableSliceGeometry[] = [];
    const rows = Array.from({ length: 40 }, (_, i) => ({ a: i }));
    const res = await renderPdf(
      <Document>
        <Flow>
          <Table data={rows} rotate afterRender={(_d, g) => geoms.push(g)}>
            <Column header="A" w={300} cell={(r: { a: number }) => (r.a === 0 ? <Text>first<Footnote>{'note '.repeat(30)}</Footnote></Text> : <Text>{String(r.a)}</Text>)} />
            <Column header="B" w="1fr" cell={() => <Text>b</Text>} />
          </Table>
        </Flow>
      </Document>,
      { onOverflow: () => {} },
    );
    expect(res.diagnostics).toEqual([]);
    expect(geoms.length).toBeGreaterThan(1);
    const tableW = geoms[0]!.bounds.right - geoms[0]!.bounds.left;
    // 각주 없는 같은 표는 1617 (쪽 내용 높이). 각주 높이만큼 좁다
    expect(tableW).toBeLessThan(1617 - 20);
    for (const g of geoms) expect(g.bounds.right - g.bounds.left).toBeCloseTo(tableW, 3);
  });
});

describe('REV-005: plan/07 테스트 목록 중 빠졌던 것', () => {
  const colW = (g: TableSliceGeometry, ci: number) => g.colOffsets[ci + 1]! - g.colOffsets[ci]!;

  it("여러 열에 걸친 푸터 칸 글자는 'auto' 열 폭에 들어가지 않는다", async () => {
    const run = async (withFooter: boolean) => {
      const p = makeProbe();
      const geoms: TableSliceGeometry[] = [];
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ a: 1 }]} w={1000} afterRender={(_d, g) => geoms.push(g)}>
              <Column header="" w="auto" cell={() => p.box('c', { w: 50 })} {...(withFooter ? { footer: [p.box('wide', { w: 500 })] } : {})} />
              <Column header="" w={100} cell={() => p.box('d', { w: 10 })} {...(withFooter ? { footer: [null] } : {})} />
              <Column header="" w="1fr" field="a" />
            </Table>
          </Page>
        </Document>,
        RAW,
      );
      return colW(geoms[0]!, 0);
    };
    const plain = await run(false);
    expect(await run(true)).toBeCloseTo(plain, 5);
    expect(plain).toBeLessThan(500);
  });

  it("회전 칸은 글자 높이(줄 높이)로 'auto' 열 폭에 들어간다", async () => {
    const run = async (vertical: boolean, w: number, h: number) => {
      const p = makeProbe();
      const geoms: TableSliceGeometry[] = [];
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={[{ a: 1 }]} w={1000} afterRender={(_d, g) => geoms.push(g)}>
              <Column header="" w="auto" vertical={vertical} cell={() => p.box('v', { w, h })} />
              <Column header="" w="1fr" field="a" />
            </Table>
          </Page>
        </Document>,
        RAW,
      );
      return colW(geoms[0]!, 0);
    };
    // 150×20 상자를 돌리면 차지하는 폭은 20: 돌리지 않은 20×150 상자와 같은 열 폭
    const rotated = await run(true, 150, 20);
    expect(rotated).toBeCloseTo(await run(false, 20, 150), 5);
    expect(rotated).toBeLessThan(await run(false, 150, 20));
  });

  it('왼쪽 merge 블록: 묶음 안쪽 행 구분선은 블록 구간에서 끊기고 데이터 열에는 그어진다', async () => {
    const p = makeProbe();
    const lines: Line[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Col>
            {lineSpy(lines)}
            <Table data={blockData2} w={400} rowDivider="1 #000">
              <Column header="o" field="o" merge cell={(_r: any, i: number) => p.box(`o${i}`)} />
              <Column header="i" field="i" merge cell={(_r: any, i: number) => p.box(`i${i}`)} />
              <Column header="d" field="i" />
              <Column header="e" field="i" />
            </Table>
          </Col>
        </Page>
      </Document>,
      RAW,
    );
    // 행 0|1 경계(y = 38 + 30): o·i 묶음이 이어지므로 왼쪽 블록(0~200)을 건너뛴다
    const atY = lines.filter(([, y1, , y2]) => y1 === 68 && y2 === 68).map(([x1, , x2]) => [x1, x2]);
    expect(atY).toEqual([[200, 400]]);
    // 행 1|2 경계: o가 바뀌어 i도 끊긴다 → 한 줄
    const at2 = lines.filter(([, y1, , y2]) => y1 === 98 && y2 === 98).map(([x1, , x2]) => [x1, x2]);
    expect(at2).toEqual([[0, 400]]);
  });

  it('쪽에 걸린 가운데 merge 묶음은 두 조각 모두에 값을 그린다', async () => {
    const pp = makePageProbe();
    const data = Array.from({ length: 70 }, () => ({ o: 'Z', i: 'Z' }));
    await renderPdfToBytes(
      <Document>
        <Flow>
          <Table data={data}>
            <Column header="d" field="o" />
            <Column header="o" field="o" merge cell={(_r: any, i: number) => pp.box(`o${i}`)} />
            <Column header="i" field="i" merge cell={(_r: any, i: number) => pp.box(`i${i}`)} />
            <Column header="e" field="o" />
          </Table>
        </Flow>
      </Document>,
      RAW,
    );
    expect(pp.pagesOf('o0')).toEqual([1, 2]);
    expect(pp.pagesOf('i0')).toEqual([1, 2]);
  });
});

const blockData2 = [
  { o: 'A', i: 'x' },
  { o: 'A', i: 'x' },
  { o: 'B', i: 'x' },
];
