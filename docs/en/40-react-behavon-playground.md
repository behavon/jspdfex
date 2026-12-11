# Behavon + React playground

> A React screen whose state lives in a behavon Model, and whose PDF is rendered by behavon-jspdfex every time that state changes, with the previous render cancelled.

**You will learn**

- How to split a page into three layers: React draws, behavon holds state and asynchronous work, behavon-jspdfex renders.
- How a behavon Future with `concurrency: 'latest'` turns "render on every change" into "show only the newest PDF".
- How to keep React JSX and behavon-jspdfex JSX in one project.

## What it is

behavon-jspdfex has no state. It takes a node tree and returns a PDF. A playground, however, is full of state: which example, which language, which paper, which theme, which flags. React can hold that state in components, but then the render logic, the cancellation and the lifetime of the blob URLs end up inside the UI tree.

behavon is a small library that runs React-style hooks (`useState`, `useEffect`, `useMemo`, ...) outside React, in plain functions called Models. A Model is created once with `createModel`, keeps its state between evaluations, and publishes a snapshot that React reads with `useSyncExternalStore`. Two extra hooks matter here: `useFuture` wraps an asynchronous job and tracks `idle / pending / fulfilled / rejected`, and `useSignal` turns a callback into a command the screen can call.

The pattern is:

| Layer | What it does | What it never does |
| --- | --- | --- |
| React | draws the selection controls and the preview, calls the Model's commands | hold state, call behavon-jspdfex |
| behavon Model | holds the selection, starts a render on every change, publishes `{ selection, render }` | touch the DOM |
| behavon-jspdfex | `build(variant, lang)` → `renderPdf(tree, config)` | know that React or behavon exist |

Neither React nor behavon is a dependency of behavon-jspdfex. The example lives in `examples/react-behavon/`, and the two libraries are development dependencies of this repository only.

## Minimal example

Three files. The PDF file is behavon-jspdfex JSX, the screen is React JSX, and the Model is plain TypeScript.

```tsx
/** @jsxImportSource behavon-jspdfex */
// report.tsx — behavon-jspdfex
import { Document, Page, Text, type PdfNode } from 'behavon-jspdfex';

export function buildReport(title: string): PdfNode {
  return (
    <Document title={title}>
      <Page p={48}>
        <Text size={24} bold>{title}</Text>
      </Page>
    </Document>
  );
}
```

```ts
// report-model.ts — behavon
import Behavon, { type Model, type Signal, type SnapshotRootId } from 'behavon';
import { renderPdf } from 'behavon-jspdfex';
import { buildReport } from './report';

export interface View { title: string; url: string | null; pending: boolean }

interface ReportPort {
  view: SnapshotRootId<View>;
  setTitle: Signal<[title: string]>;
}

const port = Behavon.createPort<ReportPort>({ view: Behavon.SnapshotType(), setTitle: Behavon.SignalType() });

export const Report: Model<undefined, View, ReportPort> = () => {
  const viewId = Behavon.useExport(port, 'view');
  const [title, setTitleState] = Behavon.useState('Latency report');

  const render = Behavon.useFuture(async (t: string, { signal }) => {
    const { blob } = await renderPdf(buildReport(t), { webFonts: 'preset-ko' });
    if (signal.aborted) throw new Error('superseded'); // a cancelled run creates no URL
    return URL.createObjectURL(blob);
  }, { concurrency: 'latest' });
  Behavon.useEffect(() => { render.start(title).catch(() => {}); }, [title, render]);

  const snap = render.snapshot();
  // free each URL when the next result replaces it
  const url = snap.status === 'fulfilled' ? snap.value : null;
  Behavon.useEffect(() => {
    if (url === null) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);
  const view = Behavon.useMemo<View>(
    () => ({ title, url: snap.status === 'fulfilled' ? snap.value : null, pending: snap.status === 'pending' }),
    [title, snap],
  );
  const [, publish] = Behavon.useSnapshot(viewId);
  Behavon.useEffect(() => publish(view), [view, publish]);

  const setTitle = Behavon.useCallback((t: string) => setTitleState(t), [setTitleState]);
  Behavon.useSignal(port, 'setTitle', setTitle);
  Behavon.useExport(port, 'setTitle');
  return view;
};
```

```tsx
/** @jsxImportSource react */
// App.tsx — React
import { useSyncExternalStore } from 'react';
import Behavon from 'behavon';
import { Report } from './report-model';

const report = Behavon.createModel(Report, undefined);
const subscribe = Behavon.subscribe(report.view);
const read = Behavon.getSnapshot(report.view);

export function App() {
  const view = useSyncExternalStore(subscribe, read);
  if (!view) return null;
  return (
    <>
      <input value={view.title} onChange={(e) => report.setTitle(e.target.value)} />
      {view.pending && <span>rendering…</span>}
      {view.url && <iframe title="preview" src={view.url} />}
    </>
  );
}
```

Typing in the input changes the Model's `title`, the effect starts a new render, and the iframe shows the newest PDF. If you type faster than behavon-jspdfex renders, the older runs are cancelled and their PDFs are never shown.

## Step by step

1. **Keep the PDF in its own file with the behavon-jspdfex pragma.** A file compiles with one JSX runtime. `/** @jsxImportSource behavon-jspdfex */` on the first line makes `<Page>` a behavon-jspdfex node; `/** @jsxImportSource react */` makes `<input>` a React element. With `jsxImportSource: 'behavon-jspdfex'` in `tsconfig.json` (see [Getting started](./01-getting-started.md)) only the React files need a pragma; the example does it that way.

2. **Put the state in a Model.** A Model is a function that calls `Behavon.useState` and returns a value. It is created once with `Behavon.createModel(Report, undefined)` and re-evaluated when its state changes, on the next microtask. The example Model holds a `Selection` object: example id, language, paper format, unit, orientation, theme, flags and a page filter.

3. **Render in a Future with `concurrency: 'latest'`.** `Behavon.useFuture(factory, { concurrency: 'latest' })` returns an object with `start(input)`, `abort()` and `snapshot()`. Starting it again while a run is pending cancels that run: its `signal` turns on and its result is dropped. The factory checks `signal.aborted` after each `await` so a cancelled run does not create a blob URL nobody will revoke.

4. **Start the render in an effect, not in the body.** The Model body must stay pure (behavon's lint rule `evaluation-purity`). `Behavon.useEffect(() => { render.start(selection).catch(() => {}); }, [selection, render])` runs after each evaluation whose `selection` changed. The promise of a superseded run rejects with `FutureCancellationError`, so it is caught and ignored; the screen reads the outcome from `render.snapshot()` instead.

5. **Publish a view for React.** `Behavon.useSnapshot(viewId)` gives a `publish` function; the Model publishes `{ selection, render }` in an effect. On the React side `Behavon.subscribe(instance.view)` and `Behavon.getSnapshot(instance.view)` are exactly the two functions `useSyncExternalStore` wants. The snapshot is `undefined` until the first publish, so the component renders a placeholder for that one frame.

6. **Expose commands as Signals.** `Behavon.useSignal(port, 'select', callback)` plus `Behavon.useExport(port, 'select')` make `instance.select(patch)` callable from React. The callback must come from `Behavon.useCallback` in the same Model. The example exports `select`, `toggleFlag` and `download`.

7. **Pair the result with its selection.** The Future starts in an effect, so for one evaluation after a change the snapshot still holds the previous PDF. The example stores the `Selection` the PDF was rendered for inside the result and reports `pending` while it differs from the current one. React then never shows a PDF next to settings it was not rendered with.

8. **Revoke blob URLs and dispose the instance.** An effect keyed on the current URL returns a cleanup that calls `URL.revokeObjectURL`, so each URL is freed when the next result replaces it. The code that created the instance ends it: on `pagehide` the example unmounts the React root first and then calls `instance.dispose()`.

## Options

The example uses these pieces of the three libraries.

| Piece | Library | Role in the example |
| --- | --- | --- |
| `createPort`, `SnapshotType`, `SignalType` | behavon | Declares what the Model exposes: one `view` snapshot and three Signals. Called at module top level. |
| `useState` | behavon | Holds the `Selection`. |
| `useFuture(factory, { concurrency: 'latest' })` | behavon | Runs `build` + `renderPdf`; a newer start cancels the older run. |
| `useEffect` | behavon | Starts the render, publishes the view, revokes the previous blob URL. |
| `useSnapshot`, `subscribe`, `getSnapshot` | behavon | The Model publishes; React reads with `useSyncExternalStore`. |
| `useSignal`, `useExport`, `useCallback` | behavon | `select(patch)`, `toggleFlag(flag)`, `download()`. |
| `createModel`, `dispose()` | behavon | One instance per page; disposed after the React root is unmounted. |
| `useSyncExternalStore` | React | Subscribes a component to the Model's snapshot. |
| `build(variant, lang)` | behavon-jspdfex examples | The example registry's tree builder; see [Examples catalog](./examples-catalog.md). |
| `renderPdf(tree, config)` | behavon-jspdfex | Returns `blob`, `pageCount` and `diagnostics`; see [Rendering API](./35-rendering-api.md). |
| `downloadPdf(tree, name, config)` | behavon-jspdfex | The **Download** button; main thread only. |
| `theme`, `flags`, `pages`, `paper` | behavon-jspdfex config | What the selection controls map to; see [Theme and colors](./30-theme-and-colors.md), [Debug flags](./32-debug-flags.md), [Output filters](./33-output-filters.md). |

## Common mistakes

- **`<Page>` is an unknown element, or the PDF is empty.** The PDF file compiled with the React runtime. Put `/** @jsxImportSource behavon-jspdfex */` as its first line, or `/** @jsxImportSource react */` on the React files if the project default is behavon-jspdfex.
- **`Behavon.useFuture` is called inside a loop or an `if`.** Hook rules apply to Models as to components. Call every hook once per evaluation, in the same order.
- **The render starts in the Model body.** `render.start(...)` belongs in `useEffect` or in a Signal callback. The body only reads `render.snapshot()`.
- **Unhandled promise rejection after a quick change.** `start()` returns a promise that rejects with `FutureCancellationError` when the run is superseded. Add `.catch(() => {})` and read the outcome from the snapshot.
- **The instance is disposed inside a React effect.** React Strict Mode runs effects twice in development; the second `dispose()` throws and the instance cannot be revived. Dispose where you created it, after `root.unmount()`.
- **The preview shows a PDF for the previous settings.** For one evaluation after a change the snapshot still holds the old result. Store the selection in the result and report `pending` while it differs, as the example does.
- **Memory grows with every render.** Each `URL.createObjectURL` must be matched by `URL.revokeObjectURL`. Revoke the previous URL in an effect cleanup.

## Try it

- Example files: [examples/react-behavon/playground/model.ts](../../examples/react-behavon/playground/model.ts) (behavon Model), [App.tsx](../../examples/react-behavon/playground/App.tsx) (React), [main.tsx](../../examples/react-behavon/playground/main.tsx) (creates and disposes the instance).
- Run: `npm run examples:react` and open `http://localhost:5174/playground/`. Change the example, language or theme several times quickly: the **State** badge goes to `pending` and only the last choice becomes a PDF. `npm run examples:react:build` bundles the page.
- Rendered PDF: this page has no registered example, so `npm run examples:render` writes nothing for it. Use **Download** in the page.
- This example runs in the browser only. React needs a DOM, and behavon's supported Node range is narrower than that of behavon-jspdfex.

## Related

- [Worker render and 50× bench with behavon](./41-react-behavon-worker-bench.md): the same three layers with a Web Worker owned by a behavon Resource.
- [Rendering API](./35-rendering-api.md): what `renderPdf` and `downloadPdf` return.
- [Getting started](./01-getting-started.md): the `jsxImportSource` setting the pragmas override.
- [Output filters](./33-output-filters.md), [Debug flags](./32-debug-flags.md), [Theme and colors](./30-theme-and-colors.md): the config fields the controls set.
