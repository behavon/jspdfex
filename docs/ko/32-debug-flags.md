# Debug flags (디버그 플래그)

> 플래그는 노드에 붙이는 이름입니다. 렌더링할 때 그 이름을 켜면 behavon-jspdfex가 노드 위에 와이어프레임 상자와 배지를 그려서 실제 크기와 위치를 보여 줍니다.

**이 문서에서 배우는 것**

- `flag`와 `label`로 노드를 표시하고 `flags`로 레이어를 켜는 법
- 내장 프리셋 다섯 가지 `section`·`slot`·`leaf`·`print-guide`·`overflow`가 무엇을 그리는지
- `flagStyle`로 노드 하나를, `flagStyles`로 문서 전체의 플래그를 꾸미는 법

## 무엇인가요

레이아웃이 뜻대로 나오지 않으면 상자를 보고 싶어집니다. 카드가 실제로 어디서 끝나는지, 슬롯에 공간이 얼마나 있는지, 어느 노드가 넘쳤는지. 플래그는 `"section"`이나 `"slot"` 같은 이름으로, 노드에 적어 둡니다. 그 자체로는 아무 일도 하지 않습니다. `flags: ['section']`으로 렌더링하면 `section` 플래그를 가진 모든 노드에 와이어프레임이 그려집니다. 테두리, 선택적인 배경색, 그리고 왼쪽 위 모서리에 노드의 `label`과 px(behavon-jspdfex의 가상 픽셀. [크기와 간격](./09-sizes-and-spacing.md)을 보세요) 단위 크기를 적은 배지입니다.

플래그는 운영 코드에 남겨 두어도 안전합니다. `flags`를 생략하면 아무것도 그려지지 않고 PDF는 1바이트도 늘지 않습니다. 특별한 플래그는 `overflow` 하나입니다. 이것이 켜져 있으면 넘침 진단이 있는 모든 노드가 플래그 선언과 관계없이 빨갛게 칠해집니다.

## 가장 작은 예제

```tsx
import { Document, Page, Grid, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Debug flags">
    <Page p={48}>
      <Grid cols="repeat(3, 1fr)" gap={12} p={12} flag="section" label="KPI grid">
        <Col p={10} bg="primary/5" radius={6} flag="slot" label="revenue"><Text size={18} bold>₩12.4M</Text></Col>
        <Col p={10} bg="primary/5" radius={6} flag="slot" label="orders"><Text size={18} bold>1,284</Text></Col>
        <Col p={10} bg="primary/5" radius={6} flag="slot" label="visitors"><Text size={18} bold>58.3K</Text></Col>
      </Grid>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'flags.pdf', { flags: ['section', 'slot'] });
```

A4 한 페이지에 KPI 카드 세 장이 나옵니다. 그리드에는 파란 실선 테두리와 `KPI grid`와 크기를 적은 파란 배지가, 카드마다 초록 점선 테두리와 연한 초록 배경, 이름과 크기를 적은 배지가 있습니다. `flags` 옵션 없이 다시 렌더링하면 페이지는 깨끗합니다.

## 하나씩 살펴보기

1. **노드를 표시하고 이름을 붙입니다.** `flag="section"`은 노드를 `section` 레이어에 넣습니다. `label`은 배지에 적히는 글자이고, 없으면 배지에 플래그 이름이 나옵니다. 라벨은 ASCII로 쓰세요. 배지는 내장 Helvetica 폰트를 쓰는데 한글 글리프가 없습니다.

2. **렌더링할 때 레이어를 켭니다.** 렌더링 설정의 `flags: ['section']`은 `section`으로 표시된 모든 노드를 그립니다. `flags: true`나 `flags: ['*']`는 모든 플래그를 그립니다. 운영 환경에서는 `flags`를 뺍니다.

   ```tsx
   await renderPdf(<Report />, { flags: ['section', 'slot'] });
   ```

3. **뜻에 맞는 프리셋을 고릅니다.** 이름 다섯 개에 내장 스타일이 있습니다. `section`(파란 실선, 크기 배지)은 큰 영역에, `slot`(초록 점선과 배경색, 배지)은 내용이 들어갈 자리에, `leaf`(가는 보라 점선, 배지 없음)는 `Text` 같은 작은 노드에, `print-guide`(회색 점선, 배지, 배경 아래에 그림)는 여백과 안전 영역에, `overflow`(빨간 실선과 배경색, 배지)는 넘친 노드에 씁니다.

4. **노드 하나를 여러 레이어에 넣습니다.** `flag={['slot', 'focus']}`처럼 이름을 여러 개 적습니다. 그중 하나라도 켜지면 그려집니다. `focus`처럼 프리셋이 아닌 이름은 스타일을 줄 때까지(5·6번) 아무것도 그리지 않습니다.

5. **노드 하나만 꾸밉니다.** 노드의 `flagStyle`은 그 노드에 한해 프리셋을 덮어씁니다. 노드의 모든 플래그에 적용할 스타일 객체 하나를 주거나, 플래그 이름별 스타일 맵을 줍니다.

   ```tsx
   <Col flag="slot" label="custom" flagStyle={{ border: '1.5 solid #F59E0B', bg: '#F59E0B/10', showLabel: true }} />
   <Col flag={['slot', 'focus']} flagStyle={{ focus: { border: '1 solid #DB2777', showLabel: true } }} />
   ```

6. **문서 전체에서 플래그 이름을 꾸밉니다.** 렌더링 설정의 `flagStyles`는 이름을 스타일에 대응시킵니다. 프리셋과 같은 이름의 항목은 그 프리셋을 통째로 바꿉니다(적지 않은 필드를 프리셋에서 가져오지 않습니다). 새 이름은 자기 플래그를 더합니다. 노드의 `flagStyle`이 여전히 이보다 우선합니다. 7단계의 문서 전체 `overflow` 층은 `overflow` 스타일에 `onlyOnOverflow`를 적지 않아도 넘침이 있는 노드에만 그립니다.

   ```tsx
   await renderPdf(<Report />, {
     flags: ['focus'],
     flagStyles: { focus: { border: '1 dashed #DB2777', bg: '#DB2777/8', showLabel: true, showSize: true } },
   });
   ```

7. **모든 넘침을 점등합니다.** `flags: ['overflow']`는 넘침(`error`) 진단이 있는 모든 노드에 빨간 프리셋을 칠합니다. 경고만 있는 노드는 칠하지 않습니다. 노드에 `flag`가 없어도 됩니다. [넘침 진단](./31-overflow-diagnostics.md)과 함께 써서 메시지가 가리키는 곳을 확인하세요.

## 옵션

모든 노드의 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `flag` | `string \| string[]` | – | 이 노드가 속한 레이어 이름. |
| `label` | `string` | 플래그 이름 | 배지의 글자. 넘침 진단 경로에도 쓰입니다. ASCII만. |
| `flagStyle` | `FlagLayerStyle \| Record<string, FlagLayerStyle>` | 프리셋 | 이 노드만의 스타일. 모든 플래그에 하나, 또는 플래그 이름별로 하나. |

렌더링 옵션:

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `flags` | `string[] \| boolean` | `[]` | 그릴 이름들. `true`나 `['*']`는 전부. 비어 있으면 아무것도 그리지 않고 바이트도 늘지 않습니다. |
| `flagStyles` | `Record<string, FlagLayerStyle>` | 프리셋 | 플래그 이름별 스타일. 같은 이름의 프리셋을 통째로 바꾸고, 나머지 프리셋은 그대로 둡니다. |

`FlagLayerStyle`의 필드:

| 필드 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `border` | `string` | – | 와이어프레임의 테두리. 예: `'1.5 solid #2563EB/80'`. |
| `bg` | `string` | – | 노드 위(또는 아래)의 배경색. 예: `'#16A34A/6'`. |
| `showLabel` | `boolean` | `false` | `label`(또는 플래그 이름)을 적은 배지를 그립니다. |
| `showSize` | `boolean` | `false` | 배지에 px 단위 `W×H`를 덧붙입니다. |
| `placement` | `'overlay' \| 'underlay'` | `'overlay'` | 노드를 그린 다음에(맨 위에) 그릴지, 그리기 전에(배경 아래에) 그릴지. |
| `onlyOnOverflow` | `boolean` | `false` | 노드에 넘침 진단이 있을 때만 그립니다. `overflow` 프리셋에 설정돼 있습니다. |

프리셋 다섯 개를 `flagStyles`로 적으면 다음과 같습니다.

| 프리셋 | `border` | `bg` | 배지 | `placement` |
| --- | --- | --- | --- | --- |
| `section` | `1.5 solid #2563EB/80` | – | 라벨 + 크기 | overlay |
| `slot` | `1 dashed #16A34A/85` | `#16A34A/6` | 라벨 + 크기 | overlay |
| `leaf` | `0.75 dashed #7C3AED/80` | – | 없음 | overlay |
| `print-guide` | `0.75 dashed #94A3B8` | – | 라벨 | underlay |
| `overflow` | `2 solid #DC2626` | `#DC2626/10` | 라벨 + 크기 | overlay, `onlyOnOverflow` |

## 자주 하는 실수

- **노드에 `flag`가 있는데 아무것도 그려지지 않습니다.** 렌더링 설정에 `flags`가 없거나 그 이름이 목록에 없습니다. `flags: ['section']`을 넣거나, 전부 보려면 `flags: true`를 넣으세요.
- **직접 만든 플래그 이름이 아무것도 그리지 않습니다.** 프리셋 다섯 개만 스타일이 있습니다. `flagStyles: { focus: {…} }`나 노드의 `flagStyle`로 `focus`에 스타일을 주세요.
- **배지 글자가 깨지거나 비어 있습니다.** 라벨이 ASCII가 아닙니다. 배지 폰트는 Helvetica이므로 영문 라벨을 쓰세요.
- **배지가 내용을 가립니다.** `overlay` 배치 때문입니다. `placement: 'underlay'`나 `print-guide` 프리셋을 쓰거나 `showLabel`을 끄세요.
- **`measurePdf`가 `flags`를 무시합니다.** 아무것도 그리지 않으므로 볼 것이 없습니다. `renderPdf`나 플레이그라운드를 쓰세요.
- **납품한 PDF에 와이어프레임이 남아 있습니다.** `flags`가 여전히 설정돼 있습니다. 운영 설정에서 빼세요. 노드의 `flag` 속성은 남겨도 됩니다.

## 직접 해보기

- 예제 파일: [examples/guide/32-debug-flags.tsx](../../examples/guide/32-debug-flags.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **32 · Debug flags**를 고릅니다. **flags** 체크박스로 레이어를 켜고 끌 수 있습니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-32-debug-flags.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [넘침 진단](./31-overflow-diagnostics.md): `overflow` 플래그가 무엇을 강조하고 메시지를 어떻게 읽는지.
- [출력 필터](./33-output-filters.md): 모든 노드가 공유하는 또 다른 속성 `tag`와 `hidden`.
- [배경·테두리·반경](./10-background-border-radius.md): `FlagLayerStyle`이 받는 테두리·색 문자열.
- [크기와 간격](./09-sizes-and-spacing.md): 배지에 표시되는 px.
