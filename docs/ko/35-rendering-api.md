# Rendering API (렌더링 API)

> `Document` 트리를 결과로 바꾸는 함수는 다섯 개입니다: `downloadPdf`, `renderPdf`, `renderPdfToBlob`, `renderPdfToBytes`, `measurePdf`. 같은 트리와 같은 설정을 받고, 돌려주는 것만 다릅니다.

**이 문서에서 배우는 것**

- 브라우저·Web Worker·Node·테스트에서 각각 어느 함수를 부르는지
- 각 함수가 무엇을 돌려주고 어느 함수에 진단이 포함되는지
- 공통 렌더링 설정과 공통 결과 객체의 모양

## 무엇인가요

이 매뉴얼의 모든 페이지는 예제를 렌더링 호출로 끝냅니다. PDF를 쓰는 자리가 다르기 때문에 함수가 다섯 개입니다. 브라우저에서는 보통 다운로드나 미리보기가 필요합니다. Web Worker나 Node에서는 보내거나 디스크에 쓸 바이트가 필요합니다. 테스트에서는 파일을 만들지 않고 레이아웃이 맞는지만 알고 싶습니다.

다섯 함수 모두 첫 인자로 트리를, 마지막 인자로 선택적인 설정(이 매뉴얼의 다른 페이지에서 설명)을 받습니다. 모두 `async`입니다. PDF를 만드는 네 함수는 같은 일을 하고 같은 바이트를 돌려주며 포장만 다릅니다. `measurePdf`는 레이아웃 뒤에 멈추므로 훨씬 빠릅니다.

## 가장 작은 예제

```tsx
import { Document, Page, Text, renderPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Rendering API">
    <Page p={48}>
      <Text size={20} bold>안녕하세요</Text>
    </Page>
  </Document>
);

const { blob, pageCount, diagnostics } = await renderPdf(<Report />);
document.querySelector('iframe')!.src = URL.createObjectURL(blob);
console.log(pageCount, diagnostics.length);   // 1 0
```

PDF가 페이지의 `iframe`에 나타나고, 콘솔에 페이지 수와 넘침 진단 수가 찍힙니다.

## 하나씩 살펴보기

1. **브라우저에서 다운로드: `downloadPdf(tree, fileName, config?)`.** 렌더링하고 `fileName`으로 다운로드를 시작한 뒤 `{ pageCount, totalPages, diagnostics, hasOverflow }`로 완료됩니다. `document`와 `URL`이 필요하므로 브라우저 밖에서는 오류를 던집니다.

   ```tsx
   await downloadPdf(<Report />, 'report.pdf');
   ```

2. **미리보기와 검사: `renderPdf(tree, config?)`.** 같은 결과 객체에 `application/pdf` 타입의 `Blob`인 `blob`을 더해 돌려줍니다. PDF를 보여 주면서 진단도 한 번에 읽고 싶을 때 씁니다.

3. **Blob만: `renderPdfToBlob(tree, config?)`.** `Blob`만 돌려줍니다. 숫자가 필요 없는 업로드나 `URL.createObjectURL`에 편합니다.

4. **바이트만: `renderPdfToBytes(tree, config?)`.** `Uint8Array`를 돌려줍니다. `fs.writeFileSync`로 쓰는 Node와, `postMessage(bytes, [bytes.buffer])`로 돌려보내는 Web Worker를 위한 함수입니다. [Node(SSR)](./37-node-ssr.md)와 [Web Worker](./36-web-worker.md)를 보세요.

   ```ts
   const bytes = await renderPdfToBytes(tree, { webFonts: 'preset-ko' });
   writeFileSync('report.pdf', bytes);
   ```

5. **PDF 없이 확인: `measurePdf(tree, config?)`.** 필터·폰트·레이아웃은 실행하지만 아무것도 그리지 않습니다. `{ pageCount, totalPages, diagnostics, hasOverflow }`를 돌려줍니다. 테스트와 CI에서 쓰세요. 첫 호출 뒤에는 폰트가 로드된 채 남아 밀리초 안에 끝납니다.

   ```tsx
   const m = await measurePdf(<Report rows={rows} />, { onOverflow: () => {} });
   expect(m.hasOverflow).toBe(false);
   ```

6. **결과를 읽습니다.** `pageCount`는 `pages` 필터 뒤의 출력 페이지 수입니다. `totalPages`는 그 필터 전에 레이아웃이 만든 페이지 수입니다. `diagnostics`는 넘침과 경고 목록([넘침 진단](./31-overflow-diagnostics.md) 참고)이고 `hasOverflow`는 그 안에 `severity`가 `'error'`인 넘침이 있으면 `true`입니다. 경고(`HEADING_SEPARATED`)만 있으면 `false`입니다. `renderPdf`는 `blob`을 더합니다.

7. **설정 하나를 어디서나 씁니다.** 설정 객체는 다섯 함수 모두 같은 `RenderPdfConfig`입니다: `paper`, `webFonts`, `theme`, 필터, 플래그, `onOverflow`, `security` 등. 한 번 만들어 테스트의 `measurePdf`와 운영의 `renderPdfToBytes`에 그대로 넘기세요.

## 옵션

다섯 함수:

| 함수 | 돌려주는 값 | PDF 생성 | 어디서 쓰나 |
| --- | --- | --- | --- |
| `downloadPdf(tree, fileName, config?)` | `Promise<MeasurePdfResult>` | 예, 그리고 다운로드 | 브라우저의 "PDF 저장" 버튼. |
| `renderPdf(tree, config?)` | `Promise<RenderPdfResult>` | 예 | 진단과 함께 보는 브라우저 미리보기. |
| `renderPdfToBlob(tree, config?)` | `Promise<Blob>` | 예 | `Blob`만 필요할 때. |
| `renderPdfToBytes(tree, config?)` | `Promise<Uint8Array>` | 예 | Node와 Web Worker. |
| `measurePdf(tree, config?)` | `Promise<MeasurePdfResult>` | 아니오 | 테스트와 CI. |

결과 객체의 필드:

| 필드 | 타입 | 있는 곳 | 담는 것 |
| --- | --- | --- | --- |
| `pageCount` | `number` | `MeasurePdfResult`, `RenderPdfResult` | `pages` 필터 뒤의 출력 페이지 수. |
| `totalPages` | `number` | `MeasurePdfResult`, `RenderPdfResult` | `pages` 필터 전에 레이아웃이 만든 페이지 수. |
| `diagnostics` | `LayoutDiagnostic[]` | `MeasurePdfResult`, `RenderPdfResult` | 넘침(`error`)과 경고(`warning`) 진단. 모두 들어맞고 경고도 없으면 비어 있습니다. |
| `hasOverflow` | `boolean` | `MeasurePdfResult`, `RenderPdfResult` | `diagnostics.some((d) => d.severity === 'error')`. 경고는 세지 않습니다. |
| `blob` | `Blob` | `RenderPdfResult` | `application/pdf` 형태의 PDF. |

`config` 인자는 `RenderPdfConfig`이며, 그 옵션은 관련 문서에 나열된 페이지에서 설명합니다.

## 자주 하는 실수

- **`downloadPdf needs a browser; use renderPdfToBytes elsewhere`.** Node나 Worker에서 `downloadPdf`를 불렀습니다. 거기서는 `renderPdfToBytes`를 쓰고 바이트를 보내거나 저장하세요.
- **`renderPdfToBytes`가 넘침을 알려 주지 않습니다.** 바이트만 돌려줍니다. 설정에 `onOverflow`를 넘기거나, 같은 설정으로 `measurePdf`를 먼저 부르세요.
- **`pageCount`가 머리글에 보이는 페이지보다 작습니다.** 설정에 `pages` 필터가 있습니다. `totalPages`가 필터 전의 수이고 머리글이 보여 주는 수입니다.
- **첫 `measurePdf` 호출이 느립니다.** 폰트를 한 번 내려받아 파싱합니다. 이후 호출은 그것을 재사용합니다. 다운로드를 피하려면 `webFonts`에 폰트 바이트를 넘기세요. [폰트 매니페스트](./26-font-manifest.md)를 보세요.
- **`measurePdf`에서는 플래그도 이미지도 보이지 않습니다.** 아무것도 그리지 않으므로 `flags`, 이미지 바이트, SVG 래스터화를 쓰지 않습니다. 보려면 렌더링하세요.

## 직접 해보기

- 예제 파일: [examples/guide/35-rendering-api.tsx](../../examples/guide/35-rendering-api.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **35 · Rendering API**를 고릅니다. **Render**·**Measure only**·**Download** 버튼이 같은 트리에 `renderPdf`·`measurePdf`·`downloadPdf`를 호출합니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-35-rendering-api.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [넘침 진단](./31-overflow-diagnostics.md): `diagnostics` 배열과 `onOverflow`.
- [출력 옵션과 보안](./34-output-options-and-security.md): 파일 이름과 `security`·`imageCompression` 옵션.
- [Web Worker](./36-web-worker.md): 모듈 Worker 안의 `renderPdfToBytes`.
- [Node(SSR)](./37-node-ssr.md): 서버에서의 `renderPdfToBytes`.
- [시작하기](./01-getting-started.md): 첫 `downloadPdf` 호출.
