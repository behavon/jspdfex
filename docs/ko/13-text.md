# Text (글자)

> `Text`는 주어진 너비 안에서 줄을 바꾸며 글자를 그립니다. 크기, 굵기, 색, 정렬, 줄 수 제한을 정할 수 있습니다.

**이 문서에서 배우는 것**

- 글자의 크기·굵기·색을 정하는 법
- 왼쪽·가운데·오른쪽·양쪽 정렬과 세로 위치를 정하는 법
- 줄 높이를 조절하고, 긴 글을 정해진 줄 수에서 자르는 법

## 무엇인가요

behavon-jspdfex PDF의 모든 글자는 `Text` 노드가 그립니다. 자식은 문자열입니다(숫자는 문자열로 바뀝니다). 글자는 부모가 주는 너비에 맞춰 자동으로 줄을 바꾸고, 높이는 줄 수 × 줄 높이입니다. 속성이 없으면 테마 기본값을 씁니다. 크기 14px(px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요), `text` 색 토큰, 크기의 1.38배 줄 높이입니다. 한글은 설정 없이 동작합니다. 한글 폰트가 자동으로 붙습니다([한글 폰트 프리셋](./25-korean-font-preset.md)을 보세요).

이 문서는 한 가지 스타일의 `Text` 하나를 다룹니다. 문장 안의 몇 단어만 바꾸려면 [리치 텍스트](./14-rich-text.md)를 보세요.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Text">
    <Page p={48}>
      <Col gap={6} w={320}>
        <Text size={20} bold color="primary">월간 요약</Text>
        <Text size={12} color="muted" lineHeight={1.5} maxLines={3}>
          지난달 평균 p95 지연 시간은 142 ms로 전월보다 18.4% 줄었습니다.
          서울 리전은 109 ms, 버지니아 리전은 263 ms를 기록했습니다.
        </Text>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'text.pdf');
```

A4 한 페이지에 파란 굵은 제목이 있고, 그 아래에 너비 320px의 회색 단락이 최대 세 줄로 감겨 있습니다.

## 하나씩 살펴보기

1. **크기와 색을 정합니다.** `size`는 px 단위 글자 크기입니다. `color`는 `#1D4ED8` 같은 16진수 색이나 `muted`, `primary`, `danger` 같은 색 토큰입니다([테마와 색](./30-theme-and-colors.md)을 보세요).

2. **굵기를 고릅니다.** `bold`와 `semibold`는 단축 속성입니다. `weight`는 숫자나 단어를 받습니다. `700` 이상은 bold, `600`은 semibold, `500`은 medium, `300` 이하는 light입니다. `'normal'`, `'medium'`, `'semibold'`, `'bold'` 단어도 됩니다. `bold`가 `semibold`보다, 둘이 `weight`보다 우선합니다. `italic`은 폰트의 이탤릭 스타일을 요청합니다. 폰트에 이탤릭이 없으면(한글 프리셋에는 없습니다) 글자는 그대로 서 있습니다.

   ```tsx
   <Text bold>굵게</Text>
   <Text semibold>중간 굵기</Text>
   <Text weight={500}>medium</Text>
   ```

3. **줄을 정렬합니다.** `align`은 `left`(기본), `center`, `right`, `justify` 중 하나입니다. `justify`는 마지막 줄을 뺀 모든 줄을 전체 너비로 늘립니다. 정렬은 부모가 주는 너비 안에서 일어나므로, `Col` 안의 가운데 정렬 글자는 열의 가운데에 놓입니다. 너비를 직접 정하려면 `w`를 줍니다.

4. **세로 위치를 정합니다.** `valign`은 `top`(기본), `middle`, `bottom` 중 하나입니다. 부모가 글자에 필요한 것보다 큰 높이를 줄 때만 의미가 있습니다. `h`가 고정된 `Row`나 `Grid` 셀이 그런 경우입니다. `Col` 안에서는 글자가 정확히 자기 높이만 받으므로 `valign`이 보이는 효과를 내지 않습니다.

   ```tsx
   <Row h={64} px={10} bg="surface">
     <Text valign="middle">세로 가운데</Text>
   </Row>
   ```

5. **줄 높이를 정합니다.** `lineHeight`는 크기의 배수입니다. `1.2`는 빽빽하고 `1.8`은 넉넉합니다. 기본값은 테마에서 옵니다(1.38). 각 줄은 그 줄에서 가장 큰 크기 × `lineHeight`만큼 높습니다.

6. **줄 수를 제한합니다.** `maxLines={2}`는 두 줄만 남기고 둘째 줄 끝에 말줄임을 붙입니다. 기본 말줄임은 점 세 개 `...`이고, `ellipsis="…"`는 한 글자 기호를 대신 씁니다. 글이 이미 들어맞으면 아무것도 바뀌지 않습니다.

7. **줄바꿈을 끕니다.** `wrap={false}`는 글을 한 줄에 둡니다(문자열 안의 `\n`은 여전히 새 줄을 시작합니다). 가용 너비보다 넓은 줄은 `HORIZONTAL_OVERFLOW` 진단을 보고합니다([넘침 진단](./31-overflow-diagnostics.md)을 보세요). 줄바꿈이 켜져 있을 때 줄은 공백에서 바뀝니다. 줄바꿈 없는 공백(`\u00A0`)에서는 바뀌지 않습니다. 스팬의 경계는 줄을 바꾸는 자리가 아니어서 `ab<Text bold>cd</Text>`는 한 낱말로 남습니다. 닫는 문장부호와 각주 번호는 앞 글자와 같은 줄에, 여는 괄호는 뒤 글자와 같은 줄에 남습니다.

8. **`Row` 안에서 크기를 정합니다.** `Row` 안에서 글자는 내용만큼만 넓습니다. 고정 너비는 `w`로, 형제와 남는 공간을 나누려면 `flex`로 줍니다.

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `children` | 문자열, 숫자 | – | 그릴 글자. 중첩한 `Text` 노드는 스팬입니다. [리치 텍스트](./14-rich-text.md)를 보세요. |
| `size` | `number` | 테마 본문 크기(14) | px 단위 글자 크기. |
| `color` | `string` | `'text'` | 16진수 색 또는 색 토큰. |
| `bold` | `boolean` | `false` | 굵은 글자. `semibold`와 `weight`보다 우선합니다. |
| `semibold` | `boolean` | `false` | 중간 굵기. `weight`보다 우선합니다. |
| `weight` | `number \| 'normal' \| 'medium' \| 'semibold' \| 'bold'` | `'normal'` | 숫자(`700` bold, `600` semibold, `500` medium, `300` light) 또는 단어로 쓴 굵기. |
| `italic` | `boolean` | `false` | 폰트에 있을 때 이탤릭 스타일. |
| `font` | `string` | 테마 패밀리 | `webFonts`의 패밀리 이름 또는 이미 등록된 폰트. [폰트 매니페스트](./26-font-manifest.md)를 보세요. |
| `align` | `'left' \| 'center' \| 'right' \| 'justify'` | `'left'` | 각 줄의 가로 정렬. |
| `valign` | `'top' \| 'middle' \| 'bottom'` | `'top'` | 더 높은 부모(`h`가 있는 `Row`, `Grid` 셀) 안에서의 세로 위치. |
| `lineHeight` | `number` | 테마 줄 높이(1.38) | 크기의 배수로 쓴 줄 높이. |
| `maxLines` | `number` | 제한 없음 | 최대 줄 수. 남긴 마지막 줄 끝에 말줄임이 붙습니다. |
| `ellipsis` | `string` | `'...'` | `maxLines`가 글을 자를 때 붙이는 글자. |
| `wrap` | `boolean` | `true` | `false`면 `\n`마다 한 줄. |
| `underline`, `link` | | | 밑줄과 클릭 가능한 링크. [리치 텍스트](./14-rich-text.md)를 보세요. |
| `w` | `number` | 가용 너비 | px 단위 고정 너비. |
| `flex` | `number` | – | `Row` 안에서 남는 공간을 나눠 갖는 비율. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **`align="center"`가 아무 효과가 없어 보입니다.** 글자가 `Row` 안에 있어서 단어 너비만큼만 넓고, 움직일 공간이 없습니다. `w`나 `flex`를 주거나 `Col`에 넣습니다.
- **`valign`이 효과가 없습니다.** 부모가 `Col`이어서 글자에 정확히 자기 높이만 줍니다. `h`가 고정된 `Row`나 `Grid` 셀을 씁니다.
- **굵게가 보통과 같아 보입니다.** 폰트 패밀리에 bold 파일이 없습니다. `webFonts` 매니페스트에 `bold` 항목을 추가합니다. 한글 프리셋에는 이미 있습니다([폰트 매니페스트](./26-font-manifest.md)를 보세요).
- **`italic`이 서 있는 글자로 보입니다.** 폰트에 이탤릭 스타일이 없어서 보통(기울지 않은) 스타일을 썼습니다. 이탤릭이 있는 패밀리를 로드합니다.
- **말줄임이 나오지 않습니다.** 글이 `maxLines` 안에 들어가서 잘린 것이 없습니다. 말줄임은 줄이 버려질 때만 붙습니다.
- **줄 사이가 예상보다 넓습니다.** 그 줄의 한 단어(스팬)가 더 큰 `size`를 가져서, 줄 전체가 그 크기 × `lineHeight`로 커졌습니다.

## 직접 해보기

- 예제 파일: [examples/guide/13-text.tsx](../../examples/guide/13-text.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **13 · Text**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-13-text.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [리치 텍스트](./14-rich-text.md): `Text` 하나 안의 스팬, 밑줄, 링크.
- [Footnote](./15-footnote.md): 글자 안의 위첨자 번호와 페이지 하단의 각주.
- [테마와 색](./30-theme-and-colors.md): 색 토큰과 기본 크기·줄 높이.
- [한글 폰트 프리셋](./25-korean-font-preset.md): 폰트 파일 없이 한글이 동작하는 이유.
- [Col과 Row](./08-col-and-row.md): 부모가 글자의 너비를 정하는 방식.
