/**
 * Image / Svg 노드 (Phase 1: 래스터 삽입, 'FAST' 압축, Uint8Array 직주입).
 * `<Svg mode="vector">` 직변환은 Phase 3.
 *
 * 레거시 이슈 5 픽스: 모든 입력은 Virtual px이며 변환은 ctx.coords에서만 일어난다.
 */

import { registerNode, type LayoutConstraints, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import type { Rect, Size } from '../core/layout-math.js';
import { defineLeaf, type PdfNode } from '../core/vnode.js';
import { svgCacheKey } from '../adapters/svg-adapter.js';
import { needsRaster, paintSvgVector } from '../adapters/svg-vector.js';
import type { NodeMetaProps } from './box.js';

export type ImageSource = Uint8Array | string;

export interface ImageProps extends NodeMetaProps {
  /** PNG/JPEG/WEBP/GIF/BMP 바이트 또는 data URL / base64 문자열 */
  src: ImageSource;
  /** 폭 (Virtual px). 하나만 주면 원본 비율로 나머지를 계산 */
  w?: number;
  h?: number;
  /** 같은 이미지를 여러 번 넣을 때 PDF 안에서 1회만 저장하도록 하는 별칭 */
  alias?: string;
}

export type SvgMode = 'auto' | 'vector' | 'raster';

export interface SvgProps extends NodeMetaProps {
  /** SVG 마크업 문자열 */
  src: string;
  w: number;
  h: number;
  /**
   * 'auto'(기본): 순수 벡터 직변환, 래스터 전용 요소(filter, fe*, image, pattern, mask, foreignObject)가 있으면 OffscreenCanvas 폴백
   * 'vector': 항상 벡터 (미지원 요소는 생략) · 'raster': 항상 래스터
   */
  mode?: SvgMode;
  /** 래스터 해상도 배율 (기본 2) */
  pixelRatio?: number;
  /** 벡터 <text> 폰트 패밀리 (기본 문서 기본 패밀리) */
  fontFamily?: string;
}

/** 이 Svg 노드가 Pre-Pass 래스터화를 필요로 하는지 */
export function svgNeedsRaster(props: SvgProps): boolean {
  const mode = props.mode ?? 'auto';
  if (mode === 'raster') return true;
  if (mode === 'vector') return false;
  return needsRaster(props.src);
}

export const DEFAULT_SVG_PIXEL_RATIO = 2;

/** 매직 바이트로 jsPDF addImage 포맷 문자열을 결정한다. 모르면 undefined(jsPDF 자동 감지). */
export function detectImageFormat(src: ImageSource): string | undefined {
  if (typeof src === 'string') {
    const m = /^data:image\/(png|jpeg|jpg|webp|gif|bmp)/i.exec(src);
    if (!m) return undefined;
    const t = (m[1] as string).toLowerCase();
    return t === 'jpg' ? 'JPEG' : t.toUpperCase();
  }
  const b = src;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'PNG';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'JPEG';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'WEBP';
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'GIF';
  if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) return 'BMP';
  return undefined;
}

function resolveImageSize(props: ImageProps, ctx: PdfRenderContext, c: LayoutConstraints): Size {
  if (props.w !== undefined && props.h !== undefined) return { w: props.w, h: props.h };
  const info = ctx.doc.getImageProperties(props.src);
  const aspect = info.width > 0 && info.height > 0 ? info.width / info.height : 1;
  if (props.w !== undefined) return { w: props.w, h: props.w / aspect };
  if (props.h !== undefined) return { w: props.h * aspect, h: props.h };
  const w = c.maxW;
  return { w, h: w / aspect };
}

/** src가 문자열·Uint8Array가 아니면 이유를 적어 거부한다 (JSON 왕복을 거친 Uint8Array는 {"0":…} 객체가 된다) */
function checkImageSource(src: unknown): void {
  if (typeof src === 'string' || src instanceof Uint8Array) return;
  throw new Error(
    'behavon-jspdfex: <Image src> must be a URL or data URL string or a Uint8Array' +
      (src !== null && typeof src === 'object' ? ' (a Uint8Array that went through JSON.stringify/parse becomes a plain object: store a data URL instead)' : ''),
  );
}

const imageImpl: NodeImpl<ImageProps> = {
  measure(node, ctx, c): Size {
    checkImageSource(node.props.src);
    const size = resolveImageSize(node.props, ctx, c);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect: Rect): void {
    const { src, alias } = node.props;
    const { coords, doc } = ctx;
    const x = coords.tx(rect.x);
    const y = coords.tx(rect.y);
    const w = coords.tx(rect.w);
    const h = coords.tx(rect.h);
    const format = detectImageFormat(src);
    if (format) doc.addImage(src, format, x, y, w, h, alias, ctx.imageCompression);
    else doc.addImage(src, x, y, w, h, alias, ctx.imageCompression);
  },
};

const svgImpl: NodeImpl<SvgProps> = {
  measure(node, ctx, c): Size {
    const { w, h } = node.props;
    if (typeof w !== 'number' || typeof h !== 'number') {
      throw new Error('behavon-jspdfex: <Svg> requires both w and h');
    }
    const size: Size = { w: Math.min(w, c.maxW) || w, h };
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect: Rect): void {
    const { src, w, h } = node.props;
    if (!svgNeedsRaster(node.props)) {
      paintSvgVector(ctx, src, rect, node.props.fontFamily ? { fontFamily: node.props.fontFamily } : {});
      return;
    }
    const key = svgCacheKey(src, w, h, node.props.pixelRatio ?? DEFAULT_SVG_PIXEL_RATIO);
    const png = ctx.rasterCache.get(key);
    if (!png) throw new Error('behavon-jspdfex: Svg was not rasterized in the pre-pass (use renderPdf/downloadPdf)');
    const { coords, doc } = ctx;
    doc.addImage(png, 'PNG', coords.tx(rect.x), coords.tx(rect.y), coords.tx(rect.w), coords.tx(rect.h), undefined, ctx.imageCompression);
  },
};

registerNode<ImageProps>('image', imageImpl);
registerNode<SvgProps>('svg', svgImpl);

/** 래스터 이미지. `<Image src={pngBytes} w={400} h={200} />` */
export const Image = defineLeaf<ImageProps>('image');
/** SVG 마크업. 기본 'auto': 벡터 직변환, 래스터 전용 요소가 있으면 Pre-Pass OffscreenCanvas 폴백. */
export const Svg = defineLeaf<SvgProps>('svg');

/** Pre-Pass용: 트리의 svg 노드 목록 */
export function isSvgNode(node: PdfNode): node is PdfNode<SvgProps> {
  return node.type === 'svg';
}
