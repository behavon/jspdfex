# DSL without JSX (JSX 없이 쓰기)

> behavon-jspdfex의 모든 컴포넌트는 평범한 함수이므로, `.ts` 파일에서 `<Col gap={8}>` 대신 `Col({ gap: 8 }, 자식, 자식)`을 호출해 같은 문서를 만들 수 있습니다.

**이 문서에서 배우는 것**

- 컨테이너·리프·`Text`를 함수로 호출하는 법
- `t` 템플릿으로 굵은 글·색 글·링크 스팬을 한 줄에 섞는 법
- JSX 없이 배열·조건·표·자기 도우미 함수를 쓰는 법

## 무엇인가요

JSX는 TypeScript 컴파일러가 함수 호출로 바꾸는 문법입니다. `<Col gap={8}>…</Col>`은 `Col` 호출이 됩니다. behavon-jspdfex에서는 그 함수가 공개돼 있어 직접 호출할 수 있습니다. 결과는 같은 노드 트리이고 같은 PDF이며(어느 두 렌더나 그렇듯 렌더마다 바뀌는 `/ID`와 생성 일시만 다릅니다), `jsx`나 `jsxImportSource` 설정이 필요 없습니다. 이 쓰기 방식을 DSL이라 부릅니다. domain-specific language의 약자입니다.

프로젝트에 JSX 빌드 단계가 없을 때, 서버에서 순수 데이터로 문서를 만들 때, 보통 함수 호출이 더 편할 때 DSL을 씁니다. 둘을 섞어도 됩니다. JSX 컴포넌트가 DSL 노드를 돌려줘도 되고 반대도 됩니다.

## 가장 작은 예제

```ts
import { Document, Page, Col, Text, downloadPdf } from 'behavon-jspdfex';

const report = Document(
  { title: 'Hello' },
  Page(
    { p: 48 },
    Col({ gap: 8 }, Text({ size: 24, bold: true }, '안녕하세요, behavon-jspdfex'), Text('이 페이지는 JSX 없이 만들었습니다.')),
  ),
);

await downloadPdf(report, 'hello.pdf');
```

A4 한 페이지에 24px 굵은 제목과 그 아래 문장 하나가 있습니다. `<Document title="Hello"><Page p={48}><Col gap={8}>…</Col></Page></Document>`가 주는 것과 똑같습니다. `report`는 이미 노드이므로 `<report />`가 아니라 그대로 `downloadPdf`에 넘깁니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **컨테이너는 속성을 먼저, 자식을 그 뒤에 넘겨 호출합니다.** `Document`·`Page`·`Flow`·`Col`·`Row`·`Grid`·`Section`과 그 밖의 컨테이너는 첫 인자로 속성 객체를, 그 뒤로 자식을 몇 개든 받습니다. 속성 객체는 생략해도 됩니다.

   ```ts
   Col({ gap: 6, p: 10, border: '1 dashed primary', radius: 6 }, Text('첫 번째 자식'), Text('두 번째 자식'));
   Row(Text('a'), Text('b')); // 속성 없음
   ```

2. **`Text`는 세 형태 중 하나로 호출합니다.** 글만 있으면 `Text('안녕')`, 속성을 먼저 두면 `Text({ size: 12 }, '안녕')`, 글을 먼저 두면 `Text('안녕', { size: 12 })`입니다. 중첩한 `Text` 호출은 JSX처럼 스팬이 됩니다.

3. **`t` 템플릿으로 스팬을 섞습니다.** `t`는 `Text` 노드 하나를 돌려주는 태그드 템플릿입니다. `${…}` 안에 스팬 도우미를 두고 글로 호출합니다: `t.bold(28, 'good')('142')`. 도우미는 `t.bold(size?, color?)`·`t.semibold(size?, color?)`·`t.italic(size?, color?)`·`t.muted(size?)`·`t.color(color, size?)`·`t.link(href, color?)`·`t.span(props)`입니다.

   ```ts
   t`${t.bold(28, 'good')('142')} ${t.muted(12)('ms')}`;
   t`지난주보다 ${t.color('good', 12)('-8 ms')} · ${t.link('https://example.com')('매뉴얼 보기')}`;
   ```

4. **배열과 조건을 자식으로 넘깁니다.** 자식은 배열이어도 되므로 `rows.map(…)`을 그대로 넘길 수 있고, `false`·`null`·`undefined` 자식은 건너뛰므로 `done && Text('완료')`도 됩니다. DSL에는 프래그먼트가 없습니다. JSX라면 `<>…</>`가 필요한 자리에 배열을 넘기거나 `...`로 펼칩니다.

   ```ts
   Col({ gap: 4 }, ...items.map((label, i) => Row({ gap: 8 }, Text(`${i + 1}. ${label}`), done[i] && Text({ color: 'good' }, '완료'))));
   ```

5. **`Table`에는 속성 객체 하나를 줍니다.** `columns`는 평범한 배열이고, `cell`이나 `field` 함수도 평소처럼 씁니다. 속성 뒤에 `Column(...)` 노드를 자식으로 넘겨도 됩니다.

   ```ts
   Table({
     data: rows,
     columns: [
       { header: '지역', field: 'region', w: 'auto' },
       { header: 'p95 (ms)', field: 'p95', align: 'right', w: 80 },
       { header: '상태', w: '1fr', field: (r) => (r.p95 < 200 ? '정상' : '느림'), color: (v) => (v === '정상' ? 'good' : 'danger') },
     ],
   });
   ```

6. **리프는 속성만 넘겨 호출합니다.** `Sparkline`·`ProgressBar`·`Image`·`Svg`·`Custom`·`TextField`·`CheckBox`·`SelectField`는 자식이 없고 속성 객체 하나만 받습니다: `Sparkline({ data: trend, h: 36 })`.

7. **도우미는 평범한 함수로 씁니다.** 재사용할 조각은 노드를 돌려주는 함수입니다. 자식은 `PdfChild`, 결과는 `PdfNode`로 타입을 적습니다.

   ```ts
   import { type PdfChild, type PdfNode } from 'behavon-jspdfex';

   function card(caption: string, ...children: PdfChild[]): PdfNode {
     return Col({ p: 14, gap: 8, border: '1 solid border', radius: 8 }, Text({ size: 10, color: 'muted' }, caption), ...children);
   }
   ```

## 옵션

| 호출 | 형태 | 반환 | 하는 일 |
| --- | --- | --- | --- |
| `Container(props?, ...children)` | `Col`·`Row`·`Grid`·`Section`·`Document`·`Page`·`Flow` 등 | 노드 | 컨테이너. 첫 인자가 평범한 객체(plain object)면 속성이고, 아니면 첫 자식입니다. |
| `Text(text)` | `(text)` | 노드 | 기본 속성의 글. |
| `Text(props, ...children)` | `(props, …)` | 노드 | 속성을 먼저 둔 글. 자식은 문자열·숫자·중첩 `Text` 노드입니다. |
| `Text(text, props)` | `(text, props)` | 노드 | 글을 먼저, 속성을 두 번째로. |
| `` t`…` `` | 태그드 템플릿 | `Text` 노드 | `${…}` 안의 스팬 도우미로 템플릿 문자열에서 `Text` 하나를 만듭니다. |
| `t.bold`, `t.semibold`, `t.italic` | `(size?, color?)` | `(text) => 노드` | 스타일이 있는 스팬. 결과를 글로 호출합니다. |
| `t.muted` | `(size?)` | `(text) => 노드` | `muted` 색의 스팬. |
| `t.color` | `(color, size?)` | `(text) => 노드` | 아무 색의 스팬. |
| `t.link` | `(href, color?)` | `(text) => 노드` | 밑줄 있는 링크 스팬. `href`는 URL 또는 `#id`. |
| `t.span` | `(props)` | `(text) => 노드` | 아무 `Text` 속성의 스팬. |
| `Table(props, ...columns)` | `(props, …)` | 노드 | 표. `columns`는 속성 안에 두거나 `Column(...)` 자식으로. |
| `Leaf(props)` | `Sparkline`·`ProgressBar`·`Image`·`Svg`·`Custom`·`TextField`·`CheckBox`·`SelectField` | 노드 | 자식이 없는 노드. |

## 자주 하는 실수

- **`Cannot use JSX unless the '--jsx' flag is provided` 오류가 납니다.** `.ts` 파일에 `<Col>`을 썼기 때문입니다. 함수 형태로 쓰거나, 파일을 `.tsx`로 바꾸고 [시작하기](./01-getting-started.md)처럼 `jsxImportSource`를 설정하세요.
- **렌더링 중 `Cannot read properties of undefined` 오류가 납니다.** 속성 객체가 첫 인자가 아니어서 자식으로 받아들여졌기 때문입니다: `Col(Text('a'), { gap: 8 })`. 글 뒤에 속성을 받는 것은 `Text`만입니다. 속성 객체를 맨 앞으로 옮기세요.
- **`t.bold('142')`가 타입 오류를 내거나 아무것도 보이지 않습니다.** `t.bold`는 크기와 색을 받아 함수를 돌려줍니다. 그 함수를 글로 호출하세요: `t.bold(28)('142')`.
- **페이지에 `0`이 나타납니다.** `count`가 `0`일 때 `count && Text(...)`는 숫자 `0`이 되고, 숫자는 글로 그려집니다. `count > 0 && Text(...)`로 쓰세요.
- **목록이 항목마다가 아니라 한 번만 그려집니다.** `.map`이 없거나, 콜백이 목록 전체에 노드 하나를 돌려줍니다. 배열은 어느 깊이에서도 펼쳐지므로 겹친 배열은 원인이 아닙니다. `.map`이 항목마다 노드 하나를 돌려주는지 확인하세요.

## 직접 해보기

- 예제 파일: [examples/guide/39-dsl-without-jsx.ts](../../examples/guide/39-dsl-without-jsx.ts)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **39 · DSL without JSX**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-39-dsl-without-jsx.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [시작하기](./01-getting-started.md): DSL을 쓰면 건너뛸 수 있는 JSX 설정.
- [리치 텍스트](./14-rich-text.md): `t` 도우미가 대신 정해 주는 스팬 속성.
- [JSON 템플릿](./38-json-templates.md): 노드는 순수 데이터이므로 DSL 트리를 JSON으로 저장하고 불러올 수 있습니다.
- [Text](./13-text.md): 세 가지 `Text` 형태가 받는 모든 속성.
- [Table](./16-table.md): `Table({ data, columns })`에 쓰는 `columns` 옵션.
