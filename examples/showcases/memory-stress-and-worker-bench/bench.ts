/**
 * Heap 벤치 — 같은 문서를 N회 연속 렌더하며 JS Heap을 샘플링한다 (브라우저·Node 공용, DOM 비의존).
 *  - 브라우저: performance.memory.usedJSHeapSize (Chromium). 없는 브라우저는 heap null → 시간만 측정
 *  - Node: process.memoryUsage().heapUsed. `node --expose-gc`면 매 회 gc()를 호출해 유지 메모리를 바로 읽는다
 */
import { renderPdfToBytes, measurePdf, type PdfNode, type RenderPdfConfig } from 'behavon-jspdfex';

export interface HeapSample {
  iteration: number;
  heapBefore: number | null;
  heapAfter: number | null;
  elapsedMs: number;
  bytes: number;
  pages: number;
}

export interface HeapBenchOptions {
  /** 기본 50 */
  iterations?: number;
  /** 매 회 새 트리를 만든다 (i는 0-based 반복 번호) */
  build: (i: number) => PdfNode | Promise<PdfNode>;
  config?: RenderPdfConfig;
  onSample?: (s: HeapSample) => void;
  /** 메인 스레드에서 돌릴 때 UI가 숨 쉴 수 있게 매 회 매크로태스크로 양보 (기본 true) */
  yieldBetween?: boolean;
  /** true면 바이트를 만들지 않고 measurePdf만 (레이아웃 패스 벤치) */
  measureOnly?: boolean;
}

export interface HeapSummary {
  iterations: number;
  firstAfter: number | null;
  lastAfter: number | null;
  peak: number | null;
  /** 후반부 평균 - 중반부 평균 (bytes/iteration). 0 근처면 수렴 */
  slopePerIteration: number | null;
  converged: boolean;
  avgMs: number;
  minMs: number;
  maxMs: number;
}

export interface HeapBenchResult {
  samples: HeapSample[];
  summary: HeapSummary;
}

interface PerfWithMemory extends Performance {
  memory?: { usedJSHeapSize: number };
}

/** 현재 JS Heap 사용량(bytes). 측정 수단이 없으면 null */
export function readHeap(): number | null {
  const perf = (globalThis as { performance?: PerfWithMemory }).performance;
  if (perf?.memory) return perf.memory.usedJSHeapSize;
  const proc = (globalThis as { process?: { memoryUsage?: () => { heapUsed: number } } }).process;
  if (proc?.memoryUsage) return proc.memoryUsage().heapUsed;
  return null;
}

function maybeGc(): void {
  const gc = (globalThis as { gc?: () => void }).gc;
  if (typeof gc === 'function') gc();
}

const yieldMacrotask = () => new Promise<void>((r) => setTimeout(r, 0));

export function summarizeHeap(samples: HeapSample[]): HeapSummary {
  const after = samples.map((s) => s.heapAfter).filter((v): v is number => v !== null);
  const ms = samples.map((s) => s.elapsedMs);
  const n = samples.length;
  let slope: number | null = null;
  let converged = false;
  if (after.length >= 20) {
    const mid = after.slice(Math.floor(after.length * 0.3), Math.floor(after.length * 0.6));
    const tail = after.slice(Math.floor(after.length * 0.7));
    const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    const gap = Math.max(1, Math.floor(after.length * 0.7) - Math.floor(after.length * 0.3));
    slope = (mean(tail) - mean(mid)) / gap;
    const peak = Math.max(...after);
    // 반복당 증가가 피크의 0.5% 미만이면 수렴으로 본다 (GC 톱니 진폭 안)
    converged = Math.abs(slope) < peak * 0.005;
  }
  return {
    iterations: n,
    firstAfter: after[0] ?? null,
    lastAfter: after[after.length - 1] ?? null,
    peak: after.length ? Math.max(...after) : null,
    slopePerIteration: slope,
    converged,
    avgMs: n ? ms.reduce((s, v) => s + v, 0) / n : 0,
    minMs: n ? Math.min(...ms) : 0,
    maxMs: n ? Math.max(...ms) : 0,
  };
}

export async function runHeapBench(opts: HeapBenchOptions): Promise<HeapBenchResult> {
  const iterations = opts.iterations ?? 50;
  const samples: HeapSample[] = [];
  for (let i = 0; i < iterations; i++) {
    const heapBefore = readHeap();
    const t0 = (globalThis.performance ?? Date).now();
    const tree = await opts.build(i);
    let bytes = 0;
    let pages = 0;
    if (opts.measureOnly) {
      pages = (await measurePdf(tree, opts.config ?? {})).pageCount;
    } else {
      const out = await renderPdfToBytes(tree, opts.config ?? {});
      bytes = out.length;
      pages = countPages(out);
    }
    const elapsedMs = (globalThis.performance ?? Date).now() - t0;
    maybeGc();
    const sample: HeapSample = { iteration: i + 1, heapBefore, heapAfter: readHeap(), elapsedMs, bytes, pages };
    samples.push(sample);
    opts.onSample?.(sample);
    if (opts.yieldBetween !== false) await yieldMacrotask();
  }
  return { samples, summary: summarizeHeap(samples) };
}

/** PDF 바이트에서 /Type /Page 개수 (Pages 제외) */
function countPages(bytes: Uint8Array): number {
  let count = 0;
  const pat = [0x2f, 0x54, 0x79, 0x70, 0x65, 0x20, 0x2f, 0x50, 0x61, 0x67, 0x65]; // "/Type /Page"
  outer: for (let i = 0; i <= bytes.length - pat.length - 1; i++) {
    for (let k = 0; k < pat.length; k++) if (bytes[i + k] !== pat[k]) continue outer;
    if (bytes[i + pat.length] !== 0x73) count++; // 다음 글자가 's'(Pages)가 아니면 Page
  }
  return count;
}
