# ZBox and Anchor (겹치기와 고정 배치)

> `ZBox`는 자식을 한 영역에 겹쳐 그리고, `Anchor`는 그 영역 안의 아홉 지점 중 하나에 자식 하나를 고정합니다.

**이 문서에서 배우는 것**

- 배경 층과 전경 층을 겹치는 법
- 상자의 모서리·가장자리·중앙에 배지나 도장을 놓는 법
- `offsetX`·`offsetY`로 고정한 자식을 몇 px 밀어 넣는 법

## 무엇인가요

`Col`과 `Row`에서는 자식마다 앞 자식 다음의 자리가 주어집니다. `ZBox`("z"는 깊이)는 모든 자식에게 같은 자리를 줍니다. 첫 자식이 맨 아래에 그려지고, 뒤의 자식이 차례로 그 위에 그려집니다. 일반 자식은 상자 위쪽에 놓이고 상자 너비만큼 늘어납니다. `Anchor`로 감싼 자식은 자연 크기를 유지한 채 아홉 지점 중 하나에 고정됩니다: `top-left`, `top-center`, `top-right`, `center-left`, `center`, `center-right`, `bottom-left`, `bottom-center`, `bottom-right`. 그다음 `offsetX`와 `offsetY`가 px만큼 옮깁니다(px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요). 양수는 오른쪽·아래로, 음수는 왼쪽·위로 움직입니다.

모서리에 배지가 있는 배너, 청구서 머리글 위의 "입금 완료" 도장, 색 블록 위에 쓴 글자에 `ZBox`를 씁니다.

## 가장 작은 예제

```tsx
import { Document, Page, ZBox, Anchor, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="ZBox and Anchor">
    <Page p={48}>
      <ZBox h={90} p={16} bg="primary" radius={10}>
        <Text size={20} bold color="#FFFFFF">월간 보고서</Text>
        <Anchor align="top-right" offsetX={-12} offsetY={12}>
          <Col px={8} py={3} bg="#FFFFFF" radius={4}>
            <Text size={9} bold color="primary">초안</Text>
          </Col>
        </Anchor>
      </ZBox>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'zbox.pdf');
```

A4 한 페이지에 높이 90px의 둥근 파란 배너가 있습니다. 제목은 왼쪽 위에 있고, 작은 흰색 "초안" 배지가 오른쪽 위 모서리에서 12px 안쪽에 있습니다.

## 하나씩 살펴보기

1. **자식을 순서대로 겹칩니다.** `ZBox`에 자식을 둘 이상 넣습니다. 첫 자식이 맨 아래 층, 마지막 자식이 맨 위 층입니다. 일반 자식은 상자의 위쪽 가장자리에 놓이고 상자 너비 전체를 차지하므로, 배경과 고정 `h`를 가진 `Col`이 아래 층으로, 안쪽 여백과 글자를 가진 `Col`이 위 층으로 알맞습니다.

   ```tsx
   <ZBox radius={8} overflow="hidden">
     <Col h={80} bg="primary" />
     <Col p={14}><Text color="#FFFFFF" bold>블록 위의 글자</Text></Col>
   </ZBox>
   ```

2. **`Anchor`로 자식을 고정합니다.** 자식을 `<Anchor align="…">`로 감쌉니다. 자식은 자기 크기로 측정되어 상자 안쪽 영역(안쪽 여백 안)의 지정한 지점에 놓입니다. 아홉 값을 쓸 수 있고, `center`는 상자 한가운데입니다.

3. **`offsetX`·`offsetY`로 밀어 넣습니다.** 오프셋은 정렬한 뒤에 더해집니다. 오른쪽 위 모서리 안쪽에 배지를 두려면 음수 `offsetX`(왼쪽으로)와 양수 `offsetY`(아래로)를 씁니다: `offsetX={-12} offsetY={12}`.

4. **상자에 크기를 줍니다.** `w`와 `h`가 없으면 `ZBox`는 가장 넓은 자식만큼 넓고 가장 높은 자식만큼 높아지며, 안쪽 여백이 더해집니다. 고정한 자식도 셈에 들어가므로, 작은 배지 하나만 든 `ZBox`는 배지 크기밖에 안 됩니다. 상자가 내용보다 커야 하면 `h`(필요하면 `w`도)를 줍니다.

5. **상자를 꾸밉니다.** `bg`, `border`, `radius`, `overflow="hidden"`은 `Col`과 같이 동작합니다. `overflow="hidden"`을 주면 둥근 모서리 밖으로 튀어나온 자식이 잘립니다.

6. **배치를 바꾸지 않고 덧그립니다.** 머리글의 일반 내용은 `Row`나 `Col` 그대로 두고, 그것을 `ZBox`의 첫 자식으로 넣은 뒤 `Anchor`를 그 뒤에 추가합니다. `Row`는 전과 똑같이 배치되고, 고정한 도장이 그 위에 떠 있습니다.

   ```tsx
   <ZBox p={16} border="1 solid border" radius={8}>
     <Row justify="between" align="center">…</Row>
     <Anchor align="center-right" offsetX={-24}>
       <Row w={64} h={64} radius={32} border="2 solid danger" justify="center">
         <Text size={10} bold color="danger" valign="middle">입금 완료</Text>
       </Row>
     </Anchor>
   </ZBox>
   ```

## 속성

`ZBox`:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `children` | 노드 | – | 층. 첫 자식이 맨 아래. 일반 자식은 상자 너비만큼 늘어나고, `Anchor` 자식은 자기 크기를 유지합니다. |
| `w`, `h` | `number` | 가장 큰 자식 | px 단위 고정 너비·높이. 없으면 가장 큰 자식에 안쪽 여백을 더한 크기가 됩니다. |
| `minH`, `maxH` | `number` | – | 높이의 하한·상한. |
| `align` | `'stretch' \| 'start' \| 'center' \| 'end'` | `'stretch'` | 일반 자식의 가로 위치. `stretch`는 `w`가 없는 자식을 상자 너비만큼 늘립니다. |
| `flex` | `number` | – | 상자 자체가 `Row`나 `Col` 안에 있을 때 남는 공간을 나눠 갖는 비율. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | 안쪽 여백. 앵커는 그 안쪽에 놓입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요. |
| `bg`, `border`, `borderTop` …, `radius`, `overflow` | | | 배경, 테두리, 모서리 반경, 잘라내기. [배경·테두리·반경](./10-background-border-radius.md)을 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`Anchor`:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `align` | `'top-left' \| 'top-center' \| 'top-right' \| 'center-left' \| 'center' \| 'center-right' \| 'bottom-left' \| 'bottom-center' \| 'bottom-right'` | 필수 | 자식을 고정할 상자의 지점. |
| `offsetX` | `number` | `0` | 정렬 뒤 x 위치에 더하는 값. 음수는 왼쪽으로. |
| `offsetY` | `number` | `0` | 정렬 뒤 y 위치에 더하는 값. 음수는 위로. |
| `children` | 노드 하나 | – | 고정할 자식. 첫 자식만 그려집니다. |

`Anchor`에는 `label`, `id`, `flag`, `tag`, `hidden`이 없습니다. 안에 든 자식에 지정합니다.

## 자주 하는 실수

- **배지가 지정한 모서리가 아니라 왼쪽 위에 있습니다.** `Anchor`로 감싸지 않은 일반 자식이기 때문입니다. 일반 자식은 모두 위쪽 가장자리에서 시작합니다.
- **상자가 배지 크기로 줄어듭니다.** `ZBox`에 고정한 자식만 있고 `h`가 없습니다. `h`(와 `w`)를 주거나, 상자 크기의 아래 층을 추가합니다.
- **`Col`이나 `Row` 안에서 `Anchor`가 아무 일도 하지 않습니다.** 앵커를 배치하는 것은 `ZBox`만입니다. 다른 곳에서는 `Anchor`가 부모가 준 자리에 자식을 그릴 뿐입니다.
- **글자가 색 블록 뒤에 숨습니다.** 글자 자식이 블록 자식보다 앞에 있습니다. 뒤의 자식이 위에 그려지므로 글자를 블록 뒤로 옮깁니다.
- **배지가 둥근 모서리 밖으로 튀어나옵니다.** `overflow="hidden"`을 주어 잘라내거나, `offsetX`·`offsetY`로 안쪽으로 옮깁니다.
- **고정한 자식이 예상보다 넓습니다.** 고정한 자식은 자연 너비로 측정됩니다. 자식에 `w`를 줍니다.

## 직접 해보기

- 예제 파일: [examples/guide/12-zbox-and-anchor.tsx](../../examples/guide/12-zbox-and-anchor.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **12 · ZBox and Anchor**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-12-zbox-and-anchor.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Col과 Row](./08-col-and-row.md): 자식을 차례로 놓는 컨테이너.
- [배경·테두리·반경](./10-background-border-radius.md): 아래 층에 쓰는 그라디언트와 잘라내기.
- [Image](./19-image.md)와 [Svg](./20-svg.md): `Anchor` 안에 흔히 넣는 도장이나 로고.
- [Flow](./03-flow.md): `watermark`는 `ZBox` 없이 모든 페이지 뒤에 그립니다.
