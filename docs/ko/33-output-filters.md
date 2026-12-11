# Output filters (출력 필터)

> 출력 필터는 트리를 바꾸지 않고 문서의 일부를 PDF에서 뺍니다. 번호로 페이지 전체를, `tag`나 타입으로 노드를, `hidden`으로 노드 하나를 뺄 수 있습니다.

**이 문서에서 배우는 것**

- `hidden`으로 노드 하나를 숨기고, `hidden="placeholder"`로 자리를 지키는 법
- 노드에 태그를 붙이고 `excludeTags`·`includeTags`로 렌더링마다 빼거나 남기는 법
- `pages`로 일부 페이지만 출력하는 법과 `hideMode`·`excludeTypes`·`filterNode`가 더해 주는 것

## 무엇인가요

트리 하나로 PDF 여러 개를 만들어야 할 때가 많습니다. 전체판과 내부 메모를 뺀 고객판, 이미지 없는 초안, 재인쇄용 3~5페이지만. 출력 필터는 이것을 렌더링 시점에 해 줍니다. 전체 문서를 한 번 적고, 빠질 수 있는 부분을 표시한 뒤, 렌더링 설정에서 무엇을 뺄지 고릅니다.

필터는 측정 전에 트리의 사본에 적용됩니다. 원래 트리는 바뀌지 않습니다. 빠진 노드는 두 방식으로 사라집니다. 기본값인 `collapse`는 노드를 제거하고 뒤의 노드를 당깁니다. `placeholder`는 노드의 크기를 지키고 아무것도 그리지 않아 레이아웃이 그대로 유지됩니다. `pages` 필터는 다릅니다. 레이아웃 뒤에 실행되므로 머리글과 목차의 페이지 번호는 전체 문서의 번호를 유지합니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Output filters">
    <Page p={48} gap={12}>
      <Text size={20} bold>분기 요약</Text>
      <Text>매출이 전 분기 대비 8% 늘었습니다.</Text>
      <Col p={12} bg="danger/10" radius={6} tag="internal">
        <Text size={10}>내부 메모: 3분기 수치에 반품분이 아직 포함돼 있습니다.</Text>
      </Col>
      <Text>다음 분기에도 비슷한 추세를 예상합니다.</Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'summary-full.pdf');
await downloadPdf(<Report />, 'summary-customer.pdf', { excludeTags: ['internal'] });
```

첫 PDF에는 두 문장 사이에 빨간 메모가 있습니다. 둘째 PDF에서는 메모가 사라지고 마지막 문장이 메모가 있던 자리로 올라갑니다.

## 하나씩 살펴보기

1. **노드 하나를 숨깁니다.** 어떤 노드든 `hidden`(또는 `hidden="collapse"`)을 주면 측정 전에 제거됩니다. 형제 노드는 그 노드가 없는 것처럼 위나 왼쪽으로 당겨집니다. `hidden={!showChart}`처럼 트리를 만드는 곳에서 결정할 때 씁니다.

2. **자리를 지킵니다.** `hidden="placeholder"`는 레이아웃에서 노드의 크기를 지키되 아무것도 그리지 않습니다. 아무것도 움직이지 않고 빈 영역만 보입니다. 가려진 판이 전체판과 줄이 맞아야 할 때 씁니다.

   ```tsx
   <Row gap={12}>
     <Col w={140} h={40} bg="primary/10" />
     <Col w={140} h={40} bg="caution/15" hidden="placeholder" />   {/* 비어 있지만 여전히 140px 너비 */}
     <Col w={140} h={40} bg="primary/10" />
   </Row>
   ```

3. **노드에 태그를 붙이고 렌더링마다 뺍니다.** `tag="internal"`(여러 개는 `tag={['internal', 'draft']}`)은 노드에 이름을 붙입니다. 렌더링 설정의 `excludeTags: ['internal']`은 그 태그를 가진 모든 노드를 뺍니다. 트리는 그대로이고 설정만이 결정합니다.

4. **일부 태그만 남깁니다.** `includeTags: ['public']`은 태그가 있는 노드 중 목록에 없는 태그만 가진 노드를 모두 뺍니다. `tag`가 없는 노드는 항상 남으므로 선택적인 부분에만 태그를 붙이면 됩니다.

5. **설정 필터가 숨기는 방식을 고릅니다.** `excludeTags`·`includeTags`·`excludeTypes`·`filterNode`로 빠진 노드는 기본으로 collapse됩니다. `hideMode: 'placeholder'`를 주면 모두 자리를 지킵니다. 노드 자체의 `hidden` 값은 영향을 받지 않습니다.

6. **노드 타입 전체를 뺍니다.** `excludeTypes: ['image', 'svg']`는 그 타입의 모든 노드를 제거합니다. 예를 들어 글자만 있는 가벼운 초안을 만들 때 씁니다. 타입 이름은 소문자 노드 이름입니다: `image`, `svg`, `table`, `sparkline` 등.

7. **일부 페이지만 출력합니다.** `pages: [1, '3-5', '9+']`는 출력 페이지 1, 3~5, 9부터 끝까지를 남깁니다. 페이지는 `Flow`가 내용을 나눈 뒤에 세므로 뷰어에서 보이는 번호와 같습니다. `page / totalPages`를 보여 주는 머리글은 전체 문서의 번호를 유지합니다. 맞는 페이지가 없으면 렌더링과 `measurePdf` 모두 오류를 던집니다.

   ```tsx
   await renderPdfToBytes(<Report />, { pages: ['4+'] });     // 부록만
   ```

8. **코드로 결정합니다.** `filterNode: (node) => boolean | 'collapse' | 'placeholder'`는 모든 노드에 대해 호출됩니다. `false`를 돌려주면 `hideMode`로 빼고, 모드를 돌려주면 노드별로 고릅니다. `node.type`과 `node.props`를 쓸 수 있습니다.

## 옵션

모든 노드의 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `tag` | `string \| string[]` | – | `includeTags`·`excludeTags`가 대조하는 이름. |
| `hidden` | `boolean \| 'collapse' \| 'placeholder'` | – | `true`나 `'collapse'`는 노드를 제거하고, `'placeholder'`는 크기를 지키며 아무것도 그리지 않습니다. |

렌더링 옵션:

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `pages` | `(number \| 'a-b' \| 'a+')[]` | 전부 | 남길 출력 페이지. 페이지 나눔 뒤 1부터 셉니다. 맞는 것이 없으면 오류를 던집니다. |
| `includeTags` | `string[]` | – | 태그가 있는 노드는 태그 중 하나가 목록에 있을 때만 남깁니다. 태그 없는 노드는 남습니다. |
| `excludeTags` | `string[]` | – | 목록의 태그 중 하나를 가진 노드를 뺍니다. |
| `excludeTypes` | `string[]` | – | `'image'` 같은 목록의 타입을 가진 노드를 뺍니다. |
| `hideMode` | `'collapse' \| 'placeholder'` | `'collapse'` | `includeTags`·`excludeTags`·`excludeTypes`·`filterNode`로 빠진 노드가 사라지는 방식. |
| `filterNode` | `(node) => boolean \| 'collapse' \| 'placeholder'` | – | 노드별 사용자 결정. `false`는 `hideMode`를 쓰고, 모드를 돌려주면 그것이 우선합니다. |

## 자주 하는 실수

- **렌더링이 `<Document> needs at least one <Page> or <Flow>`를 던집니다.** 필터가 모든 페이지를 제거했습니다. 예를 들어 `includeTags` 목록이 `Page`의 태그와 맞지 않을 때입니다. 페이지에는 태그를 붙이지 않거나 그 태그를 목록에 넣으세요.
- **렌더링이나 `measurePdf`가 `the document produced no page`를 던집니다.** 레이아웃 결과 페이지가 하나도 없습니다. 내용이 없는 `Flow`, `PageBreak`만 든 `Flow`, 필터가 자식을 모두 뺀 `Flow`일 때입니다. 필터를 거친 뒤에도 `Flow`의 자식이 하나 이상 남게 하세요.
- **`pages: [2]`가 내가 쓴 둘째 `Page`와 다른 페이지를 출력합니다.** `pages`는 출력 페이지를 셉니다. 앞의 `Flow`가 여러 페이지를 만들었을 수 있습니다. 뷰어에 보이는 대로 페이지를 세세요.
- **두 페이지만 출력했는데 머리글이 여전히 `2 / 10`입니다.** 의도된 동작입니다. `pages`는 레이아웃 뒤에 실행되고 전체 문서의 번호가 유지됩니다.
- **placeholder가 표 안에 빈 구멍을 남깁니다.** 그것이 `placeholder`의 동작입니다. 표 행처럼 닫혀야 하는 내용에는 `collapse`를 쓰세요.
- **`includeTags`만 설정했는데 태그 있는 노드가 사라집니다.** `includeTags`는 목록에 없는 태그 있는 노드를 모두 뺍니다. 태그를 목록에 넣거나 노드에서 태그를 빼세요.
- **한국어 바닥글을 뺐는데 한글 폰트가 여전히 로드됩니다.** 바닥글을 placeholder로 숨겼을 때만 그렇습니다. placeholder 노드는 측정되므로 폰트가 로드됩니다. collapse된 노드는 폰트를 로드하지 않습니다.

## 직접 해보기

- 예제 파일: [examples/guide/33-output-filters.tsx](../../examples/guide/33-output-filters.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **33 · Output filters**를 고릅니다. **hideMode**·**excludeTypes**·**pages** 컨트롤이 이 예제에도 적용됩니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-33-output-filters.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Flow](./03-flow.md): `pages`가 세는 출력 페이지가 만들어지는 방식.
- [디버그 플래그](./32-debug-flags.md): 모든 노드가 공유하는 또 다른 속성 `flag`와 `label`.
- [렌더링 API](./35-rendering-api.md): `pages` 필터 뒤의 `pageCount`와 그 전의 `totalPages`.
- [Section과 북마크](./04-section-and-bookmarks.md): 빠진 페이지를 가리키는 북마크와 링크는 건너뜁니다.
