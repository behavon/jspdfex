/**
 * 스택 박스 감사(audit): Col/Row/Section/ZBox/Anchor/Grid와 layout-math·shorthand 보조 함수.
 * 기대값은 docs/en/08~12와 손 계산으로만 구했다 (현재 출력 복사 아님).
 * 이름이 "회귀: "로 시작하는 테스트는 감사에서 찾아 고친 결함이 다시 생기지 않는지 지킨다.
 */
import { describe, expect, it } from 'vitest';
import { Anchor, Col, Custom, Document, Flow, Grid, Page, Row, Section, Text, ZBox, normalizeRadii, normalizeSpacing, parseTracks, renderPdf, renderPdfToBytes } from 'behavon-jspdfex';
import type { PdfNode, PdfRenderContext, Rect } from 'behavon-jspdfex';
import { latin1, makePageProbe, makeProbe, RAW } from './helpers';

const page = (...children: Parameters<typeof Page>[1][]) => Document({}, Page({ p: 0 }, ...children));
const r2 = (n: number) => Math.round(n * 100) / 100;

/** ctx.drawLine을 가로채 divider 좌표(Virtual px)를 기록한다. 대상 컨테이너보다 앞에 형제로 넣는다. */
function lineSpy(): { lines: Array<[number, number, number, number]>; tap: PdfNode } {
  const lines: Array<[number, number, number, number]> = [];
  const tap = Custom({
    h: 0,
    paint: (_doc, _rect: Rect, ctx: PdfRenderContext) => {
      lines.length = 0;
      const c = ctx as PdfRenderContext & { __spied?: boolean };
      if (c.__spied) return;
      c.__spied = true;
      const orig = ctx.drawLine;
      ctx.drawLine = (x1, y1, x2, y2, b) => {
        lines.push([r2(x1), r2(y1), r2(x2), r2(y2)]);
        orig(x1, y1, x2, y2, b);
      };
    },
  });
  return { lines, tap };
}

describe('Row justify (doc 08 step 3)', () => {
  const kids = (p: ReturnType<typeof makeProbe>) => [p.box('a', { w: 100 }), p.box('b', { w: 200 }), p.box('c', { w: 300 })];
  it('center: 남는 공간 1000−(600+2×10)=380, 그룹 앞에 380/2 = 190', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 1000, gap: 10, justify: 'center' }, ...kids(p))));
    expect([p.rects.get('a')?.x, p.rects.get('b')?.x, p.rects.get('c')?.x]).toEqual([190, 300, 510]);
  });
  it('end: 그룹 앞에 380', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 1000, gap: 10, justify: 'end' }, ...kids(p))));
    expect([p.rects.get('a')?.x, p.rects.get('b')?.x, p.rects.get('c')?.x]).toEqual([380, 490, 700]);
  });
  it('between: 자식 사이에 gap + 380/2', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 1000, gap: 10, justify: 'between' }, ...kids(p))));
    expect([p.rects.get('a')?.x, p.rects.get('b')?.x, p.rects.get('c')?.x]).toEqual([0, 300, 700]);
  });
  it('between + 자식 1개: start', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 1000, justify: 'between' }, p.box('a', { w: 100 }))));
    expect(p.rects.get('a')?.x).toBe(0);
  });
});

describe('Col justify / reverse (h 고정)', () => {
  it('center → 140/260, end → 280/400, between → 0/400 (남는 280을 사이에)', async () => {
    for (const [justify, ys] of [['center', [140, 260]], ['end', [280, 400]], ['between', [0, 400]]] as Array<['center' | 'end' | 'between', number[]]>) {
      const p = makeProbe();
      await renderPdfToBytes(page(Col({ h: 500, gap: 20, justify }, p.box('a', { h: 100 }), p.box('b', { h: 100 }))));
      expect([p.rects.get('a')?.y, p.rects.get('b')?.y]).toEqual(ys);
    }
  });
  it('reverse: 첫 자식이 바닥에 (doc 08 step 6)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ h: 500, gap: 20, reverse: true }, p.box('a', { h: 100 }), p.box('b', { h: 100 }))));
    expect(p.rects.get('a')?.y).toBe(400);
    expect(p.rects.get('b')?.y).toBe(280);
  });
});

describe('align 교차축', () => {
  it('Row align center/end/start: 20/40/0', async () => {
    for (const [align, y] of [['center', 20], ['end', 40], ['start', 0]] as Array<['center' | 'end' | 'start', number]>) {
      const p = makeProbe();
      await renderPdfToBytes(page(Row({ align }, p.box('a', { w: 100, h: 20 }), p.box('b', { w: 100, h: 60 }))));
      expect(p.rects.get('a')?.y).toBe(y);
      expect(p.rects.get('a')?.h).toBe(20);
    }
  });
  it("Row align stretch: h 없는 Col은 줄 높이(60)로, 안쪽 justify='end' 자식 y=40", async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({}, Col({ justify: 'end' }, p.box('a', { w: 100, h: 20 })), p.box('b', { w: 100, h: 60 }))));
    expect(p.rects.get('a')?.y).toBe(40);
  });
  it('Col align center: Row 자식은 300으로 수축해 450에', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ align: 'center' }, Row({}, p.box('a', { w: 100 }), p.box('b', { w: 200 })))));
    expect(p.rects.get('a')?.x).toBe(450);
    expect(p.rects.get('b')?.x).toBe(550);
  });
  it('Row 안의 Col은 가장 넓은 자식 폭(300)으로 수축', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ gap: 10 }, Col({}, p.box('a', { w: 100 }), p.box('b', { w: 300 })), p.box('c', { w: 50 }))));
    expect(p.rects.get('c')?.x).toBe(310);
    expect(p.rects.get('a')?.w).toBe(100);
  });
});

describe("Row align='baseline'", () => {
  const tdYs = (text: string) => [...text.matchAll(/BT\s*\/F\d+ [\d.]+ Tf[\s\S]*?([\d.]+) ([\d.]+) Td/g)].map((m) => Number(m[2]));
  it('같은 Row의 Text 두 개는 베이스라인이 같다 (기준)', async () => {
    const text = latin1(await renderPdfToBytes(page(Row({ align: 'baseline', gap: 8 }, Text({ size: 12 }, 'small'), Text({ size: 40 }, 'Big'))), RAW));
    const ys = tdYs(text);
    expect(ys).toHaveLength(2);
    expect(Math.abs((ys[0] as number) - (ys[1] as number))).toBeLessThan(0.05);
  });
  it('회귀: 중첩 Row의 베이스라인도 바깥 Row의 Text와 같아야 한다 (안쪽 Row가 보고하는 baseline은 첫 자식 것이라 shift가 빠진다)', async () => {
    const text = latin1(await renderPdfToBytes(page(Row({ align: 'baseline', gap: 8 }, Row({ align: 'baseline', gap: 8 }, Text({ size: 12 }, 'small'), Text({ size: 40 }, 'Big')), Text({ size: 40 }, 'X'))), RAW));
    const ys = tdYs(text);
    expect(ys).toHaveLength(3);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.05);
  });
  it('회귀: baseline 정렬로 내려간 자식의 아래 끝이 Row 높이를 넘으면 다음 형제와 겹친다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ align: 'baseline', gap: 8 }, p.box('a', { w: 100, h: 100 }), Col({}, Text({ size: 40 }, 'Big'), p.box('tail', { w: 100, h: 10 }))), p.box('next', { h: 20 })), RAW);
    const tail = p.rects.get('tail') as Rect;
    const next = p.rects.get('next') as Rect;
    expect(tail.y).toBeGreaterThan(56);
    expect(next.y).toBeGreaterThanOrEqual(tail.y + tail.h - 0.01);
  });
  it('회귀: wrap+baseline Row는 Paint에서도 줄 높이를 baseline 기준으로 잡아야 2번째 줄이 1번째 줄의 내려간 자식과 겹치지 않는다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      page(
        Row(
          { w: 200, wrap: true, align: 'baseline', gap: 0 },
          Col({ w: 100, gap: 0 }, Text({ size: 10 }, 'x'), p.box('tall', { w: 100, h: 60 })),
          Col({ w: 100, gap: 0 }, Text({ size: 30 }, 'X')),
          Col({ w: 150, gap: 0 }, p.box('l2top', { w: 150, h: 0 }), Text({ size: 10 }, 'y'), p.box('l2bottom', { w: 150, h: 0 })),
        ),
        p.box('next', { h: 0 }),
      ),
      RAW,
    );
    const tall = p.rects.get('tall') as Rect;
    const l2top = p.rects.get('l2top') as Rect;
    const l2bottom = p.rects.get('l2bottom') as Rect;
    const next = p.rects.get('next') as Rect;
    // 작은 Text 아래 tall은 큰 Text의 기준선에 맞춰 내려가므로 1번째 줄 높이는 tall의 바닥이다
    expect(tall.y).toBeGreaterThan(0.5);
    expect(l2top.y).toBeCloseTo(tall.y + tall.h, 2);
    // Measure(다음 형제 위치)와 Paint(2번째 줄 바닥)가 같은 높이를 쓴다
    expect(next.y).toBeCloseTo(l2bottom.y, 2);
  });
});

describe('Row wrap', () => {
  it('줄 패킹·줄 높이·rowGap, 전체 높이 86', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 500, wrap: true, gap: 20, rowGap: 6 }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 30 }), p.box('c', { w: 200, h: 50 }), p.box('d', { w: 100, h: 10 })), p.box('next')));
    expect(p.rects.get('a')).toEqual({ x: 0, y: 0, w: 200, h: 30 });
    expect(p.rects.get('b')).toEqual({ x: 220, y: 0, w: 200, h: 30 });
    expect(p.rects.get('c')).toEqual({ x: 0, y: 36, w: 200, h: 50 });
    expect(p.rects.get('d')).toEqual({ x: 220, y: 36, w: 100, h: 10 });
    expect(p.rects.get('next')?.y).toBe(86);
  });
  it('rowGap 생략 시 gap', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 500, wrap: true, gap: 20 }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 30 }), p.box('c', { w: 200, h: 30 }))));
    expect(p.rects.get('c')?.y).toBe(50);
  });
  it('justify between은 줄마다 그 줄의 잔여로 (마지막 줄 포함)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 500, wrap: true, gap: 20, justify: 'between' }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 30 }), p.box('c', { w: 200, h: 30 }), p.box('d', { w: 100, h: 30 }))));
    expect(p.rects.get('b')?.x).toBe(300);
    expect(p.rects.get('d')?.x).toBe(400);
  });
  it('align center는 줄 높이 기준', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 500, wrap: true, gap: 20, align: 'center' }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 50 }), p.box('c', { w: 200, h: 10 }))));
    expect(p.rects.get('a')?.y).toBe(10);
    expect(p.rects.get('c')?.y).toBe(70);
  });
  it('가용 폭보다 넓은 자식은 자기 줄을 혼자 차지', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 300, wrap: true, gap: 10 }, p.box('a', { w: 100, h: 20 }), p.box('wide', { w: 400, h: 20 }), p.box('b', { w: 100, h: 20 }))));
    expect(p.rects.get('a')).toMatchObject({ x: 0, y: 0 });
    expect(p.rects.get('wide')).toMatchObject({ x: 0, y: 30 });
    expect(p.rects.get('b')).toMatchObject({ x: 0, y: 60 });
  });
});

describe("hidden true|'collapse'|'placeholder' (doc 33)", () => {
  it('Row: collapse c.x=110, placeholder c.x=220', async () => {
    for (const [hidden, cx] of [[true, 110], ['collapse', 110], ['placeholder', 220]] as Array<[true | 'collapse' | 'placeholder', number]>) {
      const p = makeProbe();
      await renderPdfToBytes(page(Row({ gap: 10 }, p.box('a', { w: 100 }), p.box('b', { w: 100, hidden }), p.box('c', { w: 100 }))));
      expect(p.rects.get('c')?.x).toBe(cx);
      expect(p.rects.has('b')).toBe(false);
    }
  });
  it('Col: collapse c.y=60, placeholder c.y=120', async () => {
    for (const [hidden, cy] of [['collapse', 60], ['placeholder', 120]] as Array<['collapse' | 'placeholder', number]>) {
      const p = makeProbe();
      await renderPdfToBytes(page(Col({ gap: 10 }, p.box('a', { h: 50 }), p.box('b', { h: 50, hidden }), p.box('c', { h: 50 }))));
      expect(p.rects.get('c')?.y).toBe(cy);
      expect(p.rects.has('b')).toBe(false);
    }
  });
  it('Grid: collapse된 셀 뒤 자식은 한 칸 앞으로', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: 2, gap: 0 }, p.box('a'), p.box('b', { hidden: true }), p.box('c'))));
    expect(p.rects.get('c')).toMatchObject({ x: 600, y: 0 });
  });
});

describe('divider 위치 (doc 08 step 7)', () => {
  it('Row: x = 110, 330 ; 0~40', async () => {
    const p = makeProbe();
    const spy = lineSpy();
    await renderPdfToBytes(page(spy.tap, Row({ w: 600, gap: 20, divider: '1 solid #FF0000' }, p.box('a', { w: 100, h: 40 }), p.box('b', { w: 200, h: 40 }), p.box('c', { w: 100, h: 40 }))), RAW);
    expect(spy.lines).toEqual([[110, 0, 110, 40], [330, 0, 330, 40]]);
  });
  it('Col + justify between: 중앙 150', async () => {
    const p = makeProbe();
    const spy = lineSpy();
    await renderPdfToBytes(page(spy.tap, Col({ h: 300, gap: 20, justify: 'between', divider: '1 solid #FF0000' }, p.box('a', { h: 40 }), p.box('b', { h: 40 }))), RAW);
    expect(p.rects.get('b')?.y).toBe(260);
    expect(spy.lines).toEqual([[0, 150, 1200, 150]]);
  });
  it('wrap: 줄마다', async () => {
    const p = makeProbe();
    const spy = lineSpy();
    await renderPdfToBytes(page(spy.tap, Row({ w: 500, wrap: true, gap: 20, rowGap: 6, divider: '1 solid #FF0000' }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 30 }), p.box('c', { w: 200, h: 50 }), p.box('d', { w: 100, h: 50 }))), RAW);
    expect(spy.lines).toEqual([[210, 0, 210, 30], [210, 36, 210, 86]]);
  });
});

describe('flex 분배 (doc 08 step 2)', () => {
  it('Row w=1000 gap=10: 잔여 670을 1:2로', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 1000, gap: 10 }, p.box('a', { w: 100 }), p.box('b', { flex: 1 }), p.box('c', { flex: 2 }), p.box('d', { w: 200 }))));
    expect(p.rects.get('b')).toMatchObject({ x: 110, w: r2(670 / 3) });
    expect(p.rects.get('c')).toMatchObject({ x: r2(110 + 670 / 3 + 10), w: r2((670 * 2) / 3) });
    expect(p.rects.get('d')).toMatchObject({ x: 800, w: 200 });
  });
  it('w와 flex가 함께 있으면 flex가 폭을 정한다 (doc 09)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 1000 }, p.box('a', { w: 50, flex: 1 }), p.box('b', { w: 100 }))));
    expect(p.rects.get('a')?.w).toBe(900);
    expect(p.rects.get('b')?.x).toBe(900);
  });
  it('Col h=400 p=20 gap=10: 360 − 100 − 10 = 250', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ h: 400, p: 20, gap: 10 }, p.box('a', { h: 100 }), p.box('b', { flex: 1, h: 10 }))));
    expect(p.rects.get('b')).toEqual({ x: 20, y: 130, w: 1160, h: 250 });
  });
  it('Col에 h가 없으면 flex 무시', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ gap: 10 }, p.box('a', { h: 100 }), p.box('b', { flex: 1, h: 10 })), p.box('next')));
    expect(p.rects.get('b')?.h).toBe(10);
    expect(p.rects.get('next')?.y).toBe(120);
  });
});

describe('padding / radius / minH·maxH', () => {
  it('doc 09 step 4: p=20 pt=4 pr=48', async () => {
    expect(normalizeSpacing({ p: 20, pt: 4, pr: 48 })).toEqual({ top: 4, right: 48, bottom: 20, left: 20 });
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ p: 20, pt: 4, pr: 48 }, p.box('a')), p.box('next')));
    expect(p.rects.get('a')).toEqual({ x: 20, y: 4, w: 1132, h: 20 });
    expect(p.rects.get('next')?.y).toBe(44);
  });
  it('doc 10 step 6: [a,b] 대각, 999 → pill, 인접 합 축소', () => {
    expect(normalizeRadii([16, 4], 200, 200)).toEqual([16, 4, 16, 4]);
    normalizeRadii(999, 200, 40).forEach((r) => expect(r).toBeCloseTo(20, 9));
    const r = normalizeRadii([40, 40, 0, 0], 60, 100);
    expect(r[0]).toBeCloseTo(30, 9);
    expect(r[1]).toBeCloseTo(30, 9);
    expect([r[2], r[3]]).toEqual([0, 0]);
    expect(normalizeRadii(-5, 100, 100)).toEqual([0, 0, 0, 0]);
  });
  it('minH → 200, maxH → 100', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ minH: 200 }, p.box('a', { h: 50 })), p.box('next')));
    expect(p.rects.get('next')?.y).toBe(200);
    const q = makeProbe();
    await renderPdfToBytes(page(Col({ maxH: 100 }, q.box('a', { h: 300 })), q.box('next')));
    expect(q.rects.get('next')?.y).toBe(100);
  });
  it('h가 있으면 minH 무시', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ h: 80, minH: 200 }, p.box('a', { h: 50 })), p.box('next')));
    expect(p.rects.get('next')?.y).toBe(80);
  });
});

describe('ZBox / Anchor (doc 12)', () => {
  it('p=20 ZBox 400×200: 앵커는 패딩 안쪽 기준, offset은 정렬 뒤', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(ZBox({ w: 400, h: 200, p: 20 }, p.box('plain', { h: 30 }), Anchor({ align: 'top-right', offsetX: -12, offsetY: 12 }, p.box('tr', { w: 50, h: 20 })), Anchor({ align: 'bottom-center' }, p.box('bc', { w: 50, h: 20 })), Anchor({ align: 'center-left' }, p.box('cl', { w: 50, h: 20 })))));
    expect(p.rects.get('plain')).toEqual({ x: 20, y: 20, w: 360, h: 30 });
    expect(p.rects.get('tr')).toEqual({ x: 318, y: 32, w: 50, h: 20 });
    expect(p.rects.get('bc')).toEqual({ x: 175, y: 160, w: 50, h: 20 });
    expect(p.rects.get('cl')).toEqual({ x: 20, y: 90, w: 50, h: 20 });
  });
  it("align='end' plain 자식은 오른쪽", async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(ZBox({ w: 400, h: 100, p: 20, align: 'end' }, p.box('a', { w: 100, h: 30 }))));
    expect(p.rects.get('a')).toEqual({ x: 280, y: 20, w: 100, h: 30 });
  });
  it('w/h 없는 ZBox: 높이 = 가장 큰 자식 + 패딩', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(ZBox({ p: 10 }, Anchor({ align: 'bottom-right' }, p.box('badge', { w: 50, h: 20 })), p.box('plain', { h: 30 })), p.box('next')));
    expect(p.rects.get('plain')).toEqual({ x: 10, y: 10, w: 1180, h: 30 });
    expect(p.rects.get('badge')).toEqual({ x: 1140, y: 20, w: 50, h: 20 });
    expect(p.rects.get('next')?.y).toBe(50);
  });
  it('Row 안의 ZBox는 50 + 20 = 70으로 수축', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ gap: 10 }, ZBox({ p: 10 }, Anchor({ align: 'center' }, p.box('b', { w: 50, h: 20 }))), p.box('after', { w: 100 }))));
    expect(p.rects.get('b')).toEqual({ x: 10, y: 10, w: 50, h: 20 });
    expect(p.rects.get('after')?.x).toBe(80);
  });
});

describe('Grid (doc 11)', () => {
  it("'2fr 1fr' w=630 colGap=30 → 400/200", async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: '2fr 1fr', w: 630, colGap: 30 }, p.box('a'), p.box('b'))));
    expect(p.rects.get('a')).toEqual({ x: 0, y: 0, w: 400, h: 20 });
    expect(p.rects.get('b')).toEqual({ x: 430, y: 0, w: 200, h: 20 });
  });
  it('gap=10 rowGap=4', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: 2, gap: 10, rowGap: 4 }, p.box('a'), p.box('b'), p.box('c'), p.box('d'))));
    expect(p.rects.get('b')).toMatchObject({ x: 605, w: 595 });
    expect(p.rects.get('c')).toMatchObject({ x: 0, y: 24 });
  });
  it("'repeat(2, 1fr 80)' → [1fr,80,1fr,80], fr=520", async () => {
    expect(parseTracks('repeat(2, 1fr 80)')).toEqual([{ kind: 'fr', value: 1 }, { kind: 'px', value: 80 }, { kind: 'fr', value: 1 }, { kind: 'px', value: 80 }]);
    const p = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: 'repeat(2, 1fr 80)', gap: 0 }, p.box('a'), p.box('b'), p.box('c'), p.box('d'))));
    expect(['a', 'b', 'c', 'd'].map((n) => p.rects.get(n)?.x)).toEqual([0, 520, 600, 1120]);
    expect(p.rects.get('b')?.w).toBe(80);
  });
  it("[120,'1fr','auto'] gap=10: auto 80, fr 980", async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: [120, '1fr', 'auto'], gap: 10 }, p.box('a'), p.box('b'), p.box('c', { w: 80 }))));
    expect(p.rects.get('a')).toMatchObject({ x: 0, w: 120 });
    expect(p.rects.get('b')).toMatchObject({ x: 130, w: 980 });
    expect(p.rects.get('c')).toMatchObject({ x: 1120, w: 80 });
  });
  it('align end/center, stretch', async () => {
    for (const [align, y] of [['end', 40], ['center', 20]] as Array<['end' | 'center', number]>) {
      const p = makeProbe();
      await renderPdfToBytes(page(Grid({ cols: 2, align }, p.box('a', { h: 20 }), p.box('b', { h: 60 }))));
      expect(p.rects.get('a')?.y).toBe(y);
    }
    const q = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: 2 }, Col({ justify: 'end' }, q.box('a', { h: 20 })), q.box('b', { h: 60 }))));
    expect(q.rects.get('a')?.y).toBe(40);
  });
  it('padding p=10', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Grid({ cols: 1, p: 10 }, p.box('a')), p.box('next')));
    expect(p.rects.get('a')).toEqual({ x: 10, y: 10, w: 1180, h: 20 });
    expect(p.rects.get('next')?.y).toBe(40);
  });
  it('colDivider x=600 (0~60), rowDivider y=30 (0~1200)', async () => {
    const p = makeProbe();
    const spy = lineSpy();
    await renderPdfToBytes(page(spy.tap, Grid({ cols: 2, gap: 20, colDivider: '1 solid #FF0000', rowDivider: '1 solid #0000FF' }, p.box('a'), p.box('b'), p.box('c'), p.box('d'))), RAW);
    expect(spy.lines).toEqual([[0, 30, 1200, 30], [600, 0, 600, 60]]);
  });
});

describe('Section split 조각 (Flow margin=40, 콘텐츠 높이 1617)', () => {
  const hit = (p: ReturnType<typeof makePageProbe>, n: string) => p.hits.get(n)![0]!;
  it('slice 모드: 첫 조각 padTop, 마지막 조각 padBottom, gap (k−1)개', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={10}>
          {p.box('fill', { h: 1000 })}
          <Section p={20} gap={10}>{Array.from({ length: 5 }, (_, i) => p.box(`s${i}`, { h: 200 }))}</Section>
          {p.box('tail', { h: 50 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(hit(p, 's0')).toMatchObject({ page: 1, rect: { y: 1070 } });
    expect(hit(p, 's1')).toMatchObject({ page: 1, rect: { y: 1280 } });
    expect(hit(p, 's2')).toMatchObject({ page: 2, rect: { y: 40 } });
    expect(hit(p, 's4')).toMatchObject({ page: 2, rect: { y: 460 } });
    expect(hit(p, 'tail')).toMatchObject({ page: 2, rect: { y: 690 } });
  });
  it("boxBreak='clone': 조각마다 padTop/padBottom", async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={10}>
          {p.box('fill', { h: 1000 })}
          <Section p={20} gap={10} boxBreak="clone">{Array.from({ length: 5 }, (_, i) => p.box(`s${i}`, { h: 200 }))}</Section>
          {p.box('tail', { h: 50 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(hit(p, 's1')).toMatchObject({ page: 1, rect: { y: 1280 } });
    expect(hit(p, 's2')).toMatchObject({ page: 2, rect: { y: 60 } });
    expect(hit(p, 'tail')).toMatchObject({ page: 2, rect: { y: 710 } });
  });
  it('회귀: minH가 콘텐츠보다 크면 조각 높이 합도 minH여야 한다 (통째면 1500, 쪼개지면 1000)', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          {p.box('fill', { h: 1000 })}
          <Section minH={1500} gap={0}>{Array.from({ length: 5 }, (_, i) => p.box(`s${i}`, { h: 200 }))}</Section>
          {p.box('tail', { h: 50 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(hit(p, 's3')).toMatchObject({ page: 2, rect: { y: 40 } });
    expect(hit(p, 'tail').rect.y).toBe(940);
  });
  it('참고: 같은 Section이 빈 페이지에 통째로 들어가면 minH(1500)만큼 차지', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} gap={0}>
          <Section minH={1500} gap={0}>{Array.from({ length: 5 }, (_, i) => p.box(`s${i}`, { h: 200 }))}</Section>
          {p.box('tail', { h: 50 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(hit(p, 'tail')).toMatchObject({ page: 1, rect: { y: 1540 } });
  });
});
