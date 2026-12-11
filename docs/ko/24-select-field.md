# SelectField (선택 상자)

> `SelectField`는 PDF 뷰어에서 목록을 열어 하나를 고를 수 있는 칸을 페이지에 놓습니다.

**이 문서에서 배우는 것**

- 이름·높이·선택지 목록이 있는 드롭다운을 더하는 법
- 항목을 미리 선택해 두고, 목록에 없는 값도 입력할 수 있게 하는 법
- 상자 모양을 바꾸고, 잠그고, 라벨과 함께 양식을 배치하는 법

## 무엇인가요

선택 상자는 웹 페이지의 `<select>`처럼 값 하나를 보여 주다가 클릭하면 고를 목록을 여는 PDF 안의 상자입니다. 진짜 PDF 폼 필드이므로, 고른 값은 파일과 함께 저장되고 이름으로 다시 읽을 수 있습니다. behavon-jspdfex는 다른 노드처럼 자리를 재서 놓고 테두리·배경·오른쪽 끝의 작은 회색 삼각형을 벡터로 그리며, 목록과 고른 글자는 뷰어가 그립니다.

답이 정해진 집합 중 하나여야 할 때 씁니다. 요금제, 지역, 부서 같은 것입니다. 자유로운 글은 [TextField](./22-text-field.md)를, 예/아니오는 [CheckBox](./23-check-box.md)를 씁니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, SelectField, downloadPdf } from 'behavon-jspdfex';

const Form = () => (
  <Document title="SelectField">
    <Page p={48}>
      <Col gap={6} w={320}>
        <Text size={12} color="muted">요금제</Text>
        <SelectField name="plan" h={32} options={['Basic', 'Pro', 'Enterprise']} />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Form />, 'select-field.pdf');
```

A4 한 페이지에 작은 라벨이 있고, 그 아래에 너비 320px, 높이 32px의 모서리가 둥근 상자가 얇은 회색 테두리와 오른쪽 끝의 작은 회색 삼각형을 갖고 있습니다. PDF 뷰어에서 열어 상자를 클릭하면 선택지 셋이 나타납니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **이름·높이·선택지를 줍니다.** `name`은 고른 값이 저장되는 키이며, 문서 안에서 하나씩 달라야 합니다. `h`는 px 단위 높이이고 필수입니다. `options`는 문자열 배열이며 그 순서대로 보입니다. 너비는 부모가 주는 공간을 그대로 씁니다. 위 예제가 320px인 이유는 `Col`이 320px이기 때문입니다. `w`나 `flex`로 제어합니다.

2. **항목을 미리 선택합니다.** `value`는 파일을 열었을 때 보이는 항목입니다. `options`에 적힌 그대로 씁니다.

   ```tsx
   <SelectField name="region" h={32} options={['서울', '부산', '대전']} value="부산" />
   ```

3. **목록에 없는 값도 허용합니다.** `editable`을 주면 고르는 대신 상자에 직접 입력할 수도 있습니다.

   ```tsx
   <SelectField name="city" h={32} options={['강남구', '마포구', '송파구']} editable />
   ```

4. **모양과 상태를 바꿉니다.** `fontSize`는 보이는 글자의 px 크기이며 기본값은 테마의 본문 크기입니다. `border`는 다른 상자의 테두리처럼 두께·스타일·색을 적은 문자열이고, `bg`는 상자를 채우고, `radius`는 모서리를 둥글게 합니다(기본 4). `readOnly`는 필드를 보여 주되 바꿀 수 없게 합니다. `required`는 양식 데이터에 필수 항목으로 표시합니다.

   ```tsx
   <SelectField name="styled" h={32} options={plans} value="Pro" border="1.5 solid primary" bg="primary/6" radius={8} />
   <SelectField name="locked" h={32} options={plans} value="Enterprise" readOnly />
   ```

5. **양식을 배치합니다.** 라벨 열을 고정 너비로, 필드 열을 `1fr`로 둔 `Grid`가 라벨과 필드를 맞춰 줍니다. `Row` 안에서는 `w`와 `flex`를 섞어 한 줄에 여러 필드를 놓습니다.

   ```tsx
   <Grid cols="110 1fr" gap={8} align="center">
     <Text size={12} color="muted">부서</Text>
     <SelectField name="formDept" h={30} options={departments} />
     <Text size={12} color="muted">기간</Text>
     <Row gap={8}>
       <SelectField name="formYear" h={30} w={140} options={years} value="2026" />
       <SelectField name="formQuarter" h={30} flex={1} options={quarters} />
     </Row>
   </Grid>
   ```

## 속성

처음 열 줄은 `TextField`·`CheckBox`·`SelectField`가 공유하는 속성입니다.

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `name` | `string` | 필수 | 필드 이름. 고른 값이 저장되는 키입니다. 문서 안에서 하나씩 달라야 합니다. |
| `h` | `number` | 필수 | px 단위 높이. |
| `w` | `number` | 가용 너비 | px 단위 너비. 없으면 부모가 주는 너비만큼 늘어납니다. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 상자의 `flex`와 같습니다. |
| `fontSize` | `number` | 테마 본문 크기 | 보이는 글자의 px 크기. |
| `readOnly` | `boolean` | `false` | 필드를 보여 주되 바꿀 수 없게 합니다. |
| `required` | `boolean` | `false` | 양식 데이터에 필수 항목으로 표시합니다. 일부 뷰어는 강조해 보여 줍니다. |
| `border` | `string` | `'1 solid border'` | behavon-jspdfex가 그리는 테두리: `'두께 스타일 색'`. `'0'`이면 그리지 않습니다. |
| `bg` | `string` | 없음 | behavon-jspdfex가 그리는 채움 색. 16진수 색이나 색 토큰에 `/불투명도`를 붙일 수 있습니다. |
| `radius` | `number` | `4` | px 단위 모서리 반경. |
| `options` | `string[]` | 필수 | 선택지. 이 순서대로 보입니다. |
| `value` | `string` | 없음 | 파일을 열었을 때 보이는 항목. `options`의 한 항목과 정확히 같아야 합니다. |
| `editable` | `boolean` | `false` | 고르는 대신 직접 입력할 수 있게 합니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **`value`를 줬는데 상자가 비어 있습니다.** `value`가 선택지와 정확히 같지 않기 때문입니다. 예를 들어 `"Pro"`에 `"pro"`를 쓴 경우입니다. `options`의 문자열을 그대로 복사하세요.
- **필드가 페이지 너비 전체를 차지합니다.** `w`가 없고 부모가 넓기 때문입니다. `w`나 `flex`를 주거나, 너비를 고정한 `Col` 안에 넣습니다.
- **상자를 클릭해도 목록이 열리지 않습니다.** 뷰어가 PDF 폼을 지원하지 않기 때문입니다. 브라우저 썸네일이나 이미지 변환기는 정적인 상자만 보여 줍니다. Acrobat Reader, Chrome, Firefox, macOS 미리보기(Preview)에서 열어 보세요.
- **읽는 사람이 자기 답을 입력할 수 없습니다.** `editable`이 없기 때문입니다. `editable`을 주거나 빠진 값을 `options`에 더하세요.
- **두 필드가 늘 같은 선택을 보여 줍니다.** `name`이 같기 때문입니다. 이름이 같은 필드는 두 번 보이는 하나의 필드입니다. 각각 다른 이름을 주세요.
- **필드가 없는 같은 페이지보다 PDF가 훨씬 큽니다.** `TextField`와 `SelectField`는 뷰어에서 새로 입력한 글자도 그릴 수 있도록, 페이지에 쓰인 글자만이 아니라 글꼴 전체를 넣습니다. 한국어 프리셋 글꼴이면 필드가 쓰는 글꼴 하나마다 약 1.3MB가 늘어납니다.
- **`unknown color` 오류가 납니다.** `border`나 `bg`에 `red` 같은 CSS 색 이름을 썼기 때문입니다. 16진수 색이나 색 토큰을 쓰세요: `"1 solid danger"`.

## 직접 해보기

- 예제 파일: [examples/guide/24-select-field.tsx](../../examples/guide/24-select-field.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **24 · SelectField**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-24-select-field.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [TextField](./22-text-field.md): 글자를 입력받는 폼 필드.
- [CheckBox](./23-check-box.md): 예/아니오 폼 필드.
- [Grid](./11-grid.md): `cols="110 1fr"`로 라벨과 필드를 맞추는 법.
- [Col과 Row](./08-col-and-row.md): `w`·`flex`·`gap`이 필드의 공간을 정하는 방식.
- [배경·테두리·반경](./10-background-border-radius.md): `border`와 `bg`에 쓰는 테두리 문자열과 `색/불투명도` 표기.
