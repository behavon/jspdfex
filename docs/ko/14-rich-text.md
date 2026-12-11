# Rich text (리치 텍스트)

> `Text` 안의 `Text`는 스팬입니다. 몇 단어의 크기·굵기·색·밑줄·링크만 바꾸고 나머지는 물려받습니다.

**이 문서에서 배우는 것**

- 한 문장 안의 몇 단어만 굵게 하거나 색을 바꾸는 법
- 스팬이 부모에게서 물려받는 스타일과 덮어쓸 수 있는 스타일
- 글자에 밑줄을 긋고, 웹 페이지나 PDF 안의 다른 곳으로 가는 클릭 가능한 링크를 만드는 법

## 무엇인가요

스팬은 자기 스타일을 가진 문장의 일부입니다. behavon-jspdfex에서는 중첩한 `Text`로 씁니다. 바깥 `Text`가 단락이고, 안쪽 `Text` 하나하나가 스팬입니다. 단락과 스팬은 한 흐름으로 줄을 바꾸므로, 굵은 스팬이 한 줄에서 시작해 다음 줄로 이어질 수 있습니다. 스팬은 부모의 스타일(폰트, 크기, 색, 밑줄, 링크)로 시작해서 자기가 적은 속성만 바꿉니다.

스팬에서 특히 쓸모 있는 속성이 둘 있습니다. `underline`은 단어 아래에 선을 긋고, `link`는 클릭할 수 있게 합니다. 바깥 `Text`의 링크는 글 상자 전체를 덮는 영역 하나이고, 스팬의 링크는 그 스팬의 단어만 덮습니다. 링크 대상은 웹 주소(`https://…`)이거나, `#` 뒤에 같은 문서 안 어떤 노드의 `id`를 붙인 것입니다. 후자는 그 노드가 있는 페이지로 이동합니다.

JSX 없이 문서를 만든다면 `t` 태그드 템플릿이 같은 것을 한 줄로 씁니다. "하나씩 살펴보기"의 끝을 보세요.

## 가장 작은 예제

```tsx
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Rich text">
    <Page p={48}>
      <Text size={13}>
        평균 p95 지연 시간은 <Text bold color="good">142 ms</Text>로, 전월보다{' '}
        <Text bold color="danger">18.4%</Text> 줄었습니다. 자세한 내용은{' '}
        <Text link="https://example.com/report" underline color="primary">전체 보고서</Text>를 보세요.
      </Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'rich-text.pdf');
```

A4 한 페이지에 13px 문장 하나가 있습니다. "142 ms"는 굵은 초록색, "18.4%"는 굵은 빨간색이고, "전체 보고서"는 파란 밑줄 글자로 클릭하면 웹 페이지가 열립니다.

## 하나씩 살펴보기

1. **몇 단어만 `Text`로 중첩합니다.** 단락 안의 그 단어 자리에 `<Text bold>…</Text>`를 넣습니다. 스팬은 단락의 크기와 색을 유지하고 굵기만 바뀝니다. 스팬 앞뒤의 공백은 문자열 안에 둡니다. JSX는 줄 끝에 홀로 있는 공백을 버리므로, 그 자리에는 `{' '}`를 씁니다.

2. **상속에 맡깁니다.** 스팬은 `font`, `size`, `color`, `underline`, `link`를 부모에게서, 또 부모의 부모에게서, 중첩한 만큼 깊이 물려받습니다. 자기가 적은 것만 덮어씁니다. 굵기는 한 묶음입니다. 스팬이 `bold`, `semibold`, `weight`, `italic` 중 하나라도 적으면 굵기를 자기 속성으로 다시 계산하고, 아니면 부모의 굵기를 씁니다.

   ```tsx
   <Text size={12} color="muted" underline>
     muted, 밑줄, 12px
     <Text bold color="danger"> 굵은 빨강, 밑줄과 12px는 그대로</Text>
     <Text size={9}> 9px, muted와 밑줄은 그대로</Text>
   </Text>
   ```

3. **밑줄을 긋습니다.** 단락에 `underline`을 주면 전부에, 스팬에 주면 그 스팬에만 밑줄이 생깁니다. 선은 글자 색을 쓰고 두께는 크기를 따릅니다.

4. **웹 페이지나 PDF 안의 위치로 링크합니다.** `link="https://…"`는 그 주소를 엽니다. `link="#summary"`는 `id="summary"`인 노드가 있는 페이지로 이동합니다. 어떤 노드든 `id`를 가질 수 있습니다. `link`는 글자 모양을 바꾸지 않으므로 `underline`과 색을 직접 더합니다. 클릭 영역은 스팬이 차지하는 각 줄의 단어들을 덮습니다.

   ```tsx
   <Text>
     1페이지의 <Text link="#summary" underline color="primary">요약</Text>을 보세요.
   </Text>
   …
   <Col id="summary">…</Col>
   ```

5. **`t` 템플릿으로 스팬을 씁니다(JSX 없이).** `t`는 `Text` 노드를 돌려주는 태그드 템플릿입니다. 일반 글은 템플릿에 그대로 쓰고, 스팬은 크기와 색을 받아 단어를 감싸는 함수를 돌려주는 헬퍼로 만듭니다.

   ```ts
   import { t } from 'behavon-jspdfex';

   const kpi = t`합계 ${t.bold(20, 'good')('42')} 건 · ${t.muted(11)('전월 대비 +3')} · ${t.link('https://example.com')('자세히')}`;
   ```

   | 헬퍼 | 스팬이 받는 것 |
   | --- | --- |
   | `t.span(props)` | 아무 `Text` 속성. |
   | `t.bold(size?, color?)` | `bold`와, 주면 `size`·`color`. |
   | `t.semibold(size?, color?)` | `semibold`와 `size`·`color`. |
   | `t.italic(size?, color?)` | `italic`과 `size`·`color`. |
   | `t.muted(size?)` | `color="muted"`와 `size`. |
   | `t.color(color, size?)` | `color`와 `size`. |
   | `t.link(href, color = 'primary')` | `link`, `underline`, `color`. |

   결과는 보통의 `Text` 노드입니다. `Col`, 표 셀, 다른 `Text` 안에 넣을 수 있습니다.

6. **스팬이 못 하는 것을 알아 둡니다.** `align`, `valign`, `lineHeight`, `maxLines`, `wrap`, `w`, `flex`는 단락의 것이며 스팬에서는 무시됩니다. `Text`가 아닌 노드(예: `Col`)를 `Text` 안에 넣으면 평문으로 펴집니다.

## 속성

스팬은 `Text`이므로 [Text](./13-text.md) 문서의 모든 속성을 받습니다. 표는 단락 안에서 의미 있는 것만 적습니다.

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `size` | `number` | 상속 | 스팬의 px 단위 글자 크기. 큰 스팬은 그 줄 전체를 높입니다. |
| `font` | `string` | 상속 | 스팬의 폰트 패밀리. |
| `bold`, `semibold`, `weight`, `italic` | | 한 묶음으로 상속 | 굵기와 스타일. 하나라도 적으면 스팬 자기 속성으로 굵기를 다시 계산합니다. |
| `color` | `string` | 상속 | 16진수 색 또는 색 토큰. |
| `underline` | `boolean` | 상속(맨 위는 `false`) | 글자 색으로 단어 아래 선을 긋습니다. |
| `link` | `string` | 상속(맨 위는 없음) | `https://…`는 웹 페이지를 열고, `#id`는 그 `id`의 노드로 이동합니다. |
| `align`, `valign`, `lineHeight`, `maxLines`, `ellipsis`, `wrap`, `w`, `flex` | | – | 단락 전용. 스팬에서는 무시됩니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **스팬 경계에서 두 단어가 붙어 버립니다.** 그 사이 공백이 JSX 줄 끝에 홀로 있어서 JSX가 지웠습니다. 공백을 문자열 안(`전월보다{' '}`)이나 스팬 안(`<Text bold> 18.4%</Text>`)에 둡니다.
- **스팬이 굵게 되지 않습니다.** 폰트 패밀리에 bold 파일이 없어서 보통 굵기를 썼습니다. [폰트 매니페스트](./26-font-manifest.md)를 보세요.
- **링크가 아무 일도 하지 않습니다.** `#id` 링크인데 그 `id`를 가진 노드가 없거나, 그 노드의 페이지가 출력 필터로 제거됐습니다. `id` 철자를 확인합니다.
- **링크가 링크처럼 보이지 않습니다.** `link`는 스타일을 더하지 않습니다. `underline`과 `color="primary"`를 더하거나, 둘을 다 해 주는 `t.link`를 씁니다.
- **스팬의 `maxLines`나 `align`이 효과가 없습니다.** 단락 속성입니다. 바깥 `Text`로 옮깁니다.
- **링크된 스팬 안 각주 번호에도 밑줄이 생길까요?** 생기지 않습니다. 각주 표시는 링크된 스팬 안에서도 밑줄과 링크를 받지 않습니다. [Footnote](./15-footnote.md)를 보세요.

## 직접 해보기

- 예제 파일: [examples/guide/14-rich-text.tsx](../../examples/guide/14-rich-text.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **14 · Rich text**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-14-rich-text.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Text](./13-text.md): 스팬이 물려받는 단락 속성.
- [Footnote](./15-footnote.md): `Text` 안에 들어가는 또 하나의 노드.
- [Section과 북마크](./04-section-and-bookmarks.md): 페이지를 넘는 `id`와 `#id` 링크.
- [JSX 없이 DSL로 쓰기](./39-dsl-without-jsx.md): `t` 템플릿이 속한 함수형 작성법.
