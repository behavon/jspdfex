/**
 * Phase 2 컨테이너: flex · reverse · wrap · divider · baseline · borderSides · radius 곡선 · overflow hidden 클립 · 그라디언트 · ZBox/Anchor
 */
import { describe, expect, it } from 'vitest';
import { Col, Row, ZBox, Anchor, Text, Document, Page, renderPdfToBytes } from 'behavon-jspdfex';
import { latin1, makeProbe, RAW } from './helpers';

const page = (...children: Parameters<typeof Page>[1][]) => Document({}, Page({ p: 0 }, ...children));

describe('Row flex', () => {
  it('고정 자식을 먼저 재고 잔여 폭을 flex 비율로 나눈다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ gap: 10 }, p.box('a', { w: 200 }), p.box('b', { flex: 1 }), p.box('c', { flex: 3 }))));
    // 1200 - 200 - 2×10 = 980 → 245 / 735
    expect(p.rects.get('a')).toEqual({ x: 0, y: 0, w: 200, h: 20 });
    expect(p.rects.get('b')).toEqual({ x: 210, y: 0, w: 245, h: 20 });
    expect(p.rects.get('c')).toEqual({ x: 465, y: 0, w: 735, h: 20 });
  });

  it('Col flex는 h가 고정된 부모 안에서만 세로 잔여를 나눈다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Col({ h: 300, gap: 0 }, p.box('top', { h: 100 }), p.box('fill', { flex: 1, h: 10 }))));
    expect(p.rects.get('fill')).toEqual({ x: 0, y: 100, w: 1200, h: 200 });
  });

  it('reverse는 주축 순서를 미러링한다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ reverse: true, gap: 0 }, p.box('first', { w: 100 }), p.box('second', { w: 100 }))));
    expect(p.rects.get('first')?.x).toBe(1100);
    expect(p.rects.get('second')?.x).toBe(1000);
  });
});

describe('Row wrap', () => {
  it('가용 폭을 넘기면 다음 줄로 내리고 rowGap을 띈다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 500, wrap: true, gap: 20, rowGap: 6 }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 30 }), p.box('c', { w: 200, h: 30 }))));
    expect(p.rects.get('a')).toMatchObject({ x: 0, y: 0 });
    expect(p.rects.get('b')).toMatchObject({ x: 220, y: 0 });
    expect(p.rects.get('c')).toMatchObject({ x: 0, y: 36 });
  });

  it("wrap='reverse'는 줄 적재 순서를 뒤집는다", async () => {
    const p = makeProbe();
    await renderPdfToBytes(page(Row({ w: 500, wrap: 'reverse', gap: 20, rowGap: 6 }, p.box('a', { w: 200, h: 30 }), p.box('b', { w: 200, h: 30 }), p.box('c', { w: 200, h: 30 }))));
    expect(p.rects.get('c')?.y).toBe(0);
    expect(p.rects.get('a')?.y).toBe(36);
  });
});

describe('divider · baseline', () => {
  it('Col divider는 자식 사이 gap 중앙에 가로선을 그린다', async () => {
    const p = makeProbe();
    const text = latin1(await renderPdfToBytes(page(Col({ w: 400, gap: 20, divider: '1 solid #FF0000' }, p.box('a', { h: 40 }), p.box('b', { h: 40 }))), RAW));
    // y = 40 + 10 = 50px → 25pt(ratio 595.28/1200 ≈ 0.496) ; A4 pt 상단 원점 → jsPDF는 하단 원점 pt로 쓴다: 841.89 - 24.8 ≈ 817.09
    expect(text).toMatch(/1\.?0* 0\.?0* 0\.?0* RG/);
    expect(text).toMatch(/0\.?0* 817\.0\d+ m\s+198\.4\d+ 817\.0\d+ l\s+S/);
  });

  it("align='baseline'은 크기가 다른 Text의 베이스라인을 맞춘다", async () => {
    const bytes = await renderPdfToBytes(page(Row({ align: 'baseline', gap: 8 }, Text({ size: 40 }, 'Big'), Text({ size: 12 }, 'small'))), RAW);
    const text = latin1(bytes);
    // 두 텍스트의 Td/Tm y 좌표가 같아야 한다 (baseline 'alphabetic'으로 찍힘)
    const ys = [...text.matchAll(/BT\s*\/F\d+ [\d.]+ Tf[\s\S]*?([\d.]+) ([\d.]+) Td/g)].map((m) => Number(m[2]));
    expect(ys.length).toBe(2);
    expect(Math.abs((ys[0] as number) - (ys[1] as number))).toBeLessThan(0.05);
  });
});

describe('chrome: radius · borderSides · overflow · gradient', () => {
  it('radius=[tl,tr,br,bl] 배열은 베지에 곡선(c)으로 그려지고 0인 모서리는 직선', async () => {
    const text = latin1(await renderPdfToBytes(page(Col({ w: 200, h: 100, bg: '#123456', radius: [20, 0, 0, 0] }), Col({ w: 200, h: 100, bg: '#654321' })), RAW));
    const curves = text.match(/ c\n/g) ?? [];
    expect(curves.length).toBe(1);
    expect(text).toMatch(/0\.07 0\.2 0\.34 rg/);
  });

  it('borderTop만 주면 열린 패스 한 줄(m/l/S)만 그린다', async () => {
    const text = latin1(await renderPdfToBytes(page(Col({ w: 300, h: 50, borderTop: '2 solid #00FF00' })), RAW));
    const strokes = text.match(/\bS\n/g) ?? [];
    expect(strokes.length).toBe(1);
    expect(text).toMatch(/0\.?0* 1\.?0* 0\.?0* RG/);
    expect(text).not.toMatch(/ re\n/);
  });

  it("overflow='hidden'은 W n 클립을 넣고 Q로 복원한다", async () => {
    const text = latin1(await renderPdfToBytes(page(Col({ w: 300, h: 50, radius: 10, overflow: 'hidden' }, Col({ w: 500, h: 500, bg: '#000000' }))), RAW));
    expect(text).toMatch(/W\s*\n\s*n\n/);
    const q = (text.match(/\bq\n/g) ?? []).length;
    const Q = (text.match(/\bQ\n/g) ?? []).length;
    expect(q).toBe(Q);
  });

  it('linear-gradient bg는 /ShadingType 2 패턴을 만들고, radial은 3', async () => {
    const text = latin1(
      await renderPdfToBytes(
        page(
          Col({ w: 300, h: 80, bg: 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)' }),
          Col({ w: 300, h: 80, bg: 'radial-gradient(#FFFFFF, #94A3B8)' }),
        ),
        RAW,
      ),
    );
    expect(text).toContain('/ShadingType 2');
    expect(text).toContain('/ShadingType 3');
    // jsPDF는 패턴 채우기를 클립 + `sh` 연산자로 쓴다 (advancedAPI 블록, cm 플립 자동 삽입)
    expect(text).toMatch(/W n\s+1\. 0\. 0\. 1\. 0\. 0\. cm\s+\/Sh\d+ sh/);
    expect(text).toMatch(/1\. 0\. 0\. -1\. 0\. 841\.8\d+ cm/);
  });
});

describe('ZBox · Anchor', () => {
  it('ZBox는 가장 큰 자식 크기를 갖고 Anchor는 9방향 정렬 + offset', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      page(
        ZBox({ w: 400, h: 200 }, p.box('fill'), Anchor({ align: 'bottom-right', offsetX: -10, offsetY: -5 }, p.box('badge', { w: 50, h: 20 })), Anchor({ align: 'center' }, p.box('mid', { w: 100, h: 40 }))),
      ),
    );
    expect(p.rects.get('fill')).toEqual({ x: 0, y: 0, w: 400, h: 20 });
    expect(p.rects.get('badge')).toEqual({ x: 340, y: 175, w: 50, h: 20 });
    expect(p.rects.get('mid')).toEqual({ x: 150, y: 80, w: 100, h: 40 });
  });
});
