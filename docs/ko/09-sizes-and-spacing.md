# Sizes and spacing (크기와 간격)

> behavon-jspdfex의 모든 숫자는 너비가 `designWidth`(기본 1200)인 페이지 위의 가상 px입니다. 페이지는 용지에 맞춰 비율대로 줄어들고, `w`, `h`, `p`, `gap`이 그 안의 크기와 공간을 정합니다.

**이 문서에서 배우는 것**

- 가상 px가 무엇인지, `designWidth`가 어떻게 비율을 정하는지, A4와 Letter에서 무엇이 달라지는지
- `w`와 `h`로 크기를 고정하는 법과, 없을 때 상자가 어떻게 동작하는지
- 안쪽 여백 단축 속성 `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl`이 합쳐지는 방식과, 여백 속성 없이 상자 사이를 띄우는 법

## 무엇인가요

디자인 도구의 아트보드처럼 가상 페이지 위에 디자인합니다. 그 너비가 `designWidth`이고 기본은 1200px입니다. 적는 모든 크기가 이 단위입니다. `w={600}`인 `Col`은 페이지의 절반 너비이고, `size={14}`인 `Text`는 14px 높이입니다. PDF를 렌더링할 때 1200px가 용지 너비를 꽉 채우도록 페이지 전체가 비율대로 줄어듭니다. A4 세로에서는 1px가 약 0.5pt가 되고, 페이지 높이는 약 1697px, 14px 폰트는 약 7pt로 인쇄됩니다. Letter에서는 페이지 높이가 약 1553px이고 비율이 조금 더 큽니다. 용지가 바뀌어도 레이아웃은 바뀌지 않고 비율만 바뀝니다.

상자에는 안쪽 여백(테두리 안쪽의 공간)이 있고, 컨테이너에는 `gap`(자식 사이의 공간)이 있습니다. 바깥 여백(margin) 속성은 없습니다. 상자를 이웃에서 띄우려면 부모의 `gap`을 쓰거나, 안쪽 여백을 준 `Col`로 상자를 감쌉니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Row, Text, downloadPdf } from 'behavon-jspdfex';

const Sheet = () => (
  <Document title="Sizes">
    <Page p={48} gap={12}>
      <Text size={22} bold>용지가 무엇이든 너비는 1200px</Text>
      <Row gap={8}>
        <Col w={200} h={60} bg="primary/15" radius={4} p={8}>
          <Text size={10}>w=200 h=60</Text>
        </Col>
        <Col flex={1} px={24} py={6} bg="good/15" radius={4}>
          <Text size={10}>px=24 py=6</Text>
        </Col>
      </Row>
    </Page>
  </Document>
);

await downloadPdf(<Sheet />, 'sizes.pdf');
```

안쪽 여백 48px의 A4 한 페이지에 제목 하나가 있고, 그 아래 고정 200 × 60 상자 옆에 남은 너비를 전부 차지하는 상자가 놓입니다. 뒤 상자는 위아래보다 좌우 안쪽 여백이 더 큽니다.

## 하나씩 살펴보기

1. **가상 px로 생각합니다.** 페이지 너비는 기본 1200px입니다. `p={48}`인 `Page`는 콘텐츠에 1104px를 남깁니다. 너비 1200px 화면을 디자인하듯 크기를 고르면 어떤 용지에도 비율대로 맞춰집니다. 용지에서 전체를 더 크게 하려면 렌더링 설정의 `designWidth`를 낮추고(`{ designWidth: 800 }`이면 A4에서 14px 폰트가 약 10pt로 인쇄됩니다), 더 작게 하려면 높입니다. `Page`나 `Flow`마다 자기 `designWidth`를 따로 정할 수도 있습니다.

2. **`w`와 `h`로 크기를 고정합니다.** 둘 다 px 단위입니다. `w`가 없으면 상자는 `Col` 부모 안에서는 전체 너비를, `Row` 안에서는 내용 너비만 차지합니다([Col과 Row](./08-col-and-row.md)를 보세요). `h`가 없으면 내용 높이만큼입니다. 고정 `h`보다 큰 내용은 그대로 그려지고 넘침으로 보고됩니다([넘침 진단](./31-overflow-diagnostics.md)을 보세요).

3. **`p`, `px`, `py`로 안쪽 여백을 줍니다.** `p`는 네 변 모두, `px`는 좌우, `py`는 상하입니다.

   ```tsx
   <Col p={16}>…</Col>
   <Col px={24} py={6}>…</Col>
   ```

4. **`pt`, `pr`, `pb`, `pl`로 한 변만 바꿉니다.** 더 구체적인 속성이 이깁니다. `pt`/`pr`/`pb`/`pl`이 `px`/`py`를 이기고, `px`/`py`가 `p`를 이깁니다. 따라서 `p={20} pt={4} pr={48}`은 위 4, 오른쪽 48, 아래 20, 왼쪽 20입니다.

5. **`minH`와 `maxH`로 높이에 한계를 둡니다.** `minH`는 내용이 짧아도 상자를 최소 그 높이로 유지하므로, 한 줄의 카드 높이를 같게 맞출 때 쓸 수 있습니다. `maxH`는 높이를 제한하며, 그 너머의 내용은 넘침으로 보고됩니다. `h`가 있으면 둘 다 효과가 없습니다.

6. **여백 대신 `gap`을 씁니다.** 자식 사이의 공간은 부모의 `gap`으로 줍니다. 상자 하나의 주변 공간은 `p`를 준 `Col`로 감싸서 만듭니다. `Flow`에서 용지 가장자리와 본문 사이의 공간은 `margin`(숫자 또는 `{ top, right, bottom, left, x, y }`, 기본 40)입니다. [Flow](./03-flow.md)를 보세요.

## 옵션

`Col`, `Row`, `ZBox`, `MultiCol`의 크기·간격 속성입니다. `Grid`도 모두 갖지만 자식의 `flex`는 무시합니다. `Page`는 `gap`과 안쪽 여백만 가집니다(다른 속성은 [Document와 Page](./02-document-and-page.md)에 있습니다).

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `w` | `number` | `Col` 안에서는 전체 너비, `Row` 안에서는 내용 너비 | px 단위 고정 너비. |
| `h` | `number` | 내용 높이 | px 단위 고정 높이. 더 큰 내용은 넘침으로 보고됩니다. |
| `minH` | `number` | – | 최소 높이. `h`가 있으면 무시됩니다. |
| `maxH` | `number` | – | 최대 높이. 상자가 그 높이로 줄어들고 넘침을 보고합니다. |
| `flex` | `number` | – | `Row`, 또는 고정 `h`가 있는 `Col`에서 남는 공간의 비율. |
| `gap` | `number` | `0` | 자식 사이 간격(px). |
| `p` | `number` | `0` | 네 변의 안쪽 여백. |
| `px`, `py` | `number` | `p` | 좌우, 상하 안쪽 여백. |
| `pt`, `pr`, `pb`, `pl` | `number` | `py` / `px` | 한 변의 안쪽 여백. `px`, `py`, `p`를 이깁니다. |

비율을 정하는 렌더링 설정 옵션(나머지는 [출력 옵션과 보안](./34-output-options-and-security.md)을 보세요):

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `designWidth` | `number` | `1200` | 가상 페이지의 너비(px). 이 너비가 용지를 채우도록 전체가 비율대로 맞춰집니다. |
| `paper` | `'a4' \| 'letter' \| [w, h] \| …` | `'a4'` | 용지 크기. 레이아웃이 아니라 px 단위 페이지 높이와 비율을 바꿉니다. |
| `orientation` | `'portrait' \| 'landscape'` | `'portrait'` | 가로 방향은 페이지를 px 기준으로 더 짧게 만듭니다(A4에서 약 849px). |

`Page`와 `Flow`는 한 페이지나 한 구간만을 위한 `paper`, `orientation`, `designWidth`를 받습니다. [Document와 Page](./02-document-and-page.md)를 보세요.

## 자주 하는 실수

- **용지에서 글자가 아주 작아 보입니다.** 페이지 너비가 1200px여서 14px가 A4에서 약 7pt로 인쇄되기 때문입니다. `size`를 키우거나, `designWidth`를 800 정도로 낮춰 전체를 크게 하세요.
- **A4용으로 디자인한 표지가 Letter에서 넘칩니다.** Letter는 약 1553px, A4는 약 1697px 높이이기 때문입니다. 고정 페이지는 더 작은 용지보다 짧게 만들거나, 내용을 `Flow`에 넣으세요.
- **`m`, `margin`, `mt`는 속성이 아닙니다.** 상자에는 바깥 여백 속성이 없습니다. 부모의 `gap`을 쓰거나 `p`를 준 `Col`로 감싸세요. 용지 가장자리용 `margin`은 `Flow`에만 있습니다.
- **`p={20} px={0}`인데 위아래 안쪽 여백이 남습니다.** `px`는 좌우만 바꾸기 때문입니다. 의도된 결과입니다. `p={0}`을 쓰거나 변마다 지정하세요.
- **`minH`가 무시됩니다.** 상자에 `h`도 있기 때문입니다. `h`가 높이를 고정하면 `minH`/`maxH`는 아무 일도 하지 않습니다.
- **`Row` 안의 상자가 `w`를 무시합니다.** 상자에 `flex`도 있고, `Row`에서는 `flex`가 너비를 정하기 때문입니다. 둘 중 하나를 빼세요.

## 직접 해보기

- 예제 파일: [examples/guide/09-sizes-and-spacing.tsx](../../examples/guide/09-sizes-and-spacing.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **09 · Sizes and spacing**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-09-sizes-and-spacing.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Col과 Row](./08-col-and-row.md): `w`·`flex`·`gap`이 자식을 배치하는 방식.
- [Document와 Page](./02-document-and-page.md): 한 페이지의 `paper`·`orientation`·`designWidth`.
- [Flow](./03-flow.md): 용지 가장자리와 본문 사이의 `margin`.
- [넘침 진단](./31-overflow-diagnostics.md): 내용이 `h`나 페이지보다 클 때 보이는 것.
