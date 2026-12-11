# woff2 add-on (woff2 애드온)

> `import 'behavon-jspdfex/woff2'`는 behavon-jspdfex가 `.woff2` 폰트 파일을 읽게 합니다. Node는 그것으로 끝이고, 브라우저는 `installWoff2`에 Brotli 디코더를 추가로 넘겨야 합니다.

**이 문서에서 배우는 것**

- `.ttf`·`.woff`는 그냥 되는데 `.woff2`에는 애드온이 필요한 이유
- Node에서는 import 한 줄로 충분하고, 브라우저에서는 `installWoff2({ decodeBrotli })` 호출이 더 필요한 것
- `.woff2` 파일이 나타나는 곳(매니페스트, 페이지의 `@font-face`)과 애드온이 열 수 없는 것

## 무엇인가요

`.woff2`는 가장 작은 웹 폰트 형식입니다. Brotli라는 압축 방식으로 폰트를 압축하는데, 브라우저는 다운로드에는 Brotli를 풀어 주지만 스크립트에는 그 기능을 열어 주지 않습니다. behavon-jspdfex의 코어는 Brotli 디코더를 갖지 않아 작고 의존성이 없습니다. `.woff2`를 푸는 코드는 별도 진입점에 있으며 이를 애드온이라고 합니다: `behavon-jspdfex/woff2`.

애드온을 한 번 import하면 폰트 로더에 등록됩니다. 그 뒤로는 [폰트 매니페스트](./26-font-manifest.md)에 적힌, 또는 [페이지의 폰트 재사용](./29-fonts-from-page.md)이 찾은 모든 `.woff2` 파일이 TrueType으로 풀려 다른 폰트와 똑같이 임베드됩니다. Node에서는 애드온이 내장 `node:zlib`로 Brotli를 풉니다. 브라우저에서는 원하는 디코더를 넘깁니다.

## 가장 작은 예제

```tsx
import { writeFileSync } from 'node:fs';
import { Document, Page, Col, Text, renderPdfToBytes } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';

const Report = () => (
  <Document title="woff2 add-on">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>WOFF2 폰트</Text>
        <Text size={13}>이 페이지의 두 웨이트는 모두 .woff2 파일에서 왔습니다.</Text>
      </Col>
    </Page>
  </Document>
);

const bytes = await renderPdfToBytes(<Report />, {
  webFonts: {
    families: {
      Pretendard: {
        normal: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff2/Pretendard-Regular.woff2',
        bold: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff2/Pretendard-Bold.woff2',
      },
    },
  },
});
writeFileSync('woff2.pdf', bytes);
```

Node에서 실행하면 제목과 본문 한 줄이 Pretendard인 A4 한 페이지가 저장됩니다. 폰트는 `.woff` 판보다 약 30% 작은 `.woff2` 파일 두 개에서 왔습니다. (이 문서에서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **첫 렌더링 전에 애드온을 한 번 import합니다.** 이 import에는 언패커를 등록하는 부작용이 있습니다. 렌더링하는 파일 맨 위, `behavon-jspdfex` import 옆에 두세요. 다른 코드는 바뀌지 않습니다. Node에서는 이것으로 끝입니다.

   ```ts
   import 'behavon-jspdfex/woff2';
   ```

2. **브라우저에서는 Brotli 디코더를 넘깁니다.** 브라우저 내장 압축 해제에는 Brotli가 없어, 브라우저에서 `.woff2`를 만나면 "no Brotli decoder in this runtime" 오류가 납니다. `installWoff2`를 `decodeBrotli` 함수와 함께 호출하세요. 이 함수는 압축된 바이트와 예상 크기를 받아 풀린 바이트(또는 그 Promise)를 돌려줍니다. 어떤 Brotli 디코더든 되며, `brotli-dec-wasm` 패키지가 한 선택지입니다.

   ```ts
   import { installWoff2 } from 'behavon-jspdfex/woff2';
   import { decompress } from 'brotli-dec-wasm'; // 어떤 Brotli 디코더든 됩니다. 그 패키지의 설정 절차를 따르세요

   installWoff2({ decodeBrotli: (bytes) => decompress(bytes) });
   ```

3. **다른 폰트를 쓰는 곳에 `.woff2`를 그대로 씁니다.** 가장 작은 예제처럼 매니페스트에 `.woff2` URL이나 바이트를 넣습니다. `webFonts: 'from-page'`에서는 `.woff2` 소스만 제공하는 `@font-face`도 애드온이 풉니다. 규칙 하나가 여러 형식을 제공하면 behavon-jspdfex는 `.ttf`, 그 다음 `.woff`, 그 다음 `.woff2` 순으로 고릅니다.

4. **필요한 곳에서만 애드온을 로드합니다.** 별도 모듈이므로 `.woff2`를 렌더링하지 않는 페이지는 비용을 내지 않습니다. 렌더링 직전에 지연 import할 수도 있습니다.

   ```ts
   const { installWoff2 } = await import('behavon-jspdfex/woff2');
   installWoff2({ decodeBrotli });
   ```

5. **Worker는 자기 모듈 그래프를 갖습니다.** Web Worker에서 렌더링하면 애드온 import와 디코더 설치를 Worker 스크립트 안에서 하세요. 메인 스레드의 import는 Worker에 닿지 않습니다.

6. **열 수 없는 것을 알아 둡니다.** TrueType Collection(`ttcf`)을 담은 `.woff2`는 거부됩니다. 많은 `.otf` 기반 폰트가 그렇듯 CFF 윤곽선을 담은 `.woff2`는 풀리기는 하지만 임베드할 수 없습니다. PDF 엔진이 TrueType 윤곽선만 임베드하기 때문입니다. 일반 `.woff`(버전 1)에는 이 애드온이 전혀 필요 없습니다.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `import 'behavon-jspdfex/woff2'` | 모듈 import | – | `.woff2` 언패커를 등록합니다. Node에서는 바로 쓸 수 있습니다. |
| `installWoff2(options?)` | `(options?: Woff2UnpackOptions) => void` | import가 호출 | 옵션과 함께 언패커를 다시 등록합니다. 브라우저에서 디코더를 넘길 때 호출합니다. |
| `options.decodeBrotli` | `(compressed: Uint8Array, uncompressedSize: number) => Uint8Array \| Promise<Uint8Array>` | Node는 `node:zlib`, 브라우저는 없음 | 모든 `.woff2`에 쓰는 Brotli 디코더. |
| `unpackWoff2(bytes, options?)` | `(woff2: Uint8Array, options?) => Promise<Uint8Array>` | – | `.woff2` 하나를 직접 TrueType 바이트로 풉니다. 예컨대 매니페스트에 바이트로 넘길 때 씁니다. |

## 자주 하는 실수

- **".woff2 needs the on-demand unpacker: add `import 'behavon-jspdfex/woff2'`"가 납니다.** import가 없거나, 렌더링이 시작된 뒤에 실행되는 파일에 있습니다. 렌더링하는 진입 파일 맨 위에 더하세요. Node에서는 패키지가 설치돼 있으면 코어가 애드온을 스스로 불러오기도 하지만, 번들한 브라우저 빌드에서는 그러지 못하므로 import를 늘 적으세요.
- **브라우저에서 "no Brotli decoder in this runtime"이 납니다.** 애드온은 import됐지만 디코더가 없습니다. 렌더링 전에 `installWoff2({ decodeBrotli })`를 호출하세요.
- **메인 페이지에서는 되는데 Web Worker 안에서 실패합니다.** Worker가 애드온을 import하지 않았습니다. Worker 스크립트에서 import하고 디코더를 설치하세요.
- **".woff2 unpack failed: TrueType Collections (ttcf) are not supported"가 납니다.** 파일에 폰트가 여러 개 들어 있습니다. 폰트 하나만 담은 `.woff2`나 `.ttf`를 쓰세요.
- **`.otf`로 만든 `.woff2`가 풀리기는 하는데 PDF를 쓰는 중에 실패합니다.** 그 파일은 PDF 엔진이 임베드할 수 없는 CFF 윤곽선을 담고 있습니다. 그 폰트의 TrueType 빌드를 쓰세요.

## 직접 해보기

- 예제 파일: [examples/guide/27-woff2-addon.tsx](../../examples/guide/27-woff2-addon.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **27 · woff2 add-on**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다. 브라우저에서는 2번처럼 Brotli 디코더를 설치한 뒤에만 페이지가 그려집니다. 플레이그라운드는 디코더를 설치하지 않으므로 이 예제는 언패커 오류를 보여 줍니다. 결과는 아래 렌더링된 PDF로 보세요.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-27-woff2-addon.pdf`(또는 `en/`)를 엽니다. 이 렌더는 글꼴 설정을 한글 프리셋으로 바꾸므로(`examples/render-all.ts`) 레이아웃만 보여 주고 `.woff2` 파일은 쓰지 않습니다.

## 관련 문서

- [폰트 매니페스트](./26-font-manifest.md): `.woff2` URL이나 바이트를 적는 곳.
- [가변 폰트 애드온](./28-variable-font-addon.md): 또 하나의 애드온. 가변 `.woff2`에는 둘 다 필요합니다.
- [페이지의 폰트 재사용](./29-fonts-from-page.md): 페이지의 `@font-face`에서 찾은 `.woff2` 소스.
- [Web Worker](./36-web-worker.md): Worker 안에서 애드온을 import하는 법.
- [Node (SSR)](./37-node-ssr.md): 서버에서는 import 한 줄로 충분합니다.
