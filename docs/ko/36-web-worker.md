# Web Worker (웹 워커)

> 모듈 Web Worker에서 PDF를 렌더링해 긴 문서가 페이지를 멈추지 않게 하고, 바이트를 메인 스레드로 보냅니다.

**이 문서에서 배우는 것**

- 워커 안에서 문서를 만들고 `renderPdfToBytes`로 렌더링하는 법
- 결과를 복사 없이 페이지로 넘기고, 거기서 보여 주거나 내려받는 법
- 워커에서 동작하지 않는 옵션과 그 대신 쓸 것

## 무엇인가요

Web Worker(웹 워커)는 브라우저가 별도 스레드에서 실행하는 스크립트입니다. 워커가 바쁜 동안에도 페이지가 있는 메인 스레드의 코드는 클릭과 스크롤에 계속 응답합니다. PDF 렌더링은 레이아웃, 글자 폭 측정, 폰트 삽입 같은 순수 계산입니다. 페이지가 많거나 표가 큰 리포트는 수백 밀리초가 걸리고, 메인 스레드에서는 그 시간이 멈춘 페이지로 보입니다.

behavon-jspdfex는 렌더링에 DOM이 필요 없으므로 렌더링 전체를 워커로 옮길 수 있습니다. 패턴은 세 부분입니다. 페이지는 순수 데이터를 보내고, 워커는 노드 트리를 만들어 `renderPdfToBytes`를 호출하고, 워커는 결과 `Uint8Array`를 다시 보냅니다. 페이지에 의존해 바꿔야 하는 것은 `downloadPdf` 호출과 `webFonts: 'from-page'` 둘뿐입니다(래스터 SVG에는 페이지 브리지도 필요합니다. 아래를 보세요).

워커는 "모듈 워커"(`type: 'module'`)이므로 다른 파일처럼 `behavon-jspdfex`에서 `import`할 수 있습니다.

## 가장 작은 예제

```ts
// worker.ts — 워커에서 실행
import { Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';

self.onmessage = async (e: MessageEvent<{ title: string }>) => {
  const tree = Document({ title: e.data.title }, Page({ p: 48 }, Text({ size: 24, bold: true }, e.data.title)));
  const bytes = await renderPdfToBytes(tree, { webFonts: 'preset-ko' });
  self.postMessage(bytes, { transfer: [bytes.buffer] });
};
```

```ts
// main.ts — 페이지에서 실행
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
worker.onmessage = (e: MessageEvent<Uint8Array>) => {
  const url = URL.createObjectURL(new Blob([e.data as BlobPart], { type: 'application/pdf' }));
  (document.getElementById('preview') as HTMLIFrameElement).src = url;
};
worker.postMessage({ title: '지연 시간 리포트' });
```

A4 한 페이지에 제목이 크고 굵게 찍히고, 페이지의 `<iframe>`에 표시됩니다. 워커가 렌더링하는 동안 페이지는 멈추지 않습니다. 워커 파일은 `.ts` 파일이므로 노드를 함수 형태(`Page({ p: 48 }, ...)`)로 씁니다. `.tsx` 파일이면 같은 트리를 JSX로 씁니다([JSX 없이 쓰기](./39-dsl-without-jsx.md) 참고).

## 하나씩 살펴보기

1. **모듈 워커를 만듭니다.** `new Worker(url, { type: 'module' })`이면 워커 파일에서 `import`를 쓸 수 있습니다. Vite에서는 `new URL('./worker.ts', import.meta.url)`이 파일을 찾아 번들합니다. 워커는 한 번 만들어 재사용합니다. 워커를 새로 시작하는 비용이 렌더링 한 번보다 큽니다.

2. **노드가 아니라 데이터를 보냅니다.** `postMessage`는 인자를 구조화 복제(structured clone)로 복사하는데, 함수는 복사할 수 없습니다. `header` 함수, 표의 `cell` 렌더러, `Custom`의 `paint`가 있는 트리는 보내다가 실패합니다. 원본 데이터(행, 제목, 옵션)를 보내고 트리는 워커 안에서 만듭니다.

   ```ts
   worker.postMessage({ id: 1, title: '지연 시간 리포트', rows });
   ```

3. **`renderPdfToBytes`로 렌더링합니다.** `Uint8Array`를 돌려주며 `document`, `window`, Blob URL이 필요 없습니다. 페이지 수나 레이아웃 진단도 필요하면 `renderPdf`를 쓰고 `blob.arrayBuffer()`를 읽습니다. [렌더링 API](./35-rendering-api.md)를 보세요.

4. **바이트를 이전(transfer)합니다.** `postMessage`의 두 번째 인자는 복사하지 않고 넘겨줄 버퍼 목록입니다. `postMessage(result, [bytes.buffer])` 뒤에는 워커 쪽 복사본이 비므로, 그 뒤에 `bytes`를 읽지 마세요.

   ```ts
   self.postMessage({ id, ok: true, bytes }, [bytes.buffer]);
   ```

5. **메인 스레드에서 보여 주거나 내려받습니다.** `downloadPdf`는 페이지가 필요해 워커에서는 실행되지 않습니다. 페이지에서 바이트를 `Blob`으로 감싸고 `URL.createObjectURL`로 URL을 만들어 `<iframe>`의 `src`나 `<a download>`의 `href`에 넣습니다. 다음 URL을 만들기 전에 이전 URL은 `URL.revokeObjectURL`로 해제합니다.

6. **워커가 닿을 수 있는 폰트 출처를 고릅니다.** `webFonts: 'from-page'`는 페이지의 `@font-face` 규칙을 읽으므로 워커에서는 오류를 냅니다. `'preset-ko'`(내려받아 워커의 CacheStorage에 캐시)나 URL·바이트 매니페스트([폰트 매니페스트](./26-font-manifest.md))를 씁니다. 폰트 바이트는 데이터이므로 워커로 보낼 수 있습니다.

7. **요청마다 id를 붙입니다.** 워커는 순서대로 답하지만, 페이지는 첫 답이 오기 전에 요청을 두 번 보낼 수 있습니다. 요청에 `id`를 넣고 응답에 그대로 돌려보내 페이지에서 맞춥니다.

## 옵션

| 옵션 | 위치 | 워커에서 동작 | 설명 |
| --- | --- | --- | --- |
| `renderPdfToBytes`, `renderPdf`, `renderPdfToBlob`, `measurePdf` | 워커에서 호출 | 예 | 순수 계산. 돌려보내기엔 `renderPdfToBytes`가 가장 간단합니다. |
| `downloadPdf` | 메인 스레드 전용 | 아니오 | `document`가 필요합니다. 바이트를 보내고 페이지에서 내려받습니다. |
| `webFonts: 'preset-ko'` 또는 생략 | 렌더링 설정 | 예 | `fetch`로 내려받고 워커의 `caches`에 캐시합니다. |
| `webFonts: { families }` | 렌더링 설정 | 예 | URL 또는 `Uint8Array` 바이트. 바이트는 페이지에서 보낼 수 있습니다. |
| `webFonts: 'from-page'` | 렌더링 설정 | 아니오 | 페이지의 스타일시트가 필요해 오류를 냅니다. 예제는 `'preset-ko'`로 바꿉니다. |
| `import 'behavon-jspdfex/woff2'` | 워커 | 디코더 필요 | 브라우저에는 Brotli가 없으므로 워커에서 `installWoff2({ decodeBrotli })`를 호출합니다. [woff2 애드온](./27-woff2-addon.md)을 보세요. |
| `<Svg>` 래스터 폴백 | 렌더링 | 단독으로는 아니오 | 워커에 `OffscreenCanvas`는 있지만 SVG를 디코드할 수 없습니다. Chromium의 `createImageBitmap`은 SVG Blob을 거부하고 `Image`는 없습니다. 페이지에 그려 달라고 보내고 PNG를 돌려받는 `svgAdapter`를 넘기세요. 쇼케이스 워커가 그렇게 합니다([svg-raster-bridge.ts](../../examples/showcases/memory-stress-and-worker-bench/svg-raster-bridge.ts)). |
| `postMessage(msg, [bytes.buffer])` | 워커 | 예 | 버퍼를 복사 없이 이전합니다. |
| `type: 'module'` | `new Worker` | 필수 | 워커에서 `import`를 쓰게 합니다. Vite에서는 `worker: { format: 'es' }`도 설정합니다. |

## 자주 하는 실수

- **워커로 보낼 때 `DataCloneError`가 납니다.** 메시지에 함수 속성(`header`, `cell`, `paint`)이 있는 노드 트리가 들어 있습니다. 데이터를 보내고 워커에서 트리를 만들거나, JSON 템플릿([JSON 템플릿](./38-json-templates.md))을 보냅니다.
- **`webFonts 'from-page' needs a DOM`이 납니다.** 워커 안에서 렌더링 설정이 페이지의 폰트를 요구했습니다. `'preset-ko'`나 폰트 매니페스트를 씁니다.
- **`downloadPdf needs a browser`가 납니다.** 워커에서 호출했습니다. 바이트를 보내고 페이지에서 `<a download>`로 내려받습니다.
- **페이지에 도착한 바이트가 비어 있습니다.** 워커가 `bytes.buffer`를 이전한 뒤 `bytes`를 읽거나 재사용했습니다. 이전은 마지막에 하고, 그 뒤에는 배열을 건드리지 마세요.
- **Vite 빌드가 실패하거나 워커가 시작되지 않습니다.** 워커가 기본 IIFE 포맷으로 번들돼 폰트 애드온의 코드 분할을 못 합니다. `vite.config.ts`에 `worker: { format: 'es' }`를 설정합니다.
- **빠르게 두 번 누르면 다른 PDF가 보입니다.** 응답을 도착 순서로 맞췄습니다. 요청마다 `id`를 주고 페이지에서 확인합니다.
- **`SVG rasterization needs createImageBitmap or Image support`가 납니다.** 래스터 `<Svg>`(`mode="raster"`, 또는 auto 모드에서 `filter`·`image`·`pattern`·`mask`가 든 SVG)를 워커 안에서 렌더했는데, 워커는 SVG를 디코드할 수 없습니다. 위 표의 행처럼 페이지에서 그리는 `svgAdapter`를 넘기세요.

## 직접 해보기

- 예제 파일: [examples/guide/36-web-worker/worker.ts](../../examples/guide/36-web-worker/worker.ts)(워커)와 [examples/guide/36-web-worker/main.ts](../../examples/guide/36-web-worker/main.ts)(페이지). Vite처럼 모듈 워커를 번들할 수 있는 도구로 묶습니다. 메인 파일은 `#render` 버튼, `#status` span, `#preview` iframe이 있다고 가정합니다.
- 플레이그라운드: `npm run playground`를 실행하고 아무 예제를 고른 뒤 **Render in Worker**를 누릅니다. 같은 패턴으로 예제를 워커에서 렌더링하고, 그동안 메인 스레드의 프레임 속도를 보여 줍니다.
- 렌더링된 PDF: 이 문서는 등록 예제가 없어 `npm run examples:render`가 아무것도 쓰지 않습니다. 위 플레이그라운드 버튼으로 결과를 봅니다.

## 관련 문서

- [렌더링 API](./35-rendering-api.md): `renderPdfToBytes`가 `renderPdf`·`downloadPdf`와 어떻게 다른지.
- [Node (SSR)](./37-node-ssr.md): 서버에서 적용되는 같은 DOM 없는 규칙.
- [JSON 템플릿](./38-json-templates.md): 문서 전체를 데이터로 워커에 보내는 방법.
- [폰트 매니페스트](./26-font-manifest.md): 페이지 없이 동작하는 폰트 URL·바이트.
- [woff2 애드온](./27-woff2-addon.md): 브라우저에서 Brotli 디코더를 넣는 법.
