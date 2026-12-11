/**
 * Guide example 36 — Web Worker (main thread side)
 *
 * Creates the module worker from ./worker.ts, sends plain data, and shows the returned PDF
 * in an <iframe> while the page stays responsive. Pairs with ./worker.ts.
 *
 * Browser only. Expected HTML: <button id="render">Render in Worker</button> <span id="status"></span>
 * <iframe id="preview" style="width:100%;height:80vh"></iframe>
 */
import type { WorkerRequest, WorkerResponse } from './worker';

const renderBtn = document.getElementById('render') as HTMLButtonElement;
const status = document.getElementById('status') as HTMLSpanElement;
const preview = document.getElementById('preview') as HTMLIFrameElement;

// 1. Create the worker once. `type: 'module'` lets worker.ts use `import`.
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

let seq = 0;
let currentUrl: string | null = null;
// Set once the worker has failed to load or run. A dead worker never answers, so later clicks must not wait for it.
let workerFailure: string | null = null;

// 2. Receive the bytes and show them. A Blob URL in an <iframe> is the simplest preview.
worker.addEventListener('message', (e: MessageEvent<WorkerResponse>) => {
  renderBtn.disabled = false;
  if (!e.data.ok) {
    status.textContent = `Worker error: ${e.data.error}`;
    return;
  }
  const blob = new Blob([e.data.bytes as BlobPart], { type: 'application/pdf' });
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = URL.createObjectURL(blob);
  preview.src = currentUrl;
  status.textContent = `${(blob.size / 1024).toFixed(1)} KB in ${e.data.elapsedMs.toFixed(0)} ms (worker)`;
});

// A worker that fails to load or throws outside its message handler never posts a reply.
// Without these listeners the button would stay disabled and the status would keep saying "Rendering…".
worker.addEventListener('error', (e) => {
  workerFailure = `Worker failed: ${e.message || 'could not load or run the worker script'}`;
  renderBtn.disabled = false;
  status.textContent = workerFailure;
});
worker.addEventListener('messageerror', () => {
  renderBtn.disabled = false;
  status.textContent = 'Worker reply could not be read';
});

// 3. Send data, not nodes. The worker builds the tree.
function renderInWorker() {
  if (workerFailure) {
    status.textContent = workerFailure;
    return;
  }
  const req: WorkerRequest = {
    id: ++seq,
    title: 'Latency report',
    caption: 'p95 latency per region, last 12 weeks. Rendered in a Web Worker.',
    columns: { region: 'Region', p95: 'p95 (ms)', trend: '12-week trend' },
    rows: [
      { region: 'ap-northeast-2', p95: 109, trend: [88, 92, 90, 97, 95, 101, 99, 104, 108, 106, 111, 109] },
      { region: 'us-east-1', p95: 263, trend: [240, 228, 251, 262, 247, 236, 255, 269, 258, 244, 251, 263] },
      { region: 'eu-central-1', p95: 164, trend: [120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164] },
    ],
    config: { webFonts: 'preset-ko' },
  };
  renderBtn.disabled = true;
  status.textContent = 'Rendering in worker…';
  worker.postMessage(req);
}

renderBtn.addEventListener('click', renderInWorker);
