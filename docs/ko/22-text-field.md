# TextField (텍스트 입력란)

> `TextField`는 PDF 뷰어에서 직접 글자를 입력할 수 있는 칸을 페이지에 놓습니다.

**이 문서에서 배우는 것**

- 이름·높이·회색 안내 문구가 있는 입력란을 더하는 법
- 값을 미리 채우고, 여러 줄을 허용하고, 글자 수를 제한하고, 잠그는 법
- 상자 모양을 바꾸고 라벨과 함께 양식 전체를 배치하는 법

## 무엇인가요

텍스트 입력란은 웹 페이지의 입력 칸처럼 PDF 안에서 클릭해 글자를 적을 수 있는 상자입니다. 진짜 PDF 폼 필드이므로, 입력한 글은 파일과 함께 저장되고 이름으로 다시 읽을 수 있습니다. behavon-jspdfex는 다른 노드처럼 자리를 재서 놓고 테두리와 배경을 벡터로 그리며, 입력한 글자는 뷰어가 그립니다.

내려받은 뒤 사람이 채우는 양식에 씁니다. 신청서, 점검표, 주문서 같은 것입니다. 바뀌지 않는 글은 `Text`를 씁니다. 폼 필드는 두 종류가 더 있습니다. 예/아니오는 [CheckBox](./23-check-box.md), 목록에서 고르기는 [SelectField](./24-select-field.md)입니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, TextField, downloadPdf } from 'behavon-jspdfex';

const Form = () => (
  <Document title="TextField">
    <Page p={48}>
      <Col gap={6} w={320}>
        <Text size={12} color="muted">이름</Text>
        <TextField name="fullName" h={32} placeholder="이름을 입력하세요" />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Form />, 'text-field.pdf');
```

A4 한 페이지에 작은 라벨이 있고, 그 아래에 너비 320px, 높이 32px의 모서리가 둥근 상자가 얇은 회색 테두리와 회색 안내 문구를 담고 있습니다. PDF 뷰어에서 열어 상자를 클릭하면 글자를 입력할 수 있습니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **이름과 높이를 줍니다.** `name`은 입력한 글이 저장되는 키이며, 문서 안에서 하나씩 달라야 합니다. `h`는 px 단위 높이이고 필수입니다. 필드에는 잴 내용이 없기 때문입니다. 너비는 부모가 주는 공간을 그대로 씁니다. 위 예제가 320px인 이유는 `Col`이 320px이기 때문입니다. `w`나 `flex`로 제어합니다.

2. **입력 전까지 안내 문구를 보여 줍니다.** `placeholder`는 behavon-jspdfex가 상자 안에 회색 글자로 그리며, `value`가 비어 있을 때만 보입니다. 필드 속성이 아니라 그림이므로, 페이지를 다시 그리지 않는 뷰어에서는 입력한 글자 밑에 남아 보일 수 있습니다.

3. **값을 미리 채우고 정렬합니다.** `value`는 필드가 처음부터 담고 있는 글입니다. `align`은 글을 `left`·`center`·`right`에 놓습니다. 숫자에는 오른쪽 맞춤이 어울립니다.

   ```tsx
   <TextField name="amount" h={32} value="1,250,000" align="right" />
   ```

4. **여러 줄을 허용합니다.** `multiline`을 주면 글이 상자 안에서 줄바꿈되고 스크롤됩니다. `h`를 넉넉히 줍니다. 서너 줄이면 88px 정도입니다.

5. **제한하고 잠급니다.** `maxLength`는 글자 수 상한입니다. `required`는 양식 데이터에 필수 항목으로 표시합니다. `readOnly`는 필드를 보여 주되 바꿀 수 없게 합니다. `fontSize`는 입력 글자의 px 크기이며 기본값은 테마의 본문 크기입니다.

   ```tsx
   <Row gap={10}>
     <TextField name="zip" h={32} w={110} maxLength={5} placeholder="우편번호" />
     <TextField name="email" h={32} flex={1} required placeholder="이메일 (필수)" />
   </Row>
   ```

6. **상자 모양을 바꿉니다.** `border`는 다른 상자의 테두리처럼 두께·스타일·색을 적은 문자열입니다: `"1.5 solid primary"`. `"0"`이면 테두리를 그리지 않습니다. `bg`는 상자를 채우고 `radius`는 모서리를 둥글게 합니다(기본 4). 인쇄 양식의 밑줄 모양을 내려면 테두리를 없애고 `borderBottom`이 있는 `Col`에 넣습니다.

   ```tsx
   <Col borderBottom="1 solid text" justify="end">
     <TextField name="signature" h={28} border="0" />
   </Col>
   ```

7. **양식을 배치합니다.** 라벨 열을 고정 너비로, 필드 열을 `1fr`로 둔 `Grid`가 라벨과 필드를 맞춰 줍니다. `Row` 안에서는 `w`와 `flex`를 섞어 한 줄을 여러 필드로 나눕니다.

   ```tsx
   <Grid cols="110 1fr" gap={8} align="center">
     <Text size={12} color="muted">성명</Text>
     <TextField name="formName" h={30} />
     <Text size={12} color="muted">주소</Text>
     <Row gap={8}>
       <TextField name="formCity" h={30} flex={2} />
       <TextField name="formState" h={30} flex={1} />
       <TextField name="formZip" h={30} w={110} maxLength={5} />
     </Row>
   </Grid>
   ```

## 속성

처음 열 줄은 `TextField`·`CheckBox`·`SelectField`가 공유하는 속성입니다.

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `name` | `string` | 필수 | 필드 이름. 입력한 값이 저장되는 키입니다. 문서 안에서 하나씩 달라야 합니다. |
| `h` | `number` | 필수 | px 단위 높이. |
| `w` | `number` | 가용 너비 | px 단위 너비. 없으면 부모가 주는 너비만큼 늘어납니다. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 상자의 `flex`와 같습니다. |
| `fontSize` | `number` | 테마 본문 크기 | 입력 글자의 px 크기. |
| `readOnly` | `boolean` | `false` | 필드를 보여 주되 바꿀 수 없게 합니다. |
| `required` | `boolean` | `false` | 양식 데이터에 필수 항목으로 표시합니다. 일부 뷰어는 강조해 보여 줍니다. |
| `border` | `string` | `'1 solid border'` | behavon-jspdfex가 그리는 테두리: `'두께 스타일 색'`. `'0'`이면 그리지 않습니다. |
| `bg` | `string` | 없음 | behavon-jspdfex가 그리는 채움 색. 16진수 색이나 색 토큰에 `/불투명도`를 붙일 수 있습니다. |
| `radius` | `number` | `4` | px 단위 모서리 반경. |
| `value` | `string` | `''` | 필드가 처음부터 담고 있는 글. |
| `placeholder` | `string` | 없음 | `value`가 비어 있을 때 그리는 회색 안내 문구. 값과 같은 쪽으로 맞춥니다(`align`). `fontSize`로 그리고, `fontSize`가 없으면 테마의 작은 글자 크기로 그립니다. 기본 폰트에 없는 글자는 `webFonts`의 다른 패밀리로 그립니다. |
| `multiline` | `boolean` | `false` | 글이 여러 줄로 줄바꿈되게 합니다. |
| `maxLength` | `number` | 없음 | 최대 글자 수. |
| `align` | `'left' \| 'center' \| 'right'` | 뷰어 기본 | 상자 안 글의 가로 위치. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **필드가 페이지 너비 전체를 차지합니다.** `w`가 없고 부모가 넓기 때문입니다. `w`나 `flex`를 주거나, 너비를 고정한 `Col` 안에 넣습니다.
- **상자는 그려졌는데 클릭해도 아무 일이 없습니다.** 뷰어가 PDF 폼을 지원하지 않기 때문입니다. 브라우저 미리보기 썸네일이나 이미지 변환기는 정적인 상자만 보여 줍니다. Acrobat Reader, Chrome, Firefox, 미리보기에서 열어 보세요.
- **두 필드가 늘 같은 글을 보여 줍니다.** `name`이 같기 때문입니다. 이름이 같은 필드는 두 번 보이는 하나의 필드입니다. 데이터로 만든 이름처럼 각각 다른 이름을 주세요: `` name={`score_${row.id}`} ``.
- **입력한 뒤에도 안내 문구가 보입니다.** 안내 문구는 그림이고, 그 뷰어가 페이지를 다시 그리지 않기 때문입니다. 안내 문구를 필드 옆 `Text` 라벨로 옮기세요.
- **입력한 글자가 잘립니다.** `fontSize`가 `h`에 비해 크기 때문입니다. `fontSize`를 낮추거나 `h`를 높이세요. 기본 크기에는 높이 32px이 맞습니다.
- **필드가 없는 같은 페이지보다 PDF가 훨씬 큽니다.** `TextField`와 `SelectField`는 뷰어에서 새로 입력한 글자도 그릴 수 있도록, 페이지에 쓰인 글자만이 아니라 글꼴 전체를 넣습니다. 한국어 프리셋 글꼴이면 필드가 쓰는 글꼴 하나마다 약 1.3MB가 늘어납니다.
- **`unknown color` 오류가 납니다.** `border`나 `bg`에 `red` 같은 CSS 색 이름을 썼기 때문입니다. 16진수 색이나 색 토큰을 쓰세요: `"1 solid danger"`.

## 직접 해보기

- 예제 파일: [examples/guide/22-text-field.tsx](../../examples/guide/22-text-field.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **22 · TextField**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-22-text-field.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [CheckBox](./23-check-box.md): 예/아니오 폼 필드.
- [SelectField](./24-select-field.md): 목록에서 고르는 폼 필드.
- [Grid](./11-grid.md): `cols="110 1fr"`로 라벨과 필드를 맞추는 법.
- [Col과 Row](./08-col-and-row.md): `w`·`flex`·`gap`이 필드의 공간을 정하는 방식.
- [배경·테두리·반경](./10-background-border-radius.md): `border`와 `bg`에 쓰는 테두리 문자열과 `색/불투명도` 표기.
