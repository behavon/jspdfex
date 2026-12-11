# Getting started (시작하기)

> behavon-jspdfex를 설치하고 JSX를 켠 뒤, 첫 PDF 한 장을 렌더링합니다.

**이 문서에서 배우는 것**

- 패키지를 설치하고 `<Page>`·`<Text>`가 컴파일되도록 JSX를 설정하는 법
- 가장 작은 문서 트리를 쓰고 PDF 파일로 만드는 법
- 작업별로 이 매뉴얼의 어느 문서를 다음에 읽을지

## 무엇인가요

behavon-jspdfex는 PDF용 레이아웃 엔진입니다. 웹 페이지를 HTML로 적듯이 문서를 노드 트리로 적으면, behavon-jspdfex가 트리를 측정하고 배치해서 벡터 PDF를 씁니다. 노드는 페이지, 상자, 글 한 덩어리 같은 구성 단위 하나를 말합니다. 트리는 React에서 익숙한 태그 문법인 JSX로 쓰지만, React 자체는 관여하지 않고 브라우저 DOM도 없습니다. 트리의 모든 크기는 px(behavon-jspdfex의 가상 픽셀. [크기와 간격](./09-sizes-and-spacing.md)을 보세요) 단위이므로, 같은 트리가 A4에도 Letter에도 꽉 차게 들어갑니다.

패키지는 ESM 전용이고 jsPDF에 의존하므로 jsPDF를 함께 설치합니다.

## 가장 작은 예제

```tsx
/** @jsxImportSource behavon-jspdfex */
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Hello = () => (
  <Document title="Hello">
    <Page p={48}>
      <Text size={32} bold color="primary">안녕하세요, behavon-jspdfex</Text>
    </Page>
  </Document>
);

await downloadPdf(<Hello />, 'hello.pdf');
```

여백 48px인 A4 한 페이지의 왼쪽 위에 큰 파란 글자 한 줄이 있고, 브라우저가 `hello.pdf`로 저장합니다.

## 하나씩 살펴보기

1. **패키지와 jsPDF를 설치합니다.** jsPDF는 peer dependency이므로 둘을 함께 설치합니다.

   ```bash
   npm i behavon-jspdfex jspdf
   ```

2. **behavon-jspdfex의 JSX를 켭니다.** `<Page>`를 어느 라이브러리의 함수 호출로 바꿀지 TypeScript가 알아야 합니다. 프로젝트 전체에 한 번 `tsconfig.json`으로 정하거나,

   ```json
   { "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "behavon-jspdfex" } }
   ```

   PDF를 만드는 `.tsx` 파일마다 맨 위에 주석을 둡니다. 프로젝트의 나머지가 React를 쓸 때 편합니다.

   ```tsx
   /** @jsxImportSource behavon-jspdfex */
   ```

   Vite나 esbuild로 번들하면 거기에도 같은 설정을 둡니다: `esbuild: { jsx: 'automatic', jsxImportSource: 'behavon-jspdfex' }`.

3. **트리를 씁니다.** 뿌리는 항상 `Document`입니다. 그 자식은 페이지인데, `Page`는 고정된 한 장이고 `Flow`는 내용이 늘어나면 페이지를 더하는 영역입니다. 페이지 안에 상자와 글을 넣습니다. `Text`는 글 한 덩어리를 그리고, `size`는 px 단위, `bold`는 굵게, `color`는 16진수 색이나 `primary` 같은 색 토큰을 받습니다. `<div>` 같은 문자열 태그는 쓸 수 없고 모든 태그는 behavon-jspdfex 노드입니다.

4. **렌더링합니다.** 브라우저에서는 `downloadPdf(tree, 'file.pdf')`가 파일을 저장합니다. 그 외 환경에서는 `renderPdfToBytes(tree)`가 PDF를 `Uint8Array`로 돌려주고, 이를 디스크에 쓰거나 네트워크로 보냅니다. 둘 다 `async`입니다. 렌더링 함수의 비교는 [렌더링 API](./35-rendering-api.md)에 있습니다.

5. **필요하면 한글을 씁니다.** 트리에 라틴 문자 외의 글자가 있으면 behavon-jspdfex가 한글 웹 폰트를 대신 불러옵니다. 설정할 것이 없습니다. 무엇을 불러오고 어떻게 끄는지는 [한글 폰트 프리셋](./25-korean-font-preset.md)을 보세요.

6. **JSX가 싫으면 건너뜁니다.** 모든 노드는 보통 함수이기도 하므로, JSX 없는 가장 작은 예제는 한 줄입니다.

   ```ts
   const bytes = await renderPdfToBytes(Document({ title: 'Hello' }, Page({ p: 48 }, Text({ size: 32, bold: true }, '안녕하세요'))));
   ```

   함수 형태는 [JSX 없이 DSL로 쓰기](./39-dsl-without-jsx.md)에 설명합니다.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `jsx` (tsconfig) | `"react-jsx"` | – | TypeScript가 자동 런타임으로 JSX를 컴파일하게 합니다. 필수입니다. |
| `jsxImportSource` (tsconfig) | `"behavon-jspdfex"` | – | JSX 런타임을 React가 아니라 behavon-jspdfex에서 가져오게 합니다. 모든 파일에 프래그마가 없다면 필수입니다. |
| `/** @jsxImportSource behavon-jspdfex */` | 파일 주석 | – | `jsxImportSource`와 같되 그 파일 하나에만 적용됩니다. |
| `paper` (렌더링 설정) | `'a4' \| 'letter' \| [w, h]` | `'a4'` | 자기 용지를 정하지 않은 모든 페이지의 용지. [출력 옵션과 보안](./34-output-options-and-security.md)을 보세요. |
| `orientation` (렌더링 설정) | `'portrait' \| 'landscape'` | `'portrait'` | 자기 방향을 정하지 않은 모든 페이지의 방향. |

## 자주 하는 실수

- **`Cannot find module 'behavon-jspdfex/jsx-runtime'` 또는 `JSX element implicitly has type 'any'`가 납니다.** 2단계의 JSX 설정이 빠졌습니다. `tsconfig.json`에 `jsxImportSource`를 넣거나 파일에 프래그마를 넣으세요.
- **모든 태그가 React 엘리먼트가 되고 PDF가 비어 있습니다.** React 프로젝트인데 PDF 파일에 프래그마가 없습니다. 그 파일 첫 줄에 `/** @jsxImportSource behavon-jspdfex */`를 넣으세요.
- **`intrinsic element <div> is not supported`가 납니다.** HTML 태그를 썼습니다. `Col`, `Row`, `Text` 같은 behavon-jspdfex 노드만 쓸 수 있습니다.
- **`root node must be <Document>` 또는 `<Document> children must be <Page> or <Flow>`가 납니다.** 트리가 `Document`로 시작하지 않거나, 상자가 `Document` 바로 아래에 있습니다. 내용을 `Page`나 `Flow`로 감싸세요.
- **`downloadPdf needs a browser`가 납니다.** Node나 워커에서 `downloadPdf`를 불렀습니다. 거기서는 `renderPdfToBytes`를 쓰세요.
- **`require is not defined`가 나거나 CommonJS import가 실패합니다.** 패키지는 ESM 전용입니다. `import`와 `"type": "module"` 프로젝트 또는 번들러를 쓰세요.

## 직접 해보기

- 예제 파일: [examples/guide/01-getting-started.tsx](../../examples/guide/01-getting-started.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **01 · Getting started**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-01-getting-started.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Document와 Page](./02-document-and-page.md): 모든 PDF가 시작하는 두 노드.
- [Flow](./03-flow.md): 내용이 한 페이지보다 길 때.
- [Text](./13-text.md): 글의 크기·굵기·색·정렬.
- [렌더링 API](./35-rendering-api.md): `downloadPdf`·`renderPdf`·`renderPdfToBytes`·`measurePdf` 비교.
- [JSX 없이 DSL로 쓰기](./39-dsl-without-jsx.md): 같은 트리를 보통 함수 호출로 쓰는 법.
