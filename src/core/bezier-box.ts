/**
 * 4모서리 개별 반경 베지어 패스 빌더 (κ = 0.5522847498).
 * jsPDF roundedRect는 항상 4변을 닫으므로 쓰지 않고, 변(side) 단위로 열린 패스를 만든다.
 * boxBreak="slice"(Phase 3)와 borderTop/Right/Bottom/Left(Phase 2)가 같은 빌더를 쓴다.
 * 좌표는 Virtual px. 출력 시 호출부가 coords.tx로 doc 단위로 바꾼다.
 */

import type { Rect } from './layout-math.js';

export const KAPPA = 0.5522847498;

export type RadiusSpec = number | [number, number] | [number, number, number, number];
/** [tl, tr, br, bl] */
export type Radii = [number, number, number, number];

export interface Sides {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export const ALL_SIDES: Sides = { top: true, right: true, bottom: true, left: true };

export type PathSeg =
  | { op: 'm'; x: number; y: number }
  | { op: 'l'; x: number; y: number }
  | { op: 'c'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { op: 'h' };

/** 반경 명세를 4모서리 배열로 펴고, 인접 반경 합이 변 길이를 넘지 않게 축소한다. */
export function normalizeRadii(spec: RadiusSpec | undefined, w: number, h: number): Radii {
  let r: Radii;
  if (spec === undefined) r = [0, 0, 0, 0];
  else if (typeof spec === 'number') r = [spec, spec, spec, spec];
  else if (spec.length === 2) r = [spec[0], spec[1], spec[0], spec[1]];
  else r = [spec[0], spec[1], spec[2], spec[3]];
  r = r.map((v) => Math.max(0, v)) as Radii;
  // CSS 규칙: 모든 변에서 (인접 반경 합 / 변 길이)의 최대치로 전체를 나눈다
  const f = Math.max(
    1,
    w > 0 ? (r[0] + r[1]) / w : 1,
    w > 0 ? (r[3] + r[2]) / w : 1,
    h > 0 ? (r[1] + r[2]) / h : 1,
    h > 0 ? (r[0] + r[3]) / h : 1,
  );
  if (f > 1) r = r.map((v) => v / f) as Radii;
  return r;
}

export function hasRadius(radii: Radii): boolean {
  return radii.some((r) => r > 0);
}

/** 사각형을 안쪽으로 inset만큼 줄이고 반경도 그만큼 줄인다 (테두리 두께 절반 보정용). */
export function insetRect(rect: Rect, radii: Radii, inset: number): { rect: Rect; radii: Radii } {
  return {
    rect: { x: rect.x + inset, y: rect.y + inset, w: Math.max(0, rect.w - inset * 2), h: Math.max(0, rect.h - inset * 2) },
    radii: radii.map((r) => Math.max(0, r - inset)) as Radii,
  };
}

interface Element {
  kind: 'side' | 'arc';
  side?: keyof Sides;
  start: [number, number];
  segs: PathSeg[];
}

/** 시계 방향으로 [arcTL, top, arcTR, right, arcBR, bottom, arcBL, left] 8요소를 만든다. */
function elements(rect: Rect, radii: Radii): Element[] {
  const { x, y, w, h } = rect;
  const [tl, tr, br, bl] = radii;
  const k = KAPPA;
  const arc = (sx: number, sy: number, c1x: number, c1y: number, c2x: number, c2y: number, ex: number, ey: number, r: number): Element => ({
    kind: 'arc',
    start: [sx, sy],
    segs: r > 0 ? [{ op: 'c', x1: c1x, y1: c1y, x2: c2x, y2: c2y, x: ex, y: ey }] : [],
  });
  const side = (name: keyof Sides, sx: number, sy: number, ex: number, ey: number): Element => ({
    kind: 'side',
    side: name,
    start: [sx, sy],
    segs: [{ op: 'l', x: ex, y: ey }],
  });
  return [
    arc(x, y + tl, x, y + tl - tl * k, x + tl - tl * k, y, x + tl, y, tl),
    side('top', x + tl, y, x + w - tr, y),
    arc(x + w - tr, y, x + w - tr + tr * k, y, x + w, y + tr - tr * k, x + w, y + tr, tr),
    side('right', x + w, y + tr, x + w, y + h - br),
    arc(x + w, y + h - br, x + w, y + h - br + br * k, x + w - br + br * k, y + h, x + w - br, y + h, br),
    side('bottom', x + w - br, y + h, x + bl, y + h),
    arc(x + bl, y + h, x + bl - bl * k, y + h, x, y + h - bl + bl * k, x, y + h - bl, bl),
    side('left', x, y + h - bl, x, y + tl),
  ];
}

/**
 * 닫힌 둥근 사각형 패스 (fill·clip용). 모든 변을 포함한다.
 */
export function roundedRectPath(rect: Rect, radii: Radii): PathSeg[] {
  const els = elements(rect, radii);
  const out: PathSeg[] = [{ op: 'm', x: els[0]!.start[0], y: els[0]!.start[1] }];
  for (const el of els) out.push(...el.segs);
  out.push({ op: 'h' });
  return out;
}

/**
 * 선택한 변만 그리는 열린 패스 묶음 (stroke용).
 * 모서리 호는 인접한 두 변 중 하나라도 그려지면 포함되어 절단면에 불필요한 선이 생기지 않는다.
 * 네 변 모두면 닫힌 패스 하나를 돌려준다.
 */
export function roundedRectSidesPath(rect: Rect, radii: Radii, sides: Sides): PathSeg[][] {
  if (sides.top && sides.right && sides.bottom && sides.left) return [roundedRectPath(rect, radii)];
  const els = elements(rect, radii);
  const drawn = els.map((el, i) => {
    if (el.kind === 'side') return sides[el.side as keyof Sides];
    const prev = els[(i + 7) % 8]!;
    const next = els[(i + 1) % 8]!;
    return sides[prev.side as keyof Sides] || sides[next.side as keyof Sides];
  });
  if (!drawn.some(Boolean)) return [];
  // 원형 순회: 그려지지 않는 요소 뒤에서 시작해 연속 구간(run)을 모은다
  let startIdx = drawn.findIndex((d) => !d);
  startIdx = (startIdx + 1) % 8;
  const runs: PathSeg[][] = [];
  let current: PathSeg[] | null = null;
  for (let n = 0; n < 8; n++) {
    const i = (startIdx + n) % 8;
    const el = els[i]!;
    if (drawn[i]) {
      if (!current) {
        current = [{ op: 'm', x: el.start[0], y: el.start[1] }];
        runs.push(current);
      }
      current.push(...el.segs);
    } else {
      current = null;
    }
  }
  return runs.filter((r) => r.length > 1);
}

/** 패스를 좌표 변환기로 doc 단위로 바꿔 jsPDF 패스 연산으로 출력한다 (compat/advanced 모두 상단 원점 doc 단위). */
export function emitPath(
  doc: { moveTo(x: number, y: number): unknown; lineTo(x: number, y: number): unknown; curveTo(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): unknown; close(): unknown },
  tx: (px: number) => number,
  segs: readonly PathSeg[],
): void {
  for (const s of segs) {
    switch (s.op) {
      case 'm':
        doc.moveTo(tx(s.x), tx(s.y));
        break;
      case 'l':
        doc.lineTo(tx(s.x), tx(s.y));
        break;
      case 'c':
        doc.curveTo(tx(s.x1), tx(s.y1), tx(s.x2), tx(s.y2), tx(s.x), tx(s.y));
        break;
      case 'h':
        doc.close();
        break;
    }
  }
}
