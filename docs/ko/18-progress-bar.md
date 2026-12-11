# ProgressBar (진행 막대)

> `ProgressBar`는 색이 있는 조각 하나 이상으로 채운 둥근 가로 막대를 순수 벡터 도형으로 그립니다.

**이 문서에서 배우는 것**

- 전체 대비 비율 하나, 또는 여러 비율을 나란히 태그 하나로 보여 주는 법
- 트랙 일부를 비워 두고, 모양과 색을 바꾸고, 조각 안에 라벨을 찍는 법
- 글자 옆이나 표 셀 안에서 진행 막대 크기를 정하는 법

## 무엇인가요

진행 막대는 전체 중 얼마나 끝났는지, 썼는지, 배정했는지를 보여 줍니다. 값과 색을 가진 부분들의 목록인 `segments`를 넘기면, behavon-jspdfex가 연한 트랙을 그리고 왼쪽부터 조각을 하나씩 전체 대비 비율만큼의 너비로 채웁니다. PDF 도형 명령으로 그리므로 아무리 확대해도 선명하고, 표의 모든 행에 넣어도 파일 크기는 거의 늘지 않습니다.

기본으로 전체는 조각 값의 합이므로 조각들이 막대를 꽉 채웁니다. 트랙의 나머지를 비워 두려면 `total`을 줍니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, ProgressBar, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="ProgressBar">
    <Page p={48}>
      <Col gap={6} w={240}>
        <Text size={11} color="muted">예산 집행률</Text>
        <ProgressBar h={14} total={100} segments={[{ value: 64, color: 'primary' }]} />
      </Col>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'progress-bar.pdf');
```

A4 한 페이지에 설명 글 한 줄이 있고, 그 아래에 너비 240px, 높이 14px의 알약 모양 트랙이 왼쪽 64%만큼 파랗게 채워집니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **조각과 높이를 줍니다.** `segments`는 `{ value, color }`의 배열입니다. 조각은 배열 순서대로 왼쪽에서 오른쪽으로 그려집니다. `h`는 px 단위 높이(기본 12)입니다. `total`이 없으면 값의 합이 막대 전체가 됩니다.

   ```tsx
   <ProgressBar h={14} segments={[{ value: 55, color: 'primary' }, { value: 25, color: 'good' }, { value: 20, color: 'caution' }]} />
   ```

2. **트랙 일부를 비워 둡니다.** `total`은 "가득 참"을 뜻하는 값입니다. `total={100}`이고 조각 합이 72면 트랙의 오른쪽 28%가 비어 있습니다. 값이 0 이하인 조각은 건너뜁니다.

3. **부모가 넓으면 너비를 고정합니다.** `Page` 바로 아래나 `Row` 안에서 `w`가 없는 진행 막대는 남은 너비를 전부 차지합니다. `w`나 `flex`로 제어합니다.

   ```tsx
   <Row gap={12} align="center">
     <Text size={22} bold>64%</Text>
     <ProgressBar h={10} w={160} total={100} segments={[{ value: 64, color: 'primary' }]} />
   </Row>
   ```

4. **모양과 트랙 색을 바꿉니다.** `radius`는 px 단위 모서리 반경이고, 기본값은 높이의 절반이라 알약 모양이 됩니다. `bg`는 빈 트랙의 색이며 `primary/10` 같은 `색/불투명도` 형태도 됩니다. 조각 색에도 쓸 수 있습니다.

   ```tsx
   <ProgressBar h={20} radius={3} bg="primary/10" total={100} segments={[{ value: 40, color: 'primary' }, { value: 25, color: 'primary/50' }]} />
   ```

5. **조각 안에 라벨을 찍습니다.** 각 조각에 `label`을 주고 `showLabels`를 켭니다. `labelSize`는 px 단위 글자 크기, `labelColor`는 글자색(기본 흰색)입니다. 라벨은 조각 가운데에 놓이고, 조각이 글자보다 좁으면 그 라벨은 건너뛰므로 막대가 넘치는 일은 없습니다.

   ```tsx
   <ProgressBar h={22} total={100} showLabels labelSize={8} segments={[
     { value: 48, color: 'primary', label: '컴퓨트 48%' },
     { value: 22, color: 'good', label: '스토리지 22%' },
     { value: 3, color: 'danger', label: '기타 3%' },   // 너무 좁음: 라벨 없음
   ]} />
   ```

6. **표 안에서 씁니다.** 표의 열에서 `cell` 함수가 진행 막대를 돌려주면 됩니다. 셀 안쪽 너비가 그대로 막대 너비가 되므로 `w`가 필요 없습니다. 막대가 행 가장자리에서 떨어지도록 `py`를 더합니다.

   ```tsx
   <Table data={rows} columns={[
     { header: '팀', field: 'team' },
     { header: '진행률', w: '1fr', py: 8, cell: (r) => <ProgressBar h={10} total={100} segments={[{ value: r.done, color: 'good' }, { value: r.wip, color: 'caution' }]} /> },
   ]} />
   ```

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `segments` | `{ value: number; color: string; label?: string }[]` | 필수 | 막대의 부분들. 왼쪽부터 오른쪽으로 그립니다. 값이 0 이하면 건너뜁니다. |
| `h` | `number` | `12` | px 단위 높이. |
| `w` | `number` | 가용 너비 | px 단위 너비. 없으면 부모가 주는 너비만큼 늘어납니다. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 상자의 `flex`와 같습니다. |
| `total` | `number` | 값의 합 | 막대 전체를 채우는 값. 합이 이보다 작으면 트랙 오른쪽이 비어 있습니다. |
| `radius` | `number` | `h / 2` | px 단위 모서리 반경. |
| `bg` | `string` | `'surface'` | 빈 트랙의 색. 16진수 색이나 색 토큰에 `/불투명도`를 붙일 수 있습니다. |
| `showLabels` | `boolean` | `false` | 들어갈 자리가 있으면 각 조각 안에 `label`을 찍습니다. 기본 폰트에 없는 글자는 `webFonts`의 다른 패밀리로 그립니다. |
| `labelSize` | `number` | `min(10, h × 0.6)` | px 단위 라벨 글자 크기. |
| `labelColor` | `string` | `'inverse'` | 라벨 글자색. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **값이 무엇이든 막대가 항상 가득 찹니다.** `total`이 없어서 값의 합이 전체로 잡혔습니다. 100%를 뜻하는 값을 `total`로 주세요.
- **막대가 페이지 너비 전체를 차지합니다.** `w`가 없고 부모가 넓기 때문입니다. `w`나 `flex`를 주거나, 너비를 고정한 `Col` 안에 넣습니다.
- **라벨이 하나도 나오지 않습니다.** `showLabels`가 꺼져 있거나, 조각에 `label`이 없거나, 모든 조각이 글자보다 좁습니다. `showLabels`를 켜고, 라벨을 줄이고, `labelSize`를 낮추거나, 막대를 넓히세요.
- **라벨을 읽을 수 없습니다.** 조각 색이 연한데 `labelColor`가 여전히 흰색입니다. `labelColor="text"`를 주거나 더 어두운 조각 색을 고르세요.
- **트랙만 그려집니다.** `total`이 0 이하이거나 모든 값이 0 이하입니다. 렌더링 전에 숫자를 확인하세요.

## 직접 해보기

- 예제 파일: [examples/guide/18-progress-bar.tsx](../../examples/guide/18-progress-bar.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **18 · ProgressBar**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-18-progress-bar.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Sparkline](./17-sparkline.md): 시간에 따른 추세를 보여 주는 또 하나의 내장 마이크로 차트.
- [Table](./16-table.md): `cell` 렌더러로 각 행에 노드를 넣는 법.
- [Col과 Row](./08-col-and-row.md): `w`·`flex`·`gap`이 막대의 공간을 정하는 방식.
- [테마와 색](./30-theme-and-colors.md): 색 토큰(`primary`, `good`, `surface`, `inverse`)과 `색/불투명도` 형태.
