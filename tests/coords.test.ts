/**
 * 좌표 변환기 (coords.ts). 레거시 이슈 4(폰트 pt 변환이 unit 'pt' 전용) 픽스 검증.
 */
import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { makeCoords, coordsFromDoc } from 'behavon-jspdfex';

describe('makeCoords', () => {
  const c = makeCoords({ pageWidthUnit: 600, pageHeightUnit: 900, scaleFactor: 1, designWidth: 1200 });

  it('ratio = pageWidth / designWidth, tx/fromUnit은 역함수', () => {
    expect(c.ratio).toBe(0.5);
    expect(c.pageHeightPx).toBe(1800);
    expect(c.tx(100)).toBe(50);
    expect(c.fromUnit(50)).toBe(100);
  });

  it('fontPt = px × ratio × scaleFactor', () => {
    expect(c.fontPt(14)).toBe(7);
    const mm = makeCoords({ pageWidthUnit: 600, pageHeightUnit: 900, scaleFactor: 2, designWidth: 1200 });
    expect(mm.fontPt(14)).toBe(14);
  });

  it('toAdvanced: advancedAPI 블록도 compat과 같은 상단 원점·doc 단위 (8절 결정 2 수정, jspdf.es.js:1153-1165 cm 플립 자동 삽입)', () => {
    expect(c.toAdvanced(0, 0)).toEqual({ x: 0, y: 0 });
    expect(c.toAdvanced(1200, 1800)).toEqual({ x: 600, y: 900 });
    expect(c.toAdvancedLength(100)).toBe(50);
  });

  it('designWidth <= 0은 throw', () => {
    expect(() => makeCoords({ pageWidthUnit: 600, pageHeightUnit: 900, scaleFactor: 1, designWidth: 0 })).toThrow(/designWidth/);
  });
});

describe('coordsFromDoc: unit이 pt/mm/px 어느 것이어도 같은 출력', () => {
  const units = ['pt', 'mm', 'px'] as const;
  const docs = units.map((unit) => new jsPDF({ unit, format: 'a4' }));
  const coords = docs.map((d) => coordsFromDoc(d, 1200));

  it('폰트 pt가 unit에 무관하게 같다 (레거시 이슈 4)', () => {
    const pts = coords.map((c) => c.fontPt(14));
    const expected = (595.28 / 1200) * 14;
    for (const p of pts) expect(p).toBeCloseTo(expected, 3);
  });

  it('페이지 높이(Virtual px)가 unit에 무관하게 같다', () => {
    const hs = coords.map((c) => c.pageHeightPx);
    for (const h of hs) expect(h).toBeCloseTo((841.89 / 595.28) * 1200, 2);
  });

  it('tx(px) × scaleFactor = pt 값이 unit에 무관하게 같다', () => {
    const pts = coords.map((c) => c.tx(100) * c.scaleFactor);
    for (const p of pts) expect(p).toBeCloseTo((595.28 / 1200) * 100, 3);
  });

  it('landscape는 폭이 바뀌어 ratio도 바뀐다', () => {
    const land = coordsFromDoc(new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' }), 1200);
    expect(land.ratio).toBeCloseTo(841.89 / 1200, 6);
  });
});
