/**
 * Guide example 36 — Web Worker (worker side)
 *
 * A module Web Worker that receives plain data, builds the document tree inside the worker,
 * renders it with renderPdfToBytes and posts the bytes back as a transferable.
 * Pairs with ./main.ts, which creates the worker and shows the PDF.
 *
 * This file is a .ts file, so it builds nodes with the function form (Col({ ... }, ...)).
 * In a .tsx file the same tree is written as JSX.
 *
 * Browser only: bundle it as a module worker, e.g. with Vite (`worker: { format: 'es' }`).
 */
/// <reference lib="webworker" />
import { Document, Page, Col, Row, Text, Table, Sparkline, renderPdfToBytes, type RenderPdfConfig } from 'behavon-jspdfex';

export interface ReportRow {
  region: string;
  p95: number;
  trend: number[];
}

/** What the main thread sends: data only, never nodes (nodes with function props cannot be cloned). */
export interface WorkerRequest {
  id: number;
  title: string;
  caption: string;
  columns: { region: string; p95: string; trend: string };
  rows: ReportRow[];
  /** Optional render options. 'from-page' is not available in a worker; the worker swaps it for 'preset-ko'. */
  config?: Omit<RenderPdfConfig, 'paper' | 'onOverflow'>;
}

export type WorkerResponse =
  | { id: number; ok: true; bytes: Uint8Array; elapsedMs: number }
  | { id: number; ok: false; error: string };

function buildReport(req: WorkerRequest) {
  return Document(
    { title: req.title },
    Page(
      { p: 48, gap: 14 },
      Text({ size: 24, bold: true }, req.title),
      Text({ size: 12, color: 'muted' }, req.caption),
      Row(
        { gap: 14 },
        ...req.rows.map((r) =>
          Col(
            { flex: 1, p: 14, gap: 6, border: '1 solid border', radius: 8 },
            Text({ size: 10, color: 'muted' }, r.region),
            Text({ size: 22, bold: true }, `${r.p95} ms`),
            Sparkline({ data: r.trend, h: 28 }),
          ),
        ),
      ),
      Table({
        data: req.rows,
        columns: [
          { header: req.columns.region, field: 'region', w: 'auto' },
          { header: req.columns.p95, field: 'p95', align: 'right', w: 90 },
          { header: req.columns.trend, w: '1fr', py: 6, cell: (r) => Sparkline({ data: r.trend, h: 18, min: 0, max: 300 }) },
        ],
      }),
    ),
  );
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(msg: WorkerResponse, transfer?: Transferable[]): void;
};

scope.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  try {
    const t0 = performance.now();
    const cfg: RenderPdfConfig = { ...req.config, onOverflow: () => {} };
    if (cfg.webFonts === 'from-page') cfg.webFonts = 'preset-ko'; // no document.styleSheets in a worker
    const tree = buildReport(req);
    const bytes = await renderPdfToBytes(tree, cfg);
    // The second argument transfers the buffer instead of copying it. Do not touch `bytes` after this line.
    scope.postMessage({ id: req.id, ok: true, bytes, elapsedMs: performance.now() - t0 }, [bytes.buffer]);
  } catch (err) {
    scope.postMessage({ id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
