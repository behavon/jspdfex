/**
 * Flow/MultiCol/Document 감사 — 기대값은 docs/ko/02·03·05·06·07·15와 손 계산으로 독립 도출했다(현재 출력 복사 아님).
 * "회귀: " 접두 테스트는 감사에서 찾아 고친 결함이 다시 생기지 않는지 지킨다. 무한루프 의심은 자식 프로세스 + timeout으로 격리한다.
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, Flow, Section, Col, Row, Text, Footnote, PageBreak, MultiCol, TableOfContents, Custom, renderPdf, renderPdfToBytes, type PageStampInfo } from 'behavon-jspdfex';
import { fillColumn, fillBand, balanceBand, type FlowBlock, type Cursor } from '../src/core/flow-engine.js';
import type { BreakParts } from '../src/core/compiler.js';
import type { PdfNode } from '../src/core/vnode.js';
import { latin1, RAW, makePageProbe } from './helpers';
import { runIsolated } from './isolated';

const quiet = { ...RAW, onOverflow: () => {} };
// A4(pt) 595.28 × 841.89, designWidth 1200 → 용지 높이 px
const PAGE_H = (841.89 * 1200) / 595.28; // 1697.1307…
const CONTENT_H = PAGE_H - 80; // margin 40: 1617.1307…
const BODY_LINE = 14 * 1.38; // cleanTheme body 14 × lineHeight 1.38 = 19.32
const FOOT_1 = 6 + 11 * 1.3; // 각주 블록: Col pt 6 + caption 11 × 1.3 = 20.3 (paginate.ts footnoteBlock)
const r2 = (n: number) => Math.round(n * 100) / 100;

const node = {} as PdfNode;
const block = (h: number, extra: Partial<FlowBlock> = {}): FlowBlock => ({ node, h, parts: null, policy: 'keepTogether', spanAll: false, pageBreak: false, footnotesH: 0, ...extra });
const parts = (items: number[], extra: Partial<BreakParts> = {}): BreakParts => ({ head: 0, items, gap: 0, foot: 0, padTop: 0, padBottom: 0, cloneChrome: false, ...extra });
const recorder = (infos: PageStampInfo[]) => (info: PageStampInfo) => Custom({ h: 20, paint: () => { infos.push({ ...info }); } });

describe('(11) margin · header/footer → contentRect', () => {
  it('회귀: margin·머리글·바닥글이 용지를 다 차지하면(콘텐츠 높이 0) 끝없이 페이지를 만들지 않고 오류로 거부한다', async () => {
    await expect(renderPdf(<Document><Flow margin={900}><Text>x</Text></Flow></Document>, quiet)).rejects.toThrow(/no content height/);
    await expect(
      renderPdf(<Document><Flow margin={40} header={() => <Col h={900} />} footer={() => <Col h={800} />}><Text>x</Text></Flow></Document>, quiet),
    ).rejects.toThrow(/no content height/);
  });

  it('margin 객체 {x:56,top:48,bottom:56} + header 30 + footer 20: contentRect x=56,w=1088,y=78; 1543은 1페이지, 1544는 2페이지', async () => {
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={{ x: 56, top: 48, bottom: 56 }} header={() => p.box('hdr', { h: 30 })} footer={() => p.box('ftr', { h: 20 })}>
          {p.box('a', { h: 100 })}{p.box('b', { h: 1443 })}{p.box('c', { h: 20 })}
        </Flow>
      </Document>,
      RAW,
    );
    const hit = (n: string) => p.hits.get(n)![0]!;
    expect(r.pageCount).toBe(2);
    // contentTop = 48 + 30 = 78, contentBottom = PAGE_H − 56 − 20 = 1621.13, fullH = 1543.13
    expect(hit('a')).toMatchObject({ page: 1, rect: { x: 56, y: 78, w: 1088, h: 100 } });
    expect(hit('b')).toMatchObject({ page: 1, rect: { y: 178 } }); // 100 + 1443 = 1543 ≤ 1543.13
    expect(hit('c')).toMatchObject({ page: 2, rect: { y: 78 } });
    expect(p.hits.get('hdr')!.map((h) => h.rect)).toEqual([{ x: 56, y: 48, w: 1088, h: 30 }, { x: 56, y: 48, w: 1088, h: 30 }]);
    expect(p.hits.get('ftr')![0]!.rect).toEqual({ x: 56, y: r2(PAGE_H - 56 - 20), w: 1088, h: 20 });

    const q = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={{ x: 56, top: 48, bottom: 56 }} header={() => q.box('hdr', { h: 30 })} footer={() => q.box('ftr', { h: 20 })}>
          {q.box('a', { h: 100 })}{q.box('b2', { h: 1444 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(q.page('b2')).toBe(2); // 1544 > 1543.13
  });

  it('margin 숫자 60: 첫 블록 (60,60,w=1080)', async () => {
    const p = makePageProbe();
    await renderPdf(<Document><Flow margin={60}>{p.box('a', { h: 10 })}</Flow></Document>, RAW);
    expect(p.hits.get('a')![0]!.rect).toMatchObject({ x: 60, y: 60, w: 1080 });
  });
});

describe('(6)(9) 스탬프 정보 · PageBreak', () => {
  it('Document(Page, Flow×2p, Flow×1p, Page): totalPages=5, page=2,3,4, flowPage는 Flow마다 1부터', async () => {
    const infos: PageStampInfo[] = [];
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Page p={0}>{p.box('cover', { h: 10 })}</Page>
        <Flow margin={40} footer={recorder(infos)}>{p.box('f1', { h: 1500 })}{p.box('f2', { h: 1500 })}</Flow>
        <Flow margin={40} footer={recorder(infos)}>{p.box('g1', { h: 100 })}</Flow>
        <Page p={0}>{p.box('back', { h: 10 })}</Page>
      </Document>,
      RAW,
    );
    expect([r.pageCount, r.totalPages]).toEqual([5, 5]);
    expect(infos.map((i) => [i.page, i.totalPages, i.flowPage])).toEqual([[2, 5, 1], [3, 5, 2], [4, 5, 1]]);
    expect([p.page('cover'), p.page('f2'), p.page('g1'), p.page('back')]).toEqual([1, 3, 4, 5]);
  });

  it("선두·연속·끝 PageBreak는 빈 페이지를 만들지 않고 sectionTitle만 바꾼다 (2페이지, [1,2,1,'S1'],[2,2,2,'S2'])", async () => {
    const infos: PageStampInfo[] = [];
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={40} sectionTitle="S0" footer={recorder(infos)}>
          <PageBreak sectionTitle="S1" />
          {p.box('a', { h: 100 })}
          <PageBreak />
          <PageBreak sectionTitle="S2" />
          {p.box('b', { h: 100 })}
          <PageBreak />
        </Flow>
      </Document>,
      RAW,
    );
    expect(r.pageCount).toBe(2);
    expect(p.hits.get('a')![0]).toMatchObject({ page: 1, rect: { y: 40 } });
    expect(p.hits.get('b')![0]).toMatchObject({ page: 2, rect: { y: 40 } });
    expect(infos.map((i) => [i.page, i.totalPages, i.flowPage, i.sectionTitle])).toEqual([[1, 2, 1, 'S1'], [2, 2, 2, 'S2']]);
  });

  it("회귀: <PageBreak sectionTitle=''>는 빈 제목을 전달해야 하는데 undefined가 된다 (paginate.ts:259 truthy 검사)", async () => {
    const infos: PageStampInfo[] = [];
    await renderPdf(
      <Document>
        <Flow margin={40} sectionTitle="Intro" footer={recorder(infos)}>
          <Col h={100} />
          <PageBreak sectionTitle="" />
          <Col h={100} />
        </Flow>
      </Document>,
      RAW,
    );
    expect(infos.map((i) => i.sectionTitle)).toEqual(['Intro', '']);
  });
});

describe('(10) avoidBreakAfter', () => {
  it('제목 + split Section: 제목(1540)+s0(1590)+s1(1620)이 1페이지, s2는 2페이지 y=40', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: 1500 })}
          <Col breakPolicy="avoidBreakAfter">{p.box('heading', { h: 50 })}</Col>
          <Section gap={0}>{Array.from({ length: 10 }, (_, i) => p.box(`s${i}`, { h: 30 }))}</Section>
        </Flow>
      </Document>,
      RAW,
    );
    const hit = (n: string) => p.hits.get(n)![0]!;
    // 잔여 117.13 ≥ 제목 50 + 첫 항목 30 → 제목 유지; Section 잔여 67.13 → 2항목(60)
    expect(hit('heading')).toMatchObject({ page: 1, rect: { y: 1540 } });
    expect(hit('s0')).toMatchObject({ page: 1, rect: { y: 1590 } });
    expect(hit('s1')).toMatchObject({ page: 1, rect: { y: 1620 } });
    expect(hit('s2')).toMatchObject({ page: 2, rect: { y: 40 } });
    expect(hit('s9')).toMatchObject({ page: 2, rect: { y: 40 + 7 * 30 } });
  });

  it('제목(50)은 들어가지만 제목+첫 항목(80)이 안 들어가면(잔여 57.13) 제목이 2페이지로 간다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: 1560 })}
          <Col breakPolicy="avoidBreakAfter">{p.box('heading', { h: 50 })}</Col>
          <Section gap={0}>{Array.from({ length: 3 }, (_, i) => p.box(`s${i}`, { h: 30 }))}</Section>
        </Flow>
      </Document>,
      RAW,
    );
    expect(p.hits.get('heading')![0]).toMatchObject({ page: 2, rect: { y: 40 } });
    expect(p.hits.get('s0')![0]).toMatchObject({ page: 2, rect: { y: 90 } });
  });

  it('엔진: leadHeight는 head+첫 항목+padTop(=45)을 포함 — avail 64는 0개, 65는 제목+조각(from:1) 배치', () => {
    const blocks = [block(20, { policy: 'avoidBreakAfter' }), block(75, { policy: 'split', parts: parts([30, 30], { head: 10, padTop: 5 }) })];
    const no = fillColumn(blocks, { idx: 0, from: 0 }, 64, { gap: 0, stopAtSpanAll: false, freshStart: false });
    expect(no.placed).toHaveLength(0);
    const yes = fillColumn(blocks, { idx: 0, from: 0 }, 65, { gap: 0, stopAtSpanAll: false, freshStart: false });
    expect(yes.placed.map((p) => [p.y, p.h])).toEqual([[0, 20], [20, 45]]);
    expect(yes.cursor).toEqual({ idx: 1, from: 1 });
    expect(yes.used).toBe(65);
  });

  it('엔진: freshStart=false면 불가분 블록을 강제 배치하지 않는다', () => {
    const r = fillColumn([block(500)], { idx: 0, from: 0 }, 100, { gap: 0, stopAtSpanAll: false, freshStart: false });
    expect(r.placed).toHaveLength(0);
    expect(r.forced).toBe(0);
    expect(r.cursor).toEqual({ idx: 0, from: 0 });
  });
});

describe('(3)(4) 비균등 트랙', () => {
  it('cols="2fr 1fr" colGap 24: 2단 x=794.67, w=365.33', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} cols="2fr 1fr" colGap={24}>{p.box('a', { h: 1600 })}{p.box('b', { h: 20 })}</Flow>
      </Document>,
      RAW,
    );
    // (1120 − 24) × 2/3 = 730.67, × 1/3 = 365.33 → 2단 x = 40 + 730.67 + 24
    expect(p.hits.get('a')![0]!.rect).toMatchObject({ x: 40, w: r2((1096 * 2) / 3) });
    expect(p.hits.get('b')![0]!.rect).toMatchObject({ x: r2(40 + (1096 * 2) / 3 + 24), y: 40, w: r2(1096 / 3) });
  });

  it('회귀: Flow cols="2fr 1fr" — 좁은 단의 블록이 첫 단 폭(800) 측정 그대로 그려져 단 밖(x≥1200)으로 나간다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={0} cols="2fr 1fr" colGap={0}>
          {p.box('filler', { h: 1690 })}
          <Row wrap gap={0}>{p.box('c0', { w: 200 })}{p.box('c1', { w: 200 })}{p.box('c2', { w: 200 })}{p.box('c3', { w: 200 })}</Row>
        </Flow>
      </Document>,
      quiet,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect(r('filler')).toMatchObject({ x: 0, y: 0, w: 800 });
    // 2단: x=800, w=400 → 재배치되면 c0(800,0) c1(1000,0) c2(800,20) c3(1000,20)
    expect(r('c0')).toMatchObject({ x: 800, y: 0 });
    for (const n of ['c0', 'c1', 'c2', 'c3']) expect(r(n).x + r(n).w, `${n} must stay inside column [800,1200]`).toBeLessThanOrEqual(1200);
  });

  it('회귀: MultiCol cols="2fr 1fr" — 좁은 단에서 2줄(40)이 되는 블록 때문에 띠가 20에 머물러 다음 블록과 겹치지 않는다 (가장 좁은 단 폭으로 계획)', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols="2fr 1fr" colGap={0} gap={0}>
            {p.box('a', { h: 20 })}
            <Row wrap gap={0}>{p.box('c0', { w: 200 })}{p.box('c1', { w: 200 })}{p.box('c2', { w: 200 })}{p.box('c3', { w: 200 })}</Row>
          </MultiCol>
          {p.box('after', { h: 10 })}
        </Page>
      </Document>,
      quiet,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect(r('a')).toMatchObject({ x: 0, y: 0, w: 800 });
    expect(r('c2')).toMatchObject({ x: 800, y: 20 }); // 400폭으로 재측정된 둘째 줄
    const bottom = Math.max(...['c0', 'c1', 'c2', 'c3'].map((n) => r(n).y + r(n).h));
    expect(bottom).toBe(40);
    expect(r('after').y, 'after must start below the tallest column').toBeGreaterThanOrEqual(bottom);
  });
});

describe('(2) MultiCol + PageBreak 종료 여부 (Node: 자식 프로세스, 브라우저: Web Worker + timeout)', () => {
  it('control: fill="sequential" + PageBreak 자식은 20초 안에 종료한다', { timeout: 60_000 }, async () => {
    const r = await runIsolated({ kind: 'multicol-pagebreak', mode: 'sequential' }, 20_000);
    expect(r.ok, r.ok ? '' : r.error).toBe(true);
    expect(r.ok && r.out.pages).toBe(1);
  });

  it('회귀: fill="balance" + PageBreak 자식은 multicol.ts:82-86에 진전 없음 가드가 없어 무한루프(20초 timeout)', { timeout: 60_000 }, async () => {
    const r = await runIsolated({ kind: 'multicol-pagebreak', mode: 'balance' }, 20_000);
    expect(r.ok, r.ok ? '' : r.error).toBe(true);
    expect(r.ok && r.out.pages).toBe(1);
  });
});

describe('(1)(5) 각주', () => {
  it('각주 예약 경계: 19.32 + X ≤ 1617.13 − 20.3 → X=1577은 1페이지(y=59.32), 1578은 2페이지', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40}>
          <Text>ref<Footnote>FN</Footnote></Text>
          {p.box('x', { h: 1577 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(p.hits.get('x')![0]).toMatchObject({ page: 1, rect: { y: r2(40 + BODY_LINE) } });
    expect(BODY_LINE + 1577).toBeLessThanOrEqual(CONTENT_H - FOOT_1);
    expect(BODY_LINE + 1578).toBeGreaterThan(CONTENT_H - FOOT_1);
    const q = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40}>
          <Text>ref<Footnote>FN</Footnote></Text>
          {q.box('x', { h: 1578 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(q.hits.get('x')![0]).toMatchObject({ page: 2, rect: { y: 40 } });
  });

  it('Section 조각의 각주는 그 조각이 놓인 페이지(2)에 찍힌다', async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40} footer={(i) => <Text size={10}>{`PG${i.page}`}</Text>}>
            <Section gap={0}>
              {p.box('a', { h: 1500 })}{p.box('b', { h: 100 })}
              <Text>ref<Footnote>FN-A</Footnote></Text>
            </Section>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    // footer 13.8 → fullH 1603.33: 1600 ≤ 1603.33 < 1619.32 → Text는 2페이지. 스트림 순서: 페이지별 items → footnotes → footer
    const at = (s: string) => text.indexOf(s);
    expect(at('(PG1) Tj')).toBeGreaterThan(-1);
    expect(at('(PG2) Tj')).toBeGreaterThan(at('(PG1) Tj'));
    expect((text.match(/FN-A\) Tj/g) ?? []).length).toBe(1);
    expect(at('FN-A) Tj')).toBeGreaterThan(at('(PG1) Tj'));
    expect(at('FN-A) Tj')).toBeLessThan(at('(PG2) Tj'));
  });

  it("split Text의 각주는 첫 조각 페이지(1)에 찍힌다 (문서 15 '그 외에 나뉜 노드')", async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40} footer={(i) => <Text size={10}>{`PG${i.page}`}</Text>}>
            <Col h={1560} />
            <Text breakPolicy="split">{'L1\nL2\nL3'}<Footnote>FN-B</Footnote></Text>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    // 잔여 43.33 → 2줄 → 각주 20.3 예약 → 잔여 23.03 → 1줄(L1)만 1페이지, 각주는 isFirst 조각과 함께 1페이지
    const at = (s: string) => text.indexOf(s);
    expect(at('(PG2) Tj')).toBeGreaterThan(-1);
    expect(at('FN-B) Tj')).toBeGreaterThan(-1);
    expect(at('FN-B) Tj')).toBeLessThan(at('(PG1) Tj'));
  });

  it('회귀: Page justify="end" + 각주 — 본문이 각주 영역(PAGE_H−20.3) 위에서 끝나야 하는데 용지 끝까지 내려가 겹친다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Page p={0} justify="end">
          <Text>ref<Footnote>FN</Footnote></Text>
          {p.box('x', { h: 20 })}
        </Page>
      </Document>,
      RAW,
    );
    expect(p.hits.get('x')![0]!.rect.y).toBe(r2(PAGE_H - FOOT_1 - 20)); // 1656.83
  });

  it('fillBand 커서는 avail에 단조(무작위 300케이스) — 각주 루프 종료와 balance 이진탐색의 전제', () => {
    let seed = 20261209;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    const key = (c: Cursor) => c.idx * 10_000 + c.from;
    for (let t = 0; t < 300; t++) {
      const n = int(3, 7);
      const gap = rnd() < 0.5 ? 0 : 8;
      const blocks: FlowBlock[] = Array.from({ length: n }, () => {
        const roll = rnd();
        if (roll < 0.25) {
          const items = Array.from({ length: int(2, 4) }, () => int(10, 40));
          const pt = int(0, 5), pb = int(0, 5), head = int(0, 10), ig = int(0, 4);
          const h = head + items.reduce((s, v) => s + v, 0) + ig * (items.length - 1) + pt + pb;
          return block(h, { policy: 'split', parts: parts(items, { head, gap: ig, padTop: pt, padBottom: pb }) });
        }
        if (roll < 0.4) return block(int(10, 40), { policy: 'avoidBreakAfter' });
        return block(int(10, 120));
      });
      const cols = int(2, 3);
      const fresh = rnd() < 0.5;
      let prev = -1;
      for (let avail = 5; avail <= 400; avail += 1) {
        const k = key(fillBand(blocks, { idx: 0, from: 0 }, cols, avail, { gap, stopAtSpanAll: true, freshStart: fresh }).cursor);
        expect(k, `case ${t}: cursor went backwards at avail=${avail} (cols=${cols}, gap=${gap}, fresh=${fresh}) blocks=${JSON.stringify(blocks.map((b) => [b.policy, b.h, b.parts?.items]))}`).toBeGreaterThanOrEqual(prev);
        prev = k;
      }
    }
  });
});

describe('(8) balance', () => {
  it('balance 3×100 2단: col1 [a(40,40) b(40,140)] col2 [c(612,40)]', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} cols={2} colGap={24} fill="balance">{p.box('a', { h: 100 })}{p.box('b', { h: 100 })}{p.box('c', { h: 100 })}</Flow>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect([r('a'), r('b'), r('c')].map((q) => [q.x, q.y])).toEqual([[40, 40], [40, 140], [612, 40]]);
    const band = balanceBand([block(100), block(100), block(100)], { idx: 0, from: 0 }, 2, 10_000, { gap: 0, stopAtSpanAll: true });
    expect(band.height).toBe(200);
    expect(band.columns.map((c) => c.length)).toEqual([2, 1]);
  });

  it('Flow fill=balance는 마지막 페이지만: 20×200 2단 → 1페이지 8/8 순차, 2페이지 2/2 균형', async () => {
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={40} cols={2} colGap={24} fill="balance">{Array.from({ length: 20 }, (_, i) => p.box(`b${i}`, { h: 200 }))}</Flow>
      </Document>,
      RAW,
    );
    expect(r.pageCount).toBe(2);
    const hit = (n: string) => p.hits.get(n)![0]!;
    expect(hit('b7')).toMatchObject({ page: 1, rect: { x: 40, y: 40 + 7 * 200 } }); // 8×200 = 1600 ≤ 1617.13
    expect(hit('b8')).toMatchObject({ page: 1, rect: { x: 612, y: 40 } });
    expect(hit('b15')).toMatchObject({ page: 1, rect: { x: 612, y: 40 + 7 * 200 } });
    expect([hit('b16'), hit('b17'), hit('b18'), hit('b19')].map((h) => [h.page, h.rect.x, h.rect.y])).toEqual([[2, 40, 40], [2, 40, 240], [2, 612, 40], [2, 612, 240]]);
  });
});

describe('UNBREAKABLE_OVERFLOW · TOC · 메타데이터', () => {
  it('UNBREAKABLE_OVERFLOW 값: measuredSize 2000, limitSize 1617.13, overflowPx 382.87', async () => {
    const r = await renderPdf(<Document><Flow margin={40}><Col h={2000} /></Flow></Document>, quiet);
    const d = r.diagnostics.find((x) => x.code === 'UNBREAKABLE_OVERFLOW')!;
    expect(d).toBeDefined();
    expect([d.measuredSize, d.limitSize, d.overflowPx, d.page]).toEqual([2000, r2(CONTENT_H), r2(2000 - CONTENT_H), 1]);
  });

  it('TOC(Flow 안) 높이 2행 = 2×19.32+8 = 46.64 → 다음 블록 y=86.64; 번호 A→1, B→2', async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40} gap={0}>
            <TableOfContents />
            {p.box('filler', { h: 1500 })}
            <Section bookmark="A">{p.box('a', { h: 20 })}</Section>
            <Section bookmark="B">{p.box('b', { h: 1600 })}</Section>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect(p.hits.get('filler')![0]!.rect.y).toBe(r2(40 + 2 * BODY_LINE + 8));
    expect([p.page('a'), p.page('b')]).toEqual([1, 2]); // 86.64+1500+20 = 1606.64 ≤ 1657.13
    expect(text).toContain('(A) Tj');
    expect(text).toContain('(B) Tj');
    expect(text).toContain('(1) Tj');
    expect(text).toContain('(2) Tj');
  });

  it("2번째 조각 안의 중첩 bookmark는 그 페이지(3) 번호를 받는다 (TOC '(2) Tj','(3) Tj')", async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={40}><TableOfContents /></Page>
          <Flow margin={40}>
            <Section bookmark="Ch" gap={0}>
              {p.box('c', { h: 1600 })}
              <Section bookmark="Sub">{p.box('sub', { h: 100 })}</Section>
            </Section>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect([p.page('c'), p.page('sub')]).toEqual([2, 3]); // 1600 + 100 > 1617.13
    expect(text).toContain('(Ch) Tj');
    expect(text).toContain('(Sub) Tj');
    expect(text).toContain('(2) Tj');
    expect(text).toContain('(3) Tj');
  });

  it('Document title → /Title (Audit Doc)', async () => {
    const text = latin1(await renderPdfToBytes(<Document title="Audit Doc"><Page p={0}><Col h={10} /></Page></Document>, RAW));
    expect(text).toContain('/Title (Audit Doc)');
  });
});
