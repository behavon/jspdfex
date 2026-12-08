/**
 * Worker render and 50× bench — the behavon layer.
 *
 * The module Web Worker is an external resource with a lifetime, so a behavon Resource owns it:
 * `open` creates the Worker, `close`/`abort` terminate it, and the `render` action posts one request and
 * resolves with the matching response. Two Futures use the resource: `single` renders once
 * (`concurrency: 'latest'`) and `bench` renders BENCH_RUNS times in a row (`concurrency: 'serial'`) and can
 * be stopped. React reads the published `view` snapshot and calls the exported Signals.
 *
 * The worker file is the existing showcase worker; it builds the example with behavon-jspdfex and posts the bytes back.
 */
import Behavon, {
  FutureCancellationError,
  type FutureSnapshot,
  type Model,
  type ModelInstance,
  type ResourcePhase,
  type Signal,
  type SnapshotRootId,
} from 'behavon';
import { BrowserSvgAdapter } from 'behavon-jspdfex';
import { examples, DEFAULT_LANG, type PaperVariant, type Lang } from '../../features/index';
import type { WorkerRequest, WorkerResponse, WorkerMessage } from '../../showcases/memory-stress-and-worker-bench/worker';
import { serveSvgRaster } from '../../showcases/memory-stress-and-worker-bench/svg-raster-bridge';

export const BENCH_RUNS = 50;

export interface BenchSelection {
  exampleId: string;
  lang: Lang;
  format: PaperVariant['format'];
  orientation: PaperVariant['orientation'];
}

/** What the main thread saw while the worker was busy: frames drawn and frames that took longer than 20 ms. */
export interface FrameStats {
  frames: number;
  longFrames: number;
}

export interface RenderOutcome extends FrameStats {
  blob: Blob;
  url: string;
  pageCount: number;
  bytes: number;
  diagnostics: number;
  /** Time measured inside the worker (build + render). */
  workerMs: number;
  /** Time from the request to the response, on the main thread. */
  wallMs: number;
}

export interface BenchSample {
  iteration: number;
  workerMs: number;
  bytes: number;
  pages: number;
}

export interface BenchSummary extends FrameStats {
  runs: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
  wallMs: number;
}

export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; reason: string };

export interface BenchView {
  selection: BenchSelection;
  worker: ResourcePhase;
  single: AsyncState<RenderOutcome>;
  bench: AsyncState<BenchSummary>;
  /** Samples of the bench that is running or just finished, in order. */
  samples: readonly BenchSample[];
}

export interface BenchPort {
  view: SnapshotRootId<BenchView>;
  select: Signal<[patch: Partial<BenchSelection>]>;
  renderOnce: Signal;
  runBench: Signal;
  stop: Signal;
}

export type BenchInstance = ModelInstance<undefined, BenchView, BenchPort>;

const port = Behavon.createPort<BenchPort>({
  view: Behavon.SnapshotType(),
  select: Behavon.SignalType(),
  renderOnce: Behavon.SignalType(),
  runBench: Behavon.SignalType(),
  stop: Behavon.SignalType(),
});

export const INITIAL_SELECTION: BenchSelection = {
  exampleId: 'showcase-c-memory-stress',
  lang: DEFAULT_LANG,
  format: 'a4',
  orientation: 'portrait',
};

type OkResponse = Extract<WorkerResponse, { ok: true }>;

interface Waiter {
  resolve(response: OkResponse): void;
  reject(error: unknown): void;
}

/** The Worker plus the requests that are waiting for an answer, keyed by request id. */
interface WorkerHandle {
  worker: Worker;
  pending: Map<number, Waiter>;
  seq: number;
  /** Rasterizes the SVGs the worker cannot decode itself (see svg-raster-bridge.ts). */
  svg: BrowserSvgAdapter;
}

function rejectAll(handle: WorkerHandle, message: string): void {
  for (const waiter of handle.pending.values()) waiter.reject(new Error(message));
  handle.pending.clear();
}

/**
 * The worker as a behavon Resource. `createResource` is called at module top level (lint rule
 * `static-model-definition`). The literal `new Worker(new URL(..., import.meta.url))` lets Vite bundle the worker.
 */
export const RenderWorker = Behavon.createResource({
  open: ({ terminated }: { input: undefined; terminated(reason: string): void }) => {
    const worker = new Worker(new URL('../../showcases/memory-stress-and-worker-bench/worker.ts', import.meta.url), { type: 'module' });
    const handle: WorkerHandle = { worker, pending: new Map(), seq: 0, svg: new BrowserSvgAdapter() };
    worker.addEventListener('message', (e: MessageEvent<WorkerMessage>) => {
      if (serveSvgRaster(worker, e.data, handle.svg)) return;
      const waiter = handle.pending.get(e.data.id);
      if (!waiter) return;
      handle.pending.delete(e.data.id);
      if (e.data.ok) waiter.resolve(e.data);
      else waiter.reject(new Error(e.data.error));
    });
    worker.addEventListener('error', (e) => {
      rejectAll(handle, e.message || 'worker error');
      terminated(e.message || 'worker error');
    });
    return handle;
  },
  close: ({ resource }) => {
    resource.worker.terminate();
    resource.svg.reset();
    rejectAll(resource, 'worker closed');
  },
  abort: ({ resource }) => {
    if (!resource) return;
    resource.worker.terminate();
    resource.svg.reset();
    rejectAll(resource, 'worker aborted');
  },
  actions: {
    /** Posts one request and resolves with the response that carries the same id. */
    render: ({ resource, signal }: { resource: WorkerHandle; signal: AbortSignal }, request: Omit<WorkerRequest, 'id'>) =>
      new Promise<OkResponse>((resolve, reject) => {
        const id = ++resource.seq;
        const onAbort = () => {
          resource.pending.delete(id);
          reject(new Error('worker aborted'));
        };
        signal.addEventListener('abort', onAbort, { once: true });
        resource.pending.set(id, {
          resolve: (r) => { signal.removeEventListener('abort', onAbort); resolve(r); },
          reject: (e) => { signal.removeEventListener('abort', onAbort); reject(e); },
        });
        const message: WorkerRequest = { id, ...request };
        resource.worker.postMessage(message);
      }),
  },
});

function toRequest(sel: BenchSelection): Omit<WorkerRequest, 'id'> {
  const variant: PaperVariant = { format: sel.format, unit: 'pt', orientation: sel.orientation };
  return { exampleId: sel.exampleId, variant, lang: sel.lang };
}

/** Counts main-thread frames with requestAnimationFrame until stop() is called. Outside a browser it counts nothing. */
function startFrameCounter(): { stop(): FrameStats } {
  let frames = 0;
  let longFrames = 0;
  let running = true;
  let last = performance.now();
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
  const tick = (now: number) => {
    frames++;
    if (now - last > 20) longFrames++;
    last = now;
    if (running && raf) raf(tick);
  };
  if (raf) raf(tick);
  return {
    stop: () => {
      running = false;
      return { frames, longFrames };
    },
  };
}

/** `stop` aborts the Future; behavon reports that as a rejection with FutureCancellationError, shown as "stopped". */
function toState<T>(snap: FutureSnapshot<T>): AsyncState<T> {
  if (snap.status === 'rejected') {
    if (snap.reason instanceof FutureCancellationError) return { status: 'rejected', reason: 'stopped' };
    return { status: 'rejected', reason: snap.reason instanceof Error ? snap.reason.message : String(snap.reason) };
  }
  return snap;
}

export const Bench: Model<undefined, BenchView, BenchPort> = () => {
  const viewId = Behavon.useExport(port, 'view');
  const [selection, setSelection] = Behavon.useState<BenchSelection>(INITIAL_SELECTION);
  const [samples, setSamples] = Behavon.useState<readonly BenchSample[]>([]);
  const [workerSnap, worker] = Behavon.useResource(RenderWorker, undefined);

  // Open the worker when the Model starts; abort it when the Model is disposed.
  Behavon.useEffect(() => {
    worker.open();
    return () => {
      worker.abort();
    };
  }, [worker]);

  // One render. 'latest': a second click while the first is running drops the first result.
  const single = Behavon.useFuture(async (sel: BenchSelection, { signal }) => {
    const frames = startFrameCounter();
    const t0 = performance.now();
    const res = await worker.render(toRequest(sel));
    const stats = frames.stop();
    if (signal.aborted) throw new Error('superseded');
    const blob = new Blob([res.bytes as BlobPart], { type: 'application/pdf' });
    const outcome: RenderOutcome = {
      blob,
      url: URL.createObjectURL(blob),
      pageCount: res.pageCount,
      bytes: res.bytes.byteLength,
      diagnostics: res.diagnostics,
      workerMs: res.elapsedMs,
      wallMs: performance.now() - t0,
      ...stats,
    };
    return outcome;
  }, { concurrency: 'latest' });

  // BENCH_RUNS renders in a row. 'serial': a second click waits for the first bench to finish.
  // `stop` turns the signal on; the loop ends after the render that is in flight.
  const bench = Behavon.useFuture(async (sel: BenchSelection, { signal }) => {
    const request = toRequest(sel);
    const collected: BenchSample[] = [];
    setSamples([]);
    const frames = startFrameCounter();
    const t0 = performance.now();
    for (let i = 1; i <= BENCH_RUNS && !signal.aborted; i++) {
      const res = await worker.render(request);
      collected.push({ iteration: i, workerMs: res.elapsedMs, bytes: res.bytes.byteLength, pages: res.pageCount });
      setSamples([...collected]);
    }
    const stats = frames.stop();
    const ms = collected.map((s) => s.workerMs);
    const summary: BenchSummary = {
      runs: collected.length,
      avgMs: ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0,
      minMs: ms.length ? Math.min(...ms) : 0,
      maxMs: ms.length ? Math.max(...ms) : 0,
      wallMs: performance.now() - t0,
      ...stats,
    };
    return summary;
  }, { concurrency: 'serial' });

  const singleSnap = single.snapshot();
  const benchSnap = bench.snapshot();

  const url = singleSnap.status === 'fulfilled' ? singleSnap.value.url : null;
  Behavon.useEffect(() => {
    if (url === null) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const view = Behavon.useMemo<BenchView>(
    () => ({ selection, worker: workerSnap.phase, single: toState(singleSnap), bench: toState(benchSnap), samples }),
    [selection, workerSnap.phase, singleSnap, benchSnap, samples],
  );
  const [, publish] = Behavon.useSnapshot(viewId);
  Behavon.useEffect(() => publish(view), [view, publish]);

  const select = Behavon.useCallback((patch: Partial<BenchSelection>) => setSelection((s) => ({ ...s, ...patch })), [setSelection]);
  Behavon.useSignal(port, 'select', select);
  Behavon.useExport(port, 'select');

  const renderOnce = Behavon.useCallback(() => {
    single.start(selection).catch(() => {});
  }, [single, selection]);
  Behavon.useSignal(port, 'renderOnce', renderOnce);
  Behavon.useExport(port, 'renderOnce');

  const runBench = Behavon.useCallback(() => {
    bench.start(selection).catch(() => {});
  }, [bench, selection]);
  Behavon.useSignal(port, 'runBench', runBench);
  Behavon.useExport(port, 'runBench');

  const stop = Behavon.useCallback(() => {
    bench.abort('stopped');
  }, [bench]);
  Behavon.useSignal(port, 'stop', stop);
  Behavon.useExport(port, 'stop');

  return view;
};
