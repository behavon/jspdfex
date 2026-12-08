/**
 * 오버플로우 진단 · measurePdf Dry-Run · strictLayout · onOverflow · flags 오버레이 · jsx-dev-runtime 소스 위치
 */
import { describe, expect, it, vi } from 'vitest';
import { Col, Row, Text, Document, Page, measurePdf, renderPdf, renderPdfToBytes, LayoutOverflowError } from 'behavon-jspdfex';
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
    expect(on).toMatch(/\(Hero \xb7 300\xd7100\) Tj|\(Hero . 300.100\) Tj|Hero/);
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
