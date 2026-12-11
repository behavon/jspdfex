# Col and Row (세로·가로 상자)

> `Col`은 자식을 위에서 아래로, `Row`는 왼쪽에서 오른쪽으로 쌓습니다. `gap`, `flex`, `justify`, `align`, `wrap`, `reverse`, `divider`가 자식이 공간을 나누는 방식을 정합니다.

**이 문서에서 배우는 것**

- 상자를 일정한 간격으로 세로나 가로로 쌓는 법
- `w`와 `flex`로 자식에 고정 너비나 남는 공간의 비율을 주는 법
- 두 축에서 자식의 위치를 정하고, 줄바꿈하고, 순서를 뒤집고, 사이에 선을 그리는 법

## 무엇인가요

behavon-jspdfex의 거의 모든 레이아웃은 `Col`과 `Row`의 트리입니다. `Col`은 자식을 아래로 차례로 놓고, `Row`는 옆으로 나란히 놓습니다. 자식이 따라가는 방향이 주축(`Col`은 세로, `Row`는 가로)이고, 다른 방향이 교차축입니다. 자식 사이의 공간인 `gap`은 px(behavon-jspdfex의 가상 픽셀. [크기와 간격](./09-sizes-and-spacing.md)을 보세요) 단위 숫자입니다.

`w`가 없는 자식은 두 컨테이너에서 다르게 동작합니다. `Col` 안에서는 `Col`의 너비 전체로 늘어납니다. `Row` 안에서는 `w`나 `flex`를 주지 않으면 내용 너비만큼만 차지합니다. 이 규칙 하나만 기억하면 대부분의 레이아웃이 제자리를 찾습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Row, Text, downloadPdf } from 'behavon-jspdfex';

const Card = () => (
  <Document title="Col and Row">
    <Page p={48}>
      <Col gap={8} p={16} border="1 solid border" radius={8}>
        <Row gap={12} justify="between" align="center">
          <Text size={16} bold>월간 보고서</Text>
          <Text size={11} color="muted">2026-12</Text>
        </Row>
        <Text size={12}>매출은 8% 늘었고 비용은 그대로였습니다.</Text>
        <Row gap={8}>
          <Row flex={1} h={24} bg="primary/15" radius={4} />
          <Row flex={3} h={24} bg="good/15" radius={4} />
        </Row>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Card />, 'col-row.pdf');
```

페이지 콘텐츠 너비만큼 넓은 테두리 카드가 생깁니다. 안에는 같은 줄의 왼쪽에 제목, 오른쪽에 날짜가 놓이고, 문장 하나가 이어지고, 색 막대 두 개가 너비를 1:3으로 나눕니다.

## 하나씩 살펴보기

1. **`Col`로 쌓고 `gap`으로 띄웁니다.** `Col`의 자식은 위에서 아래로 놓이고 `Col`의 너비로 늘어납니다. `gap`은 자식 사이 세로 간격(기본 0)입니다.

2. **`Row`로 나란히 놓고 `w`와 `flex`로 크기를 정합니다.** `Row`의 자식은 왼쪽에서 오른쪽으로 놓입니다. 고정 너비는 `w`로 줍니다. 남는 공간의 비율은 `flex`로 줍니다. 고정 자식을 먼저 측정하고, 남은 공간에서 gap을 뺀 뒤 `flex` 비율대로 나눕니다. 둘 다 없는 자식은 내용 너비만큼입니다.

   ```tsx
   <Row gap={8}>
     <Row w={120} h={24} bg="primary/15" />
     <Row flex={1} h={24} bg="primary/15" />
     <Row flex={3} h={24} bg="good/15" />
   </Row>
   ```

   `Col`의 자식에 준 `flex`는 `Col`에 고정 `h`가 있을 때만 동작합니다. 없으면 모든 자식이 자연 높이를 유지합니다.

3. **`justify`로 남는 공간을 옮깁니다.** 자식이 주축을 다 채우지 못할 때 `justify`가 남는 공간의 위치를 정합니다. `start`(기본)는 끝에 남기고, `center`는 그룹 양쪽에 나누고, `end`는 그룹 앞에 두고, `between`은 자식 사이에 펼칩니다.

4. **`align`으로 교차축 위치를 정합니다.** `align`은 각 자식을 교차축에서 `start`, `center`, `end`, `stretch`(기본)로 놓습니다. `stretch`는 자식이 자기 `w`(`Col` 안)나 `h`(`Row` 안)를 갖지 않는 한 교차축 크기를 전부 줍니다. `Row`에서 `align="baseline"`은 각 자식의 첫 글줄 기준선을 맞추므로, 큰 숫자 옆에 작은 라벨을 둘 때 알맞습니다.

   ```tsx
   <Row gap={8} align="baseline">
     <Text size={26} bold>142 ms</Text>
     <Text size={12} color="muted">p95 지연 시간</Text>
   </Row>
   ```

5. **긴 `Row`를 여러 줄로 감쌉니다.** `wrap`을 주면 다음 자식이 들어가지 않을 때 `Row`가 새 줄을 시작합니다. `rowGap`은 줄 사이 세로 간격(기본 `gap`)입니다. `wrap="reverse"`는 줄을 아래에서 위로 그립니다. `Col`은 `wrap`을 무시합니다.

   ```tsx
   <Row wrap gap={6} rowGap={6}>
     {tags.map((tag) => <Row border="1 solid border" radius={10} px={8} py={3}><Text size={10}>{tag}</Text></Row>)}
   </Row>
   ```

6. **`reverse`로 순서를 뒤집습니다.** `reverse`는 주축을 뒤집습니다. `Row`는 오른쪽에서 왼쪽으로, `Col`은 아래에서 위로 놓입니다. 첫 자식이 오른쪽(또는 아래) 끝에 옵니다.

7. **`divider`로 자식 사이에 선을 그립니다.** `divider`는 `"1 solid border"` 같은 테두리 문자열([배경·테두리·반경](./10-background-border-radius.md)을 보세요)을 받아 모든 gap의 가운데에 선 하나를 그립니다. `Row`에서는 세로선, `Col`에서는 가로선입니다.

   ```tsx
   <Row gap={16} divider="1 solid border">
     <Text flex={1}>첫째</Text>
     <Text flex={1}>둘째</Text>
     <Text flex={1}>셋째</Text>
   </Row>
   ```

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `gap` | `number` | `0` | 주축 방향 자식 사이 간격(px). |
| `rowGap` | `number` | `gap` | `wrap`이 있는 `Row`에서 줄 사이 간격. |
| `w` | `number` | 위 규칙 참고 | px 단위 고정 너비. 없으면 `Col` 안에서는 전체 너비, `Row` 안에서는 내용 너비. |
| `h` | `number` | 내용 높이 | px 단위 고정 높이. 내용이 `h`보다 크면 넘침 진단을 보고합니다. |
| `minH` | `number` | – | 내용 높이의 하한. `h`가 있으면 무시됩니다. |
| `maxH` | `number` | – | 상한. 상자가 그 높이로 줄어들고 넘침 진단을 보고합니다. |
| `flex` | `number` | – | 남는 주축 공간의 비율. `Col`에서는 고정 `h`가 있을 때만. |
| `justify` | `'start' \| 'center' \| 'end' \| 'between'` | `'start'` | 남는 주축 공간의 위치. |
| `align` | `'start' \| 'center' \| 'end' \| 'stretch' \| 'baseline'` | `'stretch'` | 교차축 위치. `baseline`은 `Row`에서 글의 기준선을 맞춥니다. |
| `wrap` | `boolean \| 'reverse'` | `false` | `Row` 전용. 자식이 들어가지 않으면 줄을 나눕니다. `'reverse'`는 줄을 아래에서 위로 그립니다. |
| `reverse` | `boolean` | `false` | 주축을 뒤집습니다. |
| `divider` | `string` | 없음 | 각 gap 가운데에 그리는 테두리 문자열. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | 안쪽 여백. [크기와 간격](./09-sizes-and-spacing.md)을 보세요. |
| `bg`, `border`, `borderTop`…, `radius`, `overflow` | | – | 장식. [배경·테두리·반경](./10-background-border-radius.md)을 보세요. |
| `breakPolicy`, `boxBreak`, `span`, `bookmark`, `link` | | – | 페이지 나눔, 다단, 북마크, 링크. [페이지 나누기](./05-page-break.md), [다단](./07-multi-column.md), [Section과 북마크](./04-section-and-bookmarks.md)를 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **`Row` 안의 `Col`이 글자 너비만큼만 좁습니다.** 그것이 `Row` 자식의 규칙이기 때문입니다. `Col`에 `flex={1}`이나 `w`를 주세요.
- **`justify="between"`이 아무 효과가 없습니다.** 자식이 이미 `Row`를 다 채워서 남는 공간이 없기 때문입니다. 보통 한 자식이 `flex`를 갖거나 늘어나 있습니다. 대신 `w`를 주세요.
- **`Col` 자식의 `flex`가 효과가 없습니다.** `Col`에 고정 `h`가 없기 때문입니다. `Col`에 `h`를 주거나, 자식이 자연 높이를 유지하게 두세요.
- **`Row`의 자식이 모두 같은 높이입니다.** `align`의 기본값이 `stretch`이기 때문입니다. `align="start"`나 `"center"`를 주거나, 자식마다 `h`를 주세요.
- **`Row`가 줄바꿈 대신 가로 넘침을 보고합니다.** `wrap`이 없기 때문입니다. `wrap`을 더하거나 자식을 줄이세요.
- **구분선이 보이지 않습니다.** `gap`이 0이어서 선을 그릴 자리가 없기 때문입니다. 컨테이너에 `gap`을 주세요.

## 직접 해보기

- 예제 파일: [examples/guide/08-col-and-row.tsx](../../examples/guide/08-col-and-row.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **08 · Col and Row**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-08-col-and-row.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [크기와 간격](./09-sizes-and-spacing.md): px의 뜻과 `w`·`h`·안쪽 여백이 정해지는 방식.
- [배경·테두리·반경](./10-background-border-radius.md): 모든 상자가 공유하는 장식 속성.
- [Grid](./11-grid.md): 행을 가로질러 열이 맞아야 할 때.
- [ZBox와 Anchor](./12-zbox-and-anchor.md): 자식을 쌓는 대신 겹쳐야 할 때.
