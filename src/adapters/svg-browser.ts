/**
 * 브라우저/Worker용 SVG 래스터 어댑터.
 *
 * 레거시 이슈 1 픽스: 기존 `document.querySelector('canvas')`가 화면의 실제 차트 캔버스를 훼손하던 것을
 * `OffscreenCanvas`(폴백: DOM에 붙이지 않은 `createElement('canvas')`) 전용 캔버스로 교체한다.
 * canvg는 선택 연동이다. 넘겨주지 않으면 브라우저 내장 SVG 디코더(createImageBitmap / Image)를 쓴다.
 */

import type { SvgAdapter, SvgRasterRequest } from './svg-adapter.js';

/** canvg v4 호환 최소 인터페이스 (`Canvg.fromString(ctx, svg)` → `await v.render()`) */
export interface CanvgLike {
  fromString(
    ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
    svg: string,
    options?: Record<string, unknown>,
  ): Promise<{ render(): Promise<void> }> | { render(): Promise<void> };
}

export interface BrowserSvgAdapterOptions {
  /** 특수 필터 SVG 등을 위해 canvg를 직접 주입할 때 사용 */
  canvg?: CanvgLike;
}

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

/** 루트 `<svg>`에 출력 크기를 강제한다. viewBox가 없고 원본 width/height가 있으면 viewBox를 보존용으로 넣는다. */
export function sizeSvgMarkup(svg: string, width: number, height: number): string {
  const open = /<svg\b([^>]*)>/i.exec(svg);
  if (!open) throw new Error('behavon-jspdfex: Svg src does not contain an <svg> root element');
  let attrs = open[1] ?? '';
  // 속성값은 큰따옴표·작은따옴표 모두 허용 (작은따옴표 width='…'를 못 지우면 width가 둘이 되어 첫 값이 이긴다)
  const widthAttr = /\swidth\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
  const heightAttr = /\sheight\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
  const hasViewBox = /\sviewBox\s*=/i.test(attrs);
  if (!hasViewBox && widthAttr && heightAttr) {
    const ow = parseFloat(widthAttr[1] ?? widthAttr[2] ?? '');
    const oh = parseFloat(heightAttr[1] ?? heightAttr[2] ?? '');
    if (Number.isFinite(ow) && Number.isFinite(oh) && ow > 0 && oh > 0) {
      attrs += ` viewBox="0 0 ${ow} ${oh}"`;
    }
  }
  attrs = attrs.replace(/\swidth\s*=\s*(?:"[^"]*"|'[^']*')/i, '').replace(/\sheight\s*=\s*(?:"[^"]*"|'[^']*')/i, '');
  if (!/\sxmlns\s*=/.test(attrs)) attrs += ' xmlns="http://www.w3.org/2000/svg"';
  attrs += ` width="${width}" height="${height}"`;
  return svg.slice(0, open.index) + `<svg${attrs}>` + svg.slice(open.index + open[0].length);
}

export class BrowserSvgAdapter implements SvgAdapter {
  private canvas: AnyCanvas | null = null;
  private readonly canvg: CanvgLike | undefined;

  constructor(options: BrowserSvgAdapterOptions = {}) {
    this.canvg = options.canvg;
  }

  private acquire(width: number, height: number): AnyCanvas {
    if (!this.canvas) {
      if (typeof OffscreenCanvas !== 'undefined') {
        this.canvas = new OffscreenCanvas(width, height);
      } else if (typeof document !== 'undefined') {
        // DOM에 붙이지 않는 전용 캔버스. 화면의 캔버스는 절대 조회·수정하지 않는다.
        this.canvas = document.createElement('canvas');
      } else {
        throw new Error('behavon-jspdfex: no canvas available for SVG rasterization (OffscreenCanvas/document missing)');
      }
    }
    this.canvas.width = width;
    this.canvas.height = height;
    return this.canvas;
  }

  async rasterize(request: SvgRasterRequest): Promise<Uint8Array> {
    const width = Math.max(1, Math.round(request.widthPx * request.pixelRatio));
    const height = Math.max(1, Math.round(request.heightPx * request.pixelRatio));
    const canvas = this.acquire(width, height);
    const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
    if (!ctx) throw new Error('behavon-jspdfex: 2d context unavailable');
    ctx.clearRect(0, 0, width, height);
    const markup = sizeSvgMarkup(request.svg, width, height);

    if (this.canvg) {
      const v = await this.canvg.fromString(ctx, markup, { ignoreMouse: true, ignoreAnimation: true });
      await v.render();
    } else {
      await drawSvgNative(ctx, markup, width, height);
    }
    return canvasToPng(canvas);
  }

  reset(): void {
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
      this.canvas = null;
    }
  }
}

async function drawSvgNative(
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  markup: string,
  width: number,
  height: number,
): Promise<void> {
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      return;
    } catch {
      // 일부 브라우저는 SVG Blob의 createImageBitmap을 지원하지 않는다 → Image 폴백
    }
  }
  if (typeof Image === 'undefined' || typeof URL === 'undefined') {
    throw new Error('behavon-jspdfex: SVG rasterization needs createImageBitmap or Image support');
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('behavon-jspdfex: failed to decode SVG'));
      el.src = url;
    });
    ctx.drawImage(img, 0, 0, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function canvasToPng(canvas: AnyCanvas): Promise<Uint8Array> {
  let blob: Blob | null;
  if ('convertToBlob' in canvas) {
    blob = await canvas.convertToBlob({ type: 'image/png' });
  } else {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  }
  if (!blob) throw new Error('behavon-jspdfex: canvas PNG encoding failed');
  return new Uint8Array(await blob.arrayBuffer());
}
