# Table (표)

> `Table`은 행 배열과 열 목록으로 머리글, 선택적 바닥글, 자동 행 높이를 가진 표를 그립니다.

**이 문서에서 배우는 것**

- 객체 배열을 속성 두 개로 표로 만드는 법
- 열 너비·정렬·숫자 형식·줄무늬·구분선·바닥글 행을 정하는 법
- 값에 따라 셀 색을 바꾸고, 셀에 아무 노드나 넣고, 긴 표를 다음 페이지로 이어 가는 법
- 머리글·바닥글을 여러 단계로 쌓고, 같은 값을 세로로 합치고, 칸이나 표 전체를 90도로 돌리는 법

## 무엇인가요

표는 데이터 행을 정렬된 열로 보여 줍니다. `Table`에 객체 배열인 `data`로 행을 넘기고, 각 열을 한 번씩 설명합니다. 열의 머리글 글자와 행의 어느 필드를 보여 줄지입니다. behavon-jspdfex가 모든 셀을 측정해 각 행을 가장 높은 셀만큼 높이고, 머리글·행·선택적 바닥글을 그립니다.

모든 셀은 보통의 노드입니다. 기본은 `Text`이지만, 열이 셀로 스파크라인이나 진행 막대 같은 아무 노드나 돌려줄 수 있습니다. `Flow`(스스로 페이지를 나누는 영역) 안에서 긴 표는 행 사이에서 나뉘고 새 페이지마다 머리글을 반복합니다.

## 가장 작은 예제

```tsx
import { Document, Page, Table, downloadPdf } from 'behavon-jspdfex';

const rows = [
  { name: '온습도 센서', qty: 12 },
  { name: '게이트웨이', qty: 3 },
  { name: '케이블 5m', qty: 0 },
];

const Report = () => (
  <Document title="Table">
    <Page p={48}>
      <Table
        data={rows}
        columns={[
          { header: '품목', field: 'name' },
          { header: '수량', field: 'qty' },
        ]}
      />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'table.pdf');
```

A4 한 페이지에 페이지 콘텐츠 너비만큼 넓은 표가 생깁니다. **품목**과 **수량**이 있는 회색 머리글 행, 각 30px 높이의 행 세 개, 두 번째 행은 연하게 칠해집니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **행과 열을 줍니다.** `data`는 배열이고 원소 하나가 행 하나입니다. `columns`는 열 설명의 배열입니다. 항상 필요한 두 속성은 머리글 행의 글자인 `header`와, 보여 줄 행의 키인 `field`입니다. 값을 계산해야 하면 `field`에 `(row, index) => 값` 함수를 줄 수도 있습니다.

2. **열 너비를 정합니다.** 각 열에는 `w`가 있습니다. 숫자는 px 단위 고정 너비입니다. `'auto'`는 가장 넓은 셀만큼 넓어집니다. `'1fr'`, `'2fr'`, …은 남은 너비를 비율대로 나눠 갖습니다. `w`가 없으면 `'1fr'`입니다.

   ```tsx
   columns={[
     { header: '코드', field: 'sku', w: 'auto' },
     { header: '수량', field: 'qty', w: 60 },
     { header: '품목', field: 'name', w: '1fr' },
   ]}
   ```

3. **숫자를 정렬하고 형식을 정합니다.** `align: 'right'`는 그 열의 머리글·셀·바닥글을 오른쪽 정렬합니다. `format`은 원래 값을 보여 줄 글자로 바꾸는 `(value, row, index) => string` 함수입니다.

   ```tsx
   { header: '단가', field: 'unit', w: 90, align: 'right', format: (v: number) => v.toLocaleString('en-US') }
   ```

4. **JSX가 편하면 열을 자식으로 씁니다.** `<Column>`은 `columns`의 원소와 같은 속성을 받고 같은 결과를 냅니다. `Column`은 `Table`의 직접 자식으로만 쓸 수 있습니다. `columns`와 자식이 둘 다 있으면 `columns`가 우선합니다.

   ```tsx
   <Table data={rows}>
     <Column header="품목" field="name" w="1fr" />
     <Column header="수량" field="qty" w={60} align="right" />
   </Table>
   ```

5. **모양을 바꿉니다.** `zebra`라고 부르는 줄무늬는 기본으로 켜져 있고 두 번째 행마다 칠합니다. 색을 넘기면 바뀌고 `false`면 꺼집니다. `rowDivider`와 `colDivider`는 테두리와 같은 `'0.5 solid border'` 형태로 행 사이·열 사이에 선을 긋습니다. `headerBg`와 `headerColor`는 머리글 행의 배경과 글자색이고, `border`·`radius`·`bg`는 표 전체의 틀입니다.

   ```tsx
   <Table data={rows} zebra="#F3F6FF" rowDivider="0.5 solid border" colDivider="0.5 solid border" headerBg="#1E293B" headerColor="inverse" columns={…} />
   ```

6. **바닥글 행을 더합니다.** `footer`가 있는 열이 하나라도 있으면 표에 바닥글 행이 하나 생깁니다. `footer`는 문자열, 노드, 또는 모든 행을 받아 문자열이나 노드를 돌려주는 함수입니다. 합계에는 함수 형태를 씁니다.

   ```tsx
   { header: '수량', field: 'qty', w: 60, align: 'right', footer: (all) => String(all.reduce((s, r) => s + r.qty, 0)) }
   ```

7. **값에 따라 셀 색을 바꿉니다.** `color`와 `bg`는 색, 또는 색이나 기본값을 뜻하는 `undefined`를 돌려주는 `(value, row, index)` 함수를 받습니다. 재고 부족을 빨갛게 표시하거나 상태 셀을 칠할 때 함수 형태를 씁니다.

   ```tsx
   { header: '수량', field: 'qty', w: 60, align: 'right', bold: true, color: (v: number) => (v < 5 ? 'danger' : undefined) },
   { header: '재고', field: 'stock', w: 70, align: 'center', bg: (v) => (v === 'ok' ? 'good/15' : 'danger/15') },
   ```

8. **셀에 아무 노드나 넣습니다.** `cell`은 `(row, index) => 노드` 함수입니다. 노드는 다른 노드처럼 측정되므로 높은 노드는 행을 높입니다. `cell`이 있으면 그 열의 `field`·`format`·`color`·`bold`·`size`·`maxLines`는 쓰이지 않습니다. 대신 돌려주는 노드에 스타일을 주세요. 노드가 행 가장자리에 닿지 않도록 `py`를 더합니다. 렌더 한 번에 `cell`은 행마다 한 번, `footer` 함수는 각각 한 번 불리며, 폰트를 고르기 전에 불립니다. 그래서 돌려준 노드의 글꼴과 한글도 다른 글자처럼 로드됩니다. 호출 횟수에 기대는 부수 효과는 두지 마세요.

   ```tsx
   { header: '12주 추세', w: '1fr', py: 6, cell: (r) => <Sparkline data={r.trend} h={18} /> }
   ```

9. **긴 표를 다음 페이지로 이어 갑니다.** 표를 `Flow` 안에 넣습니다. `autoPageBreak`(기본 켜짐)는 페이지가 차면 표를 행 사이에서 나누고, `repeatHeader`(기본 켜짐)는 새 페이지마다 맨 위에 머리글을 다시 그립니다. 바닥글은 마지막 행 뒤에 한 번만 나옵니다. `Page`는 고정된 한 장이라 나뉘지 않으며, 그보다 높은 표는 넘침으로 보고됩니다.

   ```tsx
   <Flow margin={48}>
     <Table data={parts} columns={…} />
   </Flow>
   ```

10. **머리글을 여러 단계로 쌓습니다.** 열의 `group`은 그 열 머리글 위에 놓일 그룹 이름의 경로입니다(위 단계부터). 이웃한 열의 경로가 어떤 단계까지 같으면 그 단계 칸은 여러 열에 걸친 한 칸이 됩니다. 경로가 가장 긴 열보다 짧은 열은 머리글이 남은 단계를 위에서부터 차지하고, 위아래로 같은 이름이 이어지면 한 칸으로 합칩니다. 표가 다음 페이지로 이어지면 모든 단계가 함께 반복됩니다.

   ```tsx
   columns={[
     { header: '지역', field: 'region', w: 'auto' },                 // 세 단계를 모두 차지
     { header: '1월', field: 'jan', group: ['2025', '상반기'] },      // 2025 > 상반기 > 1월
     { header: '7월', field: 'jul', group: ['2025', '하반기'] },
     { header: '합계', field: 'total', group: ['합계', '합계'] },     // 위 두 단계를 한 칸으로
   ]}
   ```

11. **같은 값을 세로로 합칩니다(행 머리글).** `merge: true`인 열은 이웃한 행의 값이 같으면 여러 행에 걸친 한 칸으로 그립니다. 붙어 있는 `merge` 열들은 바깥 열이 같은 칸에 묶인 동안에만 안쪽 열을 합칩니다. 바깥 열은 왼쪽 열입니다. 다만 블록이 오른쪽 가장자리에만 붙어 있으면 오른쪽 열이 바깥입니다. 합친 칸이 페이지에 걸리면 다음 페이지 맨 위에 값을 다시 적고, 묶음 안쪽의 `rowDivider`는 합친 칸 구간을 건너뜁니다. 합친 칸 배경은 열 `bg`, 없으면 묶음 첫 행의 배경, 그것도 없고 `zebra`가 켜져 있으면 표 `bg`(없으면 흰색)입니다. 합친 칸 안에 줄무늬가 보이지 않게 하기 위해서입니다.

   ```tsx
   { header: '대분류', field: 'cat', w: 'auto', merge: true },
   { header: '소분류', field: 'sub', w: 'auto', merge: true },   // 대분류가 바뀌는 곳에서 끊김
   ```

12. **바닥글을 여러 단계로 둡니다.** `footer`에 배열을 주면 원소 하나가 바닥글 단계 하나입니다. `null` 원소는 같은 단계의 왼쪽 칸에 합쳐지고(맨 왼쪽 열부터 `null`이면 오른쪽 칸에), 원소 수가 가장 긴 배열보다 적으면 마지막 원소가 남은 단계를 차지합니다. `footer`가 없는 열은 빈 칸으로 남습니다.

   ```tsx
   { header: '본부', field: 'hq', merge: true, footer: ['국내 소계', '총계'] },
   { header: '팀', field: 'team', merge: true, footer: [null, null] },        // 본부 칸에 합침
   { header: '매출', field: 'rev', footer: [(all) => sum(all.filter(isDomestic)), (all) => sum(all)] },
   { header: '비고', field: 'note', footer: ['-'] },                          // 두 단계를 한 칸으로
   ```

13. **칸 글자를 90도로 돌립니다.** `headerVertical`은 머리글 칸을, `vertical`은 데이터 칸(합친 칸 포함)을, `group` 원소 `{ text, vertical: true }`는 그 그룹 칸을 반시계 방향으로 90도 돌려 아래에서 위로 읽히게 그립니다. 돌린 글자는 한 줄이고, 글자 길이만큼 단계(행) 높이가 늘어나므로 좁은 열에도 머리글이 들어갑니다.

   ```tsx
   { header: '1일', field: 'd1', w: 24, px: 2, headerVertical: true, group: [{ text: '출석', vertical: true }] }
   ```

14. **좌우로 긴 표를 세로 페이지에 돌려 넣습니다.** `<Table rotate>`는 표 전체를 반시계 방향으로 90도 돌려 그립니다. 표 너비는 페이지 내용 높이가 되고, 표는 새 페이지에서 시작해 조각 하나가 페이지 하나를 차지하며(조각 높이 한도 = 페이지 내용 너비), 표 뒤의 내용은 다음 페이지에서 이어집니다. 단일 단 `Flow`의 직접 자식일 때만 돌고, 그 밖에서는 돌리지 않고 `TABLE_ROTATE_IN_COLUMNS` 경고를 남깁니다. 페이지 자체를 가로로 두려면 `<Flow orientation="landscape">`를 쓰세요. 돌린 표나 `vertical` 칸 안의 링크와 폼 필드는 그려진 자리에 놓입니다. 폼 필드 안의 글자는 돌지 않습니다. 셀에 각주가 있으면 각주 자리가 표 첫 페이지 아래에 예약되고, 표 너비(돌리기 전)는 모든 페이지에서 페이지 내용 높이에서 그 예약을 뺀 값입니다.

   ```tsx
   <Flow margin={48}>
     <Text>…</Text>
     <Table data={rows} rotate columns={…} />
   </Flow>
   ```

## 속성

`Table`의 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `data` | `T[]` | 필수 | 원소 하나가 행 하나. |
| `columns` | `TableColumnSpec<T>[]` | – | 열 설명(다음 표 참고). `<Column>` 자식 대신 쓸 수 있습니다. |
| `w` | `number` | 가용 너비 | px 단위 표 너비. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 상자의 `flex`와 같습니다. |
| `headerH` | `number` | `38` | px 단위 머리글 맨 아래 단계 최소 높이(위 단계는 30). |
| `minRowH` | `number` | `30` | px 단위 본문 행·바닥글 행 최소 높이. |
| `headerBg` | `string` | `'#E8ECF2'` | 머리글 행 배경. |
| `headerColor` | `string` | `'text'` | 머리글 글자색. |
| `headerSize` | `number` | 테마 small 크기 | px 단위 머리글 글자 크기. 머리글은 항상 굵게 그립니다. |
| `zebra` | `boolean \| string` | `true` | 두 번째 행마다 칠합니다. `true`는 연한 회색, 문자열은 그 색, `false`는 끔. |
| `rowDivider` | `string` | 없음 | 본문 행 사이의 선. `'0.5 solid border'` 형태. |
| `colDivider` | `string` | 없음 | 열 사이의 선. 같은 형태. |
| `headerDivider` | `string` | `rowDivider` | 머리글 아래의 선. |
| `footerBg` | `string` | `'#F1F5F9'` | 바닥글 행 배경. |
| `autoPageBreak` | `boolean` | `true` | `Flow` 안에서 페이지가 차면 행 사이에서 나눕니다. `false`면 표를 한 덩어리로 둡니다. |
| `repeatHeader` | `boolean` | `true` | 표가 이어지는 모든 페이지에 머리글(모든 단계)을 그립니다. |
| `rotate` | `boolean` | `false` | 표 전체를 반시계 90도로 돌려 세로 페이지에 넣습니다. 새 페이지에서 시작하고 조각 하나가 페이지 하나. 단일 단 `Flow`의 직접 자식일 때만 돕니다. |
| `afterRender` | `(doc, geometry, ctx) => void` | – | 그려진 조각마다 열·행 오프셋과 함께 호출됩니다. 표 위에 직접 그릴 때 씁니다. |
| `border`, `borderTop`, `borderRight`, `borderBottom`, `borderLeft`, `radius`, `bg` | | – | 표 전체의 틀. `Col`과 같습니다. [배경·테두리·반경](./10-background-border-radius.md)를 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

열의 속성(`columns`의 원소 또는 `<Column>`):

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `header` | `string \| 노드` | 필수 | 머리글 글자 또는 아무 노드. |
| `field` | `keyof T \| (row, index) => 값` | – | 셀이 보여 줄 값. `null`과 `undefined`는 빈 글자로 나옵니다. |
| `w` | `number \| 'auto' \| '<n>fr'` | `'1fr'` | 열 너비: px, 내용 너비, 남은 너비의 비율. |
| `align` | `'left' \| 'center' \| 'right' \| 'justify'` | `'left'` | 머리글·셀·바닥글의 가로 글자 정렬. |
| `valign` | `'top' \| 'middle' \| 'bottom'` | `'middle'` | 행 안에서 셀 내용의 세로 위치. |
| `p`, `px`, `py` | `number` | `px: 8`, `py: 4` | px 단위 셀 안쪽 여백. |
| `format` | `(value, row, index) => string` | `String(value)` | 값을 보여 줄 글자. |
| `color` | `string \| (value, row, index) => string \| undefined` | 테마 글자색 | 셀 글자색. 고정 또는 셀마다. |
| `bg` | `string \| (value, row, index) => string \| undefined` | 없음 | 셀 배경. 고정 또는 셀마다. |
| `bold` | `boolean` | `false` | 셀 글자를 굵게. |
| `size` | `number` | 테마 small 크기 | px 단위 셀·바닥글 글자 크기. |
| `wrap` | `boolean` | `true` | 셀 안 줄바꿈 허용. |
| `maxLines` | `number` | – | 줄바꿈된 글자를 이 줄 수에서 자릅니다. |
| `cell` | `(row, index) => 노드` | – | 글자 대신 아무 노드를 셀로 돌려줍니다. |
| `footer` | `string \| 노드 \| (rows) => string \| 노드`, 또는 그 값과 `null`의 배열 | – | 바닥글 셀. 어느 열이든 `footer`가 하나 있으면 바닥글 행이 생깁니다. 배열이면 원소 하나가 바닥글 단계 하나, `null`은 왼쪽 칸에 합침, 짧은 배열의 마지막 원소는 남은 단계를 차지. |
| `group` | `string \| { text, vertical: true }` 또는 그 배열 | – | 머리글 위 그룹 이름 경로(위 단계부터). 같은 경로 앞부분은 여러 열에 걸친 한 칸. |
| `merge` | `boolean` | `false` | 이웃한 행의 같은 값을 한 칸으로 합칩니다(행 머리글). |
| `headerVertical` | `boolean` | `false` | 머리글 칸 글자를 반시계 90도로(한 줄). |
| `vertical` | `boolean` | `false` | 데이터 칸(합친 칸 포함) 글자를 반시계 90도로(한 줄). |

## 자주 하는 실수

- **오류 `<Table> needs columns`.** `columns`가 없거나 비었고 `<Column>` 자식도 없습니다. 열을 하나 이상 더하세요.
- **표가 페이지 아래에서 잘리고 넘침 진단이 나옵니다.** 표가 절대 나뉘지 않는 `Page` 안에 있습니다. `Flow`에 넣거나 데이터를 줄이세요.
- **숫자가 두 줄로 꺾입니다.** 그 열이 `'auto'`나 `'1fr'`이고 옆의 넓은 열 때문에 너무 좁아졌습니다. 숫자 열에는 `60` 같은 고정 `w`를 주세요.
- **어떤 열에서 `color`·`format`·`bold`가 듣지 않습니다.** 그 열에 `cell`이 있습니다. `cell`이 돌려주는 노드에 스타일을 주세요.
- **어두운 `headerBg` 위에서 머리글 글자가 보이지 않습니다.** `headerColor`가 여전히 기본 어두운 글자색입니다. `headerColor="inverse"`를 주세요.
- **구분선만 원했는데 줄무늬가 나옵니다.** `zebra`는 기본으로 켜져 있습니다. `zebra={false}`를 더하세요.
- **같은 그룹 이름인데 두 칸으로 나옵니다.** 그 사이에 경로가 다른 열이 있습니다. 같은 이름이라도 떨어져 있으면 두 칸입니다. 열 순서를 붙여 놓으세요.
- **안쪽 `merge` 열이 같은 값인데 끊깁니다.** 바깥 `merge` 열의 칸 경계에서 끊긴 것입니다. 바깥 열은 왼쪽 열입니다. 다만 블록이 오른쪽 가장자리에만 붙어 있으면 오른쪽 열이 바깥입니다.
- **바닥글 칸이 합쳐지지 않고 비어 있습니다.** `null`은 옆 칸에 합치고, `undefined`(배열 원소를 비워 둠)나 `footer`가 없는 열은 빈 칸입니다.
- **돌린 칸 글자가 줄바꿈되지 않습니다.** `headerVertical`·`vertical` 칸은 한 줄로 그립니다. 짧은 글자를 쓰세요.
- **`rotate`를 줬는데 표가 돌지 않고 `TABLE_ROTATE_IN_COLUMNS` 경고가 나옵니다.** 표가 다단 `Flow`나 다른 상자 안에 있습니다. 단일 단 `Flow`의 직접 자식으로 옮기세요.
- **페이지 전체를 가로로 두고 싶습니다.** `rotate` 대신 `<Flow orientation="landscape">`를 쓰세요. `rotate`는 페이지를 세로로 둔 채 표만 돌립니다.
- **`HORIZONTAL_OVERFLOW`가 나오고 오른쪽 열과 구분선이 머리글 배경 밖으로 그려집니다.** 고정 너비(px) 열의 합이 표 너비보다 큽니다. 가로 페이지도 가상 너비는 `designWidth`(기본 1200)라서 px 열에 자리가 더 생기지 않습니다. 열을 `'1fr'`·`'auto'`로 바꾸거나 너비를 줄이거나, 세로 페이지에 `rotate`로 돌려 넣으세요.

## 직접 해보기

- 예제 파일: [examples/guide/16-table.tsx](../../examples/guide/16-table.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **16 · Table**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-16-table.pdf`(또는 `en/`)를 엽니다.
- 단계·합치기·회전 예제: [examples/features/06-table-header-spans.tsx](../../examples/features/06-table-header-spans.tsx)의 `06a-table-multi-row-header`(머리글 단계), `06b-table-multi-col-header`(왼쪽·오른쪽 행 머리글), `06c-table-spans-integrated`(통합), `06d-table-middle-row-header`(가운데 행 머리글), `06e-table-vertical-cells`(회전 칸), `06f-table-rotated`(표 회전), `06g-table-landscape-page`(가로 페이지 비교).

## 관련 문서

- [Flow](./03-flow.md): 긴 표에 필요한, 페이지를 나누는 영역.
- [Sparkline](./17-sparkline.md)과 [ProgressBar](./18-progress-bar.md): `cell`에 들어가는 작은 차트.
- [Grid](./11-grid.md): 표가 아닌 레이아웃에서 같은 `px` / `auto` / `fr` 너비 규칙.
- [배경·테두리·반경](./10-background-border-radius.md): 구분선이 쓰는 `border`와 `'0.5 solid border'` 형태.
- [테마와 색](./30-theme-and-colors.md): 셀에 쓴 색 토큰(`danger`, `good/15`, `inverse`).
