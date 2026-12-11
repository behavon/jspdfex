# JSON templates (JSON 템플릿)

> 노드는 `{ type, props, children }` 순수 데이터이므로, 문서를 JSON 문자열로 두고 `{{field}}` 자리표시자를 채워 그대로 렌더링할 수 있습니다.

**이 문서에서 배우는 것**

- 노드를 JSON으로 쓰고 파싱한 객체를 바로 렌더링하는 법
- `{{field}}` 자리표시자를 데이터로 채우고 템플릿 하나를 여러 행에 재사용하는 법
- JSON으로 표현할 수 없는 것(함수)과 JSON 페이지를 JSX와 섞는 법

## 무엇인가요

JSX로 쓴 모든 태그는 필드가 셋인 객체 하나가 됩니다. `type`은 `"text"`나 `"col"` 같은 소문자 노드 이름, `props`는 속성, `children`은 노드나 문자열의 배열입니다. (개발 빌드에서는 JSX 런타임이 파일과 줄을 담은 넷째 필드 `source`를 더하며, 이것도 평범한 데이터입니다.) 그러므로 함수나 바이트(`Uint8Array`)인 속성이 없는 한 `JSON.stringify`와 `JSON.parse`로 트리를 손실 없이 왕복할 수 있습니다.

그래서 문서가 곧 템플릿이 됩니다. 데이터베이스나 파일에 두고, 개발자가 아닌 사람이 문구를 고치고, 렌더링 시점에 `{{자리표시자}}`를 데이터로 채울 수 있습니다. 렌더러는 트리가 JSX에서 왔는지, 함수 형태에서 왔는지, `JSON.parse`에서 왔는지 알지도 신경 쓰지도 않습니다. 템플릿은 문자열이므로 Web Worker로 보낼 수도 있습니다.

## 가장 작은 예제

```tsx
import { renderPdfToBytes, isPdfNode, type PdfNode } from 'behavon-jspdfex';

const TEMPLATE = `{
  "type": "document", "props": { "title": "{{title}}" },
  "children": [
    { "type": "page", "props": { "p": 48, "gap": 12 }, "children": [
      { "type": "text", "props": { "size": 24, "bold": true }, "children": ["{{title}}"] },
      { "type": "text", "props": { "size": 12, "color": "muted" }, "children": ["문서번호 {{docNo}} · {{customer}}"] }
    ] }
  ]
}`;

function parseTemplate(json: string, data: Record<string, string>): PdfNode {
  const node: unknown = JSON.parse(json, (_key, value: unknown) =>
    typeof value === 'string' ? value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p: string) => data[p] ?? '') : value,
  );
  if (!isPdfNode(node)) throw new Error('not a node');
  return node;
}

const tree = parseTemplate(TEMPLATE, { title: '거래명세서', docNo: 'INV-2026-001', customer: 'Acme' });
const bytes = await renderPdfToBytes(tree);
```

A4 한 페이지에 "거래명세서"가 크고 굵게 찍히고, 그 아래 흐린 색으로 "문서번호 INV-2026-001 · Acme" 한 줄이 나옵니다. JSX는 쓰지 않았습니다. 트리는 문자열에서 왔습니다.

## 하나씩 살펴보기

1. **노드 하나를 JSON으로 씁니다.** 세 필드는 항상 있습니다. `sparkline`이나 `image` 같은 리프 노드도 `"children": []`를 가집니다. 글은 `text` 노드의 `children` 배열에 문자열로 넣습니다.

   ```json
   { "type": "text", "props": { "size": 12 }, "children": ["안녕하세요"] }
   ```

   파싱한 객체는 자식이 올 수 있는 어디에나 넣을 수 있고, JSX 안도 됩니다: `<Col>{JSON.parse(json)}</Col>`.

2. **`{{field}}` 자리표시자를 채웁니다.** `JSON.parse`의 두 번째 인자인 reviver는 모든 값을 거칩니다. 거기서 문자열 값의 `{{이름}}`을 바꾸면 파싱 뒤에 바인딩되므로, 따옴표가 든 값이 JSON을 깨뜨릴 일이 없습니다. 모르는 이름은 빈 문자열이 됩니다. 조회 함수가 `.`으로 나누면 `{{supplier.name}}` 같은 점 경로도 됩니다.

3. **템플릿 하나를 행마다 재사용합니다.** 템플릿은 문자열이므로 데이터 행마다 한 번씩 파싱해 `Col`에 모읍니다.

   ```tsx
   <Col gap={6}>{rows.map((r) => parseTemplate(STATUS_ROW_JSON, r))}</Col>
   ```

   자리표시자는 속성에도 쓸 수 있습니다. `"color": "{{tone}}"`은 `"color": "danger"`가 됩니다.

4. **숫자와 배열은 JSON 값 그대로 둡니다.** 바인딩되는 것은 문자열만이고, 숫자·불리언·배열은 손대지 않고 통과합니다. 표는 `{ "type": "table", "props": { "data": [...], "columns": [...] }, "children": [] }`입니다. 데이터 배열이 코드에서 올 때는 파싱 전에 `JSON.stringify(rows)`로 템플릿 문자열에 붙여 넣습니다.

5. **JSX 트리를 왕복시킵니다.** `JSON.stringify(<Col>…</Col>)`는 저장할 수 있는 문자열을 주고, `JSON.parse`는 같은 PDF를 만드는 트리를 돌려줍니다. 사라지는 것은 두 가지입니다. 함수: `Flow`의 `header`, 표의 `cell`이나 `format`, 조건부 `color: (v) => …`, `Custom`의 `paint`는 `undefined`가 됩니다. 바이트: `Uint8Array`로 준 `Image`의 `src`는 평범한 객체가 되고, 렌더링은 그 이유를 적은 오류로 멈춥니다. 그림은 data URL(`data:image/png;base64,…`)로 저장하세요. 그런 페이지는 JSX로 두고, JSON 페이지를 같은 `Document` 안에 나란히 둡니다.

6. **렌더링 전에 검증합니다.** `isPdfNode(x)`는 세 필드 모양을 확인합니다. `walkNodes(tree, (node) => …)`는 모든 노드를 방문하므로, 예를 들어 템플릿이 쓰는 `type` 값을 나열할 수 있습니다. 렌더링은 모르는 `type`을 그 이름과 함께 거부하고, 루트가 `document`가 아니면 거부합니다.

## 옵션

| 필드 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `type` | `string` | 필수 | 소문자 노드 이름: `document`, `page`, `flow`, `section`, `col`, `row`, `grid`, `zbox`, `anchor`, `text`, `footnote`, `image`, `svg`, `custom`, `table`, `column`, `sparkline`, `progressbar`, `multicol`, `textfield`, `checkbox`, `selectfield`, `pagebreak`, `toc`. |
| `props` | `object` | 필수(없으면 `{}`) | 노드의 속성. 이름과 타입은 JSX와 같습니다. 문자열에는 `{{자리표시자}}`를 둘 수 있습니다. 함수는 표현할 수 없습니다. |
| `children` | `(node \| string)[]` | 필수(없으면 `[]`) | 자식 노드. 문자열은 `text` 안에서만 허용되고, 컨테이너 바로 아래의 문자열은 무시됩니다. |
| `isPdfNode(x)` | 함수 | – | `x`가 올바른 타입의 세 필드를 가지면 `true`. |
| `walkNodes(tree, visit)` | 함수 | – | 모든 노드에 대해 깊이 우선으로 `visit(node, parent)`를 호출합니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | 속성 | | 모든 노드가 공유하며 JSON에서도 유효합니다. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **`unknown node type "Text"`가 납니다.** JSON은 JSX 컴포넌트 이름이 아니라 소문자 이름을 씁니다. `"text"`, `"col"`, `"progressbar"`, `"toc"`로 씁니다.
- **`root node must be <Document>`가 납니다.** 템플릿이 `page`로 시작합니다. `document` 노드로 감싸거나, 페이지를 파싱해 JSX `<Document>` 안에 넣습니다.
- **`col`의 `children`에 바로 쓴 글자가 사라집니다.** 컨테이너는 날 문자열을 무시합니다. `{ "type": "text", "props": {}, "children": ["글자"] }`로 감쌉니다.
- **바인딩 뒤 `JSON.parse`가 실패합니다.** 자리표시자를 원본 문자열에서 바꿨는데 값에 따옴표나 줄바꿈이 있었습니다. 예제처럼 파싱 뒤 reviver에서 바인딩합니다.
- **왕복 뒤 머리글·바닥글·표 셀 렌더러가 없어졌습니다.** 그 속성은 함수여서 `JSON.stringify`가 버립니다. 그 페이지는 JSX로 두거나, JSON을 만들기 전에 값을 문자열로 미리 포맷합니다.
- **`{{supplier.name}}`이 빈 값으로 나옵니다.** 데이터 객체에 `supplier.name` 경로가 없거나, 조회 함수가 점으로 나누지 않습니다. 데이터 키와 조회 함수를 확인합니다.

## 직접 해보기

- 예제 파일: [examples/guide/38-json-templates.tsx](../../examples/guide/38-json-templates.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **38 · JSON templates**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-38-json-templates.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [JSX 없이 쓰기](./39-dsl-without-jsx.md): 같은 순수 데이터 노드를 만드는 또 하나의 방법인 함수 형태.
- [Web Worker](./36-web-worker.md): 템플릿은 문자열이므로 워커로 보낼 수 있습니다.
- [Table](./16-table.md): 열 옵션 중 어느 것이 순수 데이터(`header`, `field`, `w`, `align`)이고 어느 것이 함수인지.
- [Flow](./03-flow.md): `header`와 `footer`는 함수여서 JSX에 남겨야 합니다.
- [출력 필터](./33-output-filters.md): `tag`와 `hidden`은 JSON 노드에서도 동작합니다.
