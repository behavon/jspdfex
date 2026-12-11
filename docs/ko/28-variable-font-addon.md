# Variable font add-on (가변 폰트 애드온)

> `import 'behavon-jspdfex/variable-font'`는 가변 폰트 파일 하나로 모든 웨이트를 대신하게 합니다. behavon-jspdfex가 문서에 쓰인 웨이트마다 정적 폰트를 만들어 임베드합니다.

**이 문서에서 배우는 것**

- 가변 폰트가 무엇이고 PDF가 그것을 그대로 임베드하지 못하는 이유
- 패밀리에 가변 파일 하나를 지정하는 법과 거기서 어떤 웨이트가 나오는지
- 무엇이 임베드되고 캐시되는지, 애드온이 멈추는 지점(`.woff2`, CFF2, 다른 축)

## 무엇인가요

가변 폰트는 하나 이상의 축을 따라 글자 모양이 연속으로 바뀌는 파일 하나입니다. 흔한 축은 `wght`라고 부르는 굵기로, 아주 가늘게부터 아주 굵게까지 이어집니다. 웹에서는 이 파일 하나가 정적 파일 한 묶음을 대신합니다. 그러나 PDF 뷰어는 그 축을 읽지 못합니다. PDF는 고정된 TrueType 윤곽선만 임베드합니다.

애드온이 그 틈을 메웁니다. [폰트 매니페스트](./26-font-manifest.md)의 패밀리를 파일 하나로 지정했고 그 파일이 가변 폰트이면, 애드온이 각 글이 요구하는 굵기에서 정적 폰트, 즉 인스턴스를 계산합니다. 문서는 쓰인 웨이트마다 보통 폰트 하나를 임베드하므로 Light, Regular, Bold가 모두 한 번의 다운로드에서 나올 수 있습니다. 페이지에 나오지 않는 웨이트는 인스턴스를 만들지 않습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';
import 'behavon-jspdfex/variable-font';

const Report = () => (
  <Document title="Variable font add-on">
    <Page p={48}>
      <Col gap={8}>
        <Text size={24} bold>파일 하나, 모든 웨이트</Text>
        <Text size={13} weight={300}>Light 300과 Bold 700이 모두 PretendardVariable.ttf에서 나왔습니다.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'variable.pdf', {
  webFonts: {
    families: { Pretendard: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/public/variable/PretendardVariable.ttf' },
  },
});
```

A4 한 페이지에 굵은 제목과 가는 한 줄이 나옵니다. PDF에는 700과 300 인스턴스 두 폰트가 들어 있고, 둘 다 위의 파일 하나에서 만들어졌습니다. (이 문서에서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **첫 렌더링 전에 애드온을 한 번 import합니다.** 이 import가 인스턴서를 등록합니다. 옵션이 없고, 런타임에서 아무것도 필요로 하지 않으므로 Node, 브라우저, Web Worker에서 똑같이 동작합니다.

   ```ts
   import 'behavon-jspdfex/variable-font';
   ```

2. **패밀리를 파일 하나로 줍니다.** 객체가 아니라 URL 문자열이나 `Uint8Array`입니다. behavon-jspdfex가 파일 내용에서 가변 폰트 테이블을 확인하고, 있으면 페이지가 쓰는 웨이트마다 인스턴스를 만듭니다. 스타일 키를 가진 객체는 안의 파일이 가변이라도 인스턴스를 만들지 않습니다.

   ```tsx
   families: { Pretendard: '/fonts/PretendardVariable.ttf' }   // 웨이트별 인스턴스
   families: { Pretendard: { normal: '/fonts/PretendardVariable.ttf' } }   // 인스턴스 없음: normal만
   ```

3. **어떤 웨이트가 나오는지 알아 둡니다.** Text 속성은 먼저 다섯 스타일 이름 중 하나로, 그 다음 `wght` 값으로 바뀝니다. `weight={300}` 이하 → `light` 300, 그냥 쓴 글 → `normal` 400, `weight="medium"` → `medium` 500, `semibold` → `semibold` 600, `bold`나 `weight={700}` 이상 → `bold` 700. 따라서 `weight={350}`은 350이 아니라 400이 됩니다. `italic`은 폰트에 `ital` 축이 있으면 1로 놓고, 없으면 글이 기울지 않습니다. 폰트 축 범위를 벗어난 값은 가까운 끝으로 잘립니다.

   ```tsx
   <Text weight={300}>Light 300</Text>
   <Text>Regular 400</Text>
   <Text weight="medium">Medium 500</Text>
   <Text semibold>SemiBold 600</Text>
   <Text bold>Bold 700</Text>
   ```

4. **PDF에 들어가는 것.** 쓰인 (패밀리, 스타일)마다 가변 테이블을 제거한 정적 TrueType 하나가 들어가므로 어떤 뷰어든 보통 폰트로 다룹니다. 인스턴스는 파일과 스타일별로 한 번만 계산되어 같은 페이지나 프로세스의 다음 렌더링에서 다시 쓰이며, `disposeFontCache()`가 지웁니다.

5. **웹 페이지의 가변 폰트.** [페이지의 폰트 재사용](./29-fonts-from-page.md)에서는 `font-weight`가 `100 900` 같은 범위인 `@font-face`를 가변 소스로 보고 이 애드온이 처리합니다. 같은 패밀리에 정적 face도 선언되어 있으면 정적 쪽이 이깁니다.

6. **가변 `.woff2`에는 애드온이 둘 다 필요합니다.** [woff2 애드온](./27-woff2-addon.md)이 컨테이너를 풀고, 이 애드온이 그 결과의 인스턴스를 만듭니다. 둘 다 import하세요.

7. **가변 파일 하나와 정적 파일 여러 개 중 고릅니다.** 파일 하나는 한 번의 다운로드로 모든 웨이트를 주며, 한글 프리셋에 없는 Light도 포함됩니다. 웨이트를 한두 개만 쓰면 정적 파일 쪽이 적게 받습니다. Pretendard 가변 `.ttf`는 약 6.7MB, 정적 `.woff`는 웨이트당 약 1.1MB입니다.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `import 'behavon-jspdfex/variable-font'` | 모듈 import | – | 인스턴서를 등록합니다. 옵션은 없습니다. |
| `installVariableFont()` | `() => void` | import가 호출 | 무엇이 인스턴서를 바꿨다면 다시 등록합니다. |
| `instanceVariableFont(ttf, location)` | `(ttf: Uint8Array, location: Record<string, number>) => Uint8Array` | – | 예컨대 `{ wght: 650 }`에서 정적 폰트 하나를 직접 만듭니다. 매니페스트에 바이트로 넘길 때 씁니다. 가변 테이블이 없는 파일은 그대로 돌려줍니다. |
| `readVariationAxes(ttf)` | `(ttf: Uint8Array) => { tag, min, def, max }[]` | – | 파일이 가진 축과 범위를 나열합니다. |
| `WEIGHT_OF_STYLE` | `Record<string, number>` | `light 300, normal 400, medium 500, semibold 600, bold 700` | 애드온이 쓰는 스타일 이름 → `wght` 대응표. |

## 자주 하는 실수

- **"variable font weights need the on-demand instancer: add `import 'behavon-jspdfex/variable-font'`"가 납니다.** 패밀리가 가변 파일 하나인데 import가 없습니다. 렌더링하는 진입 파일 맨 위에 더하거나, 대신 웨이트별 정적 파일을 나열하세요. Node에서는 패키지가 설치돼 있으면 코어가 애드온을 스스로 불러오기도 하지만, 번들한 브라우저 빌드에서는 그러지 못하므로 import를 늘 적으세요.
- **모든 웨이트가 같아 보입니다.** 패밀리를 객체(`{ normal: 'Variable.ttf' }`)로 줘서 `normal`로만 로드됐습니다. 파일을 문자열이나 바이트 그대로 주세요.
- **"missing glyf (CFF2 variable fonts are not supported)"가 납니다.** 가변 폰트가 CFF2 윤곽선을 갖고 있습니다. 그 폰트의 TrueType 빌드를 쓰세요.
- **`weight={350}`이 보통 굵기보다 가늘지 않습니다.** 굵기는 먼저 다섯 이름으로 바뀌며 350은 `normal` 400이 됩니다. Light에는 `weight={300}` 이하를 쓰세요.
- **첫 렌더링이 몇 초 걸립니다.** 큰 가변 파일을 내려받고 인스턴스 여러 개를 계산하기 때문입니다. 다음 렌더링은 그것을 다시 씁니다. 첫 렌더링이 중요하면 웨이트를 줄이거나 정적 파일을 쓰세요.
- **가변 `.woff2`가 woff2 메시지와 함께 실패합니다.** 애드온이 둘 다 필요합니다. [woff2 애드온](./27-woff2-addon.md)을 보세요.

## 직접 해보기

- 예제 파일: [examples/guide/28-variable-font-addon.tsx](../../examples/guide/28-variable-font-addon.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **28 · Variable font add-on**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-28-variable-font-addon.pdf`(또는 `en/`)를 엽니다. 이 렌더는 글꼴 설정을 한글 프리셋으로 바꾸므로(`examples/render-all.ts`) 레이아웃만 보여 주고 가변 파일은 쓰지 않습니다.

## 관련 문서

- [폰트 매니페스트](./26-font-manifest.md): 이 애드온이 작동하는 파일 하나짜리 패밀리 형태.
- [woff2 애드온](./27-woff2-addon.md): 가변 `.woff2`에 추가로 필요합니다.
- [페이지의 폰트 재사용](./29-fonts-from-page.md): 페이지의 `font-weight: 100 900` 규칙.
- [한글 폰트 프리셋](./25-korean-font-preset.md): 프리셋에는 Light가 없고 가변 폰트에는 있습니다.
- [Text](./13-text.md): 인스턴스를 고르는 `weight`, `bold`, `semibold`, `italic` 속성.
