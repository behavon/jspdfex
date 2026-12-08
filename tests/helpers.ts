import type { PdfNode, PdfRenderContext, Rect, RenderPdfConfig } from 'behavon-jspdfex';
import { Custom } from 'behavon-jspdfex';

export const latin1 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return s;
};

/** 콘텐츠 스트림을 압축하지 않아 패스 연산자를 문자열로 검사할 수 있는 A4 pt 용지 */
export const RAW: RenderPdfConfig = { paper: { unit: 'pt', format: 'a4', compress: false } };

export interface Probe {
  rects: Map<string, Rect>;
  /** 이름 붙은 Custom 노드: paint 시 Virtual px rect를 기록한다 */
  box(name: string, props?: { w?: number; h?: number; flex?: number; tag?: string; hidden?: boolean | 'collapse' | 'placeholder' }): PdfNode;
}

export function makeProbe(): Probe {
  const rects = new Map<string, Rect>();
  return {
    rects,
    box(name, props = {}) {
      return Custom({
        h: props.h ?? 20,
        ...(props.w !== undefined ? { w: props.w } : {}),
        ...(props.flex !== undefined ? { flex: props.flex } : {}),
        ...(props.tag !== undefined ? { tag: props.tag } : {}),
        ...(props.hidden !== undefined ? { hidden: props.hidden } : {}),
        label: name,
        paint: (_doc, rect: Rect, _ctx: PdfRenderContext) => {
          rects.set(name, { x: r2(rect.x), y: r2(rect.y), w: r2(rect.w), h: r2(rect.h) });
        },
      });
    },
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface PageProbe {
  /** name → 기록된 (논리 페이지 번호, Virtual px rect). 같은 이름이 여러 번 그려지면 모두 쌓인다 */
  hits: Map<string, Array<{ page: number; rect: Rect }>>;
  box(name: string, props?: Record<string, unknown>): PdfNode;
  page(name: string): number | undefined;
  pagesOf(name: string): number[];
}

/** Flow/다단 테스트용: Paint 시점의 docState.currentPage까지 기록하는 Custom 노드 */
export function makePageProbe(): PageProbe {
  const hits = new Map<string, Array<{ page: number; rect: Rect }>>();
  return {
    hits,
    box(name, props = {}) {
      return Custom({
        h: 20,
        ...props,
        label: name,
        paint: (_doc, rect: Rect, ctx: PdfRenderContext) => {
          const list = hits.get(name) ?? [];
          list.push({ page: ctx.docState.currentPage, rect: { x: r2(rect.x), y: r2(rect.y), w: r2(rect.w), h: r2(rect.h) } });
          hits.set(name, list);
        },
      } as Parameters<typeof Custom>[0]);
    },
    page: (name) => hits.get(name)?.[0]?.page,
    pagesOf: (name) => (hits.get(name) ?? []).map((h) => h.page),
  };
}
