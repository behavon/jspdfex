/**
 * Table 감사 — 기대값은 docs/{ko,en}/16-table.md와 손 계산으로 독립 도출한다 (현재 출력 복사 금지).
 *
 * 상수: A4 pt(595.28 × 841.89), designWidth 1200 → 1 Virtual px = 595.28/1200 pt.
 *   PAGE_H = 841.89 / PT = 1697.13 px, Flow margin 40 → 콘텐츠 1617.13 px, 콘텐츠 바닥 1657.13 px.
 *   기본 headerH 38, minRowH 30, padX 8, padY 4, theme small 12 × lineHeight 1.38 = 16.56 (한 줄 텍스트는 30/38 미만).
 * 콘텐츠 스트림(compress:false): 채우기 "r g b rg\n x yTop w -h re", 선 "r g b RG\n w w\n x1 y1 m x2 y2 l". yTop = 841.89 − y·PT.
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, Flow, Col, Table, renderPdf, renderPdfToBytes, type TableSliceGeometry } from 'behavon-jspdfex';
import { latin1, RAW, makeProbe, makePageProbe } from './helpers';

const PT = 595.28 / 1200;
const PAGE_PT = 841.89;
const PAGE_H = PAGE_PT / PT; // 1697.13
const CONTENT_H = PAGE_H - 80; // 1617.13
const CONTENT_BOTTOM = PAGE_H - 40; // 1657.13
const r2 = (n: number) => Math.round(n * 100) / 100;
const N = '(-?[\\d.]+)';

interface PxRect { x: number; y: number; w: number; h: number }
interface PxLine { x1: number; y1: number; x2: number; y2: number }

/** 지정 색(0..1 rgb)으로 채운 사각형들 (Virtual px) */
function fillsOf(text: string, rgb: [number, number, number]): PxRect[] {
  const re = new RegExp(`${N} ${N} ${N} rg\\s+${N} ${N} ${N} ${N} re`, 'g');
  const out: PxRect[] = [];
  for (const m of text.matchAll(re)) {
    const c = [m[1], m[2], m[3]].map(Number);
    if (c.some((v, i) => Math.abs(v - rgb[i]!) > 0.011)) continue;
    const [X, Y, W, H] = [m[4], m[5], m[6], m[7]].map(Number) as [number, number, number, number];
    out.push({ x: r2(X / PT), y: r2((PAGE_PT - Y) / PT), w: r2(W / PT), h: r2(-H / PT) });
  }
  return out;
}

/** 지정 색으로 그은 선들 (Virtual px) */
function linesOf(text: string, rgb: [number, number, number]): PxLine[] {
  const re = new RegExp(`${N} ${N} ${N} RG\\s+${N} w\\s+${N} ${N} m\\s+${N} ${N} l`, 'g');
  const out: PxLine[] = [];
  for (const m of text.matchAll(re)) {
    const c = [m[1], m[2], m[3]].map(Number);
    if (c.some((v, i) => Math.abs(v - rgb[i]!) > 0.011)) continue;
    const [x1, y1, x2, y2] = [m[5], m[6], m[7], m[8]].map(Number) as [number, number, number, number];
    out.push({ x1: r2(x1 / PT), y1: r2((PAGE_PT - y1) / PT), x2: r2(x2 / PT), y2: r2((PAGE_PT - y2) / PT) });
  }
  return out;
}

const countRe = (text: string) => (text.match(/ re\s/g) ?? []).length;
const RED: [number, number, number] = [1, 0, 0];
const GREEN: [number, number, number] = [0, 1, 0];
const BLUE: [number, number, number] = [0, 0, 1];
const ZEBRA: [number, number, number] = [0.98, 0.98, 0.99]; // #FAFBFD

interface R { i: number; h: number }
const rowsOf = (n: number, h = 20): R[] => Array.from({ length: n }, (_, i) => ({ i, h }));

describe('Table 감사 — 행 높이·패딩 (Page p=0, 표 상단 y=0)', () => {
  it('행 높이 = max(minRowH 30, 셀 높이 + 2·padY 4); 헤더는 38 → rowOffsets [38, 96, 126, 156]', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[{ i: 0, h: 50 }, { i: 1, h: 10 }, { i: 2, h: 22 }]} columns={[{ header: 'A', cell: (r: R) => p.box(`c${r.i}`, { h: r.h }) }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    // 50+8=58, 10+8=18→30, 22+8=30→30
    expect(geoms[0]!.rowOffsets).toEqual([38, 96, 126, 156]);
    // 셀 내용은 (innerH − ch)/2 만큼 내려간다 (기본 valign middle): 행0 innerH 50, ch 50 → dy 0 → y=38+4
    expect(p.rects.get('c0')).toEqual({ x: 8, y: 42, w: 1184, h: 50 });
    // 행1: innerH 22, ch 10 → dy 6 → y = 96 + 4 + 6
    expect(p.rects.get('c1')).toEqual({ x: 8, y: 106, w: 1184, h: 10 });
  });

  it('px·py: 행 높이 = 20 + 2·10 = 40, 셀 x = padX 20, 폭 = 300 − 40', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rowsOf(1)} columns={[{ header: 'A', w: 300, px: 20, py: 10, cell: (r: R) => p.box('c', { h: r.h }) }, { header: 'B', field: 'i' }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.rowOffsets).toEqual([38, 78]);
    expect(p.rects.get('c')).toEqual({ x: 20, y: 48, w: 260, h: 20 });
  });

  it('열의 p 단축(docs: `p`, `px`, `py` 셀 패딩)이 셀 패딩에 반영된다 (px·py 기본값이 p를 덮지 않는다)', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rowsOf(1)} columns={[{ header: 'A', w: 300, p: 12, cell: (r: R) => p.box('c', { h: r.h }) }, { header: 'B', field: 'i' }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    // p=12 → padX=padY=12: 행 높이 = 20 + 24 = 44, 셀 x = 12, 폭 = 300 − 24 = 276.
    // 머리글 셀도 같은 열 패딩을 쓰므로 머리글 높이 = max(headerH 38, 글자 높이 + 24) (문서 16: headerH는 '최소 높이')
    const [headH, end] = geoms[0]!.rowOffsets as [number, number];
    expect(headH).toBeGreaterThanOrEqual(38);
    expect(Math.round((end - headH) * 100) / 100).toBe(44);
    expect(p.rects.get('c')).toEqual({ x: 12, y: headH + 12, w: 276, h: 20 });
  });

  it('headerH 50 · minRowH 40 → rowOffsets [50, 90, 130]', async () => {
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rowsOf(2, 10)} headerH={50} minRowH={40} columns={[{ header: 'A', field: 'i' }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.rowOffsets).toEqual([50, 90, 130]);
  });
});

describe('Table 감사 — 열 폭 트랙', () => {
  it('100px + 1fr + 2fr (표 1200) → [100, 366.67, 733.33]; 셀 x = 오프셋 + 8, 폭 = 트랙 − 16', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rowsOf(1)} columns={[{ header: 'A', field: 'i', w: 100 }, { header: 'B', field: 'i', w: '1fr' }, { header: 'C', w: '2fr', cell: (r: R) => p.box('c', { h: r.h }) }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    const co = geoms[0]!.colOffsets;
    expect(co).toHaveLength(4);
    expect(co[0]).toBe(0);
    expect(co[1]).toBe(100);
    expect(co[2]).toBeCloseTo(100 + 1100 / 3, 6);
    expect(co[3]).toBe(1200);
    const c = p.rects.get('c')!;
    expect(c.x).toBeCloseTo(100 + 1100 / 3 + 8, 2);
    expect(c.w).toBeCloseTo(2200 / 3 - 16, 2);
  });

  it("'auto' 열 폭 = max(헤더 노드 폭, 셀 노드 폭) + 2·padX = 116; 1fr이 1084", async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table
            data={rowsOf(2)}
            columns={[
              { header: p.box('hdr', { w: 50, h: 10 }), w: 'auto', cell: (r: R) => p.box(`a${r.i}`, { w: 100, h: r.h }) },
              { header: 'B', w: '1fr', cell: (r: R) => p.box(`b${r.i}`, { h: r.h }) },
            ]}
            afterRender={(_d, g) => geoms.push(g)}
          />
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.colOffsets).toEqual([0, 116, 1200]);
    expect(p.rects.get('a0')).toMatchObject({ x: 8, w: 100 });
    expect(p.rects.get('b0')).toMatchObject({ x: 124, w: 1068 });
    // 헤더 노드: innerH 30, ch 10 → dy 10 → y = 4 + 10.
    // 폭: paint는 셀 노드에 열 안쪽 폭(116 − 16 = 100)을 그대로 넘기므로(table.ts paintRow) 측정 폭 50이 아니라 100으로 그려진다 (edge, 문서 약속 없음)
    expect(p.rects.get('hdr')).toEqual({ x: 8, y: 14, w: 100, h: 10 });
  });

  it('w=600에 1fr·1fr → [300, 300]; 트랙 합 = 표 폭', async () => {
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rowsOf(1)} w={600} columns={[{ header: 'A', field: 'i' }, { header: 'B', field: 'i' }]} afterRender={(_d, g) => geoms.push(g)} />
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.colOffsets).toEqual([0, 300, 600]);
    expect(geoms[0]!.bounds).toMatchObject({ left: 0, right: 600 });
  });
});

describe('Table 감사 — valign', () => {
  it('행 innerH 50(셀 h 50 기준), 셀 h 20: top y=42, middle y=57, bottom y=72', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table
            data={rowsOf(1)}
            columns={[
              { header: 'T', cell: () => p.box('tall', { h: 50 }) },
              { header: 'A', valign: 'top', cell: () => p.box('top', { h: 20 }) },
              { header: 'B', valign: 'middle', cell: () => p.box('mid', { h: 20 }) },
              { header: 'C', valign: 'bottom', cell: () => p.box('bot', { h: 20 }) },
            ]}
          />
        </Page>
      </Document>,
      RAW,
    );
    // 행 y = 38, 행 높이 58, innerH = 50
    expect(p.rects.get('top')!.y).toBe(38 + 4);
    expect(p.rects.get('mid')!.y).toBe(38 + 4 + 15);
    expect(p.rects.get('bot')!.y).toBe(38 + 4 + 30);
    expect(p.rects.get('top')!.h).toBe(20);
  });
});

describe('Table 감사 — 배경·구분선 (콘텐츠 스트림 사각형·선 좌표)', () => {
  it('zebra 기본: 2·4번째 행(인덱스 1·3)에 #FAFBFD, rect = (0, 68/128, 1200, 30)', async () => {
    const text = latin1(await renderPdfToBytes(<Document><Page p={0}><Table data={rowsOf(4)} columns={[{ header: 'A', field: 'i' }]} /></Page></Document>, RAW));
    expect(fillsOf(text, ZEBRA)).toEqual([
      { x: 0, y: 68, w: 1200, h: 30 },
      { x: 0, y: 128, w: 1200, h: 30 },
    ]);
  });

  it('zebra="#FF0000"은 그 색으로 2개, zebra={false}면 사각형은 headerBg 1개만', async () => {
    const red = latin1(await renderPdfToBytes(<Document><Page p={0}><Table data={rowsOf(4)} zebra="#FF0000" columns={[{ header: 'A', field: 'i' }]} /></Page></Document>, RAW));
    expect(fillsOf(red, RED).map((r) => r.y)).toEqual([68, 128]);
    expect(fillsOf(red, ZEBRA)).toHaveLength(0);
    const off = latin1(await renderPdfToBytes(<Document><Page p={0}><Table data={rowsOf(4)} zebra={false} columns={[{ header: 'A', field: 'i' }]} /></Page></Document>, RAW));
    expect(countRe(off)).toBe(1);
    expect(fillsOf(off, [0.91, 0.93, 0.95])).toEqual([{ x: 0, y: 0, w: 1200, h: 38 }]); // #E8ECF2
  });

  it('headerBg는 (0,0,1200,38) 1개; 열 bg는 데이터 행마다 열 rect(헤더 행 제외)', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={rowsOf(2)} zebra={false} headerBg="#00FF00" columns={[{ header: 'A', field: 'i', w: 300, bg: '#0000FF' }, { header: 'B', field: 'i' }]} />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(fillsOf(text, GREEN)).toEqual([{ x: 0, y: 0, w: 1200, h: 38 }]);
    expect(fillsOf(text, BLUE)).toEqual([
      { x: 0, y: 38, w: 300, h: 30 },
      { x: 0, y: 68, w: 300, h: 30 },
    ]);
  });

  it('rowDivider: 헤더 아래(38)와 행 사이(68, 98)에만, 마지막 행 뒤에는 없음; footer가 있으면 footer 위(128)에도', async () => {
    const cols = [{ header: 'A', field: 'i' as const }];
    const a = latin1(await renderPdfToBytes(<Document><Page p={0}><Table data={rowsOf(3)} rowDivider="1 solid #00FF00" columns={cols} /></Page></Document>, RAW));
    expect(linesOf(a, GREEN)).toEqual([
      { x1: 0, y1: 38, x2: 1200, y2: 38 },
      { x1: 0, y1: 68, x2: 1200, y2: 68 },
      { x1: 0, y1: 98, x2: 1200, y2: 98 },
    ]);
    const b = latin1(await renderPdfToBytes(<Document><Page p={0}><Table data={rowsOf(3)} rowDivider="1 solid #00FF00" columns={[{ header: 'A', field: 'i', footer: 'F' }]} /></Page></Document>, RAW));
    expect(linesOf(b, GREEN).map((l) => l.y1)).toEqual([38, 68, 98, 128]);
  });

  it('headerDivider는 헤더 아래 1개(다른 색), rowDivider는 행 사이에만', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={rowsOf(3)} rowDivider="1 solid #00FF00" headerDivider="1 solid #0000FF" columns={[{ header: 'A', field: 'i' }]} />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(linesOf(text, BLUE)).toEqual([{ x1: 0, y1: 38, x2: 1200, y2: 38 }]);
    expect(linesOf(text, GREEN).map((l) => l.y1)).toEqual([68, 98]);
  });

  it('colDivider: 열 경계 x=300에서 표 상단 0부터 바닥 98까지 1개', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table data={rowsOf(2)} colDivider="1 solid #0000FF" columns={[{ header: 'A', field: 'i', w: 300 }, { header: 'B', field: 'i' }]} />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(linesOf(text, BLUE)).toEqual([{ x1: 300, y1: 0, x2: 300, y2: 98 }]);
  });
});

describe('Table 감사 — 빈 표·중첩·autoPageBreak=false', () => {
  it('빈 data: 높이 = headerH 38, rowOffsets [38], rowRange [0,0], 다음 블록 y = 38', async () => {
    const p = makeProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={[]} columns={[{ header: 'A', field: 'i' }]} afterRender={(_d, g) => geoms.push(g)} />
          {p.box('after', { h: 10 })}
        </Page>
      </Document>,
      RAW,
    );
    expect(geoms[0]!.rowOffsets).toEqual([38]);
    expect(geoms[0]!.rowRange).toEqual([0, 0]);
    expect(geoms[0]!.bounds.bottom).toBe(38);
    expect(p.rects.get('after')!.y).toBe(38);
  });

  it('셀 안 <Col> 중첩: 자식 폭 = 열 폭 300 − 2·8 = 284, x = 8, y = 38 + 4 + (22−20)/2', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document>
        <Page p={0}>
          <Table data={rowsOf(1)} columns={[{ header: 'A', w: 300, cell: (r: R) => <Col>{p.box('inner', { h: r.h })}</Col> }, { header: 'B', field: 'i' }]} />
        </Page>
      </Document>,
      RAW,
    );
    expect(p.rects.get('inner')).toEqual({ x: 8, y: 43, w: 284, h: 20 });
  });

  it('autoPageBreak=false로 Flow를 넘치면 UNBREAKABLE_OVERFLOW(measured = 38 + 150·30 = 4538, limit = 1617.13), 1페이지', async () => {
    const result = await renderPdf(
      <Document>
        <Flow margin={40}>
          <Table data={rowsOf(150)} autoPageBreak={false} columns={[{ header: 'A', field: 'i' }]} />
        </Flow>
      </Document>,
      { ...RAW, onOverflow: () => {} },
    );
    expect(result.pageCount).toBe(1);
    const d = result.diagnostics.find((x) => x.code === 'UNBREAKABLE_OVERFLOW')!;
    expect(d).toBeDefined();
    expect(d.measuredSize).toBe(4538);
    expect(d.limitSize).toBeCloseTo(CONTENT_H, 1);
    expect(d.page).toBe(1);
  });
});

describe('Table 감사 — Flow 분할 (margin 40, gap 0, 필러 Custom 뒤 표)', () => {
  // 필러 1047 → 표 상단 y = 1087, 잔여 = 1617.13 − 1047 = 570.13
  const FILL = 1047;
  const TOP = 40 + FILL;

  it('repeatHeader 기본: 첫 조각 38 + 30k ≤ 570.13 → k=17, 둘째 조각은 margin에서 헤더 포함 (행17 y = 40+38+5)', async () => {
    const p = makePageProbe();
    const geoms: TableSliceGeometry[] = [];
    const result = await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: FILL })}
          <Table data={rowsOf(40)} columns={[{ header: 'HDR', cell: (r: R) => p.box(`r${r.i}`, { h: r.h }) }]} afterRender={(_d, g) => geoms.push(g)} />
        </Flow>
      </Document>,
      RAW,
    );
    expect(result.pageCount).toBe(2);
    expect(geoms.map((g) => g.rowRange)).toEqual([[0, 17], [17, 40]]);
    expect(geoms[0]!.bounds).toMatchObject({ top: TOP, bottom: TOP + 38 + 17 * 30 });
    expect(geoms[0]!.bounds.bottom).toBeLessThanOrEqual(CONTENT_BOTTOM);
    expect(p.hits.get('r16')![0]).toEqual({ page: 1, rect: { x: 48, y: TOP + 38 + 16 * 30 + 5, w: 1104, h: 20 } });
    expect(p.hits.get('r17')![0]).toEqual({ page: 2, rect: { x: 48, y: 40 + 38 + 5, w: 1104, h: 20 } });
    expect(geoms[1]!.bounds).toMatchObject({ top: 40, bottom: 40 + 38 + 23 * 30 });
    const text = latin1(new Uint8Array(await result.blob.arrayBuffer()));
    expect((text.match(/\(HDR\) Tj/g) ?? []).length).toBe(2);
  });

  it('회귀: repeatHeader={false} 첫 조각 — 헤더를 그리지만(paint: slice.isFirst) breakParts head=0이라 예약 높이에서 빠져 조각이 콘텐츠 바닥을 넘는다', async () => {
    const p = makePageProbe();
    const geoms: TableSliceGeometry[] = [];
    await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: FILL })}
          <Table data={rowsOf(40)} repeatHeader={false} columns={[{ header: 'HDR', cell: (r: R) => p.box(`r${r.i}`, { h: r.h }) }]} afterRender={(_d, g) => geoms.push(g)} />
        </Flow>
      </Document>,
      RAW,
    );
    // 기대: 첫 조각에도 헤더가 그려지므로 38 + 30k ≤ 570.13 → k = 17, 그린 바닥 = 1087 + 38 + 510 = 1635 ≤ 1657.13
    // 실제(코드 읽기): head=0 → 30k ≤ 570.13 → k = 19, 그린 바닥 = 1087 + 38 + 570 = 1695 > 1657.13 (행 17·18이 콘텐츠 영역 밖)
    const g0 = geoms[0]!;
    const last = g0.rowRange[1] - 1;
    expect({ rowRange: g0.rowRange, paintedBottom: g0.bounds.bottom, fitsPage: g0.bounds.bottom <= CONTENT_BOTTOM, lastRowY: p.hits.get(`r${last}`)![0]!.rect.y }).toEqual({
      rowRange: [0, 17],
      paintedBottom: TOP + 38 + 17 * 30,
      fitsPage: true,
      lastRowY: TOP + 38 + 16 * 30 + 5,
    });
  });

  it('repeatHeader={false} 둘째 조각: 헤더 없이 margin에서 시작(첫 행 y = 45), 헤더 텍스트는 문서 전체 1회', async () => {
    const p = makePageProbe();
    const geoms: TableSliceGeometry[] = [];
    const result = await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: FILL })}
          <Table data={rowsOf(40)} repeatHeader={false} columns={[{ header: 'HDR', cell: (r: R) => p.box(`r${r.i}`, { h: r.h }) }]} afterRender={(_d, g) => geoms.push(g)} />
        </Flow>
      </Document>,
      RAW,
    );
    expect(result.pageCount).toBe(2);
    const from = geoms[1]!.rowRange[0];
    expect(p.hits.get(`r${from}`)![0]).toEqual({ page: 2, rect: { x: 48, y: 40 + 5, w: 1104, h: 20 } });
    expect(geoms[1]!.bounds.bottom).toBe(40 + (40 - from) * 30);
    const text = latin1(new Uint8Array(await result.blob.arrayBuffer()));
    expect((text.match(/\(HDR\) Tj/g) ?? []).length).toBe(1);
  });

  it('footer는 마지막 조각 높이에 포함돼 마지막 행을 다음 페이지로 밀고, 마지막 조각에만 1회 그려진다', async () => {
    // 필러 1417 → 잔여 200.13: 38 + 5·30 + 30(footer) = 218 > 200.13, 38 + 4·30 = 158 ≤ → 첫 조각 [0,4)
    const p = makePageProbe();
    const geoms: TableSliceGeometry[] = [];
    const result = await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: 1417 })}
          <Table data={rowsOf(5)} columns={[{ header: 'HDR', cell: (r: R) => p.box(`r${r.i}`, { h: r.h }), footer: () => p.box('foot', { h: 20 }) }]} afterRender={(_d, g) => geoms.push(g)} />
        </Flow>
      </Document>,
      RAW,
    );
    expect(result.pageCount).toBe(2);
    expect(geoms.map((g) => g.rowRange)).toEqual([[0, 4], [4, 5]]);
    expect(p.hits.get('foot')).toEqual([{ page: 2, rect: { x: 48, y: 40 + 38 + 30 + 5, w: 1104, h: 20 } }]);
    expect(p.hits.get('r4')![0]).toEqual({ page: 2, rect: { x: 48, y: 40 + 38 + 5, w: 1104, h: 20 } });
    expect(geoms[1]!.bounds.bottom).toBe(40 + 38 + 30 + 30);
    // 첫 조각 rowOffsets의 마지막 원소는 footer 없이 바닥(38 + 120)
    expect(geoms[0]!.rowOffsets).toEqual([38, 68, 98, 128, 158]);
  });

  it('zebra는 분할 뒤에도 절대 행 인덱스(홀수) 기준: 40행 → 20개, 행17은 2페이지 (40, 78, 1120, 30)', async () => {
    const result = await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {makePageProbe().box('fill', { h: FILL })}
          <Table data={rowsOf(40)} columns={[{ header: 'HDR', field: 'i' }]} />
        </Flow>
      </Document>,
      RAW,
    );
    const text = latin1(new Uint8Array(await result.blob.arrayBuffer()));
    const z = fillsOf(text, ZEBRA);
    expect(z).toHaveLength(20);
    expect(z).toContainEqual({ x: 40, y: 40 + 38, w: 1120, h: 30 });
    // 1페이지 마지막 zebra 행은 인덱스 15: y = 1087 + 38 + 15·30
    expect(z).toContainEqual({ x: 40, y: TOP + 38 + 15 * 30, w: 1120, h: 30 });
    expect(z.filter((r) => r.y === TOP + 38 + 16 * 30)).toHaveLength(0);
  });

  it('chrome bg는 조각 rect마다: 1페이지 (40, 1087, 1120, 548), 2페이지 (40, 40, 1120, 728)', async () => {
    const result = await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {makePageProbe().box('fill', { h: FILL })}
          <Table data={rowsOf(40)} bg="#FF0000" zebra={false} columns={[{ header: 'HDR', field: 'i' }]} />
        </Flow>
      </Document>,
      RAW,
    );
    const text = latin1(new Uint8Array(await result.blob.arrayBuffer()));
    expect(fillsOf(text, RED)).toEqual([
      { x: 40, y: TOP, w: 1120, h: 38 + 17 * 30 },
      { x: 40, y: 40, w: 1120, h: 38 + 23 * 30 },
    ]);
  });
});

describe('Table 감사 — 열 bg와 cell', () => {
  it('회귀: cell을 쓴 열에서도 bg 함수(값, 행, 인덱스)가 호출되어 셀 배경을 칠한다 (문자열 bg만 쓰이던 결함)', async () => {
    const seen: Array<[unknown, number]> = [];
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <Table
              data={rowsOf(3)}
              zebra={false}
              columns={[
                {
                  header: 'A',
                  field: 'i' as const,
                  w: 300,
                  cell: (r: R) => <Col h={r.h} />,
                  bg: (v: number, _row: R, idx: number) => {
                    seen.push([v, idx]);
                    return v === 1 ? '#FF0000' : undefined;
                  },
                },
                { header: 'B', field: 'i' as const, cell: () => <Col h={20} />, bg: '#0000FF' },
              ]}
            />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(seen.map(([, idx]) => idx)).toEqual([0, 1, 2]);
    expect(seen.map(([v]) => v)).toEqual([0, 1, 2]);
    // 둘째 행(i=1)의 A열만 빨강: y = 헤더 38 + 첫 행 30
    expect(fillsOf(text, RED)).toEqual([{ x: 0, y: 68, w: 300, h: 30 }]);
    // 문자열 bg는 cell 열에서도 그대로 (세 행 모두)
    expect(fillsOf(text, BLUE).map((r) => r.y)).toEqual([38, 68, 98]);
  });
});
