# Behavon + React playground (React 플레이그라운드)

> 상태는 behavon Model에 두고, 그 상태가 바뀔 때마다 behavon-jspdfex가 PDF를 다시 렌더링하며, 이전 렌더는 취소되는 React 화면입니다.

**이 문서에서 배우는 것**

- 페이지를 세 계층으로 나누는 법: React는 그리고, behavon은 상태와 비동기 작업을 들고, behavon-jspdfex는 렌더링합니다.
- `concurrency: 'latest'`인 behavon Future가 "바뀔 때마다 렌더링"을 "가장 새 PDF만 보여 주기"로 바꾸는 방식
- 한 프로젝트에서 React JSX와 behavon-jspdfex JSX를 함께 쓰는 법

## 무엇인가요

behavon-jspdfex에는 상태가 없습니다. 노드 트리를 받아 PDF를 돌려줄 뿐입니다. 그러나 플레이그라운드는 상태로 가득합니다. 어느 예제인지, 어느 언어인지, 어느 용지·테마·플래그인지. React 컴포넌트가 그 상태를 들 수도 있지만, 그러면 렌더링 로직, 취소, blob URL의 수명이 모두 UI 트리 안으로 들어갑니다.

behavon은 React 스타일 Hook(`useState`, `useEffect`, `useMemo` 등)을 React 밖의 일반 함수, 즉 Model에서 실행하는 작은 라이브러리입니다. Model은 `createModel`로 한 번 만들어지고, 평가 사이에 상태를 유지하며, React가 `useSyncExternalStore`로 읽는 snapshot을 발행합니다. 여기서 중요한 Hook이 둘 더 있습니다. `useFuture`는 비동기 작업을 감싸 `idle / pending / fulfilled / rejected`를 추적하고, `useSignal`은 callback을 화면이 부를 수 있는 명령으로 만듭니다.

패턴은 다음과 같습니다.

| 계층 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| React | 선택 컨트롤과 미리보기를 그리고 Model의 명령을 부른다 | 상태 보유, behavon-jspdfex 호출 |
| behavon Model | 선택을 들고, 바뀔 때마다 렌더를 시작하고, `{ selection, render }`를 발행한다 | DOM 접근 |
| behavon-jspdfex | `build(variant, lang)` → `renderPdf(tree, config)` | React나 behavon의 존재를 아는 것 |

React도 behavon도 behavon-jspdfex의 의존성이 아닙니다. 예제는 `examples/react-behavon/`에 있고, 두 라이브러리는 이 저장소의 개발 의존성일 뿐입니다.

## 가장 작은 예제

파일 셋입니다. PDF 파일은 behavon-jspdfex JSX, 화면은 React JSX, Model은 일반 TypeScript입니다.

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
  const [title, setTitleState] = Behavon.useState('지연 시간 리포트');

  const render = Behavon.useFuture(async (t: string, { signal }) => {
    const { blob } = await renderPdf(buildReport(t), { webFonts: 'preset-ko' });
    if (signal.aborted) throw new Error('superseded'); // 취소된 실행은 URL을 만들지 않음
    return URL.createObjectURL(blob);
  }, { concurrency: 'latest' });
  Behavon.useEffect(() => { render.start(title).catch(() => {}); }, [title, render]);

  const snap = render.snapshot();
  // 다음 결과가 들어오면 이전 URL 해제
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
      {view.pending && <span>렌더링 중…</span>}
      {view.url && <iframe title="preview" src={view.url} />}
    </>
  );
}
```

입력란에 글자를 치면 Model의 `title`이 바뀌고, Effect가 새 렌더를 시작하고, iframe이 가장 새 PDF를 보여 줍니다. behavon-jspdfex가 렌더링하는 속도보다 빨리 치면 이전 실행은 취소되고 그 PDF는 화면에 나오지 않습니다.

## 하나씩 살펴보기

1. **PDF는 behavon-jspdfex 프래그마가 붙은 별도 파일에 둡니다.** 파일 하나는 JSX 런타임 하나로 컴파일됩니다. 첫 줄의 `/** @jsxImportSource behavon-jspdfex */`는 `<Page>`를 behavon-jspdfex 노드로, `/** @jsxImportSource react */`는 `<input>`을 React 요소로 만듭니다. `tsconfig.json`에 `jsxImportSource: 'behavon-jspdfex'`가 있으면([시작하기](./01-getting-started.md)) React 파일에만 프래그마가 필요하고, 예제는 그렇게 되어 있습니다.

2. **상태는 Model에 둡니다.** Model은 `Behavon.useState`를 부르고 값을 반환하는 함수입니다. `Behavon.createModel(Report, undefined)`로 한 번 만들어지고, 상태가 바뀌면 다음 microtask에 다시 평가됩니다. 예제 Model은 `Selection` 객체 하나를 듭니다. 예제 id, 언어, 용지, 단위, 방향, 테마, 플래그, 페이지 필터입니다.

3. **`concurrency: 'latest'`인 Future에서 렌더링합니다.** `Behavon.useFuture(factory, { concurrency: 'latest' })`는 `start(input)`, `abort()`, `snapshot()`을 가진 객체를 돌려줍니다. 실행이 진행 중일 때 다시 `start`하면 그 실행은 취소됩니다. `signal`이 켜지고 결과는 버려집니다. factory는 `await`마다 `signal.aborted`를 확인해서, 취소된 실행이 아무도 해제하지 않을 blob URL을 만들지 않게 합니다.

4. **렌더는 본문이 아니라 Effect에서 시작합니다.** Model 본문은 순수해야 합니다(behavon lint 규칙 `evaluation-purity`). `Behavon.useEffect(() => { render.start(selection).catch(() => {}); }, [selection, render])`는 `selection`이 바뀐 평가 뒤에 실행됩니다. 대체된 실행의 Promise는 `FutureCancellationError`로 reject되므로 잡아서 무시하고, 화면은 결과를 `render.snapshot()`에서 읽습니다.

5. **React용 view를 발행합니다.** `Behavon.useSnapshot(viewId)`가 `publish` 함수를 주고, Model은 Effect에서 `{ selection, render }`를 발행합니다. React 쪽에서는 `Behavon.subscribe(instance.view)`와 `Behavon.getSnapshot(instance.view)`가 바로 `useSyncExternalStore`가 원하는 두 함수입니다. 첫 발행 전까지 snapshot은 `undefined`이므로 컴포넌트는 그 한 프레임 동안 자리표시자를 그립니다.

6. **명령은 Signal로 엽니다.** `Behavon.useSignal(port, 'select', callback)`과 `Behavon.useExport(port, 'select')`를 쓰면 React에서 `instance.select(patch)`를 부를 수 있습니다. callback은 같은 Model의 `Behavon.useCallback`으로 만든 것이어야 합니다. 예제는 `select`, `toggleFlag`, `download`를 엽니다.

7. **결과를 그 선택과 짝지웁니다.** Future는 Effect에서 시작되므로, 선택이 바뀐 뒤 한 번의 평가 동안 snapshot은 아직 이전 PDF를 들고 있습니다. 예제는 PDF가 렌더링된 `Selection`을 결과 안에 저장하고, 그것이 현재 선택과 다르면 `pending`으로 보고합니다. 그래서 React는 그 설정으로 렌더링되지 않은 PDF를 설정 옆에 보여 주지 않습니다.

8. **blob URL을 해제하고 instance를 종료합니다.** 현재 URL을 의존성으로 가진 Effect가 `URL.revokeObjectURL`을 부르는 정리 함수를 반환하므로, 다음 결과가 들어오면 이전 URL이 해제됩니다. instance를 만든 코드가 끝냅니다. `pagehide`에서 예제는 React root를 먼저 unmount하고 그다음 `instance.dispose()`를 부릅니다.

## 옵션

예제가 세 라이브러리에서 쓰는 조각입니다.

| 조각 | 라이브러리 | 예제에서의 역할 |
| --- | --- | --- |
| `createPort`, `SnapshotType`, `SignalType` | behavon | Model이 바깥에 여는 것을 선언합니다. `view` snapshot 하나와 Signal 셋. 모듈 최상위에서 부릅니다. |
| `useState` | behavon | `Selection`을 듭니다. |
| `useFuture(factory, { concurrency: 'latest' })` | behavon | `build` + `renderPdf`를 실행합니다. 새 start가 이전 실행을 취소합니다. |
| `useEffect` | behavon | 렌더 시작, view 발행, 이전 blob URL 해제. |
| `useSnapshot`, `subscribe`, `getSnapshot` | behavon | Model이 발행하고, React가 `useSyncExternalStore`로 읽습니다. |
| `useSignal`, `useExport`, `useCallback` | behavon | `select(patch)`, `toggleFlag(flag)`, `download()`. |
| `createModel`, `dispose()` | behavon | 페이지당 instance 하나. React root를 unmount한 뒤 종료합니다. |
| `useSyncExternalStore` | React | 컴포넌트를 Model의 snapshot에 구독시킵니다. |
| `build(variant, lang)` | behavon-jspdfex 예제 | 예제 레지스트리의 트리 생성 함수. [예제 카탈로그](./examples-catalog.md)를 보세요. |
| `renderPdf(tree, config)` | behavon-jspdfex | `blob`, `pageCount`, `diagnostics`를 돌려줍니다. [렌더링 API](./35-rendering-api.md)를 보세요. |
| `downloadPdf(tree, name, config)` | behavon-jspdfex | **Download** 버튼. 메인 스레드 전용입니다. |
| `theme`, `flags`, `pages`, `paper` | behavon-jspdfex 설정 | 선택 컨트롤이 대응하는 설정. [테마와 색](./30-theme-and-colors.md), [디버그 플래그](./32-debug-flags.md), [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **`<Page>`를 알 수 없는 요소라고 하거나 PDF가 빕니다.** PDF 파일이 React 런타임으로 컴파일됐습니다. 그 파일 첫 줄에 `/** @jsxImportSource behavon-jspdfex */`를 두거나, 프로젝트 기본이 behavon-jspdfex라면 React 파일에 `/** @jsxImportSource react */`를 둡니다.
- **`Behavon.useFuture`를 반복문이나 `if` 안에서 부릅니다.** Hook 규칙은 컴포넌트와 똑같이 Model에도 적용됩니다. 모든 Hook을 평가마다 한 번, 같은 순서로 부릅니다.
- **렌더를 Model 본문에서 시작합니다.** `render.start(...)`는 `useEffect`나 Signal callback 안에 둡니다. 본문은 `render.snapshot()`만 읽습니다.
- **빠르게 바꾼 뒤 처리되지 않은 Promise rejection이 납니다.** `start()`가 돌려준 Promise는 실행이 대체되면 `FutureCancellationError`로 reject됩니다. `.catch(() => {})`를 붙이고 결과는 snapshot에서 읽습니다.
- **instance를 React Effect 안에서 종료합니다.** React Strict Mode는 개발 모드에서 Effect를 두 번 실행하므로 두 번째 `dispose()`가 오류를 내고 instance는 되살아나지 않습니다. 만든 곳에서, `root.unmount()` 뒤에 종료합니다.
- **미리보기가 이전 설정의 PDF를 보여 줍니다.** 바뀐 뒤 한 번의 평가 동안 snapshot은 이전 결과를 들고 있습니다. 예제처럼 결과에 선택을 저장하고 다르면 `pending`으로 보고합니다.
- **렌더링마다 메모리가 늘어납니다.** `URL.createObjectURL`마다 `URL.revokeObjectURL`이 짝으로 있어야 합니다. Effect 정리 함수에서 이전 URL을 해제합니다.

## 직접 해보기

- 예제 파일: [examples/react-behavon/playground/model.ts](../../examples/react-behavon/playground/model.ts)(behavon Model), [App.tsx](../../examples/react-behavon/playground/App.tsx)(React), [main.tsx](../../examples/react-behavon/playground/main.tsx)(instance를 만들고 종료).
- 실행: `npm run examples:react`를 실행하고 `http://localhost:5174/playground/`를 엽니다. 예제·언어·테마를 빠르게 여러 번 바꿔 보세요. **State** 배지가 `pending`이 되고 마지막 선택만 PDF가 됩니다. `npm run examples:react:build`는 페이지를 번들합니다.
- 렌더링된 PDF: 이 문서에는 등록된 예제가 없으므로 `npm run examples:render`는 이 문서에 대해 아무것도 쓰지 않습니다. 페이지의 **Download**를 쓰세요.
- 이 예제는 브라우저에서만 돕니다. React에는 DOM이 필요하고, behavon이 지원하는 Node 범위는 behavon-jspdfex보다 좁습니다.

## 관련 문서

- [Worker 렌더와 50회 벤치](./41-react-behavon-worker-bench.md): 같은 세 계층에 behavon Resource가 소유하는 Web Worker를 더한 것.
- [렌더링 API](./35-rendering-api.md): `renderPdf`와 `downloadPdf`가 돌려주는 것.
- [시작하기](./01-getting-started.md): 프래그마가 덮어쓰는 `jsxImportSource` 설정.
- [출력 필터](./33-output-filters.md), [디버그 플래그](./32-debug-flags.md), [테마와 색](./30-theme-and-colors.md): 컨트롤이 설정하는 config 항목.
