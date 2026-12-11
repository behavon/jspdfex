# Table of contents (목차)

> `TableOfContents`는 문서의 모든 북마크를 확정된 페이지 번호, 점선 리더, 클릭하면 이동하는 링크와 함께 나열합니다.

**이 문서에서 배우는 것**

- 본문보다 앞에 있는 표지에 목차를 두는 법
- `Section`의 북마크가 행이 되고, 중첩이 들여쓰기가 되는 방식
- 크기·간격·리더·색과 보여 줄 항목을 바꾸는 법

## 무엇인가요

목차는 제목과 그 제목이 시작하는 페이지의 목록입니다. behavon-jspdfex에서는 번호를 직접 적지 않습니다. 노드에 `bookmark`(PDF 뷰어의 북마크 패널에도 나타나는 제목. [Section과 북마크](./04-section-and-bookmarks.md)를 보세요)를 주면, `TableOfContents`가 북마크마다 한 행을 그립니다. 왼쪽에 제목, 오른쪽에 페이지 번호, 그 사이에 점선이 놓입니다. 각 행은 링크여서 PDF에서 클릭하면 그 페이지로 이동합니다.

목차가 1페이지에 있고 본문이 뒤에 와도 번호는 항상 맞습니다. behavon-jspdfex는 문서 전체의 레이아웃을 먼저 끝내고 그 뒤에 그리므로, 첫 페이지를 그릴 때 이미 모든 페이지 번호를 알고 있습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Flow, Section, Text, TableOfContents, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Report">
    <Page p={56} gap={24}>
      <Text size={28} bold>목차</Text>
      <TableOfContents />
    </Page>
    <Flow margin={48} gap={14}>
      <Section bookmark="1. 개요" gap={10}>
        <Text size={22} bold>1. 개요</Text>
        <Text>본문…</Text>
      </Section>
      <Section bookmark="2. 방법" gap={10}>
        <Text size={22} bold>2. 방법</Text>
        <Section bookmark="2.1 데이터" gap={6}>
          <Text size={16} semibold>2.1 데이터</Text>
          <Text>본문…</Text>
        </Section>
      </Section>
    </Flow>
  </Document>
);

await downloadPdf(<Report />, 'report.pdf');
```

표지에 제목 하나와 세 행이 생깁니다. "1. 개요", "2. 방법", 그리고 한 단계 들여쓴 "2.1 데이터" 뒤에 점선과 그 절이 `Flow`에서 시작하는 페이지 번호가 붙습니다.

## 하나씩 살펴보기

1. **목차는 `Page`에, 본문은 그 뒤의 `Flow`에 둡니다.** `Page`는 고정 표지입니다. `Flow`(스스로 페이지를 나누는 영역. [Flow](./03-flow.md)를 보세요)가 절들을 담습니다. `TableOfContents`는 부모가 주는 너비를 전부 쓰므로, 더 좁게 하려면 `w`를 준 `Col` 안에 넣습니다.

2. **제목에 `bookmark`를 붙입니다.** 어떤 노드에도 `bookmark="…"`를 줄 수 있지만, 페이지 사이에서 깔끔하게 나뉘는 `Section`이 보통의 선택입니다. 북마크 글자가 행의 제목이 됩니다. 다른 `Section` 안에 중첩된 `Section`은 한 단계 더 들여쓰기됩니다. 깊이는 글자가 아니라 중첩에서 나옵니다.

3. **행 크기를 조절합니다.** `size`는 px(behavon-jspdfex의 가상 픽셀. [크기와 간격](./09-sizes-and-spacing.md)을 보세요) 단위 글자 크기이고 기본값은 테마의 본문 크기입니다. `rowGap`은 행 사이 간격(기본 8), `indent`는 중첩 단계마다 더하는 왼쪽 들여쓰기(기본 18)입니다.

   ```tsx
   <TableOfContents size={12} rowGap={6} indent={28} />
   ```

4. **리더를 없애거나 색을 바꿉니다.** `leader="none"`은 점선을 없앱니다. `color`는 제목 색, `pageColor`는 페이지 번호와 점선의 색입니다. 둘 다 색 토큰이나 16진수 색을 받고 `/불투명도`를 붙일 수 있습니다.

   ```tsx
   <TableOfContents leader="none" color="primary" pageColor="caution" />
   ```

5. **`exclude`로 항목을 숨깁니다.** `exclude`는 빼고 싶은 북마크 제목의 목록입니다. 표지 `Page`에 `bookmark`를 주어 북마크 패널에는 보이게 하되, 자기 목차에는 행으로 넣고 싶지 않을 때 씁니다.

   ```tsx
   <Page bookmark="표지">
     <TableOfContents exclude={['표지', '부록']} />
   </Page>
   ```

6. **절대 나열되지 않는 것을 알아 둡니다.** 목차는 자기 자신의 `bookmark`를 건너뛰므로, 목차 페이지에 북마크를 주어도 자기를 나열하지 않습니다. 출력 필터나 `hidden`으로 제거된 노드는 문서에 없으므로 행도 없습니다.

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `size` | `number` | 테마 본문 크기 | 모든 행의 글자 크기(px). 행 높이는 `size` × 테마 행간입니다. |
| `rowGap` | `number` | `8` | 행 사이 세로 간격(px). |
| `indent` | `number` | `18` | 중첩 단계마다 더하는 왼쪽 들여쓰기(px). |
| `leader` | `'dotted' \| 'none'` | `'dotted'` | 제목과 페이지 번호 사이에 점선을 그립니다. |
| `exclude` | `string[]` | `[]` | 빼고 싶은 북마크 제목. |
| `color` | `string` | `'text'` | 제목 색. 색 토큰이나 16진수 색에 `/불투명도`를 붙일 수 있습니다. |
| `pageColor` | `string` | `'muted'` | 페이지 번호와 점선의 색. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **목차가 비어 있습니다.** `bookmark`를 가진 노드가 없기 때문입니다. `id`나 제목 글자는 세지 않습니다. 각 `Section`에 `bookmark="…"`를 붙이세요.
- **"표지" 같은 원치 않는 행이 보입니다.** 표지 `Page`나 다른 노드가 자기 `bookmark`를 갖고 있기 때문입니다. 그 제목을 `exclude`에 넣으세요.
- **페이지 번호가 전부 1이거나 이상합니다.** 본문이 목차와 같은 고정 `Page`에 있거나 다른 고정 `Page`들에 있어서, 북마크가 모두 그 페이지에 놓였기 때문입니다. 본문을 `Flow`에 넣어 여러 페이지로 퍼지게 하세요.
- **절이 중첩되어 있는데 행이 평평합니다.** 들여쓰기는 노드 트리를 따릅니다. 하위 `Section`을 부모 `Section` 뒤가 아니라 안에 넣으세요.
- **긴 제목이 페이지 번호와 겹칩니다.** 제목은 줄여지지 않습니다. `bookmark` 글자를 짧게 하거나, `size`를 줄이거나, 더 넓은 컨테이너를 쓰세요.
- **어떤 절이 목차에서 빠졌습니다.** 출력 필터나 `hidden`으로 제거되었거나 제목이 `exclude`에 들어 있기 때문입니다. 절을 출력에 남기고 `exclude` 목록을 확인하세요.

## 직접 해보기

- 예제 파일: [examples/guide/06-table-of-contents.tsx](../../examples/guide/06-table-of-contents.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **06 · TableOfContents**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-06-table-of-contents.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Section과 북마크](./04-section-and-bookmarks.md): `bookmark` 행이 어디서 오고 중첩이 어떻게 동작하는지.
- [Flow](./03-flow.md): 각 절에 페이지 번호를 주는 자동 페이지 나눔 영역.
- [Document와 Page](./02-document-and-page.md): 목차를 담는 고정 표지 페이지.
- [출력 필터](./33-output-filters.md): 필터된 절에 행이 없는 이유.
