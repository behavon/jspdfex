# Fonts from the page (페이지의 폰트 재사용)

> `webFonts: 'from-page'`는 지금 열려 있는 웹 페이지의 `@font-face` 규칙을 읽어 같은 폰트를 PDF에 임베드하며, 문서가 쓰는 글자가 든 서브셋 파일만 고릅니다.

**이 문서에서 배우는 것**

- 폰트 파일을 따로 준비하지 않고, 웹 앱이 이미 로드한 폰트를 PDF에 쓰는 법
- 어떤 `@font-face` 규칙·소스·웨이트·`unicode-range` 서브셋이 골라지는지
- 동작하지 않는 곳(Web Worker, Node, CORS 없는 스타일시트)과 그때 일어나는 일

## 무엇인가요

웹 앱은 보통 CSS의 `@font-face` 규칙에 폰트를 한 번 선언합니다. 패밀리 이름, 굵기, 파일 URL, 그리고 때로는 그 파일이 어떤 글자를 담는지 알리는 `unicode-range`입니다. `webFonts: 'from-page'`는 그 작업을 재사용합니다. 렌더링 전에 behavon-jspdfex가 페이지의 스타일시트를 훑어 규칙을 모으고, [폰트 매니페스트](./26-font-manifest.md)에 직접 쓸 것과 같은 종류의 목록을 만듭니다.

PDF가 임베드할 수 있는 소스(`.ttf`, `.woff`, `.woff2`)만 남기고, CSS 굵기를 behavon-jspdfex 스타일로 바꾸며, `unicode-range` 서브셋으로 나뉜 폰트는 문서가 실제로 쓰는 글자가 든 조각만 내려받습니다. 결과로 PDF는 화면과 같은 글꼴을 보여 주고, 한글 문서는 한글 조각만 가져옵니다. 이 옵션은 페이지의 `document`가 필요하므로 브라우저 메인 스레드용입니다.

## 가장 작은 예제

```html
<!-- index.html: 페이지가 이미 쓰는 폰트 (같은 출처, 또는 CORS를 허용하는 CDN에서 제공) -->
<style>
  @font-face { font-family: 'Pretendard'; font-weight: 400; src: url('/fonts/Pretendard-Regular.woff') format('woff'); }
  @font-face { font-family: 'Pretendard'; font-weight: 700; src: url('/fonts/Pretendard-Bold.woff') format('woff'); }
</style>
```

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Fonts from the page">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>화면과 PDF에 같은 폰트</Text>
        <Text size={13}>이 페이지의 @font-face 규칙을 매니페스트 없이 재사용했습니다.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'from-page.pdf', { webFonts: 'from-page' });
```

A4 한 페이지에 제목은 페이지의 700 face로, 본문은 400 face로 나옵니다. 둘 다 CSS에 적힌 URL에서 내려받았습니다. (이 문서에서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **`webFonts: 'from-page'`를 설정합니다.** behavon-jspdfex가 `@import`로 끌어온 시트까지 페이지의 모든 스타일시트를 훑어 `@font-face` 규칙을 모읍니다. 코드의 다른 부분은 바뀌지 않습니다.

2. **어떤 소스가 골라지는지.** 각 규칙의 `src`에서 `format()`이 `truetype`, `woff`, `woff2`인 `url()` 항목, 또는 `format()`이 없으면 파일이 `.ttf`, `.woff`, `.woff2`로 끝나는 항목을 남깁니다. 여러 개가 있으면 `.ttf`, 그 다음 `.woff`, 그 다음 `.woff2` 순으로 고릅니다. `opentype`(`.otf`), `embedded-opentype`, `svg`, `local()` 항목은 무시합니다. 쓸 수 있는 소스가 남지 않은 패밀리는 버립니다. `.woff2` 소스에는 [woff2 애드온](./27-woff2-addon.md)이 필요합니다.

3. **굵기를 읽는 법.** `font-weight: 400`(또는 `normal`) → `normal`, `500` → `medium`, `600` → `semibold`, `700`(또는 `bold`) → `bold`, `300` 이하 → `light`이고, `font-style: italic`은 `italic`을 덧붙입니다. `font-weight: 100 900` 같은 범위는 파일을 가변 폰트로 표시하며 [가변 폰트 애드온](./28-variable-font-addon.md)이 처리합니다. 한 패밀리에 정적 규칙과 가변 규칙이 모두 있으면 정적 규칙을 씁니다.

4. **서브셋은 쓰인 글자로 고릅니다.** 조각으로 제공되는 폰트는 규칙마다 `unicode-range`를 갖습니다. behavon-jspdfex는 글, 표 데이터, 폼 라벨과 옵션 등 문서에 나오는 모든 글자를 모으고, 그중 하나라도 범위에 든 조각만 내려받습니다. 페이지 번호와 목차 때문에 ASCII 범위는 항상 포함됩니다.

5. **기본 패밀리.** `font` 속성이 없는 글은 스타일시트 순서상 첫 패밀리를 씁니다. 다른 패밀리를 쓰려면 글에 `font="Family"`로 이름을 적거나 테마에 한 번 설정합니다.

   ```tsx
   import { createTheme } from 'behavon-jspdfex';
   const theme = createTheme({ font: { family: 'Pretendard' } });
   await downloadPdf(<Report />, 'a.pdf', { webFonts: 'from-page', theme });
   ```

6. **읽을 수 없는 스타일시트는 건너뜁니다.** 브라우저는 같은 출처이거나 CORS 헤더와 함께 제공된 스타일시트의 규칙만 스크립트가 읽게 합니다. 그 밖의 시트는 건너뛰고, behavon-jspdfex가 콘솔에 그 시트 이름을 담은 경고 한 줄을 남깁니다: `behavon-jspdfex: webFonts 'from-page' skipped N cross-origin stylesheet(s) without CORS access`. 거기 선언된 폰트는 쓰이지 않습니다.

7. **캐시와 대체 동작.** 내려받은 파일은 `behavon-jspdfex-page-fonts-v1` 이름으로 CacheStorage에 저장됩니다. 페이지에 쓸 수 있는 `@font-face`가 하나도 없으면 `webFonts`를 생략한 것과 같이 동작합니다. 문서에 비라틴 글자가 있으면 [한글 폰트 프리셋](./25-korean-font-preset.md)이 로드됩니다. 브라우저 메인 스레드 밖, 즉 Web Worker나 Node에는 `document`가 없어 렌더링이 `webFonts 'from-page' needs a DOM` 오류로 실패합니다. 거기서는 `'preset-ko'`나 매니페스트를 쓰세요. `npm run examples:render`가 이 예제에 바로 그렇게 합니다.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `webFonts: 'from-page'` | `string` | – | 렌더링 시점에 페이지의 `@font-face` 규칙으로 폰트 목록을 만듭니다. 브라우저 메인 스레드 전용. |
| `theme.font.family` | `string` | 페이지의 첫 패밀리 | 페이지의 어느 패밀리를 기본 폰트로 할지. `createTheme({ font: { family } })`로 설정합니다. |
| `import 'behavon-jspdfex/woff2'` | 모듈 import | – | 골라진 소스가 `.woff2`일 때 필요합니다. 브라우저에서는 `installWoff2({ decodeBrotli })`도 호출합니다. |
| `import 'behavon-jspdfex/variable-font'` | 모듈 import | – | 골라진 규칙의 `font-weight`가 범위일 때 필요합니다. |
| `disposeFontCache()` | `() => void` | – | 렌더링 사이에 메모리에 둔 폰트를 해제합니다. CacheStorage 사본은 남습니다. |

## 자주 하는 실수

- **Web Worker나 Node에서 "webFonts 'from-page' needs a DOM"이 납니다.** 거기에는 `document`가 없습니다. 대신 `'preset-ko'`나 [폰트 매니페스트](./26-font-manifest.md)를 넘기세요.
- **건너뛴 교차 출처 스타일시트 경고가 콘솔에 뜨고 PDF가 다른 폰트를 씁니다.** 폰트를 선언한 시트가 CORS 헤더 없이 다른 출처에 있습니다. 같은 출처에서 제공하거나, `Access-Control-Allow-Origin`을 보내는 CDN(jsDelivr가 그렇습니다)에 두거나, 같은 URL을 매니페스트에 적으세요.
- **`Flow`의 머리글·바닥글 한글만 빠지고 본문은 정상입니다.** 머리글·바닥글은 배치 중에 실행되는 함수여서 그 글자는 스캔되지 않고 한글 서브셋 조각이 내려받히지 않습니다. 같은 글자를 본문에 두거나 매니페스트를 쓰세요.
- **PDF가 페이지 폰트를 무시하고 Helvetica나 프리셋을 보여 줍니다.** 규칙이 `.otf`/`opentype`, `.eot`, `svg`, `local()` 소스만 제공합니다. 규칙에 `.ttf`, `.woff`, `.woff2` 소스를 더하세요.
- **굵은 글이 굵지 않습니다.** 페이지가 400 face만 선언했습니다. `font-weight: 700` 규칙이나 굵기 범위를 가진 가변 face를 더하세요.
- **폰트 파일을 바꿨는데 PDF가 옛 파일을 보여 줍니다.** CacheStorage는 URL을 키로 씁니다. 파일이 바뀌면 URL을 바꾸세요(예: `?v=2` 추가).

## 직접 해보기

- 예제 파일: [examples/guide/29-fonts-from-page.tsx](../../examples/guide/29-fonts-from-page.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **29 · Fonts from the page**를 고릅니다. 플레이그라운드 페이지는 Pretendard 400/500/600/700을 선언하므로 그 네 face가 PDF에 나옵니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-29-fonts-from-page.pdf`(또는 `en/`)를 엽니다. Node에는 페이지가 없으므로 이 렌더링은 프리셋을 대신 씁니다.

## 관련 문서

- [폰트 매니페스트](./26-font-manifest.md): `'from-page'`가 만드는 것을 손으로 쓴 형태. Worker와 Node의 대안이기도 합니다.
- [한글 폰트 프리셋](./25-korean-font-preset.md): 페이지에 쓸 수 있는 `@font-face`가 없을 때 로드되는 것.
- [woff2 애드온](./27-woff2-addon.md): `.woff2`를 제공하는 페이지용.
- [가변 폰트 애드온](./28-variable-font-addon.md): 가변 파일 하나를 제공하는 페이지용.
- [Web Worker](./36-web-worker.md): 거기서 `'from-page'`를 쓸 수 없는 이유와 대안.
