# Sparkline (스파크라인)

> `Sparkline`은 숫자 배열 하나로 축도 라벨도 없는 작은 선 차트를 순수 벡터 선으로 그립니다.

**이 문서에서 배우는 것**

- 숫자 목록을 태그 하나로 추세선으로 그리는 법
- 선 아래 영역 채우기, "정상 범위" 띠, 고정 값 범위를 더하는 법
- 카드·문장 옆·표 셀 안에서 스파크라인 크기를 정하는 법

## 무엇인가요

스파크라인은 정확한 값이 아니라 추세의 모양을 보여 주는 아주 작은 차트입니다. 숫자 배열과 높이만 넘기면 behavon-jspdfex가 점들을 선으로 잇고, 기본으로 마지막 점에 동그란 점을 찍습니다. PDF 선 명령으로 그리므로 아무리 확대해도 선명하고, 표의 모든 행에 하나씩 넣어도 파일 크기는 거의 늘지 않습니다.

스파크라인에는 축, 눈금, 글자가 없습니다. 그런 것이 필요하면 옆에 `Text` 노드를 둡니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, Sparkline, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Sparkline">
    <Page p={48}>
      <Col gap={6} w={240}>
        <Text size={11} color="muted">p95 지연 시간, 최근 12주</Text>
        <Sparkline data={[120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164]} h={36} />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'sparkline.pdf');
```

A4 한 페이지에 설명 글 한 줄이 있고, 그 아래에 너비 240px, 높이 36px의 파란 선이 왼쪽에서 오른쪽으로 올라가다가 점으로 끝납니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **데이터와 높이를 줍니다.** `data`는 시간 순서의 숫자 배열이고, `h`는 px 단위 높이이며 필수입니다. 너비는 부모가 주는 공간을 그대로 씁니다. 위 예제가 240px인 이유는 `Col`이 240px이기 때문입니다.

2. **부모가 넓으면 너비를 고정합니다.** `Page` 바로 아래나 `Row` 안에서 `w`가 없는 스파크라인은 남은 너비를 전부 차지합니다. `w`나 `flex`로 제어합니다.

   ```tsx
   <Row gap={12} align="center">
     <Text size={22} bold>142 ms</Text>
     <Sparkline data={trend} h={28} w={120} />
   </Row>
   ```

3. **선 아래를 채웁니다.** `fill`에는 `색/불투명도` 형태를 포함해 어떤 색이든 쓸 수 있습니다. `fill="primary/10"`은 선과 같은 파란색을 10% 불투명도로 칠합니다.

4. **정상 범위를 띠로 표시합니다.** `band={[최소, 최대]}`는 두 값 사이에 가로 띠를 선 뒤에 칠해서, 선이 범위를 벗어나는 순간을 한눈에 보여 줍니다. `bandColor`의 기본값은 연한 초록색입니다.

   ```tsx
   <Sparkline data={latency} h={30} band={[0, 150]} bandColor="good/15" stroke="danger" />
   ```

5. **여러 스파크라인을 같은 눈금으로 비교합니다.** 기본으로는 차트마다 자기 데이터의 최솟값·최댓값에 맞춰 늘어나므로, 데이터가 다른 두 차트는 서로 비교할 수 없습니다. 모두에 같은 `min`과 `max`를 주면 눈금을 공유합니다.

6. **선 모양을 바꿉니다.** `stroke`는 선 색, `strokeWidth`는 px 단위 두께(기본 1.5), `endDot={false}`는 마지막 점의 동그라미를 없앱니다.

7. **표 안에서 씁니다.** 표의 열에서 `cell` 함수가 스파크라인을 돌려주면 됩니다. 셀 안쪽 너비가 그대로 차트 너비가 되므로 `w`가 필요 없습니다.

   ```tsx
   <Table data={rows} columns={[
     { header: '지역', field: 'region' },
     { header: '추세', w: 120, py: 6, cell: (r) => <Sparkline data={r.trend} h={20} /> },
   ]} />
   ```

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `data` | `number[]` | 필수 | 왼쪽부터 오른쪽 순서의 값. 유한한 숫자가 아닌 값은 건너뜁니다. |
| `h` | `number` | 필수 | px 단위 높이. |
| `w` | `number` | 가용 너비 | px 단위 너비. 없으면 부모가 주는 너비만큼 늘어납니다. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 상자의 `flex`와 같습니다. |
| `stroke` | `string` | `'primary'` | 선 색. 16진수 색이나 색 토큰에 `/불투명도`를 붙일 수 있습니다. |
| `strokeWidth` | `number` | `1.5` | px 단위 선 두께. |
| `fill` | `string` | 없음 | 선과 아래쪽 가장자리 사이 영역의 색. |
| `band` | `[number, number]` | 없음 | 두 값. 그 사이에 가로 띠를 선 뒤에 칠합니다. |
| `bandColor` | `string` | `'good/12'` | 띠의 색. |
| `endDot` | `boolean` | `true` | 마지막 점에 동그라미를 그립니다. |
| `min`, `max` | `number` | 데이터와 띠에서 계산 | 값 범위를 고정합니다. 범위 밖의 값은 상자 밖에 그려집니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **스파크라인이 페이지 너비 전체를 차지합니다.** `w`가 없고 부모가 넓기 때문입니다. `w`나 `flex`를 주거나, 너비를 고정한 `Col` 안에 넣습니다.
- **아무것도 그려지지 않습니다.** `data`가 비었거나 모든 값이 `NaN`입니다. 렌더링 전에 배열을 확인하세요. 빈 스파크라인은 자리는 차지하지만 아무것도 그리지 않습니다.
- **평평한 선이 아래가 아니라 가운데에 놓입니다.** 값이 모두 같아서 behavon-jspdfex가 범위를 위아래로 1씩 넓혔기 때문입니다. `min`으로 선의 위치를 정하세요.
- **숫자가 크게 다른데 두 스파크라인이 비슷해 보입니다.** 각자 자기 데이터에 맞춰 늘어나기 때문입니다. 둘 다 같은 `min`·`max`를 주세요.
- **띠가 보이지 않습니다.** 띠의 값이 데이터 범위 밖에 있고, 그 값을 제외하는 `min`/`max`까지 지정했기 때문입니다. `min`/`max`를 넓히거나 빼세요. 기본 범위는 띠를 포함합니다.

## 직접 해보기

- 예제 파일: [examples/guide/17-sparkline.tsx](../../examples/guide/17-sparkline.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **17 · Sparkline**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-17-sparkline.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [ProgressBar](./18-progress-bar.md): 전체 대비 비율을 보여 주는 또 하나의 내장 마이크로 차트.
- [Table](./16-table.md): `cell` 렌더러로 각 행에 노드를 넣는 법.
- [Col과 Row](./08-col-and-row.md): `w`·`flex`·`gap`이 스파크라인의 공간을 정하는 방식.
- [Svg](./20-svg.md): 축·라벨 등 선 이상의 차트 모양이 필요할 때.
