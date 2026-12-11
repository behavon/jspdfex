# Background, border and radius (배경·테두리·반경)

> `bg`, `border`, `radius`, `overflow`는 모든 상자를 꾸밉니다. 단색·반투명·그라디언트 배경, 어느 변에든 그리는 선, 둥근 모서리, 그리고 그 모서리에 맞춘 자식 잘라내기입니다.

**이 문서에서 배우는 것**

- 상자를 색, `색/불투명도` 색조, 그라디언트로 채우는 법
- 두께·스타일·색을 문자열 하나로 적어 네 변 또는 한 변에 테두리를 그리는 법
- 모서리를 값 하나나 모서리별로 둥글게 하고, 자식을 그 둥근 모양으로 잘라내는 법

## 무엇인가요

모든 컨테이너(`Col`, `Row`, `Grid`, `ZBox`, `MultiCol`, `Page`)는 칠할 수 있습니다. `bg`는 자식 뒤의 상자를 채우고, `border`는 가장자리에 선을 그리고, `radius`는 둘의 모서리를 둥글게 합니다. `overflow="hidden"`은 자식을 둥근 가장자리에서 잘라내므로, 둥근 카드 안의 이미지나 색 머리 부분이 모서리 밖으로 튀어나오지 않습니다.

색은 behavon-jspdfex 어디서나 같은 방식으로 적습니다. 16진수 값(`#2E5DCC`, `#FFF`)이나 테마의 색 토큰(`primary`, `good`, `caution`, `danger`, `muted`, `text`, `surface`, `border`, `inverse`. [테마와 색](./30-theme-and-colors.md)을 보세요) 뒤에 선택적으로 `/`와 0~100의 불투명도를 붙입니다. `primary/10`은 primary 색을 10% 불투명도로 칠한 것입니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Row, Text, downloadPdf } from 'behavon-jspdfex';

const Card = () => (
  <Document title="Decoration">
    <Page p={48} bg="#F8FAFC">
      <Col w={320} radius={12} border="1 solid border" overflow="hidden">
        <Row bg="linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)" p={14}>
          <Text size={14} bold color="inverse">분기 요약</Text>
        </Row>
        <Col p={14} gap={6} bg="#FFFFFF">
          <Text size={12}>매출이 8% 늘었습니다.</Text>
          <Col borderLeft="4 solid primary" bg="primary/8" pl={10} py={6}>
            <Text size={11} color="muted">비용은 그대로였습니다.</Text>
          </Col>
        </Col>
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Card />, 'decoration.pdf');
```

연한 회색 페이지에 너비 320px의 카드가 생깁니다(px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요). 카드는 둥근 모서리와 얇은 테두리를 갖고, 위쪽 모서리가 카드 반경을 따르는 짙은 파란 그라디언트 머리 부분과, 왼쪽에 굵은 파란 선이 있는 강조 상자가 있습니다.

## 하나씩 살펴보기

1. **단색으로 채웁니다.** `bg`는 16진수 색이나 테마 토큰을 받습니다.

   ```tsx
   <Row bg="primary" p={8}><Text color="inverse">파랑</Text></Row>
   <Row bg="#0F172A" p={8}><Text color="inverse">어두운 색</Text></Row>
   <Row bg="surface" p={8}><Text>밝은 색</Text></Row>
   ```

2. **`색/불투명도`로 반투명하게 합니다.** `/`와 0~100 숫자를 붙입니다. `bg="primary/10"`은 primary 색의 연한 색조로, 글자를 가리지 않고 카드에 색을 넣는 흔한 방법입니다.

3. **그라디언트를 씁니다.** `bg`는 `linear-gradient(...)`와 `radial-gradient(...)` 문자열도 받습니다. 선형 그라디언트는 각도(`135deg`)나 방향(`to right`, `to bottom right`)으로 시작하며, 없으면 위에서 아래로 진행합니다. 그 뒤에 색을 둘 이상 적고, 각 색에 선택적으로 `%` 위치를 붙입니다. 원형 그라디언트는 가운데에서 바깥으로 퍼집니다.

   ```tsx
   <Row bg="linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)" />
   <Row bg="linear-gradient(to right, primary, good)" />
   <Row bg="radial-gradient(#FFFFFF, primary/40)" />
   ```

   색마다 `/불투명도`를 따로 줄 수 있습니다. `linear-gradient(to right, primary/100, primary/0)`은 오른쪽으로 갈수록 투명해집니다.

4. **테두리를 그립니다.** `border`는 문자열 하나입니다. px 단위 두께, 스타일(`solid`, `dashed`, `dotted`. 기본 `solid`), 색(기본 어두운 회색) 순서입니다. 선은 상자 가장자리 안쪽에 그려집니다. `"0"`은 테두리 없음입니다.

   ```tsx
   <Row border="1 solid border" />
   <Row border="2 dashed primary" />
   <Row border="1 dotted danger" />
   <Row border="0.5 solid muted" />
   ```

5. **한 변만 그립니다.** `borderTop`, `borderRight`, `borderBottom`, `borderLeft`는 같은 문자열을 받고 그 변에서 `border`를 덮어씁니다. 굵은 `borderLeft`는 강조 상자를, `borderBottom`은 목록 행의 밑줄을 만듭니다.

   ```tsx
   <Col borderLeft="4 solid primary" pl={12}>…</Col>
   <Col borderBottom="1 solid border" pb={6}>…</Col>
   <Col borderTop="1 solid primary" borderBottom="1 solid primary" py={6}>…</Col>
   ```

6. **`radius`로 모서리를 둥글게 합니다.** 숫자 하나는 네 모서리를 모두 둥글게 합니다. 값 두 개 배열 `[a, b]`는 왼쪽 위·오른쪽 아래 모서리에 `a`, 나머지 둘에 `b`를 줍니다. 값 네 개 배열은 `[왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래]`입니다. 상자가 허용하는 것보다 큰 반경은 맞게 줄어들므로, 낮은 `Row`에 `radius={999}`를 주면 알약 모양이 됩니다.

   ```tsx
   <Row radius={8} />
   <Row radius={[16, 4]} />
   <Row radius={[20, 0, 20, 0]} />
   <Row radius={999} />
   ```

7. **`overflow="hidden"`으로 자식을 잘라냅니다.** 기본으로 자식은 그대로 그려지므로, 자기 `bg`가 있는 자식은 둥근 부모 안에서도 모서리가 각집니다. `overflow="hidden"`은 안의 모든 것을 부모의 둥근 모양으로 잘라냅니다.

   ```tsx
   <Col radius={16} border="1 solid primary" overflow="hidden">
     <Row bg="primary" h={28} />
     <Row h={32} />
   </Col>
   ```

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `bg` | `string` | 없음 | 배경. 16진수나 토큰에 선택적 `/불투명도`, 또는 `linear-gradient(...)` / `radial-gradient(...)` 문자열. |
| `border` | `string` | 없음 | 네 변의 `"두께 스타일 색"`. 스타일은 `solid`(기본), `dashed`, `dotted`. `"0"`은 없음. |
| `borderTop`, `borderRight`, `borderBottom`, `borderLeft` | `string` | `border` | 한 변의 같은 문자열. 그 변에서 `border`를 덮어씁니다. |
| `radius` | `number \| [number, number] \| [number, number, number, number]` | `0` | px 단위 모서리 반경. 모든 모서리, 대각선 쌍, 또는 `[tl, tr, br, bl]`. 상자 크기에 맞게 줄어듭니다. |
| `overflow` | `'visible' \| 'hidden'` | `'visible'` | `'hidden'`은 자식을 둥근 상자 모양으로 잘라냅니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`Page`는 `bg`와 테두리 속성을 받지만 `radius`와 `overflow`는 받지 않습니다. `Table`에는 자기 `border`와 `radius`가 있습니다. [Table](./16-table.md)을 보세요.

## 자주 하는 실수

- **`Text`에 준 `bg`가 아무 효과가 없습니다.** `Text`에는 배경과 테두리가 없기 때문입니다. `Row`나 `Col`로 감싸고 거기에 `bg`를 주세요.
- **"unknown color" 오류가 납니다.** 색이 16진수 값도 테마 토큰도 아니기 때문입니다. `#RRGGBB`, `#RGB`, 또는 `primary` 같은 토큰을 쓰세요. `red` 같은 CSS 이름은 받지 않습니다.
- **"invalid color alpha" 오류가 납니다.** `/` 뒤는 `primary/15`처럼 0~100 숫자여야 하기 때문입니다. `/0.15` 같은 소수는 받지 않습니다.
- **테두리가 생각보다 얇아 보이거나 잘립니다.** 테두리는 상자 가장자리 안쪽에 그려지고, `overflow="hidden"`인 부모가 잘라낼 수 있기 때문입니다. 부모에 안쪽 여백을 주거나 테두리를 부모로 옮기세요.
- **자식의 색 머리 부분이 둥근 모서리 밖으로 튀어나옵니다.** 부모에 `radius`는 있지만 `overflow="hidden"`이 없기 때문입니다. 부모에 추가하세요.
- **그라디언트 방향이 다릅니다.** 각도가 없으면 위에서 아래로 진행하기 때문입니다. `to right` 같은 방향이나 `90deg` 같은 각도를 더하세요(둘 다 왼쪽에서 오른쪽).

## 직접 해보기

- 예제 파일: [examples/guide/10-background-border-radius.tsx](../../examples/guide/10-background-border-radius.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **10 · Background, border and radius**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-10-background-border-radius.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [테마와 색](./30-theme-and-colors.md): `bg`와 `border`에 쓸 수 있는 색 토큰.
- [Col과 Row](./08-col-and-row.md): 이 속성들이 꾸미는 상자와, 같은 테두리 문자열을 쓰는 `divider`.
- [크기와 간격](./09-sizes-and-spacing.md): 너비와 반경의 px 단위.
- [페이지 나누기](./05-page-break.md): 상자가 페이지 사이에서 나뉠 때 `boxBreak`가 `bg`·`border`·`radius`를 마감하는 방식.
