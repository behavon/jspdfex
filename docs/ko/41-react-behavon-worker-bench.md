# Worker render and 50× bench with behavon (Worker 렌더와 50회 벤치)

> behavon Resource가 소유하는 모듈 Web Worker, behavon Future가 이끄는 한 번 또는 50회 연속 렌더, 그리고 진행 상황과 PDF를 보여 주는 React 화면입니다.

**이 문서에서 배우는 것**

- behavon Resource(`createResource`)가 Web Worker에 명시적 수명을 주는 방식: open, action, close, abort
- `concurrency: 'serial'`인 Future가 렌더 50회를 순서대로 실행하고 요청하면 멈추는 방식
- React에 상태를 두지 않고 워커 시간과 메인 스레드 프레임 속도를 측정하는 법

## 무엇인가요

[Web Worker](./36-web-worker.md)는 PDF를 메인 스레드 밖에서 렌더링하는 법을 보여 줍니다. 페이지가 데이터를 보내고, 워커가 트리를 만들어 렌더링하고, 바이트가 돌아옵니다. 그 문서는 세 가지를 애플리케이션에 맡깁니다. 워커를 언제 만들고 종료할지, 요청과 응답을 어떻게 짝지을지, 많은 렌더를 워커에 몰아넣지 않고 어떻게 순서대로 실행할지입니다.

behavon에는 바로 이 모양을 위한 Hook이 있습니다. `createResource`는 열고, 이름 붙은 action으로 쓰고, 닫거나 끊는 무언가를 기술합니다. `useResource`는 그런 자원 하나를 Model에 넣고, Model의 수명이 자원의 수명이 됩니다. `concurrency: 'serial'`인 Future는 실행 중인 작업 뒤에 새 작업을 줄 세우고, `abort()`는 작업이 단계 사이에 확인할 수 있는 signal을 켭니다.

계층은 [React 플레이그라운드](./40-react-behavon-playground.md)와 같습니다.

| 계층 | 하는 일 |
| --- | --- |
| React | 선택 컨트롤, 버튼 셋(**Render in Worker**, **50× worker bench**, **Stop**), 회차별 시간 막대 그래프, 미리보기 |
| behavon Model | Worker Resource를 소유하고, 단일 렌더용 Future 하나와 벤치 루프용 Future 하나를 들고, `{ selection, worker, single, bench, samples }`를 발행 |
| behavon-jspdfex(워커 안) | `build(variant, lang)` → `renderPdf(tree, config)`. 바이트를 되돌려 보냄 |

워커 파일은 일반 플레이그라운드가 이미 쓰는 `examples/showcases/memory-stress-and-worker-bench/worker.ts`입니다. `{ id, exampleId, variant, lang }`을 받아 `{ id, ok, bytes, pageCount, elapsedMs, diagnostics }`로 답합니다.

## 가장 작은 예제

```ts
// render-worker.ts — 모듈 Worker를 감싼 behavon Resource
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
    if (snapshot.phase === 'open') bench.start('지연 시간 리포트').catch(() => {});
  }, [snapshot.phase, bench]);

  const run = bench.snapshot();
  return `${snapshot.phase} · ${run.status}`;
};
```

`Behavon.createModel(Bench, undefined)`가 워커를 열고, 열리는 즉시 벤치가 같은 문서를 50회 연속 렌더링합니다. `instance.dispose()`는 Resource를 abort하고, 그것이 워커를 종료합니다. 여기서는 React 계층을 생략했습니다. 예제의 `App.tsx`는 [React 플레이그라운드](./40-react-behavon-playground.md)와 똑같이 발행된 view를 읽습니다.

## 하나씩 살펴보기

1. **워커를 Resource로 기술합니다.** `Behavon.createResource({ open, close, abort, actions })`는 모듈 최상위에서 부릅니다. `open`은 `Worker`를 만들어 핸들을 반환합니다. `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`를 글자 그대로 써야 Vite가 워커 파일을 번들합니다. `close`는 정상 종료, `abort`는 강제 종료이고 둘 다 `terminate()`를 부릅니다. `open`은 워커가 스스로 죽었음을 알리는 `terminated(reason)`을 받는데, 예제는 워커의 `error` 이벤트에 연결합니다.

2. **`render` action을 줍니다.** action은 `{ resource, signal }`과 호출자의 인자를 받는 함수이고, 같은 이름으로 controller에 붙습니다. 예제의 `render(request)`는 `{ id, ...request }`를 보내고 그 `id`로 resolver를 저장해 두었다가 같은 `id`의 응답이 오면 resolve합니다. `signal`은 자원이 무효가 되면(abort, 소실, dispose) 켜지고, 예제는 그때 대기 중인 Promise를 reject합니다.

3. **`useResource`로 Model에서 소유합니다.** `const [snapshot, worker] = Behavon.useResource(RenderWorker, undefined)`는 phase(`closed`, `opening`, `open`, `closing`)와 `open()`, `close()`, `abort()`, action들이 붙은 controller를 돌려줍니다. 예제는 Effect에서 워커를 열고 Effect 정리 함수에서 abort하므로, Model을 종료하면 워커가 종료됩니다.

4. **`latest` Future로 한 번 렌더링합니다.** `single`은 프레임 카운터를 시작하고, `worker.render(...)`를 부르고, 바이트를 `Blob`과 object URL로 감싸서 페이지 수, 바이트 크기, 워커 시간, 벽시계 시간, 프레임 통계를 반환합니다. pending 중에 다시 시작하면 첫 실행이 대체됩니다. 예제의 버튼은 실행 중에 꺼지므로, 직접 쓴 코드가 `start`를 다시 부를 때만 일어납니다.

5. **`serial` Future로 벤치를 돌립니다.** `bench`는 `for (let i = 1; i <= 50 && !signal.aborted; i++)`로 반복하며 `worker.render(...)`를 await하고, 샘플을 추가하고, 커지는 배열을 `samples` state에 써서 루프가 도는 동안 화면이 막대 그래프를 그릴 수 있게 합니다. pending 중에 다시 시작하면 새 실행이 첫 실행 뒤에 줄을 서는데, 그것이 `serial`의 뜻입니다. `single`처럼 예제의 버튼은 실행 중에 꺼집니다.

6. **`abort`로 멈춥니다.** **Stop** Signal은 `bench.abort('stopped')`를 부릅니다. 실행의 `signal`이 켜지고, 루프는 진행 중인 렌더가 끝난 뒤 멈추며, Future의 snapshot은 `FutureCancellationError`를 이유로 `rejected`가 됩니다. 예제는 그 오류를 `stopped`라는 글자로 바꿔 보여 주고, 모은 샘플은 state에 남습니다. 워커 자체는 중단되지 않습니다. 이미 시작된 렌더는 워커 안에서 끝까지 갑니다.

7. **Model에서 메인 스레드를 측정합니다.** `requestAnimationFrame`은 페이지에서 돌므로 Model이 워커가 일하는 동안 프레임을 셀 수 있습니다. 그린 프레임 수와 20ms보다 오래 걸린 프레임 수입니다. 페이지가 계속 응답했음을 보여 주는 것은 워커 시간이 아니라 이 숫자입니다. 워커 스레드의 heap은 페이지에서 읽을 수 없고, 메인 스레드 heap 벤치는 일반 플레이그라운드에 그대로 있습니다.

8. **발행하고 읽습니다.** 플레이그라운드 예제처럼 Model은 `useSnapshot`으로 `{ selection, worker: phase, single, bench, samples }`를 발행하고, React는 `useSyncExternalStore(Behavon.subscribe(instance.view), Behavon.getSnapshot(instance.view))`로 읽습니다. phase가 `open`이 되기 전까지 버튼은 비활성입니다.

## 옵션

| 조각 | 라이브러리 | 예제에서의 역할 |
| --- | --- | --- |
| `createResource({ open, close, abort, actions })` | behavon | Worker의 수명과 `render` action. 모듈 최상위. |
| `useResource(type, input)` | behavon | `[snapshot, controller]`. `snapshot.phase`가 배지와 버튼 비활성을 정합니다. |
| `controller.open()` / `abort()` | behavon | Effect와 그 정리 함수에서 부릅니다. |
| `controller.render(request)` | behavon action | 워커에 요청 하나를 보내고 그 응답으로 resolve합니다. |
| `useFuture(factory, { concurrency: 'latest' })` | behavon | 한 번 렌더. 나중 클릭이 이깁니다. |
| `useFuture(factory, { concurrency: 'serial' })` | behavon | 50회 루프. `abort('stopped')`가 일찍 끝냅니다. |
| `FutureCancellationError` | behavon | `abort`가 만드는 것. 화면에는 `stopped`로 바꿔 보여 줍니다. |
| `samples`용 `useState` | behavon | 루프 안에서 써서 벤치가 도는 동안 그래프가 커집니다. |
| `WorkerRequest`, `WorkerResponse` | behavon-jspdfex 예제 | 쇼케이스 워커의 메시지 모양. |
| `renderPdf`(워커 안) | behavon-jspdfex | 만들고 렌더링합니다. [Web Worker](./36-web-worker.md)를 보세요. |
| `requestAnimationFrame` | 브라우저 | 워커가 렌더링하는 동안 메인 스레드 프레임 세기. |

## 자주 하는 실수

- **`render`를 부르면 자원이 열려 있지 않다는 오류가 납니다.** `open()`이 끝나기 전에 action을 불렀습니다. 먼저 `snapshot.phase === 'open'`을 확인하세요. 예제는 그때까지 버튼을 비활성으로 둡니다.
- **Vite가 워커를 번들하지 않습니다.** `new Worker(new URL(...))`를 변수로 조립했습니다. `open` 안에 글자 그대로 둡니다.
- **`createResource`를 Model 안에서 부릅니다.** behavon lint 규칙 `static-model-definition`은 `createPort`·`createModel` 정의처럼 모듈 최상위를 요구합니다.
- **응답 둘이 섞입니다.** 요청을 `id`가 아니라 순서로 짝지었습니다. action은 `id`마다 resolver를 저장하고 워커는 `id`를 되돌려 보냅니다.
- **Stop을 눌러도 잠시 아무 일이 없습니다.** 이미 워커 안에 들어간 렌더는 중단할 수 없고, 루프는 그 뒤에 끝납니다. 즉시 멈추려면 Resource를 `abort()`하고 새 워커를 `open()`해야 합니다.
- **Stop 뒤에 벤치가 `rejected`로 보입니다.** 그것이 abort된 Future에 대한 behavon의 상태입니다(`FutureCancellationError`). 예제처럼 더 친절한 말로 바꾸거나 멈춘 상태로 취급하세요.
- **보낼 때 `DataCloneError`가 납니다.** 요청에 함수나 함수 속성을 가진 노드 트리가 들어 있었습니다. 순수 데이터를 보내고 트리는 워커가 만듭니다.

## 직접 해보기

- 예제 파일: [examples/react-behavon/worker-bench/model.ts](../../examples/react-behavon/worker-bench/model.ts)(Resource와 Model), [App.tsx](../../examples/react-behavon/worker-bench/App.tsx)(React), [main.tsx](../../examples/react-behavon/worker-bench/main.tsx). 워커는 [examples/showcases/memory-stress-and-worker-bench/worker.ts](../../examples/showcases/memory-stress-and-worker-bench/worker.ts)입니다.
- 실행: `npm run examples:react`를 실행하고 `http://localhost:5174/worker-bench/`를 엽니다. **Worker** 배지가 `open`이 되면 **Render in Worker**를, 그다음 **50× worker bench**를 누르고 중간에 **Stop**을 눌러 보세요. 벤치가 도는 동안 막대 그래프와 **Main thread** 줄이 갱신됩니다.
- 렌더링된 PDF: 이 문서에는 등록된 예제가 없어 `npm run examples:render`는 아무것도 쓰지 않습니다. 미리보기 iframe이 워커의 PDF를 보여 줍니다.
- [React 플레이그라운드](./40-react-behavon-playground.md)와 같은 이유로 브라우저 전용입니다.

## 관련 문서

- [React 플레이그라운드](./40-react-behavon-playground.md): 워커 없는 같은 세 계층과 React 쪽 전체.
- [Web Worker](./36-web-worker.md): 워커 안에서 되는 것과 안 되는 것, `webFonts: 'from-page'`가 프리셋으로 바뀌는 이유.
- [렌더링 API](./35-rendering-api.md): 워커의 `renderPdf`가 돌려주는 것.
- [예제 카탈로그](./examples-catalog.md): 벤치가 기본으로 렌더링하는 스트레스 문서 Showcase C.
