/** @jsxImportSource react */
/**
 * React playground — the React layer.
 *
 * This file is React JSX (see the pragma above); the PDF examples it lists are behavon-jspdfex JSX in other files.
 * The component owns no state: it reads the Model's `view` snapshot with useSyncExternalStore and sends
 * every change back as a Signal call (`model.select`, `model.toggleFlag`, `model.download`).
 */
import { useRef, useSyncExternalStore } from 'react';
import { examples } from '../../features/index';
import { FLAG_NAMES, type PlaygroundInstance, type PlaygroundView, type Selection, type ThemeName } from './model';

export interface AppProps {
  model: PlaygroundInstance;
  subscribe: (listener: () => void) => () => void;
  read: () => PlaygroundView | undefined;
}

export function App({ model, subscribe, read }: AppProps) {
  const view = useSyncExternalStore(subscribe, read);
  // Keep showing the last PDF while the next render is pending.
  const lastUrl = useRef<string | undefined>(undefined);
  if (view?.render.status === 'fulfilled') lastUrl.current = view.render.value.url;

  if (!view) return <aside><p className="desc">Starting…</p></aside>;

  const { selection: sel, render } = view;
  const ex = examples.find((e) => e.id === sel.exampleId);
  const set = (patch: Partial<Selection>) => model.select(patch);

  return (
    <>
      <aside>
        <h1>behavon-jspdfex · Behavon + React playground</h1>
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
        <p className="desc">{ex?.description[sel.lang]}</p>
        <div className="row">
          <label>
            Paper
            <select value={sel.format} onChange={(e) => set({ format: e.target.value as Selection['format'] })}>
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
            </select>
          </label>
          <label>
            Unit
            <select value={sel.unit} onChange={(e) => set({ unit: e.target.value as Selection['unit'] })}>
              <option value="pt">pt</option>
              <option value="mm">mm</option>
              <option value="px">px</option>
            </select>
          </label>
        </div>
        <div className="row">
          <label>
            Orientation
            <select value={sel.orientation} onChange={(e) => set({ orientation: e.target.value as Selection['orientation'] })}>
              <option value="portrait">portrait</option>
              <option value="landscape">landscape</option>
            </select>
          </label>
          <label>
            Theme
            <select value={sel.theme} onChange={(e) => set({ theme: e.target.value as ThemeName })}>
              <option value="clean">clean</option>
              <option value="report">report</option>
              <option value="compact">compact</option>
            </select>
          </label>
        </div>

        <h2>Filters</h2>
        <label>
          pages (e.g. 1, 2-3, 4+) — applied on Enter or when the field loses focus
          <input
            type="text"
            defaultValue={sel.pages}
            placeholder="all"
            onBlur={(e) => { if (e.target.value !== sel.pages) set({ pages: e.target.value }); }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          />
        </label>

        <h2>flags (off by default · 0 bytes)</h2>
        <div className="flags">
          {FLAG_NAMES.map((flag) => (
            <label key={flag} className="inline">
              <input type="checkbox" checked={sel.flags.includes(flag)} onChange={() => model.toggleFlag(flag)} /> {flag}
            </label>
          ))}
        </div>

        <div className="row">
          <button className="primary" onClick={() => model.download()}>Download</button>
        </div>

        <h2>Render</h2>
        <dl>
          <dt>State</dt>
          <dd><span className={`badge ${render.status}`}>{render.status}</span></dd>
          <dt>Pages</dt>
          <dd>{render.status === 'fulfilled' ? render.value.pageCount : '-'}</dd>
          <dt>Size</dt>
          <dd>{render.status === 'fulfilled' ? `${(render.value.blob.size / 1024).toFixed(1)} KB` : '-'}</dd>
          <dt>Elapsed</dt>
          <dd>{render.status === 'fulfilled' ? `${render.value.elapsedMs.toFixed(0)} ms` : '-'}</dd>
          <dt>Fonts</dt>
          <dd>{render.status === 'fulfilled' ? (render.value.fonts.length > 0 ? render.value.fonts.join(', ') : 'standard fonts only') : '-'}</dd>
        </dl>

        <h2>Diagnostics</h2>
        {render.status === 'fulfilled' && (
          <ul className="diag">
            {render.value.diagnostics.length === 0 && <li className="ok">No overflow</li>}
            {render.value.diagnostics.map((d, i) => (
              <li key={i}>
                <b>{d.code}</b> p.{d.page} +{d.overflowPx}px ({d.measuredSize} &gt; {d.limitSize})
                <br />
                {d.nodePath}
                {d.source && (
                  <>
                    <br />
                    {d.source.fileName.split(/[\\/]/).pop()}:{d.source.lineNumber}:{d.source.columnNumber}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {render.status === 'rejected' && <pre className="err">{render.reason}</pre>}
      </aside>
      <main>
        <iframe title="PDF preview" src={lastUrl.current} />
      </main>
    </>
  );
}
