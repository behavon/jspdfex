/** @jsxImportSource react */
/**
 * Worker render and 50× bench — the React layer.
 *
 * React JSX (see the pragma). The component reads the Model's `view` snapshot and calls its Signals;
 * the Worker, the renders and the bench loop all live in the Model.
 */
import { useRef, useSyncExternalStore } from 'react';
import { examples } from '../../features/index';
import { BENCH_RUNS, type BenchInstance, type BenchSample, type BenchSelection, type BenchView } from './model';

export interface AppProps {
  model: BenchInstance;
  subscribe: (listener: () => void) => () => void;
  read: () => BenchView | undefined;
}

function SampleChart({ samples }: { samples: readonly BenchSample[] }) {
  const W = 320;
  const H = 64;
  const max = Math.max(1, ...samples.map((s) => s.workerMs));
  const barW = W / BENCH_RUNS;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {samples.map((s) => {
        const h = (s.workerMs / max) * (H - 14);
        return <rect key={s.iteration} x={(s.iteration - 1) * barW + 0.5} y={H - h} width={Math.max(1, barW - 1)} height={h} fill="#2e5dcc" />;
      })}
      <text x={4} y={10} fontSize={9} fill="#666">{samples.length > 0 ? `max ${max.toFixed(0)} ms` : 'no samples yet'}</text>
    </svg>
  );
}

export function App({ model, subscribe, read }: AppProps) {
  const view = useSyncExternalStore(subscribe, read);
  const lastUrl = useRef<string | undefined>(undefined);
  if (view?.single.status === 'fulfilled') lastUrl.current = view.single.value.url;

  if (!view) return <aside><p className="desc">Starting…</p></aside>;

  const { selection: sel, worker, single, bench, samples } = view;
  const set = (patch: Partial<BenchSelection>) => model.select(patch);
  const ready = worker === 'open';
  const benchRunning = bench.status === 'pending';

  return (
    <>
      <aside>
        <h1>behavon-jspdfex · Worker render + {BENCH_RUNS}× bench</h1>
        <p className="desc">
          Worker: <span className={`badge ${worker}`}>{worker}</span>
        </p>
        <div className="row">
          <label>
            Example
            <select value={sel.exampleId} onChange={(e) => set({ exampleId: e.target.value })}>
              {examples.map((x) => (
                <option key={x.id} value={x.id}>{x.title[sel.lang]}</option>
              ))}
            </select>
          </label>
          <label>
            Language
            <select value={sel.lang} onChange={(e) => set({ lang: e.target.value === 'ko' ? 'ko' : 'en' })}>
              <option value="en">English</option>
              <option value="ko">한국어</option>
            </select>
          </label>
        </div>
        <div className="row">
          <label>
            Paper
            <select value={sel.format} onChange={(e) => set({ format: e.target.value as BenchSelection['format'] })}>
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
            </select>
          </label>
          <label>
            Orientation
            <select value={sel.orientation} onChange={(e) => set({ orientation: e.target.value as BenchSelection['orientation'] })}>
              <option value="portrait">portrait</option>
              <option value="landscape">landscape</option>
            </select>
          </label>
        </div>

        <div className="row">
          <button className="primary" disabled={!ready || single.status === 'pending'} onClick={() => model.renderOnce()}>Render in Worker</button>
          <button disabled={!ready || benchRunning} onClick={() => model.runBench()}>{BENCH_RUNS}× worker bench</button>
          <button className="danger" disabled={!benchRunning} onClick={() => model.stop()}>Stop</button>
        </div>

        <h2>One render</h2>
        <dl>
          <dt>State</dt>
          <dd><span className={`badge ${single.status}`}>{single.status}</span></dd>
          <dt>Pages</dt>
          <dd>{single.status === 'fulfilled' ? single.value.pageCount : '-'}</dd>
          <dt>Size</dt>
          <dd>{single.status === 'fulfilled' ? `${(single.value.bytes / 1024).toFixed(1)} KB` : '-'}</dd>
          <dt>Worker time</dt>
          <dd>{single.status === 'fulfilled' ? `${single.value.workerMs.toFixed(0)} ms (wall ${single.value.wallMs.toFixed(0)} ms)` : '-'}</dd>
          <dt>Main thread</dt>
          <dd>
            {single.status === 'fulfilled'
              ? `${(single.value.frames / (single.value.wallMs / 1000)).toFixed(0)} fps · frames over 20 ms ${single.value.longFrames}/${single.value.frames}`
              : '-'}
          </dd>
          <dt>Diagnostics</dt>
          <dd>{single.status === 'fulfilled' ? single.value.diagnostics : '-'}</dd>
        </dl>
        {single.status === 'rejected' && <pre className="err">{single.reason}</pre>}

        <h2>{BENCH_RUNS}× bench (worker time per run)</h2>
        <SampleChart samples={samples} />
        <dl>
          <dt>State</dt>
          <dd><span className={`badge ${bench.status}`}>{bench.status}</span> {benchRunning && `${samples.length}/${BENCH_RUNS}`}</dd>
          <dt>Runs</dt>
          <dd>
            {bench.status === 'fulfilled' && `${bench.value.runs} of ${BENCH_RUNS}`}
            {bench.status === 'rejected' && `${samples.length} of ${BENCH_RUNS} (${bench.reason})`}
            {(bench.status === 'idle' || bench.status === 'pending') && '-'}
          </dd>
          <dt>Worker time</dt>
          <dd>{bench.status === 'fulfilled' ? `avg ${bench.value.avgMs.toFixed(0)} ms (${bench.value.minMs.toFixed(0)}–${bench.value.maxMs.toFixed(0)})` : '-'}</dd>
          <dt>Wall time</dt>
          <dd>{bench.status === 'fulfilled' ? `${(bench.value.wallMs / 1000).toFixed(1)} s` : '-'}</dd>
          <dt>Main thread</dt>
          <dd>
            {bench.status === 'fulfilled'
              ? `${(bench.value.frames / (bench.value.wallMs / 1000)).toFixed(0)} fps · frames over 20 ms ${bench.value.longFrames}/${bench.value.frames}`
              : '-'}
          </dd>
        </dl>
        {bench.status === 'rejected' && bench.reason !== 'stopped' && <pre className="err">{bench.reason}</pre>}
        <p className="desc">
          The bench measures the time inside the worker and the frame rate of this page. The heap of the worker thread is not
          readable from the page; the main-thread heap bench is in the plain playground (`npm run playground`).
        </p>
      </aside>
      <main>
        <iframe title="PDF preview" src={lastUrl.current} />
      </main>
    </>
  );
}
