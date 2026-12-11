/**
 * 오버플로우 진단 · measurePdf Dry-Run · strictLayout · onOverflow · flags 오버레이 · jsx-dev-runtime 소스 위치
 */
import { describe, expect, it, vi } from 'vitest';
import { Col, Row, Text, Document, Page, Flow, Table, measurePdf, renderPdf, renderPdfToBytes, LayoutOverflowError } from 'behavon-jspdfex';
import { latin1, RAW } from './helpers';

const tall = () => Document({}, Page({ p: 0 }, Col({ label: 'hero', h: 100 }, Col({ h: 300 }))));

describe('진단 수집', () => {
  it('h 고정 상자를 넘치면 BOX_VERTICAL_OVERFLOW, 경로·초과량·페이지가 들어간다', async () => {
    const onOverflow = vi.fn();
    const { diagnostics, hasOverflow } = await renderPdf(tall(), { onOverflow });
    expect(hasOverflow).toBe(true);
    expect(diagnostics[0]).toMatchObject({ code: 'BOX_VERTICAL_OVERFLOW', page: 1, overflowPx: 200, measuredSize: 300, limitSize: 100 });
    expect(diagnostics[0]?.nodePath).toBe('Document > Page[1] > Col(hero)');
    expect(onOverflow).toHaveBeenCalledWith(diagnostics);
  });

  it('페이지보다 긴 콘텐츠는 PAGE_VERTICAL_OVERFLOW', async () => {
    const { diagnostics } = await renderPdf(Document({}, Page({ p: 0 }, Col({ h: 5000 }))), { onOverflow: () => {} });
    expect(diagnostics.map((d) => d.code)).toContain('PAGE_VERTICAL_OVERFLOW');
  });

  it('maxH는 넘치면 수축하면서 진단을 남긴다', async () => {
    const { diagnostics } = await renderPdf(Document({}, Page({ p: 0 }, Col({ maxH: 50 }, Col({ h: 80 })))), { onOverflow: () => {} });
    expect(diagnostics[0]).toMatchObject({ code: 'BOX_VERTICAL_OVERFLOW', measuredSize: 80, limitSize: 50 });
  });

  it('strictLayout은 LayoutOverflowError를 던진다', async () => {
    await expect(renderPdfToBytes(tall(), { strictLayout: true })).rejects.toBeInstanceOf(LayoutOverflowError);
  });

  it('onOverflow가 없으면 console.warn', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await renderPdfToBytes(tall());
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('jsx-dev-runtime 소스 위치가 메시지에 들어간다', async () => {
    const tree = (
      <Document>
        <Page p={0}>
          <Col h={10}>
            <Col h={40} />
          </Col>
        </Page>
      </Document>
    );
    const { diagnostics } = await measurePdf(tree, { onOverflow: () => {} });
    expect(diagnostics[0]?.source?.fileName).toMatch(/diagnostics\.test\.tsx$/);
    expect(diagnostics[0]?.message).toMatch(/diagnostics\.test\.tsx:\d+:\d+/);
  });
});

describe('measurePdf', () => {
  it('Paint 없이 같은 진단과 페이지 수를 돌려준다', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 100 }, Col({ h: 300 }))), Page({}, Text('ok')));
    const m = await measurePdf(tree, { onOverflow: () => {} });
    const r = await renderPdf(tree, { onOverflow: () => {} });
    expect(m.pageCount).toBe(2);
    expect(m.diagnostics).toEqual(r.diagnostics);
  });

  it('텍스트 줄바꿈 결과가 renderPdf와 같다 (측정 전용 pt 인스턴스)', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 30 }, Text({ size: 20, w: 200 }, 'a fairly long sentence that must wrap into several lines'))));
    const m = await measurePdf(tree, { onOverflow: () => {} });
    const r = await renderPdf(tree, { onOverflow: () => {} });
    expect(r.diagnostics[0]?.measuredSize).toBeGreaterThan(30);
    expect(m.diagnostics[0]?.measuredSize).toBe(r.diagnostics[0]?.measuredSize);
  });
});

describe('flags', () => {
  const flagged = () => Document({}, Page({ p: 0 }, Col({ flag: 'section', label: 'Hero', w: 300, h: 100 }, Text('x'))));

  it('기본(flags 생략)은 오버레이를 그리지 않는다 (0바이트)', async () => {
    const off = latin1(await renderPdfToBytes(flagged(), RAW));
    expect(off).not.toContain('Hero');
    expect(off).not.toMatch(/0\.15 0\.39 0\.92 RG/);
  });

  it("flags=['section'] 또는 true면 테두리와 'Hero · 300×100' 배지를 그린다", async () => {
    const on = latin1(await renderPdfToBytes(flagged(), { ...RAW, flags: ['section'] }));
    expect(on).toMatch(/0\.15 0\.39 0\.92 RG/);
    expect(on).toMatch(/\(Hero . 300.100\) Tj/);
    const all = latin1(await renderPdfToBytes(flagged(), { ...RAW, flags: true }));
    expect(all).toMatch(/0\.15 0\.39 0\.92 RG/);
  });

  it("'overflow' 플래그는 선언 없이도 진단이 있는 노드에만 그린다", async () => {
    const ok = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ w: 300, h: 100 }))), { ...RAW, flags: ['overflow'] }));
    expect(ok).not.toMatch(/0\.86 0\.15 0\.15 RG/);
    const bad = latin1(await renderPdfToBytes(tall(), { ...RAW, flags: ['overflow'], onOverflow: () => {} }));
    expect(bad).toMatch(/0\.86 0\.15 0\.15 RG/);
  });

  it('flagStyles로 사용자 플래그를 정의한다', async () => {
    const out = latin1(
      await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ flag: 'mine', w: 100, h: 50 }))), { ...RAW, flags: ['mine'], flagStyles: { mine: { bg: '#00FF00' } } }),
    );
    expect(out).toMatch(/0\.?0* 1\.?0* 0\.?0* rg/);
  });
});

describe('Flow 안 진단의 page는 그 노드가 놓인 쪽이다 (REV-001)', () => {
  // A4 세로, margin 40: 쪽 내용 높이는 약 1617px. 900px 블록 둘은 한 쪽에 못 들어가 둘째가 2쪽으로 간다
  it('둘째 쪽에 놓인 블록의 넘침은 page 2로 보고된다', async () => {
    const m = await measurePdf(
      <Document><Flow margin={40} gap={0}>
        <Col h={900} /><Col h={900} />
        <Col h={50} id="late"><Col h={100} /></Col>
      </Flow></Document>,
    );
    expect(m.totalPages).toBe(2);
    const d = m.diagnostics.filter((x) => x.code === 'BOX_VERTICAL_OVERFLOW');
    expect(d).toHaveLength(1);
    expect(d[0]!.page).toBe(2);
    expect(d[0]!.message).toContain('Col#late height 100px exceeds 50px by +50px on page 2');
  });

  it('나뉜 Col: 조각에 든 자식의 넘침은 그 조각의 쪽으로 보고된다', async () => {
    const m = await measurePdf(
      <Document><Flow margin={40} gap={0}>
        <Col breakPolicy="split" gap={0}>
          <Col h={900} /><Col h={50} id="first"><Col h={60} /></Col><Col h={900} />
          <Col h={50} id="late"><Col h={100} /></Col>
        </Col>
      </Flow></Document>,
    );
    expect(m.totalPages).toBe(2);
    const page = (id: string) => m.diagnostics.find((x) => x.nodePath.endsWith(`Col#${id}`))!.page;
    expect(page('first')).toBe(1);
    expect(page('late')).toBe(2);
  });

  it('나뉜 Table: 마지막 행 셀의 넘침은 마지막 쪽으로 보고된다', async () => {
    const data = Array.from({ length: 120 }, (_, i) => ({ i }));
    const m = await measurePdf(
      <Document><Flow margin={40}>
        <Table data={data} columns={[{ header: 'n', cell: (r: { i: number }) => (r.i === 119 ? <Col h={10} id="lastcell"><Col h={30} /></Col> : <Text>{String(r.i)}</Text>) }]} />
      </Flow></Document>,
    );
    expect(m.totalPages).toBeGreaterThan(1);
    const d = m.diagnostics.filter((x) => x.code === 'BOX_VERTICAL_OVERFLOW');
    expect(d).toHaveLength(1);
    expect(d[0]!.page).toBe(m.totalPages);
    expect(d[0]!.message).toContain(`on page ${m.totalPages}`);
  });
});
