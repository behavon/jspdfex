import { describe, expect, it } from 'vitest';
import { Grid, Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';
import { latin1, makeProbe, RAW } from './helpers';

describe('Grid 트랙 엔진', () => {
  it('cols=3 → 1fr×3, 열 간격·행 간격 적용 (h를 명시한 셀은 행 높이로 늘리지 않는다)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Grid({ cols: 3, colGap: 30, rowGap: 10 }, p.box('a', { h: 20 }), p.box('b', { h: 30 }), p.box('c'), p.box('d')))));
    // (1200 - 60) / 3 = 380
    expect(p.rects.get('a')).toEqual({ x: 0, y: 0, w: 380, h: 20 });
    expect(p.rects.get('b')).toEqual({ x: 410, y: 0, w: 380, h: 30 });
    expect(p.rects.get('c')).toEqual({ x: 820, y: 0, w: 380, h: 20 });
    // 1행 높이 = max(20,30)=30, rowGap 10
    expect(p.rects.get('d')).toEqual({ x: 0, y: 40, w: 380, h: 20 });
  });

  it("'120 1fr auto' 혼합 트랙: auto는 콘텐츠 폭, 나머지를 fr가 가져간다", async () => {
    const p = makeProbe();
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Grid({ cols: '120 1fr auto', gap: 0 }, p.box('fixed'), p.box('fr'), p.box('auto', { w: 80 })))));
    expect(p.rects.get('fixed')).toMatchObject({ x: 0, w: 120 });
    expect(p.rects.get('auto')).toMatchObject({ x: 1120, w: 80 });
    expect(p.rects.get('fr')).toMatchObject({ x: 120, w: 1000 });
  });

  it('회귀: cols={[]}는 끝나지 않는 대신 오류로 거부한다 (열 0개로 자식을 묶으면 반복이 진행하지 않는다)', async () => {
    const p = makeProbe();
    await expect(renderPdfToBytes(Document({}, Page({ p: 0 }, Grid({ cols: [] }, p.box('a')))))).rejects.toThrow(/empty track spec \[\]/);
  });

  it('colDivider는 열 간격 중앙 세로선, rowDivider는 행 간격 중앙 가로선', async () => {
    const text = latin1(
      await renderPdfToBytes(
        Document({}, Page({ p: 0 }, Grid({ cols: 2, gap: 20, colDivider: '1 solid #FF0000', rowDivider: '1 solid #0000FF' }, Text('a'), Text('b'), Text('c'), Text('d')))),
        RAW,
      ),
    );
    expect(text).toMatch(/1\.?0* 0\.?0* 0\.?0* RG/);
    expect(text).toMatch(/0\.?0* 0\.?0* 1\.?0* RG/);
    // 세로선: x 동일 (600px → 297.64pt)
    expect(text).toMatch(/297\.6\d* [\d.]+ m\s+297\.6\d* [\d.]+ l\s+S/);
  });
});
