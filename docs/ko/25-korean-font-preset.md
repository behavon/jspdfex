# Korean font preset (한글 폰트 프리셋)

> 글에 한글이 있고 아무 설정도 하지 않으면 behavon-jspdfex가 Pretendard 폰트를 내려받아 임베드하므로, 폰트 설정 없이도 PDF에 한글이 나옵니다.

**이 문서에서 배우는 것**

- 한글에 임베드 폰트가 필요한 이유와, 설정이 없을 때 behavon-jspdfex가 하는 일
- 어떤 웨이트를 내려받고 어디에 캐시하는지, 프리셋을 강제하거나 끄는 법
- 어떤 문서가 내장 Helvetica를 쓰고 아무것도 내려받지 않는지

## 무엇인가요

PDF 뷰어가 보장하는 폰트는 내장 폰트 몇 개뿐이고, 모두 라틴 문자만 담고 있습니다. 한글을 보이려면 한글 글리프가 있는 폰트를 PDF 안에 넣어야 하며, 이를 임베드 폰트라고 합니다. behavon-jspdfex는 미리 고른 폰트 하나를 제공하는데 이것이 한글 프리셋입니다. 오픈 라이선스 폰트 Pretendard의 네 웨이트(Regular, Medium, SemiBold, Bold)를 jsDelivr CDN에서 `.woff` 파일로 내려받습니다.

규칙은 단순합니다. 폰트를 정하는 옵션인 `webFonts`를 생략했고 문서의 어떤 글자든 라틴·일반 기호 범위를 벗어나면 프리셋이 로드되어 문서 전체의 기본 폰트가 됩니다. 검사 대상은 `Text`만이 아닙니다. 표 데이터, 폼 값, `ProgressBar` 라벨, 벡터 SVG의 `<text>`, 표 `cell` 함수와 `Flow` 머리글·바닥글·워터마크 함수가 돌려준 노드도 포함됩니다. 모든 글자가 라틴 문자면 아무것도 내려받지 않고, 모든 뷰어에 내장된 폰트인 Helvetica로 그립니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Korean font preset">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>월간 보고서</Text>
        <Text size={13}>이 문장은 설정 없이 Pretendard로 그려집니다. Latin text mixes in freely.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'korean.pdf');
```

A4 한 페이지에 굵은 한글 제목과 한글·영문이 섞인 한 줄이 모두 Pretendard로 나옵니다. 코드에는 `webFonts` 옵션이 없습니다. (이 문서에서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **한글을 쓰고 아무것도 설정하지 않습니다.** 렌더링 전에 behavon-jspdfex가 문서의 모든 문자열을 살핍니다. 한글처럼 라틴 범위를 벗어난 글자가 하나라도 있으면 프리셋이 로드되고, `font` 속성이 없는 모든 `Text`가 Pretendard로 그려집니다. 표 머리글, 폼 필드, 각주, 목차도 같은 기본 폰트를 씁니다.

2. **쓰인 웨이트만 내려받습니다.** `bold`는 Pretendard-Bold, `semibold`는 SemiBold, `weight="medium"`은 Medium, 그냥 쓴 글은 Regular를 받습니다. 프리셋에 없는 웨이트는 가장 가까운 웨이트로 대체됩니다. 프리셋에 Light·Italic 파일이 없으므로 `weight={300}`은 Regular로, `italic`은 기울이지 않은 채 그려집니다.

   ```tsx
   <Text bold>굵게 — Pretendard-Bold.woff</Text>
   <Text weight="medium">중간 — Pretendard-Medium.woff</Text>
   <Text>보통 — Pretendard-Regular.woff</Text>
   ```

3. **라틴 문자만 쓰는 문서는 아무것도 내려받지 않습니다.** 비라틴 글자가 없으면 문서는 Helvetica로 그려집니다. 한글 문서 안에서 라틴 문자만 있는 줄에 `font="helvetica"`를 주어 일부러 고를 수도 있습니다.

   ```tsx
   <Text font="helvetica">Built-in Helvetica, no download</Text>
   ```

4. **한글과 영문이 한 줄에 있어도 신경 쓸 것이 없습니다.** Pretendard에는 라틴 글리프도 있으므로 섞인 줄은 폰트 하나로 그려집니다. 어떤 글자를 갖고 있지 않은 폰트를 쓴 글에서는, 그 글자만 기본 폰트가 글자별로 대신 그립니다.

5. **프리셋을 강제합니다.** `webFonts: 'preset-ko'`는 문서에 한글이 없어도 Pretendard를 로드합니다. 라틴 문자만 있는 페이지가 옆의 한글 페이지와 같은 모양이어야 할 때, 또는 페이지의 폰트를 쓸 수 없는 Web Worker 안에서 씁니다.

   ```tsx
   await downloadPdf(<Report />, 'report.pdf', { webFonts: 'preset-ko' });
   ```

6. **내려받기는 한 번만 일어납니다.** 브라우저에서는 `.woff` 파일이 `behavon-jspdfex-fonts-v1`이라는 이름으로 CacheStorage에 저장되어, 다음 페이지 로드부터는 디스크에서 읽습니다. 한 페이지나 프로세스 안에서는 해석된 폰트가 메모리에 남아 두 번째 렌더링은 내려받지도 다시 해석하지도 않습니다. PDF 생성을 마치면 `behavon-jspdfex`의 `disposeFontCache()`를 호출해 그 메모리를 해제합니다.

7. **웹 폰트를 끕니다.** `webFonts: false`는 한글이 있어도 아무것도 내려받지 않습니다. 그러면 한글 글자는 글리프 출처가 없어 보이지 않습니다. 네트워크 요청이 없어야 하는 라틴 전용 출력에만 씁니다.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `webFonts` | `WebFontsOption` | 생략 | 렌더링 호출(`downloadPdf`, `renderPdf`, `renderPdfToBytes`, `measurePdf`)의 폰트 설정. 받는 값은 아래가 전부입니다. |
| 생략 | – | – | 라틴 범위를 벗어난 글자가 있으면 한글 프리셋, 없으면 Helvetica. |
| `'preset-ko'` | `string` | – | 항상 Pretendard 프리셋을 로드합니다(jsDelivr의 Regular, Medium, SemiBold, Bold, 캐시 이름 `behavon-jspdfex-fonts-v1`). |
| `false` | `boolean` | – | 웹 폰트를 전혀 쓰지 않습니다. 비라틴 글자는 글리프 출처가 없습니다. |
| `'from-page'` | `string` | – | 웹 페이지의 `@font-face` 폰트를 재사용합니다. [페이지의 폰트 재사용](./29-fonts-from-page.md)을 보세요. |
| `{ families, cacheStorageName }` | `WebFontConfig` | – | 직접 고른 폰트 파일. [폰트 매니페스트](./26-font-manifest.md)를 보세요. |

## 자주 하는 실수

- **한글이 비어 있거나 네모로 나옵니다.** `webFonts: false`를 설정했거나, 한글이 `font="helvetica"`인 `Text` 안에만 있기 때문입니다. `false`를 없애거나 `font` 속성을 빼서 기본 폰트가 그리게 하세요.
- **`Flow`의 머리글·바닥글 한글만 빠지고 본문은 정상입니다.** 머리글·바닥글·워터마크 글자도 검사합니다. 배치 전에 1페이지 값으로 한 번, 배치 뒤에 모든 페이지에 대해 다시 한 번 검사합니다. 그러니 원인은 검사가 아니라 폰트 선택입니다. 머리글 글자에 `font="helvetica"`가 있거나, `webFonts`가 한글 글리프를 가진 패밀리가 없는 [폰트 매니페스트](./26-font-manifest.md)여서 프리셋을 대신하는 경우입니다. 본문이 라틴 문자뿐이면 문제가 드러나지 않습니다. `font` 속성을 빼거나, 매니페스트에 한글 패밀리를 더하거나, `webFonts: 'preset-ko'`를 설정하세요.
- **첫 렌더링이 몇 초 걸립니다.** `.woff` 네 개가 합쳐서 약 4.5MB입니다. 두 번째부터는 캐시 덕에 빠릅니다. 중요하면 웨이트를 줄이거나, [폰트 매니페스트](./26-font-manifest.md)로 더 작은 서브셋 폰트를 쓰세요.
- **"font download failed" 또는 네트워크 오류가 납니다.** 페이지가 jsDelivr에 닿지 못합니다(오프라인, 회사 프록시, `cdn.jsdelivr.net`을 막는 Content-Security-Policy). 폰트를 직접 호스팅하고 [폰트 매니페스트](./26-font-manifest.md)로 넘기세요.
- **`italic`이 기울지 않고 `weight={300}`이 보통 굵기로 보입니다.** 프리셋에 Italic·Light 파일이 없어 가장 가까운 웨이트를 썼기 때문입니다. 매니페스트로 그 파일을 주거나, [가변 폰트 애드온](./28-variable-font-addon.md)으로 가변 폰트 하나를 쓰세요.

## 직접 해보기

- 예제 파일: [examples/guide/25-korean-font-preset.tsx](../../examples/guide/25-korean-font-preset.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **25 · Korean font preset**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-25-korean-font-preset.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [폰트 매니페스트](./26-font-manifest.md): 프리셋 대신 직접 고른 `.ttf`/`.woff` 파일을 쓰는 법.
- [페이지의 폰트 재사용](./29-fonts-from-page.md): 웹 페이지가 이미 로드한 폰트를 그대로 쓰는 법.
- [가변 폰트 애드온](./28-variable-font-addon.md): 파일 하나에서 Light 등 다른 웨이트를 얻는 법.
- [Text](./13-text.md): 어떤 웨이트를 로드할지 정하는 `bold`, `semibold`, `weight`, `font` 속성.
- [Node (SSR)](./37-node-ssr.md): 프리셋은 Node에서도 동작합니다. 다만 CacheStorage는 없습니다.
