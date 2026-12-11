/**
 * Canvas 전용 차트(Chart.js, WebGL 등) Zero-Base64 순차 캡처 브릿지 (Phase 3).
 * 분리된 <canvas>에 항목을 차례로 그리고 PNG Uint8Array로 뽑는다 (toDataURL 없음, DOM 마운트 없음).
 * 캔버스는 항목마다 새로 만들고 바로 반납한다: 캔버스는 처음 받은 컨텍스트 종류(2d·WebGL)로 고정되므로,
 * 하나를 돌려 쓰면 종류가 다른 둘째 항목은 컨텍스트를 받지 못해 빈 이미지가 된다. 한 번에 살아 있는 캔버스는 하나다.
 */

export interface CaptureItem {
  key: string;
  /** 논리 폭·높이 (Virtual px). 실제 캔버스는 pixelRatio 배 */
  w: number;
  h: number;
  /** 캔버스에 차트를 그린다. 두 번째 인자는 적용된 pixelRatio. Promise를 돌려주면 완료까지 기다린다. 반환값에 destroy()가 있으면 호출한다. */
  render: (canvas: HTMLCanvasElement, pixelRatio: number) => unknown | Promise<unknown>;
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
  const out: Record<string, Uint8Array> = {};
  for (const item of options.items) {
    const canvas = options.createCanvas ? options.createCanvas() : document.createElement('canvas');
    let destroy: (() => void) | undefined;
    let failed = false;
    try {
      canvas.width = Math.max(1, Math.round(item.w * pr));
      canvas.height = Math.max(1, Math.round(item.h * pr));
      canvas.style.width = `${item.w}px`;
      canvas.style.height = `${item.h}px`;
      const result = (await item.render(canvas, pr)) as { destroy?: () => void } | null | undefined;
      if (result && typeof result.destroy === 'function') destroy = () => (result.destroy as () => void)();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error(`behavon-jspdfex: PNG encoding failed for chart "${item.key}"`);
      out[item.key] = new Uint8Array(await blob.arrayBuffer());
    } catch (err) {
      failed = true;
      throw err;
    } finally {
      try {
        // 인코딩이 실패해도 render가 돌려준 정리 함수는 한 번 부른다 (BUG-031)
        if (destroy) {
          try {
            destroy();
          } catch (destroyErr) {
            // 앞선 오류가 있으면 그것을 호출자에게 남긴다. 정리만 실패했으면 그 오류를 던진다
            if (!failed) throw destroyErr;
          }
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }
  return out;
}
