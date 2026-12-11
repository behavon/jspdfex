# Flow (자동 페이지 나눔 영역)

> `Flow`는 자식을 흐름대로 배치하고 페이지가 차면 새 페이지를 열며, 모든 페이지에 같은 머리글·바닥글·워터마크를 그립니다.

**이 문서에서 배우는 것**

- 긴 내용을 필요한 만큼 여러 페이지에 이어 담는 법
- 페이지 여백과 블록 사이 간격을 정하는 법
- 페이지 번호와 절 제목을 아는 머리글·바닥글·워터마크를 찍는 법

## 무엇인가요

`Page`는 한 장이어서 내용이 길면 넘칩니다. `Flow`는 또 하나의 페이지 종류로, 자식을 측정해 한 장을 채우고 모든 자식이 놓일 때까지 다음 장으로 이어 가는 영역입니다. `Flow`의 직계 자식 하나를 블록이라 부릅니다. 페이지에 남은 공간에 들어가지 않는 블록은 자기 규칙이 잘려도 된다고 하지 않는 한 통째로 다음 페이지 맨 위로 옮겨 갑니다. 그 규칙은 [페이지 나누기](./05-page-break.md)에 있습니다.

`Flow`는 만드는 모든 페이지에 세 가지를 반복합니다. 위쪽의 머리글, 아래쪽의 바닥글, 내용 뒤의 워터마크입니다. 각각을 페이지 번호·전체 페이지 수·현재 절 제목을 받는 함수로 쓰므로, 페이지를 직접 세지 않아도 바닥글에 "3 / 12"를 찍을 수 있습니다.

## 가장 작은 예제

```tsx
import { Document, Flow, Text, downloadPdf } from 'behavon-jspdfex';

const Report = ({ paragraphs }: { paragraphs: string[] }) => (
  <Document title="Flow">
    <Flow
      margin={48}
      gap={12}
      footer={({ page, totalPages }) => <Text size={10} color="muted" align="right">{`${page} / ${totalPages}`}</Text>}
    >
      <Text size={24} bold>보고서</Text>
      {paragraphs.map((p) => <Text size={12}>{p}</Text>)}
    </Flow>
  </Document>
);

await downloadPdf(<Report paragraphs={paragraphs} />, 'flow.pdf');
```

문단에 필요한 만큼의 A4 페이지가 나옵니다. 모든 페이지에 48px 여백(여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요)이 있고, 문단 사이는 12px이며, 오른쪽 아래에 "1 / N"이 찍힙니다.

## 하나씩 살펴보기

1. **내용을 `Page` 대신 `Flow`에 넣습니다.** `Flow`는 `Page`가 올 자리인 `Document` 바로 아래에 둡니다. 페이지가 어디서 끝나는지 적지 않습니다. 측정한 높이로 Flow가 정합니다.

2. **여백을 정합니다.** `margin`은 모든 페이지에서 용지 가장자리와 내용 사이의 공간입니다. 숫자 하나면 네 변이 같고, 객체면 변마다 정합니다: `top`, `right`, `bottom`, `left`, 또는 `x`(좌우)와 `y`(상하). 기본값은 40px이고, 생략한 변은 40으로 남습니다.

   ```tsx
   <Flow margin={{ x: 56, top: 48, bottom: 56 }}>
   ```

3. **블록 사이를 띄웁니다.** `gap`은 블록과 다음 블록 사이의 세로 간격입니다. 기본값이 0이므로 대부분의 문서가 직접 정합니다.

4. **머리글을 더합니다.** `header`는 노드를 돌려주는 함수입니다. 페이지마다 `PageStampInfo` 객체를 받아 호출됩니다. `page`는 문서 전체 기준 페이지 번호, `totalPages`는 최종 페이지 수, `flowPage`는 이 Flow 안의 페이지 번호, `sectionTitle`은 현재 제목입니다. 머리글은 위 여백 자리에, 내용 위에 그려지고 그 높이만큼 내용 영역이 줄어듭니다.

   ```tsx
   header={({ sectionTitle, flowPage }) => (
     <Row justify="between" borderBottom="1 solid border" pb={6}>
       <Text size={10} color="muted">{sectionTitle}</Text>
       <Text size={10} color="muted">{`Flow ${flowPage}쪽`}</Text>
     </Row>
   )}
   ```

   `sectionTitle`은 Flow의 `sectionTitle` 속성으로 시작하고, [페이지 나누기](./05-page-break.md)에 설명한 `PageBreak sectionTitle`마다 바뀝니다.

5. **바닥글을 더합니다.** `footer`도 같은 방식이며 아래 여백 위에 그려집니다. `totalPages`는 무엇을 그리기 전에 확정되므로 첫 페이지에서도 "1 / 12"가 정확합니다.

6. **워터마크를 더합니다.** `watermark`는 노드이거나, `PageStampInfo`를 받아 노드를 돌려주는 함수입니다. 자연 크기로 측정해 페이지 가운데에 놓고 가장 먼저 그리므로 내용이 그 위에 올라갑니다.

   ```tsx
   watermark={<Text size={110} bold color="primary/6">DRAFT</Text>}
   ```

7. **Flow에 자기 용지를 줍니다.** `paper`, `orientation`, `designWidth`는 `Page`와 같게 동작하고 이 Flow가 만드는 모든 페이지에 적용됩니다. 가로 부록은 `orientation="landscape"`를 준 두 번째 `Flow`입니다.

8. **내용을 여러 단으로 나눕니다.** `cols`, `colGap`, `colDivider`, `fill`은 Flow를 다단 흐름으로 바꿉니다. [다단](./07-multi-column.md)에서 다룹니다.

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `margin` | `number \| { top?, right?, bottom?, left?, x?, y? }` | `40` | 용지 가장자리와 내용 사이의 px 단위 공간. 생략한 변은 40입니다. |
| `gap` | `number` | `0` | 블록 사이의 세로 간격. |
| `sectionTitle` | `string` | – | 머리글·바닥글·워터마크에 넘기는 처음 `sectionTitle`. |
| `header` | `(info: PageStampInfo) => node \| null` | – | 모든 페이지 위쪽, 여백 안에 그립니다. |
| `footer` | `(info: PageStampInfo) => node \| null` | – | 모든 페이지 아래쪽, 여백 안에 그립니다. |
| `watermark` | `node \| (info: PageStampInfo) => node \| null` | – | 모든 페이지 가운데, 내용 뒤에 그립니다. |
| `paper` | `'a4' \| 'letter' \| 'a3' \| 'a5' \| 'legal' \| [number, number]` | 렌더링 설정 | 이 Flow가 만드는 모든 페이지의 용지. |
| `orientation` | `'portrait' \| 'landscape'` | 렌더링 설정 | 이 Flow가 만드는 모든 페이지의 방향. |
| `designWidth` | `number` | `1200` | 용지 너비에 해당하는 px 수. |
| `cols`, `colGap`, `colDivider`, `fill` | | | 다단 레이아웃. [다단](./07-multi-column.md)을 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`header`·`footer`·함수형 `watermark`에 넘어오는 `PageStampInfo`:

| 필드 | 타입 | 담는 것 |
| --- | --- | --- |
| `page` | `number` | 문서 전체 기준 페이지 번호. 1부터 시작하고 이 Flow 앞의 페이지도 셉니다. |
| `totalPages` | `number` | 문서 전체의 페이지 수. 페이지를 그릴 때는 확정된 값입니다. |
| `flowPage` | `number` | 이 Flow 안의 페이지 번호. 1부터 시작합니다. |
| `sectionTitle` | `string \| undefined` | Flow의 `sectionTitle`. 가장 최근의 `PageBreak sectionTitle`로 바뀝니다. |

이 함수들은 페이지마다 여러 번 불립니다. 측정할 때, 그릴 때, 그리고 돌려준 노드의 글꼴과 한글을 로드하려고 레이아웃 전에 `{ page: 1, totalPages: 1, flowPage: 1 }`로 한 번 더 불립니다. 뒤 페이지가 그 첫 호출에 없던 굵기나 패밀리의 글자를 돌려주면 그 글꼴을 로드하고 문서를 다시 배치합니다. 같은 `PageStampInfo`에는 같은 노드를 돌려주고, 부수 효과는 두지 마세요.

## 자주 하는 실수

- **어떤 페이지에서 머리글이 내용과 겹칩니다.** 머리글 높이는 첫 페이지에서 한 번 측정하고 그 높이를 모든 페이지에 확보합니다. 매번 같은 높이의 노드를 돌려주세요. 어떤 페이지에서는 `null`, 다른 페이지에서는 상자를 돌려주면 안 됩니다.
- **문단 사이에 아무 공간이 없습니다.** `gap`의 기본값이 0입니다. `gap={12}` 정도를 주세요.
- **머리글에 제목 대신 "undefined"가 찍힙니다.** Flow에도 `PageBreak`에도 `sectionTitle`이 없어서 값이 `undefined`입니다. `Flow`에 `sectionTitle`을 주거나 `sectionTitle ?? '보고서'`처럼 대체값을 쓰세요.
- **긴 카드가 다음 페이지로 넘어가고 빈 공간이 남습니다.** 블록은 기본으로 통째로 유지됩니다. [페이지 나누기](./05-page-break.md)의 `breakPolicy="split"`으로 카드가 잘릴 수 있게 하세요.
- **블록이 페이지 한 장보다 크고 진단에 `UNBREAKABLE_OVERFLOW` 오류가 납니다.** 블록이 잘릴 수 없고 빈 페이지에도 들어가지 않습니다. 더 작은 블록으로 나누거나 잘릴 수 있게 하세요.
- **내용이 가장자리에서 멀리 떨어져 시작합니다.** 기본 여백 40px에 블록 안에서 준 안쪽 여백이 더해집니다. 덜 띄우려면 `margin`을 낮추세요.

## 직접 해보기

- 예제 파일: [examples/guide/03-flow.tsx](../../examples/guide/03-flow.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **03 · Flow**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-03-flow.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Document와 Page](./02-document-and-page.md): 표지와 한 장짜리 레이아웃을 위한 고정 페이지.
- [페이지 나누기](./05-page-break.md): 페이지를 강제로 끝내고 블록이 잘릴 수 있는지 정하는 법.
- [Section과 북마크](./04-section-and-bookmarks.md): Flow를 뷰어에 보이는 장으로 묶는 법.
- [다단](./07-multi-column.md): 단 배치를 위한 `cols`와 `fill`.
- [목차](./06-table-of-contents.md): Flow에서 번호를 받아 오는 목차 페이지.
