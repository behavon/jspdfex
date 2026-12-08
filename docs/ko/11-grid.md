# Grid (격자)

> `Grid`는 자식을 고정된 열에 왼쪽에서 오른쪽으로, 그다음 줄로 차례로 놓아 모든 행의 열이 맞춰지게 합니다.

**이 문서에서 배우는 것**

- 숫자 하나로 같은 너비의 열을, 트랙 문자열로 섞인 열을 만드는 법
- 열 사이 간격과 행 사이 간격을 따로 정하는 법
- 열 사이와 행 사이에 구분선을 그리는 법

## 무엇인가요

격자는 표 없이 표처럼 배치하는 방법입니다. 열을 한 번 선언하면 자식이 셀을 순서대로 채웁니다. 첫 행을 왼쪽에서 오른쪽으로 채우고, 그다음 행으로 넘어갑니다. 각 열은 "트랙"으로 설명합니다. 트랙은 그 열의 너비를 정하는 규칙입니다. 트랙은 px 단위 고정 너비(px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요), 남는 공간의 몫(`1fr`), 또는 내용 너비(`auto`) 중 하나입니다. 행 높이는 선언하지 않습니다. 각 행은 가장 높은 셀만큼 높습니다.

여러 행에 걸쳐 항목을 열에 맞춰야 할 때 `Grid`를 씁니다. KPI 카드, 라벨/값 목록, 요일 띠가 그런 예입니다. 한 행이나 한 열만 있으면 `Row`나 `Col`을, 머리글이 있는 데이터 행이면 `Table`을 씁니다.

## 가장 작은 예제

```tsx
import { Document, Page, Grid, Col, Text, downloadPdf } from 'behavon-jspdfex';

const kpis = [
  { label: '요청', value: '1.2M' },
  { label: '오류', value: '0.4%' },
  { label: 'p95', value: '142 ms' },
];

const Report = () => (
  <Document title="Grid">
    <Page p={48}>
      <Grid cols={3} gap={12}>
        {kpis.map((k) => (
          <Col p={12} gap={2} bg="primary/10" radius={6}>
            <Text size={10} color="muted">{k.label}</Text>
            <Text size={18} bold>{k.value}</Text>
          </Col>
        ))}
      </Grid>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'grid.pdf');
```

A4 한 페이지에 같은 너비의 카드 세 장이 12px 간격으로 나란히 놓이고, 각 카드에는 작은 라벨과 큰 값이 있습니다.

## 하나씩 살펴보기

1. **`cols`로 열을 선언합니다.** 숫자를 주면 그 개수만큼 같은 너비의 열이 됩니다. 자식은 첫 행을 왼쪽에서 오른쪽으로 채운 뒤 다음 행을 시작합니다. `cols={3}`에 자식 여섯 개를 넣으면 세 칸짜리 두 행이 됩니다.

2. **고정·비율·내용 너비 열을 섞습니다.** `cols`를 공백으로 구분한 트랙 문자열로 씁니다. 숫자만 쓰면 px 단위 너비입니다. `1fr`은 px 트랙과 `auto` 트랙을 놓은 뒤 남는 공간의 한 몫이고, `2fr`은 두 몫입니다. `auto`는 그 열에서 가장 넓은 셀만큼 넓어집니다.

   ```tsx
   <Grid cols="120 1fr auto" gap={8}>
     <Text>120px 너비</Text>
     <Text>남는 공간을 차지</Text>
     <Text>이 글자만큼</Text>
   </Grid>
   ```

3. **`repeat()`로 트랙을 반복합니다.** `"repeat(4, 1fr) 80"`은 같은 너비의 열 네 개 뒤에 80px 열 하나입니다. 같은 트랙을 배열로 줄 수도 있습니다: `cols={[120, '1fr', 'auto']}`.

4. **셀 사이를 띄웁니다.** `gap`은 열 사이와 행 사이의 거리입니다. `colGap`과 `rowGap`은 각각 한 방향만 덮어씁니다. `colGap={24} rowGap={6}`은 열은 넓게, 행은 좁게 띄웁니다.

5. **구분선을 그립니다.** `colDivider`는 모든 열 간격의 중앙에 첫 행 위부터 마지막 행 아래까지 세로선을 그립니다. `rowDivider`는 모든 행 간격의 중앙에 가로선을 그립니다. 둘 다 너비·스타일·색을 적은 테두리 문자열을 받습니다. 예: `"1 dashed border"` ([배경·테두리·반경](./10-background-border-radius.md)을 보세요). 선이 내용에 닿지 않도록 `gap`을 줍니다.

   ```tsx
   <Grid cols="repeat(4, 1fr)" gap={16} colDivider="1 dashed border" rowDivider="1 solid border">
     …
   </Grid>
   ```

6. **높이가 다른 셀을 정렬합니다.** 기본값(`align="stretch"`)에서는 `h`가 없는 셀이 행 높이만큼 늘어나므로 셀 배경이 행을 채웁니다. `align="center"`, `"start"`, `"end"`는 각 셀을 자연 높이로 두고 행 안에서 위치만 옮깁니다.

7. **셀을 비워 둡니다.** 셀 병합이나 명시적 위치 지정은 없습니다. n번째 자식은 항상 n번째 셀에 놓입니다. 셀을 비우려면 그 자리에 빈 `<Col />`을 둡니다. 격자 안에서는 자식의 `flex`가 무시됩니다. 너비는 트랙만으로 정해집니다.

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `cols` | `number \| string \| Array<number \| '<n>fr' \| 'auto'>` | 필수 | 열 트랙. 숫자는 그 개수의 같은 열. 문자열은 공백으로 구분한 트랙으로, 숫자만 쓰면 px, `<n>fr`은 남는 공간의 몫, `auto`는 내용 너비, `repeat(n, …)`은 반복입니다. |
| `gap` | `number` | `0` | 열 사이와 행 사이의 px 간격. |
| `colGap` | `number` | `gap` | 열 사이 간격만. |
| `rowGap` | `number` | `gap` | 행 사이 간격만. |
| `colDivider` | `string` | 없음 | 모든 열 간격 중앙에 그리는 세로선의 테두리 문자열. |
| `rowDivider` | `string` | 없음 | 모든 행 간격 중앙에 그리는 가로선의 테두리 문자열. |
| `align` | `'stretch' \| 'start' \| 'center' \| 'end'` | `'stretch'` | 행 안에서 셀의 세로 위치. `stretch`는 `h`가 없는 셀을 행 높이만큼 늘립니다. |
| `w`, `h`, `minH`, `maxH` | `number` | 내용 크기 | 격자 전체의 px 단위 고정 너비·높이. `w`가 없으면 부모가 주는 너비를 씁니다. |
| `flex` | `number` | – | 격자 자체가 `Row` 안에 있을 때 남는 공간을 나눠 갖는 비율. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | 격자 테두리 안쪽 여백. [크기와 간격](./09-sizes-and-spacing.md)을 보세요. |
| `bg`, `border`, `borderTop` …, `radius`, `overflow` | | | 배경, 테두리, 모서리 반경. `Col`과 같습니다. [배경·테두리·반경](./10-background-border-radius.md)을 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **"invalid track" 오류가 납니다.** 트랙에 단위나 공백이 들어 있습니다. 예: `100px`, `1 fr`. px는 숫자만(`100`) 쓰고, `fr`은 숫자에 붙여(`1fr`) 씁니다.
- **`auto` 열이 남는 공간을 전부 차지합니다.** `fr` 트랙이 없어서 `auto` 트랙이 남는 공간을 모두 나눠 가졌기 때문입니다. `1fr` 트랙을 추가하거나 그 열에 px 너비를 줍니다.
- **내용이 잘리거나 `HORIZONTAL_OVERFLOW` 진단이 나옵니다.** px 트랙과 간격의 합이 격자보다 넓습니다. 고정 너비를 줄이거나 일부를 `fr`로 바꿉니다.
- **자식의 `flex`가 아무 효과가 없습니다.** 격자는 트랙으로만 셀 크기를 정합니다. 대신 `cols`를 바꿉니다.
- **뒤쪽 셀이 엉뚱한 열에 있습니다.** 자식 하나가 빠져서 뒤의 자식이 한 칸씩 왼쪽으로 밀렸습니다. 비어야 할 자리에 빈 `<Col />`을 넣습니다.
- **구분선이 글자에 닿습니다.** `gap`이 `0`이어서 선이 셀 가장자리에 그려졌습니다. `gap`, `colGap`, `rowGap`을 줍니다.

## 직접 해보기

- 예제 파일: [examples/guide/11-grid.tsx](../../examples/guide/11-grid.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **11 · Grid**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-11-grid.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Col과 Row](./08-col-and-row.md): 한 방향 컨테이너와 그곳에서의 `gap`·`align`·`flex`의 뜻.
- [Table](./16-table.md): 머리글이 있는 데이터 행. 열 너비에 같은 `auto`·px·`fr` 표기를 씁니다.
- [크기와 간격](./09-sizes-and-spacing.md): px의 뜻과 안쪽 여백 속성.
- [배경·테두리·반경](./10-background-border-radius.md): `colDivider`·`rowDivider`에 쓰는 테두리 문자열.
