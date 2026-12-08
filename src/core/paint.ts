/**
 * Layered Paint 프리미티브: 채우기(단색·그라디언트), 테두리(전체·변 선택), 클리핑, 선, 투명도 격리, 플래그 레이어.
 * src/pdfex.ts roundedRect(GState 격리)·drawLine(save/restore + dashPattern) 계승.
 *
 * 8절 결정 2(수정): 그라디언트는 `doc.advancedAPI(cb)` 블록 안에서 그린다. 블록 안 좌표도 compat과 같은
 * 상단 원점·doc 단위다 (jsPDF가 플립 행렬 `cm`을 자동 삽입하므로 별도 변환이 없다).
 */

import { GState, ShadingPattern } from 'jspdf';
import { ALL_SIDES, emitPath, hasRadius, insetRect, roundedRectPath, roundedRectSidesPath, type Radii, type Sides } from './bezier-box.js';
import type { PdfRenderContext } from './compiler.js';
import type { FlagLayerStyle } from './flags.js';
import type { Rect } from './layout-math.js';
import { dashPatternFor, hexToRgb, parseBorder, parseColor, type Border, type Gradient, type ResolvedColor } from './shorthand.js';

/** saveGraphicsState/restoreGraphicsState로 감싸 상태 누수를 막는다. */
export function withGraphicsState(ctx: PdfRenderContext, fn: () => void): void {
  ctx.doc.saveGraphicsState();
  try {
    fn();
  } finally {
    ctx.doc.restoreGraphicsState();
  }
}

function applyOpacity(ctx: PdfRenderContext, fill: number | undefined, stroke: number | undefined): void {
  if (fill === undefined && stroke === undefined) return;
  const params: { opacity?: number; 'stroke-opacity'?: number } = {};
  if (fill !== undefined) params.opacity = fill;
  if (stroke !== undefined) params['stroke-opacity'] = stroke;
  ctx.doc.setGState(new GState(params));
}

const NO_RADII: Radii = [0, 0, 0, 0];

/** 단색 채우기. 반경이 있으면 베지어 패스, 없으면 rect. 알파는 GState로 격리한다. */
export function fillShape(ctx: PdfRenderContext, rect: Rect, color: ResolvedColor, radii: Radii = NO_RADII): void {
  const { doc, coords } = ctx;
  withGraphicsState(ctx, () => {
    applyOpacity(ctx, color.alpha, undefined);
    doc.setFillColor(color.hex);
    if (hasRadius(radii)) {
      emitPath(doc, coords.tx, roundedRectPath(rect, radii));
      doc.fill();
    } else {
      doc.rect(coords.tx(rect.x), coords.tx(rect.y), coords.tx(rect.w), coords.tx(rect.h), 'F');
    }
  });
}

/** CSS 각도(0deg=위, 시계 방향)로 사각형을 가로지르는 그라디언트 선분의 양 끝점 (Virtual px) */
export function linearGradientLine(rect: Rect, angleDeg: number): { x0: number; y0: number; x1: number; y1: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const len = Math.abs(rect.w * dx) + Math.abs(rect.h * dy);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  return { x0: cx - (dx * len) / 2, y0: cy - (dy * len) / 2, x1: cx + (dx * len) / 2, y1: cy + (dy * len) / 2 };
}

/** 순수 벡터 그라디언트 채우기 (ShadingPattern, advancedAPI 블록). */
export function fillGradientShape(ctx: PdfRenderContext, rect: Rect, gradient: Gradient, radii: Radii = NO_RADII): void {
  const { doc, coords } = ctx;
  const key = ctx.nextPatternKey();
  const stops = gradient.stops.map((s) => ({ offset: s.offset, color: hexToRgb(s.color.hex) }));
  const alpha = gradient.stops.find((s) => s.color.alpha !== undefined)?.color.alpha;
  let coordsArr: number[];
  if (gradient.kind === 'linear') {
    const l = linearGradientLine(rect, gradient.angleDeg);
    coordsArr = [coords.tx(l.x0), coords.tx(l.y0), coords.tx(l.x1), coords.tx(l.y1)];
  } else {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const r = Math.hypot(rect.w / 2, rect.h / 2);
    coordsArr = [coords.tx(cx), coords.tx(cy), 0, coords.tx(cx), coords.tx(cy), coords.tx(r)];
  }
  const gState = alpha !== undefined ? new GState({ opacity: alpha }) : undefined;
  doc.advancedAPI((p) => {
    p.addShadingPattern(key, new ShadingPattern(gradient.kind === 'linear' ? 'axial' : 'radial', coordsArr, stops, gState));
    const path = hasRadius(radii) ? roundedRectPath(rect, radii) : roundedRectPath(rect, NO_RADII);
    emitPath(p, coords.tx, path);
    p.fill({ key, matrix: p.unitMatrix });
  });
}

/** 테두리. 두께·점선·색상·알파를 보더 단축에서 받고, 그릴 변을 고를 수 있다. */
export function strokeShape(ctx: PdfRenderContext, rect: Rect, border: Border, radii: Radii = NO_RADII, sides: Sides = ALL_SIDES): void {
  const { doc, coords } = ctx;
  withGraphicsState(ctx, () => {
    applyOpacity(ctx, undefined, border.color.alpha);
    doc.setDrawColor(border.color.hex);
    doc.setLineWidth(coords.tx(border.width));
    const dash = dashPatternFor(border.style, border.width);
    if (dash) doc.setLineDashPattern([coords.tx(dash[0]), coords.tx(dash[1])], 0);
    // 선 두께의 절반만큼 안쪽으로 당겨 박스 바깥으로 번지지 않게 한다.
    const inner = insetRect(rect, radii, border.width / 2);
    for (const sub of roundedRectSidesPath(inner.rect, inner.radii, sides)) {
      emitPath(doc, coords.tx, sub);
      doc.stroke();
    }
    if (dash) doc.setLineDashPattern([], 0);
  });
}

/** 현재 그래픽 상태에 둥근 사각형 클립을 건다 (호출부가 withGraphicsState로 감싼다). */
export function clipShape(ctx: PdfRenderContext, rect: Rect, radii: Radii = NO_RADII): void {
  const { doc, coords } = ctx;
  emitPath(doc, coords.tx, roundedRectPath(rect, radii));
  doc.clip();
  doc.discardPath();
}

/** 단축 문자열(`'1 dashed #D8D8D8'`)로 선 하나를 긋는다. */
export function drawLine(ctx: PdfRenderContext, x1: number, y1: number, x2: number, y2: number, borderSpec: string): void {
  const border = parseBorder(borderSpec, ctx.tokens);
  if (!border) return;
  const { doc, coords } = ctx;
  withGraphicsState(ctx, () => {
    applyOpacity(ctx, undefined, border.color.alpha);
    doc.setDrawColor(border.color.hex);
    doc.setLineWidth(coords.tx(border.width));
    const dash = dashPatternFor(border.style, border.width);
    if (dash) doc.setLineDashPattern([coords.tx(dash[0]), coords.tx(dash[1])], 0);
    doc.line(coords.tx(x1), coords.tx(y1), coords.tx(x2), coords.tx(y2), 'S');
    if (dash) doc.setLineDashPattern([], 0);
  });
}

/** 텍스트 색·알파 적용 (호출부가 withGraphicsState 안에서 사용) */
export function applyTextColor(ctx: PdfRenderContext, color: ResolvedColor): void {
  applyOpacity(ctx, color.alpha, undefined);
  ctx.doc.setTextColor(color.hex);
}

const BADGE_FONT_PX = 9;
const BADGE_PAD_PX = 3;

/** 플래그 검수 레이어: 틴트 → 테두리 → 좌상단 배지(label · 치수). */
export function paintFlagLayer(ctx: PdfRenderContext, rect: Rect, style: FlagLayerStyle, flag: string, label?: string): void {
  if (style.bg) fillShape(ctx, rect, parseColor(style.bg, ctx.tokens));
  const border = style.border ? parseBorder(style.border, ctx.tokens) : null;
  if (border) strokeShape(ctx, rect, border);
  if (!style.showLabel && !style.showSize) return;
  const parts: string[] = [];
  if (style.showLabel) parts.push(label ?? flag);
  if (style.showSize) parts.push(`${Math.round(rect.w)}×${Math.round(rect.h)}`);
  const text = parts.join(' · ');
  const badgeColor = border?.color ?? parseColor('#2563EB');
  withGraphicsState(ctx, () => {
    ctx.applyFont({ family: 'helvetica', style: 'normal', sizePx: BADGE_FONT_PX });
    const w = ctx.measureText(text) + BADGE_PAD_PX * 2;
    const h = BADGE_FONT_PX + BADGE_PAD_PX * 2;
    fillShape(ctx, { x: rect.x, y: rect.y, w, h }, { hex: badgeColor.hex, alpha: 0.9 });
    applyTextColor(ctx, { hex: '#FFFFFF' });
    ctx.doc.text(text, ctx.coords.tx(rect.x + BADGE_PAD_PX), ctx.coords.tx(rect.y + BADGE_PAD_PX), { baseline: 'top', align: 'left' });
  });
}
