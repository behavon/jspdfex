/**
 * Worker ↔ 페이지 SVG 래스터 브리지 (Showcase C 워커 전용).
 *
 * Worker에는 SVG 디코더가 없다: Chromium의 createImageBitmap은 SVG Blob을 "The source image could not be decoded"로
 * 거부하고, Image는 Worker에 없다. 그래서 래스터가 필요한 <Svg>마다 워커가 마크업을 페이지로 보내고,
 * 페이지가 BrowserSvgAdapter로 PNG를 만들어 돌려준다. 벡터 <Svg>와 PNG/JPEG 이미지는 워커 안에서 그대로 처리된다.
 *
 * 워커 쪽: MainThreadSvgAdapter — renderPdf의 svgAdapter로 넘기고, 페이지가 보낸 메시지를 receive()에 넣어 준다.
 * 페이지 쪽: serveSvgRaster — 워커의 message 이벤트마다 먼저 호출한다. 브리지 메시지였으면 true.
 */
import { BrowserSvgAdapter, type SvgAdapter, type SvgRasterRequest } from 'behavon-jspdfex';

/** 워커 → 페이지: 이 SVG를 PNG로 그려 달라 */
export interface RasterizeRequest {
  type: 'rasterize';
  rid: number;
  request: SvgRasterRequest;
}

/** 페이지 → 워커: 그린 PNG 바이트, 또는 오류 메시지 */
export type RasterizeReply =
  | { type: 'rasterized'; rid: number; png: Uint8Array }
  | { type: 'rasterized'; rid: number; error: string };

function hasType(data: unknown, type: string): boolean {
  return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === type;
}

export class MainThreadSvgAdapter implements SvgAdapter {
  private seq = 0;
  private readonly waiting = new Map<number, { resolve(png: Uint8Array): void; reject(error: Error): void }>();

  constructor(private readonly post: (message: RasterizeRequest) => void) {}

  rasterize(request: SvgRasterRequest): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
      const rid = ++this.seq;
      this.waiting.set(rid, { resolve, reject });
      this.post({ type: 'rasterize', rid, request });
    });
  }

  /** 페이지에서 온 메시지를 넣는다. 브리지의 답이면 처리하고 true, 아니면 false */
  receive(data: unknown): data is RasterizeReply {
    if (!hasType(data, 'rasterized')) return false;
    const reply = data as RasterizeReply;
    const waiter = this.waiting.get(reply.rid);
    this.waiting.delete(reply.rid);
    if (waiter) {
      if ('error' in reply) waiter.reject(new Error(reply.error));
      else waiter.resolve(reply.png);
    }
    return true;
  }

  reset(): void {
    // 캔버스는 페이지 쪽 BrowserSvgAdapter가 갖는다. 워커 쪽에는 돌려줄 메모리가 없다.
  }
}

/** 페이지 쪽. 워커의 rasterize 요청이면 그려서 답하고 true, 다른 메시지면 false */
export function serveSvgRaster(worker: Worker, data: unknown, adapter: BrowserSvgAdapter): data is RasterizeRequest {
  if (!hasType(data, 'rasterize')) return false;
  const { rid, request } = data as RasterizeRequest;
  adapter.rasterize(request).then(
    (png) => worker.postMessage({ type: 'rasterized', rid, png } satisfies RasterizeReply),
    (error: unknown) =>
      worker.postMessage({ type: 'rasterized', rid, error: error instanceof Error ? error.message : String(error) } satisfies RasterizeReply),
  );
  return true;
}
