/**
 * 마이크로 단축 속성 파서 (shorthand.ts)
 */
import { describe, expect, it } from 'vitest';
import { normalizeSpacing, parseColor, parseBorder, parseTracks, dashPatternFor } from 'behavon-jspdfex';

describe('normalizeSpacing', () => {
  it('p → px/py → pt/pr/pb/pl 순으로 구체적인 값이 우선한다', () => {
    expect(normalizeSpacing({})).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(normalizeSpacing({ p: 10 })).toEqual({ top: 10, right: 10, bottom: 10, left: 10 });
    expect(normalizeSpacing({ p: 10, px: 4 })).toEqual({ top: 10, right: 4, bottom: 10, left: 4 });
    expect(normalizeSpacing({ p: 10, py: 2, pb: 0 })).toEqual({ top: 2, right: 10, bottom: 0, left: 10 });
  });

  it('src/pdfex.ts createPadding({ all, top, bottom })와 같은 결과를 낸다', () => {
    // createPadding({ all: 40, top: 20, bottom: 20 }) → L40 R40 T20 B20
    expect(normalizeSpacing({ p: 40, pt: 20, pb: 20 })).toEqual({ top: 20, right: 40, bottom: 20, left: 40 });
  });
});

describe('parseColor', () => {
  it('hex·단축 hex·토큰·알파 백분율을 해석한다', () => {
    expect(parseColor('#2e5dcc')).toEqual({ hex: '#2E5DCC' });
    expect(parseColor('#FFF')).toEqual({ hex: '#FFFFFF' });
    expect(parseColor('#2E5DCC/80')).toEqual({ hex: '#2E5DCC', alpha: 0.8 });
    expect(parseColor('primary/12')).toEqual({ hex: '#2E5DCC', alpha: 0.12 });
    expect(parseColor('muted')).toEqual({ hex: '#666666' });
    expect(parseColor('#000/100')).toEqual({ hex: '#000000' });
  });

  it('잘못된 색·알파는 throw한다', () => {
    expect(() => parseColor('red')).toThrow(/unknown color/);
    expect(() => parseColor('#FFF/120')).toThrow(/alpha/);
  });

  it('커스텀 토큰 표를 받는다', () => {
    expect(parseColor('brand/50', { brand: '#123456' })).toEqual({ hex: '#123456', alpha: 0.5 });
  });
});

describe('parseBorder', () => {
  it("'1 solid #2E5DCC/80' / '2 dashed #D8D8D8' / '1 #333' / '0'", () => {
    expect(parseBorder('1 solid #2E5DCC/80')).toEqual({ width: 1, style: 'solid', color: { hex: '#2E5DCC', alpha: 0.8 } });
    expect(parseBorder('2 dashed #D8D8D8')).toEqual({ width: 2, style: 'dashed', color: { hex: '#D8D8D8' } });
    expect(parseBorder('1 #333')).toEqual({ width: 1, style: 'solid', color: { hex: '#333333' } });
    expect(parseBorder('0')).toBeNull();
    expect(parseBorder('')).toBeNull();
    expect(() => parseBorder('x solid #000')).toThrow(/border width/);
  });

  it('dashPatternFor', () => {
    expect(dashPatternFor('solid', 1)).toBeNull();
    expect(dashPatternFor('dashed', 2)).toEqual([6, 6]);
    expect(dashPatternFor('dotted', 1)).toEqual([1, 2]);
  });
});

describe('parseTracks', () => {
  it('cols={4} → 1fr×4', () => {
    expect(parseTracks(4)).toEqual(Array.from({ length: 4 }, () => ({ kind: 'fr', value: 1 })));
  });

  it("'repeat(7, 1fr) 80' / '2fr 1fr' / 'auto 1fr auto'", () => {
    const t = parseTracks('repeat(7, 1fr) 80');
    expect(t).toHaveLength(8);
    expect(t.slice(0, 7).every((x) => x.kind === 'fr' && x.value === 1)).toBe(true);
    expect(t[7]).toEqual({ kind: 'px', value: 80 });
    expect(parseTracks('2fr 1fr')).toEqual([{ kind: 'fr', value: 2 }, { kind: 'fr', value: 1 }]);
    expect(parseTracks('auto 1fr auto')).toEqual([{ kind: 'auto' }, { kind: 'fr', value: 1 }, { kind: 'auto' }]);
  });

  it('배열 표기와 오류', () => {
    expect(parseTracks([120, '1fr', 'auto'])).toEqual([{ kind: 'px', value: 120 }, { kind: 'fr', value: 1 }, { kind: 'auto' }]);
    expect(() => parseTracks(0)).toThrow(/positive integer/);
    expect(() => parseTracks('1fr xx')).toThrow(/invalid track/);
  });

  it('회귀: 빈 배열은 빈 문자열처럼 거부한다 (열 0개는 Grid·Flow·MultiCol 모두에서 배치할 수 없다)', () => {
    expect(() => parseTracks([])).toThrow(/empty track spec \[\]/);
    expect(() => parseTracks('  ')).toThrow(/empty track spec/);
  });
});
