# CheckBox (체크박스)

> `CheckBox`는 PDF 뷰어에서 클릭해 켜고 끌 수 있는 작은 네모 칸을 페이지에 놓습니다.

**이 문서에서 배우는 것**

- 이름이 있는 체크박스를 더하고 옆에 라벨을 두는 법
- 처음부터 체크된 상태로 두고, 크기와 모양을 바꾸고, 잠그는 법
- 배열로 체크박스 묶음을 만들고 하나씩 다른 이름을 주는 법

## 무엇인가요

체크박스는 웹 페이지의 체크박스처럼 PDF 안에서 클릭해 켜짐과 꺼짐을 바꾸는 네모 칸입니다. 진짜 PDF 폼 필드이므로, 상태는 파일과 함께 저장되고 이름으로 다시 읽을 수 있습니다. behavon-jspdfex는 다른 노드처럼 자리를 재서 놓고 테두리와 배경을 벡터로 그리며, 체크 표시는 뷰어가 그립니다.

내려받은 뒤 사람이 채우는 양식의 예/아니오 항목에 씁니다. 동의 문구, 점검표, 선택지 목록 같은 것입니다. 글자를 입력받으려면 [TextField](./22-text-field.md)를, 목록에서 하나를 고르게 하려면 [SelectField](./24-select-field.md)를 씁니다.

## 가장 작은 예제

```tsx
import { Document, Page, Row, Text, CheckBox, downloadPdf } from 'behavon-jspdfex';

const Form = () => (
  <Document title="CheckBox">
    <Page p={48}>
      <Row gap={8} align="center">
        <CheckBox name="agree" />
        <Text size={12}>이용 약관에 동의합니다</Text>
      </Row>
    </Page>
  </Document>
);

await downloadPdf(<Form />, 'check-box.pdf');
```

A4 한 페이지에 얇은 회색 테두리와 둥근 모서리의 18px 네모 칸이 있고, 그 오른쪽에 문장이 있습니다. PDF 뷰어에서 열어 네모 칸을 클릭하면 체크 표시가 나타납니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **이름과 라벨을 줍니다.** `name`은 켜짐/꺼짐 상태가 저장되는 키이며, 문서 안에서 하나씩 달라야 합니다. 체크박스에는 자기 글자가 없으므로, 위처럼 `align="center"`인 `Row` 안에 `Text`를 나란히 둡니다. 네모 칸의 한 변은 기본 18px입니다.

2. **처음부터 체크된 상태로 둡니다.** `checked`는 파일을 열었을 때의 상태를 정합니다. 읽는 사람은 여전히 바꿀 수 있습니다.

   ```tsx
   <CheckBox name="newsletter" checked />
   ```

3. **크기와 모양을 바꿉니다.** `w`는 px 단위 한 변 길이입니다. `h`의 기본값은 `w`이므로 `w`만 주면 정사각형이 됩니다. `radius`는 모서리를 둥글게 합니다(기본 3). 한 변의 절반을 주면 원이 됩니다.

   ```tsx
   <CheckBox name="small" w={12} />
   <CheckBox name="round" w={28} radius={14} />
   ```

4. **모양과 상태를 바꿉니다.** `border`는 다른 상자의 테두리처럼 두께·스타일·색을 적은 문자열이고, `bg`는 네모 칸을 채웁니다. `readOnly`는 칸을 보여 주되 바꿀 수 없게 합니다. `required`는 양식 데이터에 필수 항목으로 표시합니다.

   ```tsx
   <CheckBox name="styled" checked border="1.5 solid primary" bg="primary/8" />
   <CheckBox name="locked" checked readOnly />
   ```

5. **데이터로 묶음을 만듭니다.** 배열을 돌면서 칸마다 자기 `name`을 줍니다. 데이터의 키를 쓰면 좋습니다. 이름이 같은 칸은 여러 번 보이는 하나의 필드여서 함께 켜지고 꺼집니다.

   ```tsx
   <Grid cols="repeat(2, 1fr)" gap={8}>
     {options.map((o) => (
       <Row gap={8} align="center">
         <CheckBox name={`opt_${o.key}`} checked={o.checked} />
         <Text size={12}>{o.label}</Text>
       </Row>
     ))}
   </Grid>
   ```

## 속성

처음 열 줄은 `TextField`·`CheckBox`·`SelectField`가 공유하는 속성이며, 표에 적힌 기본값은 `CheckBox`의 값입니다.

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `name` | `string` | 필수 | 필드 이름. 켜짐/꺼짐 상태가 저장되는 키입니다. 문서 안에서 하나씩 달라야 합니다. |
| `h` | `number` | `w`와 같음 | px 단위 높이. 정사각형이면 생략합니다. |
| `w` | `number` | `18` | px 단위 너비이자 네모 칸의 한 변 길이. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 상자의 `flex`와 같습니다. |
| `fontSize` | `number` | 테마 본문 크기 | 뷰어가 그리는 체크 표시의 px 크기. |
| `readOnly` | `boolean` | `false` | 칸을 보여 주되 바꿀 수 없게 합니다. |
| `required` | `boolean` | `false` | 양식 데이터에 필수 항목으로 표시합니다. 일부 뷰어는 강조해 보여 줍니다. |
| `border` | `string` | `'1 solid border'` | behavon-jspdfex가 그리는 테두리: `'두께 스타일 색'`. `'0'`이면 그리지 않습니다. |
| `bg` | `string` | 없음 | behavon-jspdfex가 그리는 채움 색. 16진수 색이나 색 토큰에 `/불투명도`를 붙일 수 있습니다. |
| `radius` | `number` | `3` | px 단위 모서리 반경. 한 변의 절반이면 원이 됩니다. |
| `checked` | `boolean` | `false` | 파일을 열었을 때 칸의 상태. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **라벨이 칸 옆이 아니라 아래에 놓입니다.** 칸과 `Text`가 세로로 쌓는 `Col`이나 `Page`의 바로 아래 자식이기 때문입니다. 둘을 `align="center"`인 `Row` 안에 넣으세요.
- **여러 칸이 함께 켜지고 꺼집니다.** `name`이 같기 때문입니다. 데이터로 만든 이름처럼 칸마다 다른 이름을 주세요: `` name={`opt_${o.key}`} ``.
- **칸이 직사각형입니다.** `h`에 `w`와 다른 값을 줬기 때문입니다. `h`를 빼세요. 기본값이 `w`입니다.
- **클릭해도 아무 일이 없습니다.** `readOnly`가 켜져 있거나, 뷰어가 PDF 폼을 지원하지 않기 때문입니다. 브라우저 썸네일이나 이미지 변환기는 정적인 네모만 보여 줍니다. Acrobat Reader, Chrome, Firefox, macOS 미리보기(Preview)에서 열어 보세요.
- **`unknown color` 오류가 납니다.** `border`나 `bg`에 `red` 같은 CSS 색 이름을 썼기 때문입니다. 16진수 색이나 색 토큰을 쓰세요: `"1 solid danger"`.

## 직접 해보기

- 예제 파일: [examples/guide/23-check-box.tsx](../../examples/guide/23-check-box.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **23 · CheckBox**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-23-check-box.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [TextField](./22-text-field.md): 글자를 입력받는 폼 필드.
- [SelectField](./24-select-field.md): 목록에서 고르는 폼 필드.
- [Col과 Row](./08-col-and-row.md): `align="center"`인 `Row`가 칸과 라벨을 한 줄에 맞추는 방식.
- [Grid](./11-grid.md): 체크박스 묶음을 여러 열로 배치하는 법.
- [배경·테두리·반경](./10-background-border-radius.md): `border`와 `bg`에 쓰는 테두리 문자열과 `색/불투명도` 표기.
