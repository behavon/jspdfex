/**
 * 순수 벡터 마이크로 차트 (Phase 3): Sparkline · ProgressBar.
 * 비트맵을 만들지 않고 jsPDF 패스 명령만 기록하므로 셀 100개에 넣어도 바이트가 거의 늘지 않는다.
 */

import { registerNode, type LayoutConstraints, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import type { Rect, Size } from '../core/layout-math.js';
import { applyOpacity, applyTextColor, fillShape, withGraphicsState } from '../core/paint.js';
import { normalizeRadii } from '../core/bezier-box.js';
import { parseColor } from '../core/shorthand.js';
import { defineLeaf } from '../core/vnode.js';
import type { NodeMetaProps } from './box.js';
import { splitByFont } from './text.js';

export interface SparklineProps extends NodeMetaProps {
  data: number[];
  /** 폭 (Virtual px). 생략 시 가용 폭 */
  w?: number;
  h: number;
  flex?: number;
  /** 선 색 (기본 primary) */
  stroke?: string;
  strokeWidth?: number;
  /** 선 아래 영역 채움 색 */
  fill?: string;
  /** [min, max] 정상 밴드 음영 */
  band?: [number, number];
  bandColor?: string;
  /** 마지막 점 표시 (기본 true) */
  endDot?: boolean;
  /** y 범위 고정. 생략 시 데이터(+밴드) min/max */
  min?: number;
  max?: number;
}

export interface ProgressSegment {
  value: number;
  color: string;
  label?: string;
}

export interface ProgressBarProps extends NodeMetaProps {
  segments: ProgressSegment[];
  w?: number;
  h?: number;
  flex?: number;
  radius?: number;
  /** 트랙 배경 (기본 surface 토큰) */
  bg?: string;
  /** 합계 기준. 생략 시 segments 합 */
  total?: number;
  /** 세그먼트 안에 label 텍스트 (기본 false) */
  showLabels?: boolean;
  labelSize?: number;
  labelColor?: string;
}

function leafSize(w: number | undefined, h: number, c: LayoutConstraints): Size {
  return { w: w ?? c.maxW, h };
}

const sparklineImpl: NodeImpl<SparklineProps> = {
  measure(node, ctx, c): Size {
    const size = leafSize(node.props.w, node.props.h, c);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect: Rect): void {
    const p = node.props;
    const data = p.data.filter((v) => Number.isFinite(v));
    if (data.length === 0) return;
    const { doc, coords } = ctx;
    let lo = p.min ?? Math.min(...data, ...(p.band ?? []));
    let hi = p.max ?? Math.max(...data, ...(p.band ?? []));
    // min만(또는 max만) 줘서 데이터가 전부 범위 밖이면 hi<lo가 되어 축이 뒤집힌다. 주어진 쪽을 지키고 반대쪽을 당긴다.
    if (p.max === undefined) hi = Math.max(hi, lo);
    if (p.min === undefined) lo = Math.min(lo, hi);
    if (hi < lo) [lo, hi] = [hi, lo];
    if (hi - lo < 1e-9) {
      hi += 1;
      lo -= 1;
    }
    const sw = p.strokeWidth ?? 1.5;
    const inset = sw;
    const plotH = Math.max(1, rect.h - inset * 2);
    const yOf = (v: number) => rect.y + inset + (1 - (v - lo) / (hi - lo)) * plotH;
    const xOf = (i: number) => (data.length === 1 ? rect.x + rect.w / 2 : rect.x + (i / (data.length - 1)) * rect.w);
    withGraphicsState(ctx, () => {
      if (p.band) {
        const y1 = yOf(p.band[1]);
        const y2 = yOf(p.band[0]);
        fillShape(ctx, { x: rect.x, y: Math.min(y1, y2), w: rect.w, h: Math.abs(y2 - y1) }, parseColor(p.bandColor ?? 'good/12', ctx.tokens));
      }
      if (p.fill && data.length > 1) {
        const c = parseColor(p.fill, ctx.tokens);
        withGraphicsState(ctx, () => {
          applyOpacity(ctx, c.alpha, undefined);
          doc.setFillColor(c.hex);
          doc.moveTo(coords.tx(xOf(0)), coords.tx(rect.y + rect.h));
          data.forEach((v, i) => doc.lineTo(coords.tx(xOf(i)), coords.tx(yOf(v))));
          doc.lineTo(coords.tx(xOf(data.length - 1)), coords.tx(rect.y + rect.h));
          doc.close();
          doc.fill();
        });
      }
      const stroke = parseColor(p.stroke ?? 'primary', ctx.tokens);
      if (data.length > 1) {
        withGraphicsState(ctx, () => {
          applyOpacity(ctx, undefined, stroke.alpha);
          doc.setDrawColor(stroke.hex);
          doc.setLineWidth(coords.tx(sw));
          doc.setLineJoin('round');
          doc.setLineCap('round');
          doc.moveTo(coords.tx(xOf(0)), coords.tx(yOf(data[0] as number)));
          for (let i = 1; i < data.length; i++) doc.lineTo(coords.tx(xOf(i)), coords.tx(yOf(data[i] as number)));
          doc.stroke();
        });
      }
      if (p.endDot !== false) {
        withGraphicsState(ctx, () => {
          // 끝점은 선 색으로 채우므로 선의 알파를 채우기 투명도로 쓴다
          applyOpacity(ctx, stroke.alpha, undefined);
          doc.setFillColor(stroke.hex);
          doc.circle(coords.tx(xOf(data.length - 1)), coords.tx(yOf(data[data.length - 1] as number)), coords.tx(sw * 1.4), 'F');
        });
      }
    });
  },
};

const progressImpl: NodeImpl<ProgressBarProps> = {
  measure(node, ctx, c): Size {
    const size = leafSize(node.props.w, node.props.h ?? 12, c);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx: PdfRenderContext, rect: Rect): void {
    const p = node.props;
    // NaN·Infinity 값은 0으로 본다 (Math.max(0, NaN)은 NaN이라 폭이 NaN이 되고 jsPDF rect가 예외를 낸다)
    const valueOf = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);
    const total = p.total ?? p.segments.reduce((s, seg) => s + valueOf(seg.value), 0);
    const radii = normalizeRadii(p.radius ?? rect.h / 2, rect.w, rect.h);
    withGraphicsState(ctx, () => {
      fillShape(ctx, rect, parseColor(p.bg ?? 'surface', ctx.tokens), radii);
      if (!(total > 0) || !Number.isFinite(total)) return;
      // 트랙 모양으로 클립한 뒤 세그먼트를 직사각형으로 채운다
      const { doc, coords } = ctx;
      withGraphicsState(ctx, () => {
        const path = roundedClip(ctx, rect, radii);
        path();
        let x = rect.x;
        const labelSize = p.labelSize ?? Math.min(10, rect.h * 0.6);
        for (const seg of p.segments) {
          const w = (valueOf(seg.value) / total) * rect.w;
          if (w <= 0) continue;
          fillShape(ctx, { x, y: rect.y, w, h: rect.h }, parseColor(seg.color, ctx.tokens));
          if (p.showLabels && seg.label) {
            // 기본 패밀리에 없는 글자(라틴 테마의 한글 등)는 Text처럼 폴백 패밀리로 그린다
            const base = { family: ctx.defaultFontFamily, style: 'normal', sizePx: labelSize };
            const parts = splitByFont(seg.label, base, ctx).map((part) => {
              ctx.applyFont(part.font);
              return { ...part, w: ctx.measureText(part.text) };
            });
            const tw = parts.reduce((s, part) => s + part.w, 0);
            if (tw + 6 <= w) {
              applyTextColor(ctx, parseColor(p.labelColor ?? 'inverse', ctx.tokens));
              const asc = ctx.fontMetrics(base).ascent;
              let lx = x + (w - tw) / 2;
              for (const part of parts) {
                ctx.applyFont(part.font);
                doc.text(part.text, coords.tx(lx), coords.tx(rect.y + rect.h / 2 + (labelSize * asc) / 2 - labelSize * 0.05), { baseline: 'alphabetic', align: 'left' });
                lx += part.w;
              }
            }
          }
          x += w;
        }
      });
    });
  },
};

function roundedClip(ctx: PdfRenderContext, rect: Rect, radii: [number, number, number, number]): () => void {
  return () => {
    // paint.ts clipShape 재사용 (import 순환 회피를 위해 지연 import 대신 동일 로직 호출)
    const { doc, coords } = ctx;
    const { roundedRectPath, emitPath } = bezier;
    emitPath(doc, coords.tx, roundedRectPath(rect, radii));
    doc.clip();
    doc.discardPath();
  };
}

import * as bezier from '../core/bezier-box.js';

registerNode<SparklineProps>('sparkline', sparklineImpl);
registerNode<ProgressBarProps>('progressbar', progressImpl);

/** 벡터 추세선. `<Sparkline data={[1,3,2]} h={20} stroke="#2E5DCC" fill="#E8EDFF" band={[0, 200]} />` */
export const Sparkline = defineLeaf<SparklineProps>('sparkline');
/** 벡터 비율 스택 바. `<ProgressBar h={22} radius={6} showLabels segments={[{ value: 55, color: '#347AFF', label: 'Compute' }]} />` */
export const ProgressBar = defineLeaf<ProgressBarProps>('progressbar');
