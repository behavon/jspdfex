# Multi-column (다단)

> `MultiCol`은 상자 안에서 자식을 두 개 이상의 단으로 흘려 넣고, `Flow`의 `cols`는 페이지 전체를 그렇게 만듭니다. `span="all"` 자식은 단을 끊고 전체 너비을 차지합니다.

**이 문서에서 배우는 것**

- `MultiCol`로 글을 단으로 배치하는 법과 `Flow cols`로 페이지 전체를 다단으로 만드는 법
- 단 너비·간격·구분선·채우는 순서가 동작하는 방식
- `span="all"`로 단 띠 사이에 전체 너비 제목을 넣는 법

## 무엇인가요

신문처럼 단을 나누면 짧은 문단이 긴 줄 없이 페이지 너비를 쓸 수 있습니다. behavon-jspdfex에는 두 가지 방법이 있습니다. `MultiCol`은 상자입니다. 어디든(`Page` 위, 카드 안, `Flow`의 블록 하나로) 놓으면 자식이 첫 단을 위에서 아래로 채운 뒤 둘째 단으로 넘어갑니다. `Flow`(스스로 페이지를 나누는 영역. [Flow](./03-flow.md)를 보세요)의 `cols`는 그 `Flow`의 모든 페이지를 다단으로 만들고, 글은 한 페이지의 마지막 단에서 다음 페이지의 첫 단으로 이어집니다.

`MultiCol`이나 `Flow`의 자식 하나하나가 블록입니다. 블록은 보통 통째로 다음 단으로 넘어갑니다. `Section`과 `Table`은 기본으로 나뉘고, `Text`는 `breakPolicy="split"`을 주면 줄 단위로 나뉩니다([페이지 나누기](./05-page-break.md)을 보세요). 단이 가로로 나란히 놓인 한 줄을 띠라고 부릅니다. `span="all"` 자식은 현재 띠를 끝내고 전체 너비을 차지하며, 그 아래에서 다음 띠가 시작됩니다.

## 가장 작은 예제

```tsx
import { Document, Page, Text, MultiCol, downloadPdf } from 'behavon-jspdfex';

const para = '다단은 짧은 문단이 많은 글에 어울립니다. 글은 왼쪽 단을 먼저 채운 뒤 오른쪽으로 넘어갑니다.';

const Sheet = () => (
  <Document title="Columns">
    <Page p={48} gap={16}>
      <Text size={22} bold>두 단</Text>
      <MultiCol cols={2} colGap={24} gap={10}>
        <Text size={12}>{para}</Text>
        <Text size={12}>{para}</Text>
        <Text size={12}>{para}</Text>
        <Text size={12}>{para}</Text>
      </MultiCol>
    </Page>
  </Document>
);

await downloadPdf(<Sheet />, 'columns.pdf');
```

A4 한 페이지에 제목 하나와 네 문단이 24px 간격의 같은 너비 두 단에 놓입니다(px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요). 두 단은 거의 같은 높이에서 끝납니다.

## 하나씩 살펴보기

1. **`cols`로 단을 정합니다.** `cols={2}`는 같은 너비의 두 단을 만듭니다. `Grid`와 같은 트랙 문법을 받습니다: `"1fr 1fr 1fr"`, `"repeat(3, 1fr)"`, 또는 배열. `auto` 트랙은 `1fr`로 칩니다. 글에는 같은 너비의 트랙을 쓰세요. 트랙이 다르면 블록은 가장 좁은 단의 너비로 배치를 계획하고, 더 넓은 단에 통째로 놓인 블록은 그 단 너비로 다시 측정해 그립니다. 그래서 넓은 단 아래에 빈 공간이 남을 수 있지만 단끼리 겹치지는 않습니다.

2. **단 사이를 띄웁니다.** `colGap`은 단 사이 가로 간격(기본 24), `gap`은 한 단 안 블록 사이 세로 간격(기본 0)입니다. `colDivider`는 모든 단 간격의 가운데에 선을 그리며, [배경·테두리·반경](./10-background-border-radius.md)의 테두리 문자열 형식을 씁니다.

   ```tsx
   <MultiCol cols={3} colGap={20} colDivider="0.5 solid border" gap={8}>…</MultiCol>
   ```

3. **`span="all"`로 전체 너비 블록을 넣습니다.** 어떤 자식이든 `span="all"`을 가질 수 있습니다. 그 자식은 모든 단을 가로질러 혼자 놓이고, 뒤의 자식들은 새 띠에서 다시 단을 시작합니다.

   ```tsx
   <MultiCol cols={2} gap={8}>
     <Text>…</Text>
     <Text>…</Text>
     <Col span="all" py={6} borderBottom="1 solid primary">
       <Text size={14} semibold>전체 너비 제목</Text>
     </Col>
     <Text>…</Text>
   </MultiCol>
   ```

4. **채우는 순서를 고릅니다.** `h`가 없으면 `MultiCol`은 균형을 맞춥니다. 모든 블록이 들어가면서 단들이 거의 같은 높이에서 끝나는 가장 작은 띠 높이를 찾습니다(`fill="balance"`). `h`가 있으면 첫 단을 `h`까지 채우고 다음 단으로 넘어갑니다(`fill="sequential"`). 어느 쪽이든 `fill`을 직접 지정할 수 있습니다. `h`가 내용보다 작으면 상자가 넘침 진단을 보고합니다([넘침 진단](./31-overflow-diagnostics.md)을 보세요).

   ```tsx
   <MultiCol cols={2} h={80} fill="sequential" gap={6}>…</MultiCol>
   ```

5. **`Flow cols`로 페이지 전체를 다단으로 만듭니다.** `Flow`는 같은 `cols`, `colGap`, `colDivider`, `fill`을 받습니다. 블록이 단을 지나 페이지를 넘어 흐르므로 긴 글에는 이쪽을 씁니다. 여기서 `fill`의 기본값은 `sequential`이고, `fill="balance"`는 글이 끝나는 `Flow`의 마지막 띠만 균등하게 맞춥니다. `span="all"`은 같은 방식으로 동작하며 장 제목을 두는 자리로 흔히 씁니다.

   ```tsx
   <Flow margin={48} gap={10} cols={2} colGap={28} colDivider="0.5 solid border" fill="balance">
     <Section span="all" gap={6}><Text size={22} bold>장 제목</Text></Section>
     <Text size={12}>…</Text>
   </Flow>
   ```

## 속성

`MultiCol` 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `cols` | `number \| string \| array` | 필수 | 단 트랙. `2`, `"1fr 1fr"`, `"repeat(3, 1fr)"`, `['1fr', '1fr']`. `auto`는 `1fr`로 칩니다. |
| `colGap` | `number` | `24` | 단 사이 가로 간격(px). |
| `gap` | `number` | `0` | 한 단 안 블록 사이 세로 간격(px). |
| `colDivider` | `string` | 없음 | 각 단 간격 가운데에 그리는 테두리 문자열. |
| `fill` | `'balance' \| 'sequential'` | `h` 없으면 `'balance'`, 있으면 `'sequential'` | 단 높이를 맞추거나, 한 단을 채운 뒤 다음 단으로 넘어갑니다. |
| `w`, `h`, `minH`, `maxH`, `flex` | `number` | – | 다른 `Col`과 같은 상자 크기. [크기와 간격](./09-sizes-and-spacing.md)을 보세요. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | 안쪽 여백. [크기와 간격](./09-sizes-and-spacing.md)을 보세요. |
| `bg`, `border`, `borderTop`…, `radius`, `overflow` | | – | 장식. [배경·테두리·반경](./10-background-border-radius.md)을 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`MultiCol`이나 `Flow`의 자식에 주는 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `span` | `1 \| 'all'` | `1` | `'all'`은 띠를 끝내고 자식을 전체 너비으로 놓습니다. |
| `breakPolicy` | `'keepTogether' \| 'split' \| 'avoidBreakAfter'` | `'keepTogether'` (`Section`, `Table`: `'split'`) | 블록을 단 경계에서 잘라도 되는지. [페이지 나누기](./05-page-break.md)을 보세요. |

`Flow`의 단 관련 속성(`cols`, `colGap`, `colDivider`, `fill`)은 뜻이 같고, `fill`의 기본값은 `'sequential'`입니다. 나머지 `Flow` 속성은 [Flow](./03-flow.md) 문서에 있습니다.

## 자주 하는 실수

- **글이 전부 첫 단에 있습니다.** 자식이 긴 `Text` 하나여서 블록도 하나뿐이기 때문입니다. 문단마다 `Text` 하나로 나누거나, `Text`에 `breakPolicy="split"`을 주어 줄 단위로 나뉘게 하세요.
- **`Flow` 안의 `MultiCol`이 넘침을 보고하고 페이지 밖으로 나갑니다.** `MultiCol`은 페이지 사이에서 나눌 수 없는 블록 하나이기 때문입니다. 한 페이지보다 긴 글에는 `Flow`의 `cols`를 쓰세요.
- **`span="all"`이 아무 효과가 없습니다.** 단이 하나(`cols={1}`이거나 `Flow`에 `cols`가 없음)이기 때문입니다. `span`은 단이 둘 이상일 때만 의미가 있습니다.
- **오른쪽 단이 훨씬 짧습니다.** `MultiCol`에 `h`가 있어서 순서대로 채우기 때문입니다. `h`를 빼거나 `fill="balance"`를 주세요.
- **넓은 단 아래에 빈 공간이 남습니다.** `"2fr 1fr"`처럼 트랙이 다르면 배치는 가장 좁은 단의 너비로 계획되기 때문입니다. 글에는 같은 너비의 트랙을 쓰세요.
- **`Flow`의 마지막 페이지에서 왼쪽 단은 가득 차고 오른쪽 단은 거의 비어 있습니다.** `Flow`는 기본으로 순서대로 채우기 때문입니다. `fill="balance"`를 더하면 글이 끝나는 마지막 띠를 맞춥니다.

## 직접 해보기

- 예제 파일: [examples/guide/07-multi-column.tsx](../../examples/guide/07-multi-column.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **07 · Multi-column**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-07-multi-column.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Flow](./03-flow.md): 다단 페이지의 여백·머리글·바닥글.
- [페이지 나누기](./05-page-break.md): 블록을 단 사이에서 잘라도 되는지 정하는 `breakPolicy`.
- [Grid](./11-grid.md): 흐르지 않는 셀에 쓰는 같은 트랙 문법.
- [Col과 Row](./08-col-and-row.md): `MultiCol`이 모든 컨테이너와 공유하는 상자 속성.
