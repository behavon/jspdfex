# Document and Page (문서와 페이지)

> `Document`는 제목과 작성자를 가진 PDF 파일이고, `Page`는 자식을 위에서 아래로 쌓는 고정된 한 장의 용지입니다.

**이 문서에서 배우는 것**

- 모든 PDF가 `Document` 하나와 하나 이상의 `Page`로 시작하는 방식
- 파일 메타데이터, 페이지 여백, 자식 사이 간격, 페이지 배경을 정하는 법
- 페이지 하나의 용지·방향·배율을 고르는 법

## 무엇인가요

`Document`는 모든 트리의 뿌리입니다. 스스로는 아무것도 그리지 않고, PDF 뷰어가 "문서 속성"에 보여 주는 제목·작성자 같은 메타데이터를 들고 페이지들을 담습니다. 자식은 `Page`나 `Flow`만 될 수 있습니다.

`Page`는 고정된 한 장입니다. 크기는 항상 용지와 정확히 같고, 자식을 `Col`(세로 상자)과 같은 규칙으로 위에서 아래로 쌓습니다. 표지, 한 장짜리 청구서처럼 내용을 직접 배치하고 싶은 페이지에 씁니다. 내용이 용지보다 길어지면 `Page`는 둘째 장을 더하지 않고 넘침을 보고합니다. 필요한 만큼 이어지는 내용에는 대신 [Flow](./03-flow.md)를 씁니다.

## 가장 작은 예제

```tsx
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Cover = () => (
  <Document title="분기 보고서" author="데이터팀">
    <Page p={48} gap={14} bg="#F8FAFC">
      <Text size={24} bold>분기 보고서</Text>
      <Text size={12} color="muted">3분기 · 데이터팀 작성</Text>
    </Page>
  </Document>
);

await downloadPdf(<Cover />, 'cover.pdf');
```

여백 48px(여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요)인 연한 회색 A4 한 페이지에 제목이 있고, 그 14px 아래에 흐린 글 한 줄이 있습니다. 뷰어는 제목으로 "분기 보고서", 작성자로 "데이터팀"을 보여 줍니다.

## 하나씩 살펴보기

1. **`Document`로 시작하고 제목을 줍니다.** 뿌리 노드는 `Document`여야 합니다. `title`은 PDF 제목이 되고, 대부분의 뷰어가 창 제목에 보여 줍니다.

2. **원하면 다른 메타데이터도 더합니다.** `author`, `subject`, `keywords`, `creator`는 같은 속성 패널에 들어갑니다. 모두 선택 문자열입니다.

3. **안쪽 여백으로 페이지 여백을 정합니다.** `Page`에는 margin 속성이 없습니다. 안쪽 여백 `p`가 용지 가장자리와 내용 사이의 공간이므로, `p={48}`은 네 변 모두 48px 여백입니다. `px`·`py`는 좌우·상하를, `pt`·`pr`·`pb`·`pl`은 한 변씩 정합니다.

4. **`gap`으로 자식 사이를 띄웁니다.** `gap`은 자식과 다음 자식 사이의 세로 간격입니다. 없으면 자식이 붙습니다.

5. **페이지에 색을 칠하고 테두리를 그립니다.** `bg`는 용지 전체를 가장자리까지 색이나 그라디언트로 채웁니다. `border`는 용지 가장자리를 따라 선을 그리고, `borderTop` 등은 한 변만 그립니다.

   ```tsx
   <Page p={48} bg="linear-gradient(180deg, #0F172A 0%, #1D4ED8 100%)">
   ```

6. **페이지 하나의 용지와 방향을 고릅니다.** `paper`와 `orientation`은 이 페이지에만 렌더링 설정을 덮어씁니다. 그래서 세로 페이지들 뒤에 가로 부록이 올 수 있습니다.

   ```tsx
   <Page paper="a3" orientation="landscape" p={40}>…</Page>
   ```

   `paper`는 `'a4'`, `'letter'`, `'a3'`, `'a5'`, `'legal'`, 또는 렌더링 설정의 단위(기본 포인트)로 적은 `[너비, 높이]`입니다.

7. **`designWidth`로 배율을 바꿉니다.** 모든 px 값은 용지 너비에 대응하는 디자인 너비를 기준으로 재며, 기본값은 1200입니다. `designWidth`가 작으면 페이지의 모든 것이 커지고, 크면 작아집니다.

8. **쌓인 자식을 정렬합니다.** `justify`는 자식 더미의 세로 위치를 정합니다. `"end"`는 맨 아래에 놓고 `"between"`은 전체 높이에 고르게 펼칩니다. `align`은 페이지보다 좁은 자식의 가로 위치를 정하고, 기본값 `"stretch"`는 자식을 전체 너비로 늘립니다.

## 속성

`Document`:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `title` | `string` | – | PDF 제목. |
| `author` | `string` | – | PDF 작성자. |
| `subject` | `string` | – | PDF 주제. |
| `keywords` | `string` | – | PDF 키워드. 문자열 하나. |
| `creator` | `string` | – | PDF를 만든 프로그램. |
| `children` | `Page` 또는 `Flow` 노드 | – | 순서대로의 페이지. 다른 노드가 오면 오류를 냅니다. |

`Page`:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `paper` | `'a4' \| 'letter' \| 'a3' \| 'a5' \| 'legal' \| [number, number]` | 렌더링 설정 | 이 페이지만의 용지. |
| `orientation` | `'portrait' \| 'landscape'` | 렌더링 설정 | 이 페이지만의 방향. |
| `designWidth` | `number` | `1200` | 이 페이지에서 용지 너비에 해당하는 px 수. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | px 단위 안쪽 여백. 페이지에서는 이것이 여백입니다. |
| `gap` | `number` | `0` | 자식 사이의 세로 간격. |
| `rowGap` | `number` | `gap` | 줄바꿈된 행을 위한 값. 페이지는 줄바꿈하지 않으므로 효과가 없습니다. |
| `justify` | `'start' \| 'center' \| 'end' \| 'between'` | `'start'` | 자식 더미가 높이 방향 어디에 놓이는지. |
| `align` | `'start' \| 'center' \| 'end' \| 'stretch' \| 'baseline'` | `'stretch'` | 페이지보다 좁은 자식의 가로 위치. |
| `divider` | `string` | – | 모든 `gap` 가운데에 그리는 선. 예: `"0.5 solid border"`. |
| `bg` | `string` | – | 용지 전체의 배경 색 또는 그라디언트. [배경·테두리·반경](./10-background-border-radius.md)을 보세요. |
| `border`, `borderTop`, `borderRight`, `borderBottom`, `borderLeft` | `string` | – | 용지 가장자리를 따르는 테두리. 예: `"1 solid border"`. |
| `breakPolicy`, `boxBreak`, `span` | | | 받기는 하지만 페이지에서는 쓰이지 않습니다. `Flow` 안에서 의미가 있습니다. [페이지 나누기](./05-page-break.md)을 보세요. |
| `bookmark`, `link` | `string` | – | 이 페이지의 북마크 항목, 페이지 전체의 링크 대상. [Section과 북마크](./04-section-and-bookmarks.md)를 보세요. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **진단에 `PAGE_VERTICAL_OVERFLOW` 오류가 나고 내용 아래쪽이 잘립니다.** 자식이 용지에서 안쪽 여백을 뺀 높이보다 큽니다. `Page`는 페이지를 더하지 않습니다. 내용을 줄이거나 `p`를 줄이거나 `Flow`로 바꾸세요.
- **`<Document> children must be <Page> or <Flow>`가 납니다.** `Col`, `Text` 등 다른 노드가 `Document` 바로 아래에 있습니다. `Page`로 감싸세요.
- **내용이 용지 가장자리에 붙습니다.** `p`가 없습니다. 페이지에는 기본 여백이 없으니 `p`를 주세요.
- **`flex`를 준 자식이 페이지를 채우도록 늘어나지 않습니다.** `flex`는 `h`를 명시한 상자 안에서만 공간을 나누며, `Page`는 용지 크기이지만 그런 상자로 치지 않습니다. 페이지에 `justify`를 쓰거나 자식에 `h`를 직접 주세요.
- **A4에서는 맞는데 Letter에서 넘칩니다.** 디자인 너비가 용지 너비에 대응하므로 짧은 용지는 px 높이가 작습니다. [넘침 진단](./31-overflow-diagnostics.md)의 `measurePdf`로 두 용지를 모두 확인하세요.
- **`[너비, 높이]` 용지의 크기가 다르게 나옵니다.** 숫자는 px가 아니라 렌더링 설정의 단위(바꾸지 않았다면 포인트)입니다.

## 직접 해보기

- 예제 파일: [examples/guide/02-document-and-page.tsx](../../examples/guide/02-document-and-page.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **02 · Document and Page**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-02-document-and-page.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Flow](./03-flow.md): 내용이 늘어나면 장을 더하는 또 하나의 페이지.
- [크기와 간격](./09-sizes-and-spacing.md): px가 무엇이고 `designWidth`가 어떻게 배율을 바꾸는지.
- [배경·테두리·반경](./10-background-border-radius.md): `bg`와 `border`가 받는 모든 형태.
- [Col과 Row](./08-col-and-row.md): `Page`가 `Col`과 공유하는 쌓기 규칙.
- [출력 옵션과 보안](./34-output-options-and-security.md): 기본 용지를 정하는 렌더링 설정.
