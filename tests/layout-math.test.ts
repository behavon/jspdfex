/**
 * src/pdfex.ts 수학 이관 검증 (layout-math.ts). 레거시 함수는 비교 기준으로 이 파일에 복사한다.
 */
import { describe, expect, it } from 'vitest';
import { layoutMath, parseTracks, type Track } from 'behavon-jspdfex';

const {
  distributeMainAxis,
  alignCrossAxis,
  measureStack,
  computeLineBaseline,
  resolveAnchorRect,
  resolveTracks,
  trackOffset,
  fitTextWithEllipsis,
  breakIntoLines,
  pageBottom,
} = layoutMath;

/** src/pdfex.ts gridCellWidths 원본 복사 (비교 기준) */
function legacyGridCellWidths(containerWidth: number, columns: number, fixedWidths: (number | undefined)[] = []): number[] {
  const fixedTotal: number = fixedWidths.reduce((sum: number, width: number | undefined) => sum + (width || 0), 0);
  const flexibleColumns = columns - fixedWidths.filter((w) => w !== undefined).length;
  const cellWidth = flexibleColumns > 0 ? (containerWidth - fixedTotal) / flexibleColumns : 0;
  return Array.from({ length: columns }, (_, i) => fixedWidths[i] ?? cellWidth);
}

/** src/pdfex.ts truncateTextWithEllipsis 원본 복사 (doc 대신 measure 주입) */
function legacyTruncate(measure: (s: string) => number, text: string, maxWidth: number, ellipsis = '...'): string {
  const ellipsisWidth = measure(ellipsis);
  if (ellipsisWidth >= maxWidth) return ellipsis;
  const availableWidth = maxWidth - ellipsisWidth;
  let left = 0;
  let right = text.length;
  let result = '';
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const testText = text.substring(0, mid);
    if (measure(testText) <= availableWidth) {
      result = testText;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }
  return result + ellipsis;
}

const mono = (s: string) => s.length * 10;

describe('distributeMainAxis / alignCrossAxis (centerX·alignRight 계승)', () => {
  it('start/center/end/between', () => {
    expect(distributeMainAxis(100, 3, 'start')).toEqual({ offset: 0, between: 0 });
    expect(distributeMainAxis(100, 3, 'center')).toEqual({ offset: 50, between: 0 });
    expect(distributeMainAxis(100, 3, 'end')).toEqual({ offset: 100, between: 0 });
    expect(distributeMainAxis(100, 3, 'between')).toEqual({ offset: 0, between: 50 });
    expect(distributeMainAxis(100, 1, 'between')).toEqual({ offset: 0, between: 0 });
  });

  it('넘침(음수 잔여)은 start처럼 0', () => {
    expect(distributeMainAxis(-20, 2, 'center')).toEqual({ offset: 0, between: 0 });
  });

  it('centerX(container, element) = (container - element) / 2, alignRight = container - element', () => {
    expect(alignCrossAxis(300, 100, 'center')).toBe(100);
    expect(alignCrossAxis(300, 100, 'end')).toBe(200);
    expect(alignCrossAxis(300, 100, 'start')).toBe(0);
    expect(alignCrossAxis(300, 100, 'stretch')).toBe(0);
  });
});

describe('measureStack (vbox/hbox 누적 루프 계승)', () => {
  const kids = [{ w: 100, h: 20 }, { w: 50, h: 40 }, { w: 80, h: 10 }];
  it('col: 높이 합 + gap, 폭은 최대', () => {
    expect(measureStack(kids, 8, 'col')).toEqual({ w: 100, h: 20 + 8 + 40 + 8 + 10 });
  });
  it('row: 폭 합 + gap, 높이는 최대', () => {
    expect(measureStack(kids, 8, 'row')).toEqual({ w: 100 + 8 + 50 + 8 + 80, h: 40 });
  });
  it('빈 배열은 0', () => {
    expect(measureStack([], 8, 'col')).toEqual({ w: 0, h: 0 });
  });
});

describe('computeLineBaseline (centerYMax 계승)', () => {
  it('(lineHeight - maxFont) / 2', () => {
    expect(computeLineBaseline(20, [12, 14, 10])).toBe(3);
    expect(computeLineBaseline(20, [])).toBe(0);
  });
});

describe('resolveAnchorRect (ratioPosition/offsetPosition 계승)', () => {
  const box = { x: 100, y: 100, w: 400, h: 200 };
  it('9개 앵커 + 오프셋', () => {
    expect(resolveAnchorRect(box, { w: 40, h: 20 }, 'top-left')).toEqual({ x: 100, y: 100, w: 40, h: 20 });
    expect(resolveAnchorRect(box, { w: 40, h: 20 }, 'center')).toEqual({ x: 280, y: 190, w: 40, h: 20 });
    expect(resolveAnchorRect(box, { w: 40, h: 20 }, 'bottom-right', -10, -5)).toEqual({ x: 450, y: 275, w: 40, h: 20 });
    expect(resolveAnchorRect(box, { w: 40, h: 20 }, 'center-left').x).toBe(100);
    expect(resolveAnchorRect(box, { w: 40, h: 20 }, 'top-center').x).toBe(280);
  });
});

describe('resolveTracks (gridCellWidths 계승 + auto)', () => {
  function tracksFromLegacy(columns: number, fixed: (number | undefined)[]): Track[] {
    return Array.from({ length: columns }, (_, i) => (fixed[i] !== undefined ? { kind: 'px', value: fixed[i] as number } : { kind: 'fr', value: 1 }));
  }

  it('gridCellWidths(1120, 8) / (1120, 14, [95]) / (1120, 9, [120, undefined, 180])와 동치', () => {
    const cases: Array<[number, number, (number | undefined)[]]> = [
      [1120, 8, []],
      [1120, 14, [95]],
      [1120, 9, [120, undefined, 180]],
    ];
    for (const [w, n, fixed] of cases) {
      const legacy = legacyGridCellWidths(w, n, fixed);
      const next = resolveTracks(tracksFromLegacy(n, fixed), w, 0);
      next.forEach((v, i) => expect(v).toBeCloseTo(legacy[i] as number, 9));
    }
  });

  it('gap을 먼저 뺀 뒤 fr 비율로 나눈다', () => {
    expect(resolveTracks(parseTracks('2fr 1fr'), 330, 30)).toEqual([200, 100]);
    expect(resolveTracks(parseTracks('repeat(7, 1fr) 80'), 1120, 0).reduce((a, b) => a + b, 0)).toBeCloseTo(1120);
  });

  it('auto Water-filling: 짧은 칸은 고유 폭, 긴 칸은 같은 수위', () => {
    expect(resolveTracks(parseTracks('auto auto auto'), 300, 0, [50, 200, 200])).toEqual([50, 125, 125]);
  });

  it('auto + fr: auto는 고유 폭까지만, 남은 폭은 fr', () => {
    expect(resolveTracks(parseTracks('auto 1fr'), 300, 0, [100])).toEqual([100, 200]);
  });

  it('auto만 있고 여유가 남으면 균등 분배해 컨테이너를 채운다', () => {
    expect(resolveTracks(parseTracks('auto auto'), 300, 0, [50, 50])).toEqual([150, 150]);
  });

  it('고정 px가 가용 폭을 넘으면 fr은 0', () => {
    expect(resolveTracks(parseTracks('500 1fr'), 300, 0)).toEqual([500, 0]);
  });

  it('trackOffset은 columnWidthSum(gap 포함)과 같다', () => {
    const widths = resolveTracks(parseTracks('100 200 1fr'), 700, 10);
    expect(trackOffset(widths, 10, 0)).toBe(0);
    expect(trackOffset(widths, 10, 2)).toBe(100 + 10 + 200 + 10);
  });
});

describe('fitTextWithEllipsis (truncateTextWithEllipsis 계승)', () => {
  it('넘치지 않으면 원문', () => {
    expect(fitTextWithEllipsis(mono, 'abc', 100)).toBe('abc');
  });
  it('이진 탐색 결과가 레거시와 같다 (후행 공백 제거 제외)', () => {
    for (const [text, max] of [['abcdefghij', 65], ['hello world again', 120], ['xyz', 20]] as Array<[string, number]>) {
      expect(fitTextWithEllipsis(mono, text, max)).toBe(legacyTruncate(mono, text, max).replace(/\s+\.\.\.$/, '...'));
    }
  });
  it('말줄임조차 안 들어가면 말줄임만', () => {
    expect(fitTextWithEllipsis(mono, 'abcdef', 20)).toBe('...');
  });
});

describe('breakIntoLines', () => {
  it('단어 단위 탐욕 줄바꿈', () => {
    expect(breakIntoLines(mono, 'hello world foo', 50)).toEqual(['hello', 'world', 'foo']);
    expect(breakIntoLines(mono, 'ab cd ef', 50)).toEqual(['ab cd', 'ef']);
  });
  it('공백 없는 긴 토큰은 글자 단위로 끊는다', () => {
    expect(breakIntoLines(mono, 'abcdefghijkl', 50)).toEqual(['abcde', 'fghij', 'kl']);
  });
  it('명시적 개행과 빈 줄을 보존한다', () => {
    expect(breakIntoLines(mono, 'a\n\nb', 100)).toEqual(['a', '', 'b']);
  });
});

describe('pageBottom', () => {
  it('pageHeight - marginBottom - additionalOffset', () => {
    expect(pageBottom(1697, 20, 40)).toBe(1637);
  });
});
