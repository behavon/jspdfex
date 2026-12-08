/**
 * 모듈 Web Worker — 예제를 빌드·렌더해 PDF 바이트를 transferable로 돌려준다.
 * DOM이 없으므로 webFonts 'from-page'는 프리셋으로 바꾼다 (page-font-extractor는 document.styleSheets가 필요).
 * 래스터 <Svg>는 Worker가 디코드할 수 없으므로(createImageBitmap은 SVG Blob을 거부, Image 없음) 페이지에 그려 달라고 넘긴다
 * (./svg-raster-bridge.ts). 페이지 쪽은 message 이벤트마다 serveSvgRaster를 먼저 불러야 한다.
 */
/// <reference lib="webworker" />
import { renderPdf, type RenderPdfConfig } from 'behavon-jspdfex';
import { examples, paperConfig, DEFAULT_LANG, type PaperVariant, type Lang } from '../../features/index';
import { MainThreadSvgAdapter, type RasterizeReply, type RasterizeRequest } from './svg-raster-bridge';

export interface WorkerRequest {
  id: number;
  exampleId: string;
  variant: PaperVariant;
  /** 콘텐츠 언어 (기본 'en') */
  lang?: Lang;
  config?: Omit<RenderPdfConfig, 'paper'>;
}

export type WorkerResponse =
  | { id: number; ok: true; bytes: Uint8Array; pageCount: number; elapsedMs: number; diagnostics: number }
  | { id: number; ok: false; error: string };

/** 페이지가 워커에서 받는 모든 메시지: 렌더 결과 또는 SVG 래스터 요청 */
export type WorkerMessage = WorkerResponse | RasterizeRequest;

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest | RasterizeReply>) => void) | null;
  postMessage(msg: WorkerMessage, transfer?: Transferable[]): void;
};
const svgAdapter = new MainThreadSvgAdapter((message) => scope.postMessage(message));

scope.onmessage = async (e: MessageEvent<WorkerRequest | RasterizeReply>) => {
  if (svgAdapter.receive(e.data)) return;
  const { id, exampleId, variant, lang = DEFAULT_LANG, config } = e.data;
  try {
    const ex = examples.find((x) => x.id === exampleId);
    if (!ex) throw new Error(`unknown example ${exampleId}`);
    const t0 = performance.now();
    const tree = await ex.build(variant, lang);
    const cfg: RenderPdfConfig = { ...ex.config, ...config, paper: paperConfig(variant), svgAdapter, onOverflow: () => {} };
    if (cfg.webFonts === 'from-page') cfg.webFonts = 'preset-ko';
    const { blob, pageCount, diagnostics } = await renderPdf(tree, cfg);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    scope.postMessage({ id, ok: true, bytes, pageCount, elapsedMs: performance.now() - t0, diagnostics: diagnostics.length }, [bytes.buffer]);
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : String(err) });
  }
};
