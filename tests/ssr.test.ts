/**
 * Node.js SSR — DOM(document/window) 없이 renderPdf · measurePdf · 애드온이 동작한다 (8절 결정 1 Worker/Node 검증의 Node 쪽).
 * worker_threads에서 dist를 실행하는 스모크는 빌드 뒤 scripts로 별도 확인한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderPdfToBytes, measurePdf, disposeFontCache, type RenderPdfConfig } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';
import 'behavon-jspdfex/variable-font';
import { buildExecutiveReport, makeReportData } from '../examples/showcases/saas-executive-report/index';
import { buildStressReport, runHeapBench } from '../examples/showcases/memory-stress-and-worker-bench/index';
import { latin1 } from './helpers';

const LOCAL_TTF = 'C:/workspace2024/guardbraingop/GuardBrain/additionals/htdocs/assets/font/Pretendard-Regular.ttf';
const LOCAL_BOLD = 'C:/workspace2024/guardbraingop/GuardBrain/additionals/htdocs/assets/font/Pretendard-SemiBold.ttf';
const hasLocal = existsSync(LOCAL_TTF) && existsSync(LOCAL_BOLD);
const fx = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

describe('Node SSR (DOM 없음)', () => {
  it('테스트 환경에 document/window가 없다', () => {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
    expect(typeof OffscreenCanvas).toBe('undefined');
  });

  it('Showcase A를 가변 폰트 픽스처(.ttf, 자동 인스턴싱)로 측정한다 — 폰트 로드에 fetch·DOM이 필요 없다', async () => {
    const cfg: RenderPdfConfig = { webFonts: { families: { Pretendard: fx('pretendard-var-sub.ttf') } }, theme: undefined };
    const m = await measurePdf(buildExecutiveReport(makeReportData()), cfg);
    expect(m.pageCount).toBeGreaterThanOrEqual(4); // 서브셋 픽스처는 글리프가 적어 본문이 짧다
    expect(m.diagnostics.filter((d) => d.code !== 'BOX_VERTICAL_OVERFLOW')).toEqual([]);
    disposeFontCache();
  });

  it.skipIf(!hasLocal)('Showcase A 전체를 로컬 TTF로 렌더: 북마크 6개 · 워터마크 · 15열 표 분할', async () => {
    const cfg: RenderPdfConfig = {
      webFonts: { families: { Pretendard: { normal: new Uint8Array(readFileSync(LOCAL_TTF)), bold: new Uint8Array(readFileSync(LOCAL_BOLD)), semibold: new Uint8Array(readFileSync(LOCAL_BOLD)) } } },
      paper: { unit: 'pt', format: 'a4', compress: false },
    };
    const bytes = await renderPdfToBytes(buildExecutiveReport(makeReportData()), cfg);
    const s = latin1(bytes);
    expect((s.match(/\/Title \(/g) ?? []).length).toBeGreaterThanOrEqual(6); // /Outlines 항목 (TTF 텍스트는 글리프 ID로 쓰이므로 본문 문자열은 검색하지 않는다)
    expect((s.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect((s.match(/\/FontFile2/g) ?? []).length).toBe(3); // normal · semibold · bold
    disposeFontCache();
  });

  it.skipIf(!hasLocal)('Showcase C 10페이지 리포트 5회 연속 생성 — 모두 같은 페이지 수, Heap 샘플 기록', async () => {
    const cfg: RenderPdfConfig = { webFonts: { families: { Pretendard: { normal: new Uint8Array(readFileSync(LOCAL_TTF)), bold: new Uint8Array(readFileSync(LOCAL_BOLD)) } } } };
    const { samples, summary } = await runHeapBench({ iterations: 5, build: (i) => buildStressReport(i + 1), config: cfg, yieldBetween: false });
    expect(samples.length).toBe(5);
    expect(new Set(samples.map((s) => s.pages)).size).toBe(1);
    expect(samples[0]!.pages).toBeGreaterThanOrEqual(9);
    expect(samples.every((s) => s.heapAfter !== null)).toBe(true); // Node process.memoryUsage
    expect(summary.avgMs).toBeGreaterThan(0);
    disposeFontCache();
  }, 60_000);
});
