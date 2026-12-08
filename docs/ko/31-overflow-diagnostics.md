# Overflow diagnostics (넘침 진단)

> 내용이 상자나 페이지에 들어가지 않으면 behavon-jspdfex는 그대로 그리면서, 어느 노드가 어디서 몇 px 넘쳤는지 적은 `LayoutDiagnostic`을 보고합니다.

**이 문서에서 배우는 것**

- 넘침이 PDF와 콘솔에서 어떻게 보이는지
- 진단을 읽는 법: 코드, 노드 경로, 페이지, px 수치
- `onOverflow`로 직접 처리하고, `strictLayout`으로 빌드를 실패시키고, `measurePdf`로 PDF 없이 레이아웃을 확인하는 법

## 무엇인가요

레이아웃 넘침은 상자의 내용이 상자가 가진 공간보다 높거나 넓을 때 일어납니다. 글 한 줄이 더 들어간 고정 높이 카드, 내용이 너무 많은 페이지, 부모보다 넓은 고정 너비 열들의 행이 모두 넘침입니다. behavon-jspdfex는 내용을 스스로 자르거나 줄이지 않습니다. 문제가 보이도록 가장자리 밖까지 그대로 그리고, 진단을 기록합니다.

진단은 작은 객체입니다. 루트부터의 경로로 노드를 가리키고, 어느 페이지에서 일어났는지, 측정된 크기와 한도, 그 차이를 px(behavon-jspdfex의 가상 픽셀. [크기와 간격](./09-sizes-and-spacing.md)을 보세요) 단위로 적습니다. 기본으로는 한 번의 렌더링에서 나온 모든 진단을 `console.warn`으로 출력합니다. 콜백으로 넘겨받거나, 오류로 바꾸거나, PDF를 만들지 않고 진단만 받을 수도 있습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Col, Text, measurePdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Overflow">
    <Page p={48}>
      <Col h={40} p={8} border="1 solid danger" label="kpi-card">
        <Text size={10} color="muted">월간 활성 사용자</Text>
        <Text size={14} bold>12,480명 (+8.2%)</Text>
        <Text size={10} color="muted">전월 대비 증가, 목표 12,000명 달성</Text>
      </Col>
    </Page>
  </Document>
);

const { hasOverflow, diagnostics } = await measurePdf(<Report />);
console.log(hasOverflow, diagnostics[0]?.message);
// true  BOX_VERTICAL_OVERFLOW: Document > Page[1] > Col(kpi-card) height 63px exceeds 40px by +22.92px on page 1
```

PDF는 만들어지지 않습니다. 세 줄에는 약 63px가 필요한데 상자 높이는 40px이므로 진단이 한 건 나옵니다. 같은 트리를 `downloadPdf`로 렌더링하면 셋째 줄이 빨간 테두리 아래에 그려집니다.

## 하나씩 살펴보기

1. **세로 넘침을 봅니다.** 고정 `h`를 가진 `Col`·`Row`·`Grid`의 내용이 그보다 높으면 `BOX_VERTICAL_OVERFLOW`가 보고됩니다. 상자는 `h`를 지키고 내용은 아래 가장자리 밖으로 그려집니다. `maxH`가 있는 상자가 그 한도로 줄어들 때도 같은 코드입니다. 고정 `Page`에 쌓인 내용이 용지보다 높으면 대신 `PAGE_VERTICAL_OVERFLOW`가 보고됩니다.

2. **가로 넘침을 봅니다.** 자식들의 고정 너비 합이 행 너비보다 큰 `Row`는 `HORIZONTAL_OVERFLOW`를 보고합니다. 자식은 오른쪽 가장자리 밖으로 그려집니다. `wrap={false}`인 `Text`가 상자보다 넓을 때도 같은 코드입니다.

   ```tsx
   <Row gap={16} label="toolbar">   {/* 너비 492px */}
     <Col w={220}>…</Col><Col w={220}>…</Col><Col w={220}>…</Col>
   </Row>
   // HORIZONTAL_OVERFLOW: … > Row(toolbar) width 692px exceeds 492px by +200px on page 1
   ```

3. **노드에 이름을 붙입니다.** 노드 경로는 루트부터 노드 타입을 나열합니다: `Document > Page[1] > Col > Col`. 관심 있는 상자에 `label`이나 `id`를 주면 경로에 맨 `Col` 대신 `Col(kpi-card)`나 `Col#kpi-card`가 보입니다. 페이지는 소스 순서대로 번호가 붙습니다: `Page[2]`.

4. **진단을 읽습니다.** 모든 진단은 같은 필드를 갖습니다: `code`, `page`, `overflowPx`, `measuredSize`, `limitSize`, `nodePath`, `message`, 그리고 때로 `source`. `message`는 이것들을 한 문장에 모은 것이라 보통 `message`만 기록해도 충분합니다. 전체 목록은 아래 옵션 절에 있습니다.

5. **넘침이 있을 때 무엇을 할지 정합니다.** 아무 옵션도 없으면 `console.warn` 한 번에 모든 메시지가 나열됩니다. `onOverflow`를 넘기면 배열을 직접 받고 경고는 출력되지 않습니다. `strictLayout: true`를 넘기면 대신 `LayoutOverflowError`를 던집니다. 그 `diagnostics` 속성에 같은 배열이 들어 있고, 아무것도 그려지지 않습니다.

   ```tsx
   await downloadPdf(<Report />, 'report.pdf', {
     onOverflow: (items) => items.forEach((d) => logger.warn(d.message)),
   });

   try {
     await renderPdfToBytes(<Report />, { strictLayout: true });
   } catch (e) {
     if (e instanceof LayoutOverflowError) console.error(e.diagnostics.length, 'overflow(s)');
   }
   ```

6. **PDF를 만들지 않고 레이아웃을 확인합니다.** `measurePdf`는 레이아웃만 실행하고 `{ pageCount, totalPages, diagnostics, hasOverflow }`를 돌려줍니다. 폰트가 로드된 채로 남아 있어 첫 호출 뒤에는 빠릅니다. 테스트와 CI에서 쓰세요.

   ```tsx
   const m = await measurePdf(<Report rows={fixture} />, { onOverflow: () => {} });
   expect(m.diagnostics).toEqual([]);
   expect(m.pageCount).toBe(4);
   ```

7. **파일 이름과 줄 번호를 얻습니다.** 번들러가 JSX 개발 런타임을 쓰면(개발 모드의 Vite, 또는 `tsconfig.json`의 `"jsx": "react-jsxdev"`) 각 진단에 `source: { fileName, lineNumber, columnNumber }`가 함께 들어가고 메시지가 `(report.tsx:12:7)`로 끝납니다. 프로덕션 런타임은 이것을 넣지 않습니다.

8. **`Flow` 안에서.** 쪼갤 수 없고 한 페이지 전체보다 높은 블록은 그래도 새 페이지 맨 위에 놓이고 `UNBREAKABLE_OVERFLOW`를 보고합니다. 블록에 `breakPolicy="split"`을 주거나 블록을 작게 만드세요. [페이지 나눔](./05-page-break.md)을 보세요.

## 옵션

진단 전달 방식을 정하는 렌더링 옵션:

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `onOverflow` | `(diagnostics: LayoutDiagnostic[]) => void` | `console.warn` | 진단이 한 건이라도 있을 때만, 렌더링마다 한 번 모든 진단과 함께 호출됩니다. `() => {}`를 넘기면 경고가 사라집니다. |
| `strictLayout` | `boolean` | `false` | 진단이 한 건이라도 있으면 `LayoutOverflowError`를 던집니다. `onOverflow`는 호출되지 않습니다. |

`LayoutDiagnostic`의 필드:

| 필드 | 타입 | 담는 것 |
| --- | --- | --- |
| `code` | `LayoutDiagnosticCode` | `PAGE_VERTICAL_OVERFLOW`, `BOX_VERTICAL_OVERFLOW`, `UNBREAKABLE_OVERFLOW`, `HORIZONTAL_OVERFLOW` 중 하나. |
| `page` | `number` | 넘침이 발견된 페이지. 1부터 세고 `pages` 필터 적용 전 번호입니다. |
| `overflowPx` | `number` | `measuredSize - limitSize`, 0.01px 단위로 반올림. |
| `measuredSize` | `number` | 내용의 실제 높이. `HORIZONTAL_OVERFLOW`에서는 너비. |
| `limitSize` | `number` | 넘은 한도: `h`, `maxH`, 페이지 내용 높이, 또는 가용 너비. |
| `nodePath` | `string` | 루트부터의 경로. 예: `Document > Page[1] > Col(kpi-card)`. |
| `source` | `{ fileName, lineNumber, columnNumber }` | JSX 개발 런타임을 쓸 때만. |
| `message` | `string` | 코드·경로·크기·페이지·소스를 한 문장으로. |

같은 노드가 여러 번 측정돼도 한 렌더링에서 노드마다 코드 하나는 한 번만 보고됩니다.

## 자주 하는 실수

- **운영 환경 콘솔이 넘침 경고로 가득합니다.** `onOverflow`를 넘기지 않아 기본 `console.warn`이 동작합니다. 직접 콜백을 넘기거나, 레이아웃을 고친 뒤 `onOverflow: () => {}`를 넣으세요.
- **`strictLayout`이 던지는데 `onOverflow`는 한 번도 실행되지 않습니다.** 의도된 동작입니다. `strictLayout`이 있으면 오류가 콜백을 대신합니다. 대신 `error.diagnostics`를 읽으세요.
- **경로가 `Col > Col > Col`이라고만 나옵니다.** 어느 상자에도 `label`이나 `id`가 없습니다. 찾고 싶은 상자에 `label="…"`을 붙이세요.
- **메시지에 파일 이름이 없습니다.** 프로덕션 JSX 런타임을 쓰고 있습니다. 디버그하는 동안 번들러를 개발 런타임으로 바꾸거나 `label`에 의지하세요.
- **`measurePdf`는 진단을 안 주는데 PDF는 잘린 것처럼 보입니다.** `overflow="hidden"`으로 잘리는 것은 넘침이 아닙니다. 한도보다 높거나 넓은 내용만 보고되며, `overflow="hidden"`은 그것을 바꾸지 않습니다. 잘린 상자라도 넘치면 그대로 보고됩니다.
- **`renderPdfToBytes`가 진단을 주지 않습니다.** 바이트만 돌려줍니다. `renderPdf`나 `measurePdf`를 쓰거나 `onOverflow`를 붙이세요. [렌더링 API](./35-rendering-api.md)를 보세요.

## 직접 해보기

- 예제 파일: [examples/guide/31-overflow-diagnostics.tsx](../../examples/guide/31-overflow-diagnostics.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **31 · Overflow diagnostics**를 고릅니다. 진단 패널에 이 페이지가 내는 넘침 두 건이 나열됩니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-31-overflow-diagnostics.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [디버그 플래그](./32-debug-flags.md): `flags: ['overflow']`는 진단이 있는 모든 노드에 빨간 상자를 그립니다.
- [렌더링 API](./35-rendering-api.md): 어느 렌더링 함수가 진단을 돌려주고 어느 함수가 바이트만 돌려주는지.
- [페이지 나눔](./05-page-break.md): `UNBREAKABLE_OVERFLOW`의 해결책인 `breakPolicy`와 `boxBreak`.
- [크기와 간격](./09-sizes-and-spacing.md): px가 무엇이고 `h`·`maxH`·`w`가 한도를 어떻게 정하는지.
