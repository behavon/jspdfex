/**
 * 플레이그라운드 (Phase 2): 예제·용지·단위·방향·테마·필터·flags를 고르고
 * renderPdf → iframe 미리보기 / measurePdf Dry-Run / downloadPdf 즉시 다운로드. 진단 패널에 오버플로우 목록.
 * 순수 TS/DOM. Phase 4: 50회 Heap 벤치 그래프(Showcase C bench.ts) · 모듈 Web Worker 렌더 + 메인 스레드 fps 측정.
 */
import {
  renderPdf, downloadPdf, measurePdf, fontManager, BrowserSvgAdapter,
  cleanTheme, reportTheme, compactTheme,
  type RenderPdfConfig, type LayoutDiagnostic, type PageRangeSpec, type HideMode, type PdfTheme,
} from 'behavon-jspdfex';
import { examples, paperConfig, DEFAULT_LANG, type PaperVariant, type Lang } from '../features/index';
import { runHeapBench, type HeapSample } from '../showcases/memory-stress-and-worker-bench/bench';
import type { WorkerRequest, WorkerMessage } from '../showcases/memory-stress-and-worker-bench/worker';
import { serveSvgRaster } from '../showcases/memory-stress-and-worker-bench/svg-raster-bridge';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const exampleSel = $<HTMLSelectElement>('example');
const langSel = $<HTMLSelectElement>('lang');
const formatSel = $<HTMLSelectElement>('format');
const unitSel = $<HTMLSelectElement>('unit');
const orientationSel = $<HTMLSelectElement>('orientation');
const themeSel = $<HTMLSelectElement>('theme');
const pagesInput = $<HTMLInputElement>('pages');
const excludeTypesSel = $<HTMLSelectElement>('excludeTypes');
const hideModeSel = $<HTMLSelectElement>('hideMode');
const flagBoxes = Array.from($<HTMLDivElement>('flags').querySelectorAll<HTMLInputElement>('input[type=checkbox]'));
const renderBtn = $<HTMLButtonElement>('render');
const measureBtn = $<HTMLButtonElement>('measure');
const downloadBtn = $<HTMLButtonElement>('download');
const preview = $<HTMLIFrameElement>('preview');
const benchBtn = $<HTMLButtonElement>('bench');
const workerBtn = $<HTMLButtonElement>('worker');
const heapChart = $<HTMLCanvasElement>('heapChart');
const benchOut = $<HTMLParagraphElement>('benchOut');

const THEMES: Record<string, PdfTheme> = { clean: cleanTheme, report: reportTheme, compact: compactTheme };

langSel.value = DEFAULT_LANG;
function lang(): Lang {
  return langSel.value === 'ko' ? 'ko' : 'en';
}

function fillExampleList() {
  const selected = exampleSel.value;
  exampleSel.replaceChildren();
  for (const ex of examples) {
    const opt = document.createElement('option');
    opt.value = ex.id;
    opt.textContent = ex.title[lang()];
    exampleSel.appendChild(opt);
  }
  if (selected) exampleSel.value = selected;
}
fillExampleList();

let currentUrl: string | null = null;

function variant(): PaperVariant {
  return {
    format: formatSel.value as PaperVariant['format'],
    unit: unitSel.value as PaperVariant['unit'],
    orientation: orientationSel.value as PaperVariant['orientation'],
  };
}

function parsePages(text: string): PageRangeSpec[] | undefined {
  const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return undefined;
  return parts.map((p) => (/^\d+$/.test(p) ? Number(p) : (p as PageRangeSpec)));
}

function current() {
  const ex = examples.find((e) => e.id === exampleSel.value) ?? examples[0]!;
  const v = variant();
  const flags = flagBoxes.filter((b) => b.checked).map((b) => b.value);
  const excludeTypes = Array.from(excludeTypesSel.selectedOptions).map((o) => o.value);
  const config: RenderPdfConfig = {
    ...ex.config,
    paper: paperConfig(v),
    theme: THEMES[themeSel.value] ?? cleanTheme,
    flags,
    hideMode: hideModeSel.value as HideMode,
    ...(excludeTypes.length > 0 ? { excludeTypes } : {}),
    ...(parsePages(pagesInput.value) ? { pages: parsePages(pagesInput.value) } : {}),
    // 진단은 패널에 직접 표시한다 (console.warn 대신)
    onOverflow: () => {},
  };
  return { ex, v, config };
}

function heap(): string {
  const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB` : 'n/a';
}

function showDiagnostics(items: LayoutDiagnostic[]) {
  const ul = $<HTMLUListElement>('diag');
  ul.replaceChildren();
  if (items.length === 0) {
    const li = document.createElement('li');
    li.className = 'ok';
    li.textContent = 'No overflow';
    ul.appendChild(li);
    return;
  }
  for (const d of items) {
    const li = document.createElement('li');
    const where = d.source ? `\n${d.source.fileName.split(/[\\/]/).pop()}:${d.source.lineNumber}:${d.source.columnNumber}` : '';
    li.innerHTML = `<b>${d.code}</b> p.${d.page} +${d.overflowPx}px (${d.measuredSize} > ${d.limitSize})<br>${d.nodePath}${where.replace('\n', '<br>')}`;
    ul.appendChild(li);
  }
}

/** 가장 최근 run()의 번호. 예제·언어를 빠르게 바꾸면 run()이 겹친다: 늦게 끝난 옛 결과가 새 화면을 덮지 않게 한다 */
let runSeq = 0;

async function run(action: 'render' | 'measure' | 'download') {
  const seq = ++runSeq;
  const stale = () => seq !== runSeq;
  const { ex, v, config } = current();
  $('desc').textContent = ex.description[lang()];
  $('error').textContent = '';
  renderBtn.disabled = measureBtn.disabled = downloadBtn.disabled = true;
  const t0 = performance.now();
  try {
    const tree = await ex.build(v, lang());
    if (stale()) return;
    // 검사 훅: scripts/browser-app-check.mjs의 plainRace가 느린 예제의 렌더를 늦춰 "옛 run이 나중에 끝나는" 순서를 만든다 (REV-006)
    const beforeRender = (window as { __playgroundBeforeRender?: (id: string) => Promise<void> }).__playgroundBeforeRender;
    if (beforeRender) await beforeRender(ex.id);
    if (action === 'download') {
      const { pageCount, diagnostics } = await downloadPdf(tree, `${ex.id}.${lang()}.pdf`, config);
      if (stale()) return;
      $('pages-out').textContent = String(pageCount);
      // downloadPdf는 크기를 돌려주지 않는다. 앞 동작(render·measure)의 Size 값이 남지 않게 비운다.
      $('bytes').textContent = '-';
      showDiagnostics(diagnostics);
    } else if (action === 'measure') {
      const { pageCount, diagnostics } = await measurePdf(tree, config);
      if (stale()) return;
      $('pages-out').textContent = String(pageCount);
      $('bytes').textContent = '(measure only)';
      showDiagnostics(diagnostics);
    } else {
      const { blob, pageCount, diagnostics } = await renderPdf(tree, config);
      if (stale()) return;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      currentUrl = URL.createObjectURL(blob);
      preview.src = currentUrl;
      $('pages-out').textContent = String(pageCount);
      $('bytes').textContent = `${(blob.size / 1024).toFixed(1)} KB`;
      showDiagnostics(diagnostics);
    }
    $('elapsed').textContent = `${(performance.now() - t0).toFixed(0)} ms`;
    $('heap').textContent = heap();
    $('fonts').textContent = fontManager.loadedKeys.length > 0 ? fontManager.loadedKeys.join(', ') : 'standard fonts only';
  } catch (err) {
    if (stale()) return;
    // 실패한 렌더의 결과 칸에 직전 렌더 값이 남지 않게 비운다 (React playground와 같은 표시)
    for (const id of ['pages-out', 'bytes', 'elapsed', 'fonts']) $(id).textContent = '-';
    $<HTMLUListElement>('diag').replaceChildren();
    $('error').textContent = err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : String(err);
  } finally {
    // 버튼은 가장 최근 run이 끝날 때만 푼다
    if (!stale()) renderBtn.disabled = measureBtn.disabled = downloadBtn.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// Showcase C — 50회 Heap 벤치 (메인 스레드) · Worker 렌더 + fps
// ---------------------------------------------------------------------------

function drawHeap(samples: HeapSample[]) {
  const g = heapChart.getContext('2d');
  if (!g) return;
  const W = heapChart.width;
  const H = heapChart.height;
  g.clearRect(0, 0, W, H);
  const vals = samples.map((s) => s.heapAfter).filter((v): v is number => v !== null);
  if (vals.length === 0) {
    g.fillStyle = '#999';
    g.font = '11px system-ui';
    g.fillText('performance.memory unavailable (Chromium only) — timing only', 8, 36);
    return;
  }
  const min = Math.min(...vals) * 0.98;
  const max = Math.max(...vals) * 1.02;
  g.strokeStyle = '#2e5dcc';
  g.lineWidth = 1.5;
  g.beginPath();
  vals.forEach((v, i) => {
    const x = (i / Math.max(1, vals.length - 1)) * (W - 8) + 4;
    const y = H - 4 - ((v - min) / (max - min || 1)) * (H - 8);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.stroke();
  g.fillStyle = '#666';
  g.font = '10px system-ui';
  g.fillText(`${(min / 1048576).toFixed(0)}–${(max / 1048576).toFixed(0)} MB`, 6, 11);
}

async function bench() {
  const { ex, v, config } = current();
  const samples: HeapSample[] = [];
  benchBtn.disabled = workerBtn.disabled = true;
  benchOut.textContent = 'Running bench…';
  try {
    const { summary } = await runHeapBench({
      iterations: 50,
      build: () => ex.build(v, lang()),
      config,
      onSample: (s) => {
        samples.push(s);
        drawHeap(samples);
        benchOut.textContent = `${s.iteration}/50 · ${s.elapsedMs.toFixed(0)} ms · ${s.pages}p · heap ${s.heapAfter ? (s.heapAfter / 1048576).toFixed(1) + ' MB' : 'n/a'}`;
      },
    });
    const mb = (b: number | null) => (b === null ? 'n/a' : `${(b / 1048576).toFixed(1)} MB`);
    benchOut.textContent =
      `50 runs · avg ${summary.avgMs.toFixed(0)} ms (${summary.minMs.toFixed(0)}–${summary.maxMs.toFixed(0)}) · ` +
      `heap first ${mb(summary.firstAfter)} → last ${mb(summary.lastAfter)} · peak ${mb(summary.peak)} · ` +
      `slope ${summary.slopePerIteration === null ? 'n/a' : (summary.slopePerIteration / 1024).toFixed(1) + ' KB/run'} → ${summary.converged ? 'converged' : 'growing'}`;
  } catch (err) {
    benchOut.textContent = err instanceof Error ? err.message : String(err);
  } finally {
    benchBtn.disabled = workerBtn.disabled = false;
  }
}

let worker: Worker | null = null;
/** 워커가 그릴 수 없는 래스터 <Svg>를 페이지에서 대신 그린다 (svg-raster-bridge.ts) */
let workerSvg: BrowserSvgAdapter | null = null;
let workerSeq = 0;

function renderInWorker() {
  const { ex, v, config } = current();
  worker ??= new Worker(new URL('../showcases/memory-stress-and-worker-bench/worker.ts', import.meta.url), { type: 'module' });
  workerSvg ??= new BrowserSvgAdapter();
  const target = worker;
  const svg = workerSvg;
  const id = ++workerSeq;
  const { paper: _paper, onOverflow: _cb, ...rest } = config;
  const req: WorkerRequest = { id, exampleId: ex.id, variant: v, lang: lang(), config: rest };
  benchBtn.disabled = workerBtn.disabled = true;
  benchOut.textContent = 'Rendering in Worker… (measuring main-thread fps)';
  // rAF로 프레임 간격을 재서 메인 스레드가 막히지 않았는지 본다
  let frames = 0;
  let longFrames = 0;
  let last = performance.now();
  const t0 = last;
  let running = true;
  const tick = (now: number) => {
    frames++;
    if (now - last > 20) longFrames++;
    last = now;
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // 워커 스크립트를 못 읽거나 메시지 처리 밖에서 던지면 응답이 오지 않는다. 그대로 두면 버튼이 잠긴 채 멈춘다
  const onError = (e: Event) => {
    target.removeEventListener('message', onMessage);
    target.removeEventListener('error', onError);
    target.removeEventListener('messageerror', onError);
    running = false;
    target.terminate();
    if (worker === target) worker = null; // 다음 시도는 새 워커로
    for (const id of ['pages-out', 'bytes', 'elapsed']) $(id).textContent = '-';
    benchOut.textContent = `Worker failed: ${(e as ErrorEvent).message || 'could not load or run the worker script'}`;
    benchBtn.disabled = workerBtn.disabled = false;
  };
  const onMessage = (e: MessageEvent<WorkerMessage>) => {
    if (serveSvgRaster(target, e.data, svg)) return;
    if (e.data.id !== id) return;
    target.removeEventListener('message', onMessage);
    target.removeEventListener('error', onError);
    target.removeEventListener('messageerror', onError);
    running = false;
    const wall = performance.now() - t0;
    const fps = frames / (wall / 1000);
    if (e.data.ok) {
      const blob = new Blob([e.data.bytes as BlobPart], { type: 'application/pdf' });
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      currentUrl = URL.createObjectURL(blob);
      preview.src = currentUrl;
      $('pages-out').textContent = String(e.data.pageCount);
      $('bytes').textContent = `${(blob.size / 1024).toFixed(1)} KB`;
      $('elapsed').textContent = `${e.data.elapsedMs.toFixed(0)} ms (worker)`;
      benchOut.textContent = `Worker done · ${e.data.pageCount}p · worker ${e.data.elapsedMs.toFixed(0)} ms · main thread ${fps.toFixed(0)} fps, frames over 20 ms ${longFrames}/${frames} · diagnostics ${e.data.diagnostics}`;
    } else {
      for (const id of ['pages-out', 'bytes', 'elapsed']) $(id).textContent = '-';
      benchOut.textContent = `Worker error: ${e.data.error}`;
    }
    benchBtn.disabled = workerBtn.disabled = false;
  };
  worker.addEventListener('message', onMessage);
  worker.addEventListener('error', onError);
  worker.addEventListener('messageerror', onError);
  worker.postMessage(req);
}

benchBtn.addEventListener('click', () => void bench());
workerBtn.addEventListener('click', () => renderInWorker());

renderBtn.addEventListener('click', () => void run('render'));
measureBtn.addEventListener('click', () => void run('measure'));
downloadBtn.addEventListener('click', () => void run('download'));
langSel.addEventListener('change', () => {
  fillExampleList();
  void run('render');
});
for (const el of [exampleSel, formatSel, unitSel, orientationSel, themeSel, excludeTypesSel, hideModeSel, ...flagBoxes]) el.addEventListener('change', () => void run('render'));
pagesInput.addEventListener('change', () => void run('render'));

void run('render');
