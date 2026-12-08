/**
 * Canvas 전용 차트(Chart.js, WebGL 등) Zero-Base64 순차 캡처 브릿지 (Phase 3).
 * 단 1개의 분리된 <canvas>를 재사용해 항목을 차례로 그리고 PNG Uint8Array로 뽑는다 (toDataURL 없음, DOM 마운트 없음).
 */

export interface CaptureItem {
  key: string;
  /** 논리 폭·높이 (Virtual px). 실제 캔버스는 pixelRatio 배 */
  w: number;
  h: number;
  /** 캔버스에 차트를 그린다. Promise를 돌려주면 완료까지 기다린다. 반환값에 destroy()가 있으면 호출한다. */
  render: (canvas: HTMLCanvasElement) => unknown | Promise<unknown>;
}

export interface CaptureOptions {
  items: CaptureItem[];
  /** 해상도 배율 (기본 2) */
  pixelRatio?: number;
  /** document.fonts.ready를 기다린다 (기본 true) */
  syncBrowserFonts?: boolean;
  /** 테스트용 캔버스 팩토리 */
  createCanvas?: () => HTMLCanvasElement;
}

export async function captureChartsSequentially(options: CaptureOptions): Promise<Record<string, Uint8Array>> {
  if (typeof document === 'undefined' && !options.createCanvas) {
    throw new Error('behavon-jspdfex: captureChartsSequentially needs a browser document (or createCanvas)');
  }
  const pr = options.pixelRatio ?? 2;
  if (options.syncBrowserFonts !== false && typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }
  const canvas = options.createCanvas ? options.createCanvas() : document.createElement('canvas');
  const out: Record<string, Uint8Array> = {};
  try {
    for (const item of options.items) {
      canvas.width = Math.max(1, Math.round(item.w * pr));
      canvas.height = Math.max(1, Math.round(item.h * pr));
      canvas.style.width = `${item.w}px`;
      canvas.style.height = `${item.h}px`;
      const result = await item.render(canvas);
      const maybe = result as { destroy?: () => void } | null | undefined;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error(`behavon-jspdfex: PNG encoding failed for chart "${item.key}"`);
      out[item.key] = new Uint8Array(await blob.arrayBuffer());
      if (maybe && typeof maybe.destroy === 'function') maybe.destroy();
      const g = canvas.getContext('2d');
      g?.clearRect(0, 0, canvas.width, canvas.height);
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
  return out;
}
