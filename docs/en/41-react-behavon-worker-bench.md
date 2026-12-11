# Worker render and 50× bench with behavon

> A module Web Worker owned by a behavon Resource, one render or fifty in a row driven by behavon Futures, and a React screen that shows the progress and the PDF.

**You will learn**

- How a behavon Resource (`createResource`) gives a Web Worker an explicit lifetime: open, actions, close, abort.
- How a Future with `concurrency: 'serial'` runs fifty renders in order and stops when asked.
- How to measure worker time and main-thread frame rate from React without owning any state there.

## What it is

[Web Worker](./36-web-worker.md) shows how to render a PDF off the main thread: the page posts data, the worker builds the tree and renders, and the bytes come back. That page leaves three things to the application: when to create and terminate the worker, how to match requests with responses, and how to run many renders in sequence without flooding the worker.

behavon has a hook for exactly this shape. `createResource` describes something that is opened, used through named actions, and closed or aborted. `useResource` puts one such resource into a Model, and the Model's lifetime becomes the resource's lifetime. A Future with `concurrency: 'serial'` queues a job behind the running one, and `abort()` turns on a signal the job can check between steps.

The layers are the same as in [Behavon + React playground](./40-react-behavon-playground.md):

| Layer | What it does |
| --- | --- |
| React | selection controls, three buttons (**Render in Worker**, **50× worker bench**, **Stop**), a bar chart of per-run times, the preview |
| behavon Model | owns the Worker resource, one Future for a single render, one Future for the bench loop, publishes `{ selection, worker, single, bench, samples }` |
| behavon-jspdfex (in the worker) | `build(variant, lang)` → `renderPdf(tree, config)`; the bytes are posted back |

The worker file is the one the plain playground already uses, `examples/showcases/memory-stress-and-worker-bench/worker.ts`. It receives `{ id, exampleId, variant, lang }` and answers `{ id, ok, bytes, pageCount, elapsedMs, diagnostics }`.

## Minimal example

```ts
// render-worker.ts — behavon Resource around a module Worker
import Behavon from 'behavon';

interface Request { id: number; title: string }
interface Response { id: number; bytes: Uint8Array }

interface Handle { worker: Worker; waiting: Map<number, (r: Response) => void>; seq: number }

export const RenderWorker = Behavon.createResource({
  open: ({ terminated }: { input: undefined; terminated(reason: string): void }) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const handle: Handle = { worker, waiting: new Map(), seq: 0 };
    worker.addEventListener('message', (e: MessageEvent<Response>) => {
      handle.waiting.get(e.data.id)?.(e.data);
      handle.waiting.delete(e.data.id);
    });
    worker.addEventListener('error', (e) => terminated(e.message));
    return handle;
  },
  close: ({ resource }) => resource.worker.terminate(),
  abort: ({ resource }) => resource?.worker.terminate(),
  actions: {
    render: ({ resource }: { resource: Handle }, title: string) =>
      new Promise<Response>((resolve) => {
        const id = ++resource.seq;
        resource.waiting.set(id, resolve);
        resource.worker.postMessage({ id, title } satisfies Request);
      }),
  },
});
```

```ts
// bench-model.ts — behavon Model
import Behavon, { type Model } from 'behavon';
import { RenderWorker } from './render-worker';

export const Bench: Model<undefined, string> = () => {
  const [snapshot, worker] = Behavon.useResource(RenderWorker, undefined);
  Behavon.useEffect(() => {
    worker.open();
    return () => { worker.abort(); };
  }, [worker]);

  const bench = Behavon.useFuture(async (title: string, { signal }) => {
    const times: number[] = [];
    for (let i = 0; i < 50 && !signal.aborted; i++) {
      const t0 = performance.now();
      await worker.render(title);
      times.push(performance.now() - t0);
    }
    return times;
  }, { concurrency: 'serial' });

  Behavon.useEffect(() => {
    if (snapshot.phase === 'open') bench.start('Latency report').catch(() => {});
  }, [snapshot.phase, bench]);

  const run = bench.snapshot();
  return `${snapshot.phase} · ${run.status}`;
};
```

`Behavon.createModel(Bench, undefined)` opens the worker, and as soon as it is open the bench renders the same document fifty times in a row. `instance.dispose()` aborts the resource, which terminates the worker. The React layer is left out here; the example's `App.tsx` reads a published view exactly as in [Behavon + React playground](./40-react-behavon-playground.md).

## Step by step

1. **Describe the worker as a Resource.** `Behavon.createResource({ open, close, abort, actions })` is called at module top level. `open` creates the `Worker` and returns a handle; the literal `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` is what Vite looks for to bundle the worker file. `close` is the normal end, `abort` the forced one; both call `terminate()`. `open` receives `terminated(reason)` to report that the worker died on its own, which the example wires to the worker's `error` event.

2. **Give it a `render` action.** Actions are functions that receive `{ resource, signal }` and the caller's arguments and are exposed on the controller under the same name. The example's `render(request)` posts `{ id, ...request }`, stores a resolver under that `id`, and resolves when the response with the same `id` arrives. `signal` turns on when the resource becomes invalid (abort, loss, dispose); the example rejects the pending promise then.

3. **Own it in a Model with `useResource`.** `const [snapshot, worker] = Behavon.useResource(RenderWorker, undefined)` returns the phase (`closed`, `opening`, `open`, `closing`) and a controller with `open()`, `close()`, `abort()` and the actions. The example opens the worker in an effect and aborts it in the effect's cleanup, so disposing the Model terminates the worker.

4. **Render once with a `latest` Future.** `single` starts a frame counter, calls `worker.render(...)`, wraps the bytes in a `Blob` and an object URL, and returns page count, byte size, worker time, wall time and the frame statistics. Starting it again while it is pending supersedes the first run; the example's buttons are disabled while a run is pending, so this only happens when your own code calls `start` again.

5. **Run the bench with a `serial` Future.** `bench` loops `for (let i = 1; i <= 50 && !signal.aborted; i++)`, awaits `worker.render(...)`, pushes a sample and writes the growing array to a `samples` state so the screen can draw the bar chart while the loop runs. Starting it again while it is pending queues the new run behind the first, which is what `serial` means; as with `single`, the example's buttons are disabled while a run is pending.

6. **Stop with `abort`.** The **Stop** Signal calls `bench.abort('stopped')`. The run's `signal` turns on, the loop ends after the render in flight, and the Future's snapshot becomes `rejected` with a `FutureCancellationError`. The example maps that error to the text `stopped`; the collected samples stay in state. The worker itself is not interrupted: a render that has started finishes in the worker.

7. **Measure the main thread from the Model.** `requestAnimationFrame` runs on the page, so the Model can count frames while the worker works: frames drawn and frames longer than 20 ms. That number, not the worker time, is what shows that the page stayed responsive. The heap of the worker thread is not readable from the page; the main-thread heap bench stays in the plain playground.

8. **Publish and read.** As in the playground example, the Model publishes `{ selection, worker: phase, single, bench, samples }` through `useSnapshot`, and React reads it with `useSyncExternalStore(Behavon.subscribe(instance.view), Behavon.getSnapshot(instance.view))`. The buttons are disabled until the phase is `open`.

## Options

| Piece | Library | Role in the example |
| --- | --- | --- |
| `createResource({ open, close, abort, actions })` | behavon | The Worker's lifetime and its `render` action. Module top level. |
| `useResource(type, input)` | behavon | `[snapshot, controller]`; `snapshot.phase` drives the badge and the disabled buttons. |
| `controller.open()` / `abort()` | behavon | Called in an effect and its cleanup. |
| `controller.render(request)` | behavon action | Posts one request to the worker and resolves with its response. |
| `useFuture(factory, { concurrency: 'latest' })` | behavon | One render; a newer click wins. |
| `useFuture(factory, { concurrency: 'serial' })` | behavon | The 50-run loop; `abort('stopped')` ends it early. |
| `FutureCancellationError` | behavon | What `abort` produces; mapped to `stopped` for the screen. |
| `useState` for `samples` | behavon | Written from inside the loop so the chart grows while the bench runs. |
| `WorkerRequest`, `WorkerResponse` | behavon-jspdfex examples | The message shapes of the showcase worker. |
| `renderPdf` (inside the worker) | behavon-jspdfex | Builds and renders; see [Web Worker](./36-web-worker.md). |
| `requestAnimationFrame` | browser | Frame counting on the main thread while the worker renders. |

## Common mistakes

- **Calling `render` throws because the resource is not open.** An action was called before `open()` finished. Check `snapshot.phase === 'open'` first; the example disables the buttons until then.
- **Vite does not bundle the worker.** The `new Worker(new URL(...))` call was built from variables. Keep the literal form inside `open`.
- **`createResource` is called inside the Model.** behavon's lint rule `static-model-definition` requires it at module top level, like `createPort` and `createModel` definitions.
- **Two responses are mixed up.** Requests were matched by order, not by `id`. The action stores a resolver per `id` and the worker echoes the `id`.
- **Stop does nothing for a second.** The render that is already inside the worker cannot be interrupted; the loop ends after it. To stop immediately you would have to `abort()` the resource and `open()` a new worker.
- **The bench shows `rejected` after Stop.** That is behavon's state for an aborted Future (`FutureCancellationError`). Map it to a friendlier word, as the example does, or treat it as the stopped state.
- **`DataCloneError` when posting.** The request held a function or a node tree with function props. Post plain data; the worker builds the tree.

## Try it

- Example files: [examples/react-behavon/worker-bench/model.ts](../../examples/react-behavon/worker-bench/model.ts) (Resource and Model), [App.tsx](../../examples/react-behavon/worker-bench/App.tsx) (React), [main.tsx](../../examples/react-behavon/worker-bench/main.tsx); the worker is [examples/showcases/memory-stress-and-worker-bench/worker.ts](../../examples/showcases/memory-stress-and-worker-bench/worker.ts).
- Run: `npm run examples:react` and open `http://localhost:5174/worker-bench/`. Wait for the **Worker** badge to read `open`, press **Render in Worker**, then **50× worker bench**, and press **Stop** halfway. The bar chart and the **Main thread** line update while the bench runs.
- Rendered PDF: this page has no registered example; `npm run examples:render` writes nothing for it. The preview iframe shows the worker's PDF.
- Browser only, for the same reasons as [Behavon + React playground](./40-react-behavon-playground.md).

## Related

- [Behavon + React playground](./40-react-behavon-playground.md): the same three layers without a worker, and the React side in full.
- [Web Worker](./36-web-worker.md): what can and cannot run inside the worker, and why `webFonts: 'from-page'` is swapped for the preset.
- [Rendering API](./35-rendering-api.md): what the worker's `renderPdf` returns.
- [Examples catalog](./examples-catalog.md): Showcase C, the stress document the bench renders by default.
