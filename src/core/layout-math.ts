/**
 * src/pdfex.ts의 검증된 레이아웃 수학을 순수 함수로 이관한 커널.
 * 모든 단위는 Virtual px. jsPDF 비의존.
 *
 * 계승 매핑 (DEVELOPMENT_PLAN.md 3.2절):
 *  - centerX/centerY/alignRight/alignBottom → distributeMainAxis, alignCrossAxis
 *  - centerYMax                            → computeLineBaseline
 *  - ratioPosition/offsetPosition          → resolveAnchorRect
 *  - gridCellWidths/columnWidthSum         → resolveTracks (+ 'auto' Water-filling)
 *  - vbox/hbox 누적 루프                    → measureStack
 *  - truncateTextWithEllipsis              → fitTextWithEllipsis
 *  - pageBottom                            → pageBottom
 */

import type { Track } from './shorthand.js';

export interface Size {
  w: number;
  h: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Justify = 'start' | 'center' | 'end' | 'between';
export type Align = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type Axis = 'row' | 'col';

/**
 * 주축 잔여 공간 분배.
 *  - start   → 0
 *  - center  → freeSpace / 2            (centerX / centerY 계승)
 *  - end     → freeSpace                (alignRight / alignBottom 계승)
 *  - between → 0, 항목 사이 freeSpace / (count - 1)
 * 잔여 공간이 음수(넘침)이면 start처럼 0에서 시작한다.
 */
export function distributeMainAxis(freeSpace: number, count: number, justify: Justify): { offset: number; between: number } {
  if (count <= 0 || freeSpace <= 0) return { offset: 0, between: 0 };
  switch (justify) {
    case 'center':
      return { offset: freeSpace / 2, between: 0 };
    case 'end':
      return { offset: freeSpace, between: 0 };
    case 'between':
      if (count === 1) return { offset: 0, between: 0 };
      return { offset: 0, between: freeSpace / (count - 1) };
    case 'start':
    default:
      return { offset: 0, between: 0 };
  }
}

/**
 * 교차축 정렬 오프셋.
 *  - start/stretch/baseline → 0 (stretch는 호출부가 크기를 컨테이너에 맞춘다)
 *  - center → (container - element) / 2   (centerX / centerY 계승)
 *  - end    → container - element         (alignRight / alignBottom 계승)
 */
export function alignCrossAxis(containerSize: number, elementSize: number, align: Align): number {
  switch (align) {
    case 'center':
      return (containerSize - elementSize) / 2;
    case 'end':
      return containerSize - elementSize;
    default:
      return 0;
  }
}

/**
 * 자식 크기와 gap을 주축 방향으로 누적한다 (vbox/hbox 루프 계승).
 * null 자식은 호출 전에 이미 제거되어 있어야 한다.
 */
export function measureStack(children: readonly Size[], gap: number, axis: Axis): Size {
  let main = 0;
  let cross = 0;
  for (let i = 0; i < children.length; i++) {
    const c = children[i] as Size;
    if (i > 0) main += gap;
    if (axis === 'col') {
      main += c.h;
      cross = Math.max(cross, c.w);
    } else {
      main += c.w;
      cross = Math.max(cross, c.h);
    }
  }
  return axis === 'col' ? { w: cross, h: main } : { w: main, h: cross };
}

/**
 * 한 줄에 섞인 폰트 크기 중 최대값을 기준으로 상단 오프셋을 구한다 (centerYMax 계승).
 * 반환값은 줄 상단에서 글자 상단까지의 거리.
 */
export function computeLineBaseline(lineHeight: number, fontSizes: readonly number[]): number {
  if (fontSizes.length === 0) return 0;
  const max = Math.max(...fontSizes);
  return (lineHeight - max) / 2;
}

export type AnchorAlign =
  | 'top-left' | 'top-center' | 'top-right'
  | 'center-left' | 'center' | 'center-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';

/**
 * 컨테이너 비율 지점 + 미세 오프셋으로 오버레이 사각형을 배치한다
 * (ratioPosition / offsetPosition 계승).
 */
export function resolveAnchorRect(container: Rect, size: Size, align: AnchorAlign, offsetX = 0, offsetY = 0): Rect {
  const [v, h] = align === 'center' ? ['center', 'center'] : align.split('-');
  const rx = h === 'left' ? 0 : h === 'right' ? 1 : 0.5;
  const ry = v === 'top' ? 0 : v === 'bottom' ? 1 : 0.5;
  return {
    x: container.x + (container.w - size.w) * rx + offsetX,
    y: container.y + (container.h - size.h) * ry + offsetY,
    w: size.w,
    h: size.h,
  };
}

/**
 * 고정 px · fr · auto 트랙에 가용 폭을 분배한다 (gridCellWidths 확장).
 *
 *  1. 고정 px 트랙과 gap 합계를 먼저 뺀다.
 *  2. 'auto' 트랙은 intrinsic(고유 최대 폭)으로 Water-filling:
 *     짧은 칸은 고유 폭을 그대로 확정하고, 남는 폭은 긴 칸들에 균등 수위로 배분한다.
 *     fr 트랙이 없으면 남은 폭 전부를 auto가 채우고, 있으면 auto는 고유 폭까지만 쓴다.
 *  3. 남은 폭을 fr 비율대로 나눈다.
 *
 * 결과는 1회 산출·캐싱되어 전 페이지에서 고정 사용되는 것을 전제로 한다.
 */
export function resolveTracks(tracks: readonly Track[], available: number, gap: number, intrinsic: readonly number[] = []): number[] {
  const n = tracks.length;
  if (n === 0) return [];
  const widths = new Array<number>(n).fill(0);
  let remaining = available - gap * (n - 1);
  let frTotal = 0;
  const autoIdx: number[] = [];
  tracks.forEach((t, i) => {
    if (t.kind === 'px') {
      widths[i] = t.value;
      remaining -= t.value;
    } else if (t.kind === 'fr') {
      frTotal += t.value;
    } else {
      autoIdx.push(i);
    }
  });
  remaining = Math.max(0, remaining);

  if (autoIdx.length > 0) {
    const wants = autoIdx.map((i) => Math.max(0, intrinsic[i] ?? 0));
    const wantSum = wants.reduce((s, w) => s + w, 0);
    const budget = frTotal > 0 ? Math.min(remaining, wantSum) : remaining;
    if (wantSum <= budget) {
      // 모두 고유 폭 확정. fr이 없으면 잉여를 균등 분배해 컨테이너를 채운다.
      const extra = frTotal > 0 ? 0 : (budget - wantSum) / autoIdx.length;
      autoIdx.forEach((i, k) => {
        widths[i] = (wants[k] as number) + extra;
      });
      remaining -= budget;
    } else {
      // Water-filling: 수위 L을 찾아 각 칸에 min(want, L)을 준다.
      const sorted = wants.map((w, k) => ({ w, k })).sort((a, b) => a.w - b.w);
      let left = budget;
      let level = 0;
      for (let s = 0; s < sorted.length; s++) {
        const slotsLeft = sorted.length - s;
        const candidate = left / slotsLeft;
        const want = (sorted[s] as { w: number }).w;
        if (want <= candidate) {
          left -= want;
          level = candidate;
        } else {
          level = candidate;
          break;
        }
      }
      autoIdx.forEach((i, k) => {
        widths[i] = Math.min(wants[k] as number, level);
      });
      remaining -= budget;
    }
  }

  if (frTotal > 0) {
    const unit = remaining / frTotal;
    tracks.forEach((t, i) => {
      if (t.kind === 'fr') widths[i] = unit * t.value;
    });
  }
  return widths;
}

/** columnWidthSum 계승: 트랙 폭 부분합(gap 포함). */
export function trackOffset(widths: readonly number[], gap: number, index: number): number {
  let x = 0;
  for (let i = 0; i < index; i++) x += (widths[i] as number) + gap;
  return x;
}

/**
 * 가용 폭을 넘는 문자열을 이진 탐색(O(log N))으로 잘라 말줄임을 붙인다
 * (truncateTextWithEllipsis 계승). measure는 Virtual px 폭을 반환해야 한다.
 */
export function fitTextWithEllipsis(measure: (text: string) => number, text: string, maxWidth: number, ellipsis = '...'): string {
  if (measure(text) <= maxWidth) return text;
  const ellipsisWidth = measure(ellipsis);
  if (ellipsisWidth >= maxWidth) return ellipsis;
  const availableWidth = maxWidth - ellipsisWidth;
  // 코드포인트 단위로 자른다 (UTF-16 인덱스로 자르면 이모지 같은 서로게이트 쌍이 반으로 갈린다)
  const chars = Array.from(text);
  let left = 0;
  let right = chars.length;
  let result = '';
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const candidate = chars.slice(0, mid).join('');
    if (measure(candidate) <= availableWidth) {
      result = candidate;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }
  return result.replace(/\s+$/, '') + ellipsis;
}

/**
 * 단어 단위 탐욕 줄바꿈. 공백이 없는 긴 토큰(한글·URL)은 글자 단위로 끊는다.
 * 명시적 '\n'은 항상 줄을 나눈다.
 */
export function breakIntoLines(measure: (text: string) => number, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    if (paragraph.length === 0) {
      lines.push('');
      continue;
    }
    const tokens = paragraph.split(/(\s+)/).filter((t) => t.length > 0);
    let current = '';
    const flush = () => {
      lines.push(current.replace(/\s+$/, ''));
      current = '';
    };
    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (current.length > 0) current += token;
        continue;
      }
      if (measure(current + token) <= maxWidth) {
        current += token;
        continue;
      }
      if (current.length > 0) flush();
      if (measure(token) <= maxWidth) {
        current = token;
        continue;
      }
      // 글자 단위 분할
      for (const ch of Array.from(token)) {
        if (current.length > 0 && measure(current + ch) > maxWidth) flush();
        current += ch;
      }
    }
    lines.push(current.replace(/\s+$/, ''));
  }
  return lines;
}

/** pageBottom 계승: 페이지 높이(px)에서 하단 마진·추가 오프셋을 뺀 유효 바닥선. */
export function pageBottom(pageHeightPx: number, marginBottom = 0, additionalOffset = 0): number {
  return pageHeightPx - marginBottom - additionalOffset;
}
