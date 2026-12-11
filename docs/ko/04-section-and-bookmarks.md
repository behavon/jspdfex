# Section and bookmarks (Section과 북마크)

> `Section`은 Flow의 장(章) 하나를 묶고, PDF 뷰어의 북마크 패널에 항목을 만들며, 문서 어디서든 링크의 대상이 될 수 있습니다.

**이 문서에서 배우는 것**

- 장을 `Section`으로 감싸고 `bookmark`로 이름을 붙이는 법
- 중첩한 Section이 북마크 패널에서 중첩 트리가 되는 방식
- `id`와 `link="#id"`로 문서 안에서 이동하는 법

## 무엇인가요

`Section`은 `Col`과 같은 세로 상자로, 장 하나(제목과 그에 속한 블록들)를 담기 위한 것입니다. `Col`과 두 가지가 다릅니다. 첫째, `Section`이 페이지 끝에 닿으면 자식 사이에서 잘려 다음 페이지에 이어지지만, `Col`은 통째로 옮겨 갑니다. 둘째, 북마크를 보통 여기에 둡니다.

북마크는 PDF 뷰어의 북마크 패널, 즉 문서의 장을 나열하고 누르면 그곳으로 이동하는 옆 패널의 항목입니다. 어느 노드든 `bookmark`를 가질 수 있지만, 장마다 `Section` 하나를 두면 트리가 깔끔합니다. 북마크를 가진 노드 안의 북마크는 패널에서 그 자식이 되므로, Section을 중첩하면 "1." 아래에 "1.1"과 "1.2"가 들어갑니다. 같은 목록이 [목차](./06-table-of-contents.md)에도 쓰입니다.

내부 링크는 같은 PDF의 다른 페이지로 이동하는 클릭 영역입니다. 대상 노드에 `id`를 주고 출발 노드에 `link="#id"`를 줍니다.

## 가장 작은 예제

```tsx
import { Document, Flow, Section, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Bookmarks">
    <Flow margin={48} gap={12}>
      <Section bookmark="1. 개요" gap={8}>
        <Text size={20} bold>1. 개요</Text>
        <Text size={12}>첫 번째 장입니다.</Text>
        <Section bookmark="1.1 범위" gap={6}>
          <Text size={15} bold>1.1 범위</Text>
          <Text size={12}>한 단계 안으로 들어간 소절입니다.</Text>
        </Section>
      </Section>
      <Section bookmark="2. 데이터" id="data" gap={8}>
        <Text size={20} bold>2. 데이터</Text>
        <Text size={12} color="primary" underline link="#data">이 링크는 2. 데이터가 시작하는 곳으로 이동합니다.</Text>
      </Section>
    </Flow>
  </Document>
);

await downloadPdf(<Report />, 'bookmarks.pdf');
```

북마크 패널에 "1. 개요"와 그 아래 "1.1 범위", 그다음 "2. 데이터"가 보이는 한 페이지 PDF가 나옵니다. 항목을 누르면 그 페이지로 가고, 밑줄 친 줄을 누르면 "2. 데이터"가 시작하는 페이지로 갑니다.

## 하나씩 살펴보기

1. **장마다 `Section`으로 감쌉니다.** 제목과 그 장의 블록을 안에 넣습니다. `Section`은 `Col`과 같은 속성(`gap`, 안쪽 여백, `bg`, `border` 등)을 받습니다.

2. **`bookmark`로 이름을 붙입니다.** 이 문자열이 뷰어 패널에 보이는 글입니다. 항목은 Section이 시작하는 페이지를 가리킵니다. `bookmark`를 빼면 그냥 상자입니다.

3. **트리를 만들려면 Section을 중첩합니다.** `Section` 안의 `Section`은 패널에서 자식 항목이 됩니다. 깊이 제한은 없습니다. 같은 층에서 이어지는 Section들은 형제로 남습니다.

4. **`id`로 링크 대상을 만들고 `link="#id"`로 이동합니다.** `id`는 문서 안에서 유일한 아무 문자열이고, 그 노드가 놓인 페이지가 대상이 됩니다. `Text`의 `link`는 그 글 상자 전체를 클릭할 수 있게 합니다(링크 영역 하나). 독자가 알아볼 수 있게 `color="primary"`와 `underline`을 함께 쓰세요.

   ```tsx
   <Text size={13} color="primary" underline link="#data">2. 데이터로 이동</Text>
   ```

5. **상자 전체를 클릭할 수 있게 합니다.** `link`는 어느 노드에서나 동작합니다. `Col`에 주면 카드의 사각형 전체가 클릭 영역입니다.

   ```tsx
   <Col p={14} border="1 solid primary/40" radius={8} link="#top">
     <Text size={14} bold color="primary">맨 위로</Text>
   </Col>
   ```

6. **긴 Section은 흐르게 둡니다.** `Section`은 기본으로 페이지 끝에서 자식 사이가 잘리므로, 긴 장은 빈 공간 없이 다음 페이지로 이어집니다. 북마크는 첫 조각의 페이지를 가리킵니다. Section을 한 페이지에 두거나 장식된 Section이 잘리는 방식을 정하려면 [페이지 나누기](./05-page-break.md)을 보세요.

## 속성

`Section`은 `Col`의 모든 속성을 받습니다. 여기서 중요한 것을 먼저 적었습니다.

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `bookmark` | `string` | – | 뷰어 북마크 패널과 `TableOfContents`의 항목. 중첩은 트리를 따릅니다. |
| `id` | `string` | – | `link="#id"`가 쓰는 이름. 같은 `id`가 여럿이면 첫 노드가 대상입니다. |
| `link` | `string` | – | `"#id"`는 문서 안 이동, `"https://…"`는 URL 열기. 상자 전체가 클릭 영역입니다. |
| `breakPolicy` | `'keepTogether' \| 'split' \| 'avoidBreakAfter'` | `'split'` | 페이지 끝에서 잘릴 수 있는지. `Col`의 기본값은 `'keepTogether'`입니다. [페이지 나누기](./05-page-break.md)을 보세요. |
| `boxBreak` | `'slice' \| 'clone'` | `'slice'` | 잘릴 때 `bg`·`border`·`radius`를 마감하는 방식. [페이지 나누기](./05-page-break.md)을 보세요. |
| `gap` | `number` | `0` | 자식 사이의 세로 간격. |
| `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl` | `number` | `0` | px(behavon-jspdfex의 가상 픽셀. [크기와 간격](./09-sizes-and-spacing.md)을 보세요) 단위 안쪽 여백. |
| `w`, `h`, `minH`, `maxH`, `flex` | `number` | – | 크기. `Col`과 같습니다. [Col과 Row](./08-col-and-row.md)를 보세요. |
| `justify`, `align`, `wrap`, `reverse`, `divider`, `rowGap` | | | 쌓기 옵션. `Col`과 같습니다. [Col과 Row](./08-col-and-row.md)를 보세요. |
| `bg`, `border`, `borderTop`…, `radius`, `overflow` | | | 장식. `Col`과 같습니다. [배경·테두리·반경](./10-background-border-radius.md)을 보세요. |
| `span` | `1 \| 'all'` | `1` | 다단 Flow 안의 전체 너비 블록. [다단](./07-multi-column.md)을 보세요. |
| `label`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **북마크 패널이 비어 있습니다.** `bookmark`를 가진 노드가 없거나, 뷰어가 패널을 기본으로 숨깁니다. `Section`에 `bookmark`를 주고 뷰어 사이드바에서 패널을 여세요.
- **"1.1"이 "1."과 같은 층에 보입니다.** 두 Section이 중첩이 아니라 형제입니다. "1.1" `Section`을 "1." `Section` 안에 넣으세요.
- **링크를 눌러도 아무 일이 없습니다.** `#`이 빠졌거나, 그 `id`를 가진 노드가 없거나, 대상 페이지가 페이지 필터로 빠졌습니다. `link="#data"`가 `id="data"`와 정확히 같은지 확인하세요.
- **한 단어가 아니라 문단 전체가 클릭됩니다.** `Text`의 `link`는 그 글 상자 전체를 덮습니다. 단어를 `link`를 가진 중첩 `Text`로 감싸세요. [리치 텍스트](./14-rich-text.md)를 보세요.
- **북마크를 단 카드가 둘로 잘리고 북마크가 앞 조각을 가리킵니다.** 그것이 기본 동작입니다. Section은 자식 사이에서 잘립니다. 카드를 통째로 옮기려면 `breakPolicy="keepTogether"`를 주세요.
- **두 Section의 `id`가 같아 링크가 다른 곳으로 갑니다.** 그 `id`를 가진 첫 노드가 대상입니다. id를 유일하게 하세요.

## 직접 해보기

- 예제 파일: [examples/guide/04-section-and-bookmarks.tsx](../../examples/guide/04-section-and-bookmarks.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **04 · Section and bookmarks**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-04-section-and-bookmarks.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [목차](./06-table-of-contents.md): 같은 북마크를 페이지 번호와 함께 인쇄한 목록.
- [페이지 나누기](./05-page-break.md): Section이 잘리는 방식을 정하는 `breakPolicy`와 `boxBreak`.
- [Flow](./03-flow.md): Section이 놓이는 흐름과 머리글용 `sectionTitle`.
- [리치 텍스트](./14-rich-text.md): 문단 안 한 단어에 거는 링크.
- [Col과 Row](./08-col-and-row.md): Section이 `Col`과 공유하는 상자 속성.
