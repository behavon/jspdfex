/**
 * Layered Paint 프리미티브: 채우기(단색·그라디언트), 테두리(전체·변 선택), 클리핑, 선, 투명도 격리, 플래그 레이어.
 * src/pdfex.ts roundedRect(GState 격리)·drawLine(save/restore + dashPattern) 계승.
 *
 * 8절 결정 2(수정): 그라디언트는 `doc.advancedAPI(cb)` 블록 안에서 그린다. 블록 안 좌표도 compat과 같은
 * 상단 원점·doc 단위다 (jsPDF가 플립 행렬 `cm`을 자동 삽입하므로 별도 변환이 없다).
 */

import { GState, ShadingPattern, type jsPDF } from 'jspdf';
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

/**
 * box 안을 반시계 90도로 돌려 그린다. fn은 돌리기 전 좌표의 상자 {x: box.x, y: box.y, w: box.h, h: box.w}에 그리고,
 * 그 상자의 위쪽이 box 왼쪽, 왼쪽이 box 아래에 온다 (글자는 아래에서 위로 읽힌다).
 * 글자·도형은 compat 좌표(상단 원점 doc 단위를 jsPDF가 y = H - y로 뒤집어 쓴다)로 나가므로,
 * `cm` 행렬은 PDF 원래 좌표계(하단 원점 pt)에서 계산한다. 그리기 상태 안에서 다시 부르면 행렬이 곱해져 겹친 회전도 맞다.
 */
export function withRotatedCcw(ctx: PdfRenderContext, box: Rect, fn: (local: Rect) => void): void {
  const k = ctx.coords.scaleFactor;
  const H = ctx.coords.pageHeightUnit * k;
  const rx = ctx.coords.tx(box.x) * k;
  const ry = ctx.coords.tx(box.y) * k;
  const rh = ctx.coords.tx(box.h) * k;
  // 돌리기 전 좌표의 사각형 → 쪽 좌표: 위쪽 변이 box 왼쪽, 왼쪽 변이 box 아래로 간다
  const toPage = (r: Rect): Rect => ({ x: box.x + (r.y - box.y), y: box.y + box.h - (r.x + r.w - box.x), w: r.h, h: r.w });
  withGraphicsState(ctx, () => {
    // X' = -Y + (rx + H - ry), Y' = X + (H - ry - rh - rx)
    ctx.doc.setCurrentTransformationMatrix(ctx.doc.Matrix(0, 1, -1, 0, rx + H - ry, H - ry - rh - rx));
    ctx.docState.rotations.push(toPage);
    try {
      fn({ x: box.x, y: box.y, w: box.h, h: box.w });
    } finally {
      ctx.docState.rotations.pop();
    }
  });
}

/** 현재 그리기 상태에 채우기·선 투명도를 건다. 호출자가 withGraphicsState로 격리한다. */
export function applyOpacity(ctx: PdfRenderContext, fill: number | undefined, stroke: number | undefined): void {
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

// ---------------------------------------------------------------------------
// 그라디언트 알파 마스크. jsPDF의 ShadingPattern은 RGB만 쓰므로, stop마다 알파가 다르면 알파를 같은 좌표의
// 회색 셰이딩으로 만들어 소프트 마스크(ExtGState /SMask, Luminosity)로 건다. 객체는 문서를 내보낼 때 쓴다.
// ---------------------------------------------------------------------------

interface AlphaMask {
  name: string;
  axial: boolean;
  coords: number[];
  stops: Array<{ offset: number; alpha: number }>;
  bbox: [number, number, number, number];
  objId: number;
}

interface PdfInternals {
  newObject(): number;
  write(...parts: string[]): void;
  putStream(options: { data: string; additionalKeyValues: Array<{ key: string; value: string }>; objectId: number }): void;
  events: { subscribe(topic: string, fn: () => void): void };
}

const alphaMasks = new WeakMap<jsPDF, AlphaMask[]>();
const num = (n: number) => String(Math.round(n * 10000) / 10000);

/** 알파 stop → 0~1 구간의 회색 값 함수 (구간별 선형, PDF Type 2 함수를 Type 3으로 이음) */
function alphaFunction(stops: AlphaMask['stops']): string {
  const pts = stops.map((s) => ({ o: Math.max(0, Math.min(1, s.offset)), a: s.alpha })).sort((x, y) => x.o - y.o);
  const first = pts[0] as { o: number; a: number };
  const last = pts[pts.length - 1] as { o: number; a: number };
  if (first.o > 0) pts.unshift({ o: 0, a: first.a });
  if (last.o < 1) pts.push({ o: 1, a: last.a });
  const segs: Array<{ o0: number; o1: number; a0: number; a1: number }> = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i] as { o: number; a: number };
    const q = pts[i + 1] as { o: number; a: number };
    if (q.o > p.o) segs.push({ o0: p.o, o1: q.o, a0: p.a, a1: q.a }); // 같은 자리의 stop 둘은 경계만 만든다
  }
  const fn = (s: { a0: number; a1: number }) => `<< /FunctionType 2 /Domain [0 1] /C0 [${num(s.a0)}] /C1 [${num(s.a1)}] /N 1 >>`;
  if (segs.length === 0) return fn({ a0: first.a, a1: first.a });
  if (segs.length === 1) return fn(segs[0] as { a0: number; a1: number });
  return `<< /FunctionType 3 /Domain [0 1] /Functions [${segs.map(fn).join(' ')}] /Bounds [${segs.slice(1).map((s) => num(s.o0)).join(' ')}] /Encode [${segs.map(() => '0 1').join(' ')}] >>`;
}

/** 마스크를 문서에 등록하고 ExtGState 이름을 돌려준다. 문서마다 처음 한 번 내보내기 이벤트에 연결한다 */
function addAlphaMask(doc: jsPDF, mask: Omit<AlphaMask, 'name' | 'objId'>): string {
  let list = alphaMasks.get(doc);
  if (!list) {
    const masks: AlphaMask[] = [];
    list = masks;
    alphaMasks.set(doc, masks);
    const internal = doc.internal as unknown as PdfInternals;
    internal.events.subscribe('putResources', () => {
      for (const m of masks) {
        const fnId = internal.newObject();
        internal.write(alphaFunction(m.stops));
        internal.write('endobj');
        const shId = internal.newObject();
        internal.write(`<< /ShadingType ${m.axial ? 2 : 3} /ColorSpace /DeviceGray /Coords [${m.coords.map(num).join(' ')}] /Function ${fnId} 0 R /Extend [true true] >>`);
        internal.write('endobj');
        const formId = internal.newObject();
        internal.putStream({
          data: '/S0 sh',
          additionalKeyValues: [
            { key: 'Type', value: '/XObject' },
            { key: 'Subtype', value: '/Form' },
            { key: 'FormType', value: '1' },
            { key: 'BBox', value: `[${m.bbox.map(num).join(' ')}]` },
            { key: 'Group', value: '<< /S /Transparency /CS /DeviceGray >>' },
            { key: 'Resources', value: `<< /Shading << /S0 ${shId} 0 R >> >>` },
          ],
          objectId: formId,
        });
        internal.write('endobj');
        m.objId = internal.newObject();
        internal.write(`<< /Type /ExtGState /SMask << /Type /Mask /S /Luminosity /G ${formId} 0 R >> >>`);
        internal.write('endobj');
      }
    });
    internal.events.subscribe('putGStateDict', () => {
      for (const m of masks) internal.write(`/${m.name} ${m.objId} 0 R`);
    });
  }
  const name = `BJXAM${list.length + 1}`;
  list.push({ ...mask, name, objId: -1 });
  return name;
}

/** 순수 벡터 그라디언트 채우기 (ShadingPattern, advancedAPI 블록). */
export function fillGradientShape(ctx: PdfRenderContext, rect: Rect, gradient: Gradient, radii: Radii = NO_RADII): void {
  const { doc, coords } = ctx;
  const key = ctx.nextPatternKey();
  const stops = gradient.stops.map((s) => ({ offset: s.offset, color: hexToRgb(s.color.hex) }));
  // 알파가 모두 같으면 GState 하나로 충분하다. stop마다 다르면 알파 마스크를 건다 (첫 알파를 전체에 걸면 사라지는 그라디언트가 통째로 같은 투명도가 된다)
  const alphas = gradient.stops.map((s) => s.color.alpha ?? 1);
  const varying = alphas.some((a) => a !== alphas[0]);
  const alpha = !varying && (alphas[0] as number) < 1 ? alphas[0] : undefined;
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
    if (varying) {
      const xs = [coords.tx(rect.x), coords.tx(rect.x + rect.w)];
      const ys = [coords.tx(rect.y), coords.tx(rect.y + rect.h)];
      const name = addAlphaMask(doc, {
        axial: gradient.kind === 'linear',
        coords: coordsArr,
        stops: gradient.stops.map((s, i) => ({ offset: s.offset, alpha: alphas[i] as number })),
        bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      });
      p.saveGraphicsState();
      // jsPDF는 자기 GState가 하나라도 있어야 /ExtGState 사전을 쓴다. 마스크 이름은 그 사전에 이벤트로 더한다
      p.setGState(new GState({ opacity: 1 }));
      (doc.internal as unknown as PdfInternals).write(`/${name} gs`);
    }
    emitPath(p, coords.tx, path);
    p.fill({ key, matrix: p.unitMatrix });
    if (varying) p.restoreGraphicsState();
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
