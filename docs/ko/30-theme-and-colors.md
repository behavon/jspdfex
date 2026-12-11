# Theme and colors (테마와 색)

> 테마는 렌더링 설정의 `theme`으로 넘기는 객체 하나로, 기본 글자 크기·행간·폰트와 모든 노드가 쓸 수 있는 이름 있는 색을 정합니다.

**이 문서에서 배우는 것**

- 문서 전체를 `cleanTheme`·`reportTheme`·`compactTheme` 프리셋 사이에서 바꾸는 법
- 색 토큰(`primary`·`good`·`caution`·`danger`·`muted`·`text`와 세 가지 더)과 `색/불투명도` 표기를 쓰는 법
- `createTheme`으로 자기 테마를 만들고, 테마가 어떤 기본값을 바꾸는지 아는 법

## 무엇인가요

대부분의 속성에는 기본값이 있습니다. `size`가 없는 `Text`는 본문 크기를, `color`가 없는 `Text`는 글자색을, `border`가 없는 폼 필드는 회색 테두리를 받습니다. 이 기본값은 테마에서 옵니다. 테마는 색에 이름도 붙입니다. 이것을 색 토큰이라 하며, 16진수 값 대신 `color="primary"`라고 쓰고 색은 테마에서 한 번만 바꾸면 문서 전체에 적용됩니다.

behavon-jspdfex에는 프리셋이 셋 있습니다. 아무것도 정하지 않으면 `cleanTheme`이 쓰입니다. `reportTheme`은 남색 primary, 조금 작은 글자, 넉넉한 행간을 갖습니다. `compactTheme`은 빽빽한 페이지를 위해 글자가 더 작고 행간이 좁습니다. `createTheme`으로 어느 프리셋 위에든 몇 가지 값만 바꿀 수 있습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, reportTheme, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Theme">
    <Page p={48}>
      <Col gap={8} p={16} bg="surface" border="1 solid border" radius={10}>
        <Text size={11} color="muted">매출</Text>
        <Text size={26} bold color="primary">12억 원</Text>
        <Text>본문은 크기·행간·색을 테마에서 가져옵니다.</Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'theme.pdf', { theme: reportTheme });
```

A4 한 페이지에 연한 회색 카드가 있고, 그 안에 작은 회색 라벨, 큰 남색 숫자, 그리고 13px 진회색 문장이 있습니다. 이 크기와 색이 `reportTheme`의 본문 크기와 글자색입니다. 마지막 줄을 `{ theme: compactTheme }`으로 바꾸면 같은 문장이 11.5px이 됩니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **프리셋을 고릅니다.** `downloadPdf`·`renderPdf`·`renderPdfToBytes`·`measurePdf`의 설정에 `theme`으로 `cleanTheme`·`reportTheme`·`compactTheme` 중 하나를 넘깁니다. `theme`이 없으면 `cleanTheme`이 쓰입니다. 테마는 기본값만 바꿉니다. 노드에 직접 준 값이 항상 우선합니다.

2. **색 토큰을 이름으로 씁니다.** 모든 색 속성이 토큰을 받습니다. `Text`의 `color`, `bg`, `border`의 색 부분, 차트의 `stroke`·`fill`, 표의 머리글 색, 폼 필드의 `border`·`bg`가 그렇습니다. 토큰과 `cleanTheme`·`reportTheme`에서의 값은 다음과 같습니다.

   | 토큰 | 용도 | clean | report |
   | --- | --- | --- | --- |
   | `primary` | 브랜드 색, 제목, 링크, 차트 선 | `#2E5DCC` | `#1E3A8A` |
   | `good` | 긍정 상태 | `#1D82FF` | 같음 |
   | `caution` | 주의 상태 | `#F59E0B` | 같음 |
   | `danger` | 오류 상태 | `#E11D48` | 같음 |
   | `muted` | 보조 글, 설명 글 | `#666666` | `#6B7280` |
   | `text` | 본문(`Text`의 기본 색) | `#333333` | `#1F2937` |
   | `surface` | 연한 카드 배경 | `#F6F7FB` | `#F8FAFC` |
   | `border` | 기본 선과 필드 테두리 | `#D8D8D8` | `#CBD5E1` |
   | `inverse` | 어두운 배경 위의 글 | `#FFFFFF` | 같음 |

   `compactTheme`의 색은 `cleanTheme`과 같습니다.

3. **`색/불투명도`로 반투명하게 합니다.** 토큰이나 16진수 색 뒤에 빗금과 0~100 백분율을 적습니다. `primary/10`은 primary 색을 10% 불투명도로, `#2E5DCC/80`은 80%로 칠합니다. 글자색과 어울리는 연한 배경을 만드는 보통의 방법입니다.

   ```tsx
   <Col px={8} py={3} bg="good/12" radius={6}>
     <Text size={10} bold color="good">정상</Text>
   </Col>
   ```

4. **자기 테마를 만듭니다.** `createTheme(overrides, base)`는 `base`(기본 `cleanTheme`)를 복사한 뒤 바꿀 값을 적용합니다. `colors`는 병합되므로 토큰 하나만 바꾸거나 새 이름을 더할 수 있고, `font`·`spacing`은 항목별로 병합되어, 지정한 항목만 기본값을 덮어씁니다.

   ```tsx
   import { createTheme, reportTheme } from 'behavon-jspdfex';

   const brand = createTheme({
     name: 'brand',
     colors: { primary: '#7C3AED', accent: '#0EA5E9' },
     font: { body: 13, family: 'Inter' },
   }, reportTheme);

   await downloadPdf(<Report />, 'brand.pdf', { theme: brand });
   ```

   `accent` 같은 새 토큰은 모든 색 속성에서 쓸 수 있지만, 문서를 그 테마로 렌더링할 때만 그렇습니다.

5. **테마가 무엇을 바꾸는지 알아 둡니다.** `font.body`는 `size`가 없는 `Text`와 폼 필드에 입력하는 글자의 크기입니다. `font.small`은 표 머리글·셀과 필드 안내 문구의 크기입니다. `font.caption`은 각주의 크기입니다. `font.lineHeight`는 `lineHeight`가 없는 `Text`의 행간입니다. `font.family`는 `font`를 정하지 않은 모든 것의 폰트입니다. `colors.text`는 `color`가 없는 `Text`의 색이고, `colors.border`는 필드의 기본 테두리입니다. `font.heading`·`font.title`과 `spacing` 값은 직접 읽어 쓰라고 테마에 들어 있는 값이며, 내장 노드가 스스로 적용하지는 않습니다.

   ```tsx
   <Text size={brand.font.heading} bold>분기 보고서</Text>
   ```

6. **16진수보다 토큰을 씁니다.** `#2E5DCC` 같은 16진수 색은 어떤 테마에서도 같게 보입니다. 테마 전환이 적용되길 바라는 곳에는 `primary`라고 쓰고, 로고처럼 절대 바뀌면 안 되는 색에만 16진수를 남겨 두세요.

## 옵션

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `theme` (렌더링 설정) | `PdfTheme` | `cleanTheme` | 문서를 렌더링할 테마. 프리셋이나 `createTheme`의 결과. |
| `name` | `string` | 바탕 테마의 이름 | 테마의 이름표. 어디에도 그려지지 않습니다. |
| `colors` | `Record<string, string>` | 바탕 테마의 토큰 | 토큰 이름 → 16진수 색. 바탕과 병합되므로 항목 하나는 토큰 하나를 바꾸고, 새 키는 토큰을 더합니다. |
| `font.family` | `string` | 웹 폰트 프리셋 또는 Helvetica | `font`를 정하지 않은 모든 노드의 폰트. `webFonts`로 불러온 패밀리나 PDF 내장 폰트여야 합니다. |
| `font.body` | `number` | `14` | `size`가 없는 `Text`와 폼 필드 글자의 px 크기. |
| `font.small` | `number` | `12` | 표 머리글·셀과 필드 안내 문구의 px 크기. |
| `font.caption` | `number` | `11` | 각주의 px 크기. |
| `font.heading`, `font.title` | `number` | `18`, `28` | 자기 제목에 쓰라고 테마 객체에서 읽을 수 있는 크기. 노드가 스스로 적용하지는 않습니다. |
| `font.lineHeight` | `number` | `1.38` | `lineHeight`가 없는 `Text`의 행간. 크기의 배수. |
| `spacing.gap`, `spacing.pad`, `spacing.radius` | `number` | `12`, `16`, `8` | 자기 레이아웃에 쓰라고 테마 객체에서 읽을 수 있는 값. 노드가 스스로 적용하지는 않습니다. |

표의 기본값은 `cleanTheme`의 값입니다. `reportTheme`은 글자 크기 13 / 11 / 10 / 16 / 24, 행간 1.45, 간격 14 / 20 / 10을 쓰고, `compactTheme`은 11.5 / 10 / 9 / 14 / 20, 1.3, 8 / 10 / 6을 씁니다.

## 자주 하는 실수

- **테마를 바꿔도 아무것도 달라지지 않습니다.** 모든 `Text`에 `size`와 `color`를 주고 모든 상자에 16진수 색을 썼기 때문입니다. 기본값으로 충분한 곳의 `size`·`color`를 빼고, 16진수를 토큰으로 바꾸세요.
- **`unknown color "accent"` 오류가 납니다.** 지금 쓰는 테마에 없는 토큰을 문서가 쓰기 때문입니다. `createTheme`으로 더하고 그 테마를 같은 렌더링 호출에 넘기세요. 플레이그라운드에서는 Theme 선택이 테마를 대체하므로 내장 토큰 아홉 개만 있습니다.
- **`invalid color alpha` 오류가 납니다.** 불투명도를 `primary/0.5`처럼 소수로 썼기 때문입니다. 0~100 백분율로 쓰세요: `primary/50`.
- **`font.family`를 정한 뒤 한글이 다른 폰트로 바뀝니다.** 그 패밀리가 불러와지지 않았기 때문입니다. `webFonts`로 불러오거나, `font.family`를 빼서 한글 프리셋이 기본으로 남게 하세요.
- **`compactTheme`을 써도 간격과 모서리가 좁아지지 않습니다.** `spacing`은 어느 노드도 적용하지 않습니다. `gap={compactTheme.spacing.gap}`처럼 직접 읽거나 `gap`을 직접 정하세요.

## 직접 해보기

- 예제 파일: [examples/guide/30-theme-and-colors.tsx](../../examples/guide/30-theme-and-colors.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **30 · Theme and colors**를 고릅니다. 그곳의 **Theme** 선택이 예제의 `config.theme`을 대체하므로, clean·report·compact로 바꿔 가며 토큰과 크기가 달라지는 것을 볼 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-30-theme-and-colors.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Text](./13-text.md): 기본값이 테마에서 오는 `size`·`color`·`lineHeight` 속성.
- [배경·테두리·반경](./10-background-border-radius.md): `bg`와 `border`가 토큰과 `색/불투명도`를 받는 자리.
- [폰트 매니페스트](./26-font-manifest.md): `font.family`에 적은 패밀리를 불러오는 법.
- [렌더링 API](./35-rendering-api.md): `theme`이 든 설정을 받는 렌더링 호출.
- [Table](./16-table.md): `font.small`을 따르는 머리글·셀 크기.
