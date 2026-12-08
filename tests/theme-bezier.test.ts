import { describe, expect, it } from 'vitest';
import { createTheme, cleanTheme, reportTheme, compactTheme, normalizeRadii, roundedRectPath, roundedRectSidesPath, parseGradient, isGradient, hexToRgb, Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';
import { latin1, RAW } from './helpers';

describe('theme', () => {
  it('createTheme는 깊은 병합이며 프리셋 3종이 서로 다르다', () => {
    const t = createTheme({ colors: { primary: '#FF0000' }, font: { body: 20 } });
    expect(t.colors.primary).toBe('#FF0000');
    expect(t.colors.text).toBe(cleanTheme.colors.text);
    expect(t.font.body).toBe(20);
    expect(t.font.heading).toBe(cleanTheme.font.heading);
    expect(new Set([cleanTheme.font.body, reportTheme.font.body, compactTheme.font.body]).size).toBe(3);
  });

  it('테마 폰트 크기와 primary 토큰이 Text 기본값에 반영된다', async () => {
    const t = createTheme({ colors: { text: '#00FF00' }, font: { body: 30 } });
    const out = latin1(await renderPdfToBytes(Document({}, Page({}, Text('x'))), { ...RAW, theme: t }));
    // 30px × (595.28/1200) ≈ 14.88pt
    expect(out).toMatch(/\/F\d+ 14\.8\d* Tf/);
    expect(out).toMatch(/0\.?0* 1\.?0* 0\.?0* rg/);
  });
});

describe('bezier-box', () => {
  it('normalizeRadii: 단일/2쌍/4값, 상자보다 큰 반경은 CSS 규칙으로 축소', () => {
    expect(normalizeRadii(8, 100, 100)).toEqual([8, 8, 8, 8]);
    expect(normalizeRadii([4, 12], 100, 100)).toEqual([4, 12, 4, 12]);
    expect(normalizeRadii([1, 2, 3, 4], 100, 100)).toEqual([1, 2, 3, 4]);
    expect(normalizeRadii(100, 100, 50)).toEqual([25, 25, 25, 25]);
    expect(normalizeRadii(undefined, 10, 10)).toEqual([0, 0, 0, 0]);
  });

  it('roundedRectPath는 반경 있는 모서리 수만큼 c 세그먼트를 낸다', () => {
    const segs = roundedRectPath({ x: 0, y: 0, w: 100, h: 50 }, [10, 0, 10, 0]);
    expect(segs.filter((s) => s.op === 'c').length).toBe(2);
    expect(segs.at(-1)?.op).toBe('h');
  });

  it('roundedRectSidesPath는 연속 변만 한 패스로 묶는다', () => {
    const runs = roundedRectSidesPath({ x: 0, y: 0, w: 100, h: 50 }, [0, 0, 0, 0], { top: true, right: false, bottom: true, left: false });
    expect(runs.length).toBe(2);
    const all = roundedRectSidesPath({ x: 0, y: 0, w: 100, h: 50 }, [0, 0, 0, 0], { top: true, right: true, bottom: true, left: true });
    expect(all.length).toBe(1);
  });
});

describe('gradient parser', () => {
  it('각도·방향 키워드·스톱 보간', () => {
    const g = parseGradient('linear-gradient(to right, #000 , #FFF)', {});
    expect(g).toMatchObject({ kind: 'linear', angleDeg: 90 });
    expect(g?.stops.map((s) => s.offset)).toEqual([0, 1]);
    const g3 = parseGradient('linear-gradient(135deg, #0F172A 0%, #1D4ED8 50%, #FFFFFF)', {});
    expect(g3?.stops.map((s) => s.offset)).toEqual([0, 0.5, 1]);
    expect(parseGradient('radial-gradient(#FFF, #000)', {})?.kind).toBe('radial');
    expect(isGradient('#FFFFFF')).toBe(false);
    expect(isGradient('linear-gradient(#000, #FFF)')).toBe(true);
    expect(hexToRgb('#1D4ED8')).toEqual([29, 78, 216]);
  });
});
