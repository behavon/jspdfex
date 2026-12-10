/**
 * Flow/MultiCol gap 산술 — 같은 단(column) 안의 둘째 블록부터의 y와 사용 높이.
 * 0.1.0에서 fillColumn이 placed.push() 전후로 gapBefore()를 두 번 불러 둘째 블록부터 y가 gap만큼 더 밀리고
 * used가 gap만큼 컸다. 기존 테스트는 페이지 번호·다음 페이지 첫 블록 y만 보고 같은 페이지의 둘째 블록 y를 보지 않아
 * 잡지 못했다. 여기서는 (1) 엔진 단위, (2) Flow 렌더, (3) MultiCol 렌더에서 좌표와 높이를 직접 단언한다.
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, Flow, Section, MultiCol, renderPdf } from 'behavon-jspdfex';
import { fillColumn, fillBand, balanceBand, type FlowBlock } from '../src/core/flow-engine.js';
import type { BreakParts } from '../src/core/compiler.js';
import type { PdfNode } from '../src/core/vnode.js';
import { RAW, makePageProbe } from './helpers';

const node = {} as PdfNode;
const block = (h: number, extra: Partial<FlowBlock> = {}): FlowBlock => ({ node, h, parts: null, policy: 'keepTogether', spanAll: false, pageBreak: false, footnotesH: 0, ...extra });
const parts = (items: number[], extra: Partial<BreakParts> = {}): BreakParts => ({ head: 0, items, gap: 0, foot: 0, padTop: 0, padBottom: 0, cloneChrome: false, ...extra });
const ys = (r: { placed: Array<{ y: number }> }) => r.placed.map((p) => p.y);

describe('fillColumn gap 산술 (엔진 단위)', () => {
  it('keepTogether 블록: y = Σh + (n-1)·gap, used = 마지막 블록 끝', () => {
    const r = fillColumn([block(100), block(100), block(100)], { idx: 0, from: 0 }, 10_000, { gap: 12, stopAtSpanAll: false });
    expect(ys(r)).toEqual([0, 112, 224]);
    expect(r.used).toBe(324);
  });

  it('gap=0이면 블록이 빈틈없이 쌓인다', () => {
    const r = fillColumn([block(100), block(100)], { idx: 0, from: 0 }, 10_000, { gap: 0, stopAtSpanAll: false });
    expect(ys(r)).toEqual([0, 100]);
    expect(r.used).toBe(200);
  });

  it('경계값: avail = Σh + (n-1)·gap이면 전부 들어가고, 1 작으면 마지막 블록이 빠진다', () => {
    const blocks = [block(100), block(100), block(100)];
    const exact = fillColumn(blocks, { idx: 0, from: 0 }, 324, { gap: 12, stopAtSpanAll: false });
    expect(exact.placed).toHaveLength(3);
    expect(exact.cursor).toEqual({ idx: 3, from: 0 });
    const short = fillColumn(blocks, { idx: 0, from: 0 }, 323, { gap: 12, stopAtSpanAll: false });
    expect(short.placed).toHaveLength(2);
    expect(short.used).toBe(212);
    expect(short.cursor).toEqual({ idx: 2, from: 0 });
  });

  it('split 조각: 조각 뒤 블록은 gap 하나만 띄우고, 이어지는 조각은 단 상단(0)에서 시작한다', () => {
    const split = block(150, { policy: 'split', parts: parts([50, 50, 50]) });
    // 첫 단: 조각 2개(100)까지 들어가고 단이 찬다
    const first = fillColumn([split, block(30)], { idx: 0, from: 0 }, 120, { gap: 10, stopAtSpanAll: false });
    expect(first.placed).toHaveLength(1);
    expect(first.placed[0]).toMatchObject({ y: 0, h: 100, slice: { from: 0, to: 2, isFirst: true, isLast: false } });
    expect(first.used).toBe(100);
    expect(first.cursor).toEqual({ idx: 0, from: 2 });
    // 다음 단: 남은 조각(50)이 0에서 시작하고, 뒤 블록은 50 + gap
    const second = fillColumn([split, block(30)], first.cursor, 10_000, { gap: 10, stopAtSpanAll: false });
    expect(ys(second)).toEqual([0, 60]);
    expect(second.placed[0]).toMatchObject({ h: 50, slice: { from: 2, to: 3, isFirst: false, isLast: true } });
    expect(second.used).toBe(90);
  });

  it('통째 조각(한 단에 다 들어감) 뒤 블록도 gap 하나만 띄운다', () => {
    const split = block(150, { policy: 'split', parts: parts([50, 50, 50]) });
    const r = fillColumn([block(20), split, block(30)], { idx: 0, from: 0 }, 10_000, { gap: 10, stopAtSpanAll: false });
    expect(ys(r)).toEqual([0, 30, 190]);
    expect(r.used).toBe(220);
  });

  it('강제 배치(빈 단에도 못 들어가는 블록): y=0, used=블록 높이, 뒤 단의 블록은 다시 0부터', () => {
    const r = fillColumn([block(500), block(100)], { idx: 0, from: 0 }, 100, { gap: 12, stopAtSpanAll: false });
    expect(r.forced).toBe(1);
    expect(ys(r)).toEqual([0]);
    expect(r.used).toBe(500);
    expect(r.cursor).toEqual({ idx: 1, from: 0 });
  });

  it('avoidBreakAfter: 제목+gap+다음 블록 선두가 들어가면 제목 y와 다음 블록 y가 gap 하나 차이', () => {
    const r = fillColumn([block(20, { policy: 'avoidBreakAfter' }), block(100)], { idx: 0, from: 0 }, 10_000, { gap: 10, stopAtSpanAll: false });
    expect(ys(r)).toEqual([0, 30]);
    expect(r.used).toBe(130);
  });

  it('fillBand: 각 단의 높이는 그 단의 Σh + (n-1)·gap이고 띠 높이는 최대값', () => {
    const blocks = [block(100), block(100), block(100), block(50)];
    const band = fillBand(blocks, { idx: 0, from: 0 }, 2, 230, { gap: 12, stopAtSpanAll: true });
    expect(band.columns.map((c) => c.map((p) => p.y))).toEqual([
      [0, 112],
      [0, 112],
    ]);
    expect(band.height).toBe(212);
    expect(band.exhausted).toBe(true);
  });

  it('balanceBand: 균형 띠 높이도 gap을 한 번만 센다 (2개씩 → 2h + gap)', () => {
    const blocks = [block(100), block(100), block(100), block(100)];
    const band = balanceBand(blocks, { idx: 0, from: 0 }, 2, 10_000, { gap: 12, stopAtSpanAll: true });
    expect(band.columns.map((c) => c.length)).toEqual([2, 2]);
    expect(band.columns[1]![1]!.y).toBe(112);
    expect(band.height).toBe(212);
  });
});

describe('Flow gap (렌더)', () => {
  it('단일 단: 같은 페이지의 둘째·셋째 블록 y = margin + Σh + (n-1)·gap', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={10}>
          {p.box('a', { h: 400 })}{p.box('b', { h: 400 })}{p.box('c', { h: 400 })}
        </Flow>
      </Document>,
      RAW,
    );
    const y = (n: string) => p.hits.get(n)![0]!.rect.y;
    expect([y('a'), y('b'), y('c')]).toEqual([40, 450, 860]);
  });

  it('경계값: 4×400 + 3×5 = 1615 ≤ 콘텐츠 1617이면 네 블록이 한 페이지에 들어간다', async () => {
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={40} gap={5}>
          {['a', 'b', 'c', 'd'].map((n) => p.box(n, { h: 400 }))}
        </Flow>
      </Document>,
      RAW,
    );
    expect(r.pageCount).toBe(1);
    expect(['a', 'b', 'c', 'd'].map((n) => p.page(n))).toEqual([1, 1, 1, 1]);
    expect(p.hits.get('d')![0]!.rect.y).toBe(40 + 3 * 405);
  });

  it('split 조각: 앞 블록 뒤 gap 하나, 다음 페이지 이어지는 조각은 margin에서, 조각 뒤 블록은 조각 끝 + gap', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={10}>
          {p.box('fill', { h: 1000 })}
          <Section gap={0}>{Array.from({ length: 10 }, (_, i) => p.box(`s${i}`, { h: 200 }))}</Section>
          {p.box('tail', { h: 50 })}
        </Flow>
      </Document>,
      RAW,
    );
    const hit = (n: string) => p.hits.get(n)![0]!;
    // 1페이지: fill 40..1040, 조각은 1050부터 3개(1617-1000-10=607 → 600)
    expect(hit('s0')).toMatchObject({ page: 1, rect: { y: 1050 } });
    expect(hit('s2')).toMatchObject({ page: 1, rect: { y: 1450 } });
    // 2페이지: 남은 7개가 40부터, tail은 40+1400+10
    expect(hit('s3')).toMatchObject({ page: 2, rect: { y: 40 } });
    expect(hit('s9')).toMatchObject({ page: 2, rect: { y: 40 + 6 * 200 } });
    expect(hit('tail')).toMatchObject({ page: 2, rect: { y: 40 + 1400 + 10 } });
  });

  it('다단 sequential: 같은 단의 둘째 블록부터 y = 앞 블록 끝 + gap (첫 단에 다 들어간다)', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={10} cols={2}>
          {['a', 'b', 'c', 'd'].map((n) => p.box(n, { h: 100 }))}
        </Flow>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect([r('a'), r('b'), r('c'), r('d')].map((q) => [q.x, q.y])).toEqual([
      [40, 40],
      [40, 150],
      [40, 260],
      [40, 370],
    ]);
  });

  it('다단 balance: 2개씩 나뉘고 둘째 단의 둘째 블록 y도 첫 단과 같다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={10} cols={2} colGap={24} fill="balance">
          {['a', 'b', 'c', 'd'].map((n) => p.box(n, { h: 100 }))}
        </Flow>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    const col2x = 40 + (1120 - 24) / 2 + 24;
    expect([r('a'), r('b'), r('c'), r('d')].map((q) => [q.x, q.y])).toEqual([
      [40, 40],
      [40, 150],
      [col2x, 40],
      [col2x, 150],
    ]);
  });
});

describe('MultiCol gap (렌더)', () => {
  it('balance + gap: 둘째 블록 y = h + gap, 뒤 블록 y = 띠 높이 (2h + gap)', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols={2} colGap={0} gap={10} fill="balance">
            {p.box('a', { h: 50 })}{p.box('b', { h: 50 })}{p.box('c', { h: 50 })}{p.box('d', { h: 50 })}
          </MultiCol>
          {p.box('after', { h: 10 })}
        </Page>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect(r('a')).toMatchObject({ x: 0, y: 0 });
    expect(r('b')).toMatchObject({ x: 0, y: 60 });
    expect(r('c')).toMatchObject({ x: 600, y: 0 });
    expect(r('d')).toMatchObject({ x: 600, y: 60 });
    expect(r('after').y).toBe(110);
  });

  it("sequential + gap + span='all': 띠 사이와 띠 안의 gap이 각각 한 번씩만 들어간다", async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols={2} colGap={0} gap={10} h={400} fill="sequential">
            {p.box('a', { h: 50 })}{p.box('b', { h: 50 })}
            {p.box('wide', { h: 30, span: 'all' })}
            {p.box('c', { h: 50 })}
          </MultiCol>
          {p.box('after', { h: 10 })}
        </Page>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    // 첫 띠: a 0, b 60 (같은 단), 띠 높이 110 → wide는 110 + gap
    expect(r('a')).toMatchObject({ x: 0, y: 0 });
    expect(r('b')).toMatchObject({ x: 0, y: 60 });
    expect(r('wide')).toMatchObject({ x: 0, y: 120, w: 1200 });
    expect(r('c')).toMatchObject({ x: 0, y: 160 });
    expect(r('after').y).toBe(400);
  });
});
