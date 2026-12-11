# Node (SSR) (Node에서 렌더링)

> 브라우저도 DOM도 없이 Node의 서버나 스크립트에서 PDF를 렌더링하고, 바이트를 파일로 씁니다.

**이 문서에서 배우는 것**

- Node에서 `renderPdfToBytes`로 렌더링하고 결과를 저장하는 법
- 웹 페이지 없이 폰트를 넣는 법: 한글 프리셋 또는 디스크에서 읽은 `.ttf` 바이트
- Node에서 안 되는 것(래스터 SVG, `downloadPdf`, `'from-page'`)과 그 대신 쓸 것

## 무엇인가요

여기서 SSR은 사용자의 브라우저가 아니라 서버 쪽 Node 프로세스에서 PDF를 렌더링하는 것을 뜻합니다. 밤새 수백 장의 청구서를 쓰는 배치 작업, PDF를 돌려주는 API 라우트, 리포트가 여전히 한 페이지에 들어가는지 확인하는 테스트가 전형적인 용도입니다.

behavon-jspdfex는 순수 계산으로 렌더링하며 `document`나 `window`를 건드리지 않으므로, 브라우저에서 동작하는 트리는 Node 18 이상에서도 그대로 동작합니다. 다른 점은 세 가지입니다. 폰트는 페이지의 스타일시트에서 가져올 수 없으므로 설정에 직접 적습니다. SVG를 래스터 이미지로 바꾸려면 캔버스가 필요한데 Node에는 없으므로 SVG는 벡터로 남겨야 합니다. 그리고 다운로드가 없으므로 바이트를 `node:fs`로 씁니다.

## 가장 작은 예제

```ts
import { writeFileSync } from 'node:fs';
import { Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';

const tree = Document(
  { title: 'Node report' },
  Page({ p: 48, gap: 12 }, Text({ size: 24, bold: true }, 'Node에서 렌더링'), Text({ size: 12 }, '한국어도 그대로 나옵니다.')),
);

const bytes = await renderPdfToBytes(tree, { webFonts: 'preset-ko' });
writeFileSync('out.pdf', bytes);
```

A4 한 페이지에 굵은 제목과 본문 한 줄이 있고 한글 프리셋 폰트가 삽입된 `out.pdf`가 생깁니다. 이 스니펫은 `.ts` 파일이므로 노드를 함수 형태(`Page({ p: 48 }, ...)`)로 씁니다. `.tsx` 파일이면 같은 트리를 JSX로 씁니다([JSX 없이 쓰기](./39-dsl-without-jsx.md) 참고).

## 하나씩 살펴보기

1. **바이트로 렌더링해 파일로 씁니다.** `renderPdfToBytes(tree, config)`는 `Uint8Array`를 돌려줍니다. `node:fs`의 `writeFileSync`로 저장합니다. Node에는 `downloadPdf`가 없습니다. 브라우저가 필요한 함수입니다.

2. **폰트 출처를 고릅니다.** `webFonts: 'preset-ko'`면 첫 렌더링에서 Node 내장 `fetch`로 Pretendard 프리셋을 내려받아 메모리에 둡니다. `webFonts`를 생략하면 글에 라틴 문자 외 문자가 있을 때만 프리셋을 씁니다. 인터넷이 없는 서버라면 `.ttf` 파일을 읽어 바이트를 넘깁니다.

   ```ts
   import { readFileSync } from 'node:fs';
   const ttf = (p: string) => new Uint8Array(readFileSync(p));
   const config = { webFonts: { families: { Pretendard: { normal: ttf('Pretendard-Regular.ttf'), bold: ttf('Pretendard-Bold.ttf') } } } };
   ```

   `{ normal, bold }` 객체 대신 `Uint8Array` 하나를 주면 보통 굵기로 등록되고, 굵은 글자는 같은 파일로 대체됩니다. [폰트 매니페스트](./26-font-manifest.md)를 보세요.

3. **import 한 줄로 `.woff2` 파일을 켭니다.** `import 'behavon-jspdfex/woff2'`가 디코더를 등록합니다. Node에서는 내장 `node:zlib`의 Brotli를 쓰므로 옵션이 필요 없습니다. `.ttf`만 쓸 때도 해롭지 않아 예제는 이 줄을 그대로 둡니다.

4. **SVG는 벡터로 둡니다.** `mode="vector"`(또는 필터·내장 이미지가 없는 SVG의 기본값 `auto`)인 `<Svg>`는 PDF 경로가 되어 Node에서 동작합니다. 래스터가 필요한 SVG는 Node에 캔버스가 없어 오류를 냅니다. 피할 수 없다면 아주 작은 PNG를 돌려주는 대체 `svgAdapter`를 넘깁니다.

   ```ts
   import type { SvgAdapter } from 'behavon-jspdfex';
   const PNG_1x1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
   const noRaster: SvgAdapter = { async rasterize() { return PNG_1x1; }, reset() {} };
   ```

   PNG·JPEG `<Image>` 노드는 특별한 처리가 필요 없습니다.

5. **내보내기 전에 레이아웃을 확인합니다.** `measurePdf(tree, config)`는 바이트를 만들지 않고 `pageCount`와 `diagnostics`를 돌려줍니다. CI 테스트에서는 `hasOverflow === false`(넘침 없음)를 단언합니다. 경고(`HEADING_SEPARATED`)까지 막으려면 `diagnostics.length === 0`을 단언합니다. `strictLayout: true`면 넘침이 있을 때 렌더링이 대신 오류를 내고, 경고만으로는 오류를 내지 않습니다. 기본으로 넘침은 `console.warn`으로 출력되므로, `measurePdf`를 직접 읽을 때는 `onOverflow: () => {}`로 끕니다. [넘침 진단](./31-overflow-diagnostics.md)을 보세요.

6. **마지막에 폰트 캐시를 해제합니다.** 폰트 바이트는 배치가 한 번만 파싱하도록 렌더링 사이에 메모리에 남습니다. 작업이 끝나면 `disposeFontCache()`를 호출합니다.

7. **파일을 실행합니다.** 어떤 TypeScript 실행기든 됩니다. 이 저장소에서는 `npx vite-node --config vitest.config.ts examples/guide/37-node-ssr.ts`로 예제를 실행하며, `.ttf` 경로를 인자로 받습니다.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `webFonts: 'preset-ko'` | 설정 | 라틴 외 문자가 있으면 자동 | `fetch`로 한글 프리셋을 내려받습니다. 메모리 캐시만 씁니다. |
| `webFonts: { families }` | 설정 | – | 패밀리·굵기별 URL 또는 `Uint8Array` 바이트. 바이트는 네트워크가 필요 없습니다. |
| `webFonts: 'from-page'` | 설정 | – | 사용 불가. `document`가 없어 오류를 냅니다. |
| `webFonts: false` | 설정 | – | 웹 폰트 없음. 내장 라틴 폰트만 씁니다. |
| `import 'behavon-jspdfex/woff2'` | import | – | `.woff2` 출처를 쓸 수 있게 합니다. Node에서는 `node:zlib`를 쓰며 옵션이 없습니다. |
| `import 'behavon-jspdfex/variable-font'` | import | – | 가변 `.ttf` 하나로 여러 굵기를 냅니다. [가변 폰트 애드온](./28-variable-font-addon.md)을 보세요. |
| `svgAdapter` | `SvgAdapter` | 브라우저 캔버스 어댑터 | 래스터 SVG를 넘기려면 대체 어댑터로 바꿉니다. 벡터 SVG는 호출하지 않습니다. |
| `paper`, `orientation` | 설정 | A4, 세로 | 브라우저와 같습니다. [Document와 Page](./02-document-and-page.md)를 보세요. |
| `onOverflow`, `strictLayout` | 설정 | `console.warn`, `false` | 레이아웃 넘침과 경고를 보고하는 방식. `strictLayout`은 넘침(`error`)에만 오류를 냅니다. |
| `disposeFontCache()` | 함수 | – | 렌더링 사이에 남겨 둔 폰트를 해제합니다. |
| `downloadPdf` | 함수 | – | Node에서 사용 불가. `renderPdfToBytes`와 `writeFileSync`를 씁니다. |

## 자주 하는 실수

- **`downloadPdf needs a browser`가 납니다.** 브라우저용 함수를 Node에서 호출했습니다. `renderPdfToBytes`로 렌더링하고 파일을 직접 씁니다.
- **`webFonts 'from-page' needs a DOM`이 납니다.** 설정이 페이지의 폰트를 요구합니다. `'preset-ko'`나 URL·바이트 매니페스트를 씁니다.
- **`no canvas available for SVG rasterization`이 납니다.** 어떤 `<Svg>`가 래스터를 요구합니다(필터, 내장 이미지, 또는 `mode="raster"`). 순수 벡터 SVG로 다시 쓰거나 대체 `svgAdapter`를 넘깁니다.
- **`font download failed`나 네트워크 시간 초과가 납니다.** `'preset-ko'`는 CDN에서 받아 오는데 서버에 인터넷이 없습니다. `.ttf` 파일을 앱과 함께 배포하고 바이트를 넘깁니다.
- **한글이 네모로 보입니다.** `webFonts: false`를 설정했거나, 넘긴 폰트 바이트에 한글 글리프가 없습니다. 프리셋이나 그 문자를 포함하는 폰트를 씁니다.
- **긴 배치에서 메모리가 계속 늘어납니다.** 폰트 캐시는 의도적으로 유지됩니다. 렌더링 사이가 아니라 배치가 끝날 때 `disposeFontCache()`를 호출합니다.

## 직접 해보기

- 예제 파일: [examples/guide/37-node-ssr.ts](../../examples/guide/37-node-ssr.ts)
- 실행: `npx vite-node --config vitest.config.ts examples/guide/37-node-ssr.ts`는 프리셋 폰트를 씁니다. `.ttf` 경로를 하나나 둘 덧붙이면(`… 37-node-ssr.ts Regular.ttf Bold.ttf`) 네트워크 없이 로컬 바이트로 렌더링합니다.
- 렌더링된 PDF: 스크립트가 `examples/output/guide-37-node-ssr.pdf`를 쓰고 페이지 수와 진단 개수를 출력합니다.

## 관련 문서

- [렌더링 API](./35-rendering-api.md): 다섯 렌더링 함수와 각각의 반환값.
- [Web Worker](./36-web-worker.md): 브라우저 워커 안에서 적용되는 같은 DOM 없는 규칙.
- [폰트 매니페스트](./26-font-manifest.md): `webFonts`에 폰트 파일과 굵기를 적는 법.
- [woff2 애드온](./27-woff2-addon.md): `import 'behavon-jspdfex/woff2'`가 켜 주는 것.
- [Svg](./20-svg.md): 어떤 SVG 기능이 벡터로 남고 어떤 것이 래스터 폴백을 강제하는지.
