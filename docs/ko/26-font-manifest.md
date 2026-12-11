# Font manifest (폰트 매니페스트)

> `webFonts: { families }`는 직접 고른 폰트 파일을 URL이나 바이트로 패밀리별로 나열하는 설정이며, behavon-jspdfex는 문서가 쓰는 웨이트만 임베드합니다.

**이 문서에서 배우는 것**

- 패밀리 하나를 웨이트별 파일로, 또는 파일 하나로 나열하는 법
- 어떤 웨이트를 내려받고, 없는 웨이트는 무엇으로 대체되며, 여러 패밀리가 한 페이지를 어떻게 나누는지
- 되는 파일 형식(`.ttf`, `.woff`), 애드온이 필요한 형식(`.woff2`, 가변 폰트), 거부되는 형식(`.otf`)

## 무엇인가요

한글 프리셋은 정해진 폰트 하나입니다. 회사 폰트, 직접 호스팅하는 폰트, 다른 문자 체계의 폰트처럼 다른 폰트가 필요하면 파일이 어디 있는지 behavon-jspdfex에 알려 줍니다. 그 목록을 폰트 매니페스트라고 하며, `webFonts` 아래에 `families` 맵과 선택 사항인 캐시 이름을 담은 객체입니다.

패밀리마다 나중에 `font="Name"`에 쓸 이름과 파일들을 적습니다. 파일은 URL 문자열이거나 바이트(`Uint8Array`)입니다. 맵의 첫 패밀리가 문서의 기본 폰트가 됩니다. behavon-jspdfex는 어떤 글이 실제로 그 패밀리와 웨이트를 필요로 할 때만 파일을 내려받아 PDF가 임베드할 수 있는 형태로 바꾸고, 그 결과를 다음 렌더링을 위해 메모리에 둡니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Font manifest">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>분기 보고서</Text>
        <Text size={13}>webFonts.families에 적은 폰트로 그려집니다.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'manifest.pdf', {
  webFonts: {
    cacheStorageName: 'my-app-fonts-v1',
    families: {
      Pretendard: {
        normal: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/Pretendard-Regular.woff',
        bold: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/Pretendard-Bold.woff',
      },
    },
  },
});
```

A4 한 페이지에 굵은 제목과 보통 굵기 한 줄이 모두 Pretendard로 나옵니다. 폰트는 위의 두 URL에서만 내려받습니다. (이 문서에서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **패밀리 하나를 웨이트별 파일로 나열합니다.** 패밀리의 값은 스타일 이름을 키로 하는 객체입니다. 키는 `normal`, `bold`, `semibold`, `medium`, `light`와 기울임 형태인 `italic`, `bolditalic`, `semibolditalic`, `mediumitalic`, `lightitalic`입니다. 가진 것만 적어도 됩니다.

   ```tsx
   families: {
     Inter: { normal: '/fonts/Inter-Regular.ttf', semibold: '/fonts/Inter-SemiBold.ttf', bold: '/fonts/Inter-Bold.ttf' },
   }
   ```

2. **쓰인 조합만 내려받습니다.** 로드 전에 behavon-jspdfex가 문서에 나오는 (패밀리, 웨이트) 조합을 모두 모읍니다. `bold`는 `bold`를, `semibold`는 `semibold`를, `weight="medium"`은 `medium`을, `weight={300}`은 `light`를 요구하고, `italic`은 `italic`을 덧붙입니다. 목록에 없는 조합은 가진 것 중 가장 가까운 것으로 대체되어, `semibold`는 `bold`, 그 다음 `medium`, 그 다음 `normal` 순으로 내려갑니다. 어떤 글도 필요로 하지 않는 파일은 받지 않습니다. 조합에는 `Text` 자식으로 쓰지 않은 글자도 들어갑니다. 표 데이터·머리글·바닥글, 표 `cell`·`footer` 함수가 돌려준 노드, 폼 값·placeholder·옵션, `ProgressBar` 라벨, 벡터 SVG의 `<text>`입니다. `Flow` 머리글·바닥글·워터마크 함수가 돌려준 노드도 들어갑니다. 지금까지 받은 파일에 글리프가 없는 라틴 외 글자가 있으면, 나머지 패밀리를 순서대로(기본 패밀리 먼저, 그다음 매니페스트 순서) 같은 웨이트로 받아 그 글자가 모두 글리프를 가질 때까지 계속합니다. 그 뒤의 패밀리는 받지 않습니다. 그래서 라틴 기본 폰트에 한글 둘째 패밀리를 두면 다른 설정 없이 한글을 둘째 패밀리로 그립니다.

3. **웨이트가 하나인 패밀리는 파일 하나를 줍니다.** 객체 대신 문자열이나 `Uint8Array`를 주면 "이것이 `normal` 파일"이라는 뜻입니다. 그 패밀리의 굵은 글은 normal 파일로 그려집니다. 그 파일 하나가 가변 폰트라면 [가변 폰트 애드온](./28-variable-font-addon.md)이 거기서 다른 웨이트를 만들어 냅니다.

   ```tsx
   families: { Mono: '/fonts/JetBrainsMono-Regular.ttf' }
   ```

4. **여러 패밀리를 씁니다.** 글마다 `font="Name"`으로 고릅니다. `font`가 없는 글은 맵의 첫 패밀리를 씁니다. 패밀리에 없는 글자, 예컨대 라틴 전용 폰트 안의 한글은 그 글자가 있는 첫 패밀리가 글자별로 대신 그립니다. 기본 패밀리를 먼저 보고, 그다음 맵에 적힌 순서대로 봅니다. 그러므로 순서는 같은 글자를 가진 패밀리가 여럿일 때만 중요합니다.

   ```tsx
   <Text font="Inter" size={18}>Acme Cloud 월간 요약</Text>  {/* 라틴은 Inter, 한글은 첫 패밀리 */}
   ```

5. **URL 대신 바이트를 넘깁니다.** Node에서는 파일을 직접 읽고, 브라우저에서는 fetch하거나 에셋으로 import합니다. 같은 `Uint8Array` 객체는 한 번만 변환해 다시 씁니다.

   ```ts
   import { readFileSync } from 'node:fs';
   families: { Pretendard: { normal: new Uint8Array(readFileSync('fonts/Pretendard-Regular.ttf')) } }
   ```

6. **캐시 이름을 정합니다.** `cacheStorageName`을 주면 브라우저가 내려받은 파일을 그 이름의 CacheStorage에 보관해 다음 페이지 로드에서 다시 받지 않습니다. 없으면 현재 페이지의 메모리에만 남습니다. 다른 폰트 파일을 배포할 때는 이름이나 URL을 바꾸세요.

7. **형식을 알아 둡니다.** behavon-jspdfex는 확장자가 아니라 파일 내용을 봅니다. TrueType(`.ttf`)과 WOFF(`.woff`)는 그대로 됩니다. `.woff2`는 [woff2 애드온](./27-woff2-addon.md)이 필요합니다. 대부분의 `.otf`인 CFF 기반 OpenType은 오류와 함께 거부됩니다. PDF 엔진이 TrueType 윤곽선만 임베드하기 때문입니다. 같은 폰트의 `.ttf`나 `.woff` 빌드를 쓰세요.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `families` | `Record<string, FamilySources>` | 필수 | 패밀리 이름 → 파일들. 테마가 `font.family`를 정하지 않으면 첫 키가 기본 폰트입니다. |
| 객체 형태의 `families[name]` | `Partial<Record<FontStyleKey, string \| Uint8Array>>` | – | 스타일 키(`normal`, `bold`, `semibold`, `medium`, `light`, `italic`, `bolditalic`, `semibolditalic`, `mediumitalic`, `lightitalic`)별 파일 하나. |
| 문자열 형태의 `families[name]` | `string` | – | URL. `normal`로 로드되며, 가변 폰트면 애드온이 웨이트별로 인스턴스를 만듭니다. |
| 바이트 형태의 `families[name]` | `Uint8Array` | – | 직접 읽은 파일 내용. URL과 같은 규칙이고 네트워크를 쓰지 않습니다. |
| `cacheStorageName` | `string` | 없음 | 내려받은 파일을 담을 브라우저 CacheStorage 이름. 생략하면 메모리에만 둡니다. |
| `chunksOf` | `Record<string, string>` | 없음 | 서브셋 패밀리를 본체 패밀리에 연결해 함께 로드되게 합니다. [페이지의 폰트 재사용](./29-fonts-from-page.md)이 채우며 직접 쓸 일은 거의 없습니다. |

## 자주 하는 실수

- **"CFF-based OpenType (OTTO) is not supported by jsPDF"가 납니다.** 파일이 CFF 윤곽선을 가진 `.otf`입니다. 대신 그 폰트의 TrueType(`.ttf`)이나 `.woff` 빌드를 받으세요.
- **"unknown font format (expected TrueType or WOFF 1.0)"이 납니다.** URL이 폰트를 돌려주지 않았습니다. 404 페이지나 HTML 리다이렉트인 경우가 많습니다. 브라우저 탭에서 그 URL을 열어 무엇이 오는지 확인하세요.
- **"font download failed (403)" 또는 브라우저의 CORS 오류가 납니다.** 서버가 현재 출처에서 파일을 읽도록 허용하지 않았습니다. 폰트를 같은 출처에 두거나 `Access-Control-Allow-Origin`을 보내는 CDN(jsDelivr가 그렇습니다)에 두세요.
- **굵은 글이 보통 굵기로 보입니다.** 패밀리에 `bold` 키가 없거나 정적 파일 하나만 줬기 때문입니다. 굵은 파일을 더하거나, [가변 폰트 애드온](./28-variable-font-addon.md)으로 가변 폰트 하나를 주세요.
- **`font="Inter"`인 글에서 한글이 사라집니다.** Inter에 한글이 없고 `families`의 다른 패밀리에도 한글이 없기 때문입니다. 한글이 있는 패밀리를 `families`에 더하세요. 위치는 상관없습니다.
- **".woff2 needs the on-demand unpacker"가 납니다.** 파일이 `.woff2`입니다. `import 'behavon-jspdfex/woff2'`를 더하세요. [woff2 애드온](./27-woff2-addon.md)을 보세요. Node에서는 패키지가 설치돼 있으면 코어가 애드온을 스스로 불러오기도 하지만, 번들한 브라우저 빌드에서는 그러지 못하므로 import를 늘 적으세요.

## 직접 해보기

- 예제 파일: [examples/guide/26-font-manifest.tsx](../../examples/guide/26-font-manifest.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **26 · Font manifest**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-26-font-manifest.pdf`(또는 `en/`)를 엽니다. 이 렌더는 글꼴 설정을 한글 프리셋으로 바꾸므로(`examples/render-all.ts`) 레이아웃만 보여 주고 매니페스트는 쓰지 않습니다.

## 관련 문서

- [공개 폰트 영어 시험지](./csat-english.md): 함께 든 정적 TTF, 한영 패밀리 지정, 브라우저 URL과 Node 바이트 소스.
- [한글 폰트 프리셋](./25-korean-font-preset.md): 매니페스트가 전혀 없을 때 얻는 것.
- [woff2 애드온](./27-woff2-addon.md): 파일이 `.woff2`일 때.
- [가변 폰트 애드온](./28-variable-font-addon.md): 파일 하나로 모든 웨이트.
- [페이지의 폰트 재사용](./29-fonts-from-page.md): 페이지의 `@font-face`에서 behavon-jspdfex가 매니페스트를 만들게 하는 법.
- [Node (SSR)](./37-node-ssr.md): 서버에서 디스크의 폰트 바이트를 읽는 법.
