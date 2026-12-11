# Page break (페이지 나누기)

> `PageBreak`는 `Flow`의 현재 페이지를 끝내고, `breakPolicy`는 블록이 페이지 끝에서 잘릴 수 있는지, `boxBreak`는 잘린 카드를 어떻게 마감할지 정합니다.

**이 문서에서 배우는 것**

- 새 페이지를 강제로 열고 머리글에 보이는 절 제목을 바꾸는 법
- 블록마다 통째로 옮길지, 잘라서 이어 갈지, 다음 블록과 함께 둘지 정하는 법
- 배경과 테두리가 있는 카드가 둘로 잘릴 때의 모양

## 무엇인가요

`Flow`는 블록을 차례로 놓고, 다음 블록이 들어가지 않으면 새 페이지를 시작합니다. 그 동작을 세 가지 도구로 조정합니다.

`PageBreak`는 크기가 없는 블록으로, 자기가 선 자리에서 페이지를 끝냅니다. 다음 블록은 새 페이지 맨 위에서 시작합니다. 머리글과 바닥글이 받는 문자열인 `sectionTitle`을 새로 정할 수도 있어서, 장이 바뀌면 제목도 바뀝니다.

`breakPolicy`는 어느 블록에나 줄 수 있는 속성으로, 블록이 남은 공간에 들어가지 않을 때 어떻게 할지 정합니다. `keepTogether`는 통째로 다음 페이지로 옮기고, `split`은 잘라서 나머지를 다음 페이지에 이어 가며, `avoidBreakAfter`는 뒤따르는 블록과 같은 페이지에 머물게 합니다. 제목에는 이 마지막 정책을 씁니다.

`boxBreak`는 잘리는 블록이 `bg`·`border`·`radius`를 가질 때만 의미가 있습니다. `slice`는 페이지 끝에서 열리고 이어지는 카드 하나로 그리고, `clone`은 조각마다 완전한 카드로 그립니다.

## 가장 작은 예제

```tsx
import { Document, Flow, Section, PageBreak, Text, downloadPdf } from 'behavon-jspdfex';

const Report = ({ rows }: { rows: string[] }) => (
  <Document title="Page break">
    <Flow margin={48} gap={12} sectionTitle="1. 요약" header={({ sectionTitle }) => <Text size={10} color="muted">{sectionTitle}</Text>}>
      <Text size={20} bold>1. 요약</Text>
      <Text size={12}>첫 페이지입니다.</Text>
      <PageBreak sectionTitle="2. 상세" />
      <Text size={20} bold breakPolicy="avoidBreakAfter">2. 상세</Text>
      <Section bg="surface" border="1 solid border" radius={10} p={14} gap={6}>
        {rows.map((r) => <Text size={12}>{r}</Text>)}
      </Section>
    </Flow>
  </Document>
);

await downloadPdf(<Report rows={rows} />, 'page-break.pdf');
```

머리글이 "1. 요약"이고 두 줄이 있는 첫 페이지, 그다음 머리글이 "2. 상세"이고 제목 아래 회색 카드가 오는 페이지가 나옵니다. 행이 길면 카드는 잘린 자리의 모서리를 연 채 다음 페이지로 이어집니다.

## 하나씩 살펴보기

1. **`PageBreak`로 페이지를 끝냅니다.** `Flow`의 두 블록 사이에 `<PageBreak />`를 둡니다. 페이지에 남은 공간은 비어 있습니다. `PageBreak`가 연달아 있거나 Flow 맨 앞에 있어도 빈 페이지는 생기지 않습니다.

2. **동시에 절 제목을 바꿉니다.** `<PageBreak sectionTitle="2. 상세" />`는 다음 페이지부터 `header`·`footer`·`watermark`가 받는 `sectionTitle`을 정합니다. `sectionTitle`이 없으면 현재 제목이 유지됩니다.

3. **기본값을 알아 둡니다: 블록은 통째로 옮겨 갑니다.** 따로 적지 않으면 모든 블록은 `breakPolicy="keepTogether"`입니다. 들어가지 않는 카드는 다음 페이지로 넘어가고 현재 페이지의 나머지는 비어 있습니다. `Section`과 `Table`은 예외로 기본값이 `split`입니다.

4. **`breakPolicy="split"`으로 잘림을 허용합니다.** `split`을 준 `Col`이나 `Section`은 자식 사이에서, `Text`는 줄 사이에서, `Table`은 행 사이에서 잘립니다. `Row`·`Grid`·`Image` 같은 다른 노드는 잘릴 수 없어서 `split`을 줘도 `keepTogether`처럼 동작합니다. 잘림은 한 단계만 들어갑니다. Section 안의 표는 그 Section의 자식 하나이므로 행 단위로 잘리지 않습니다. 긴 표는 `Flow` 바로 아래에 두세요.

   ```tsx
   <Col breakPolicy="split" gap={6}>
     {rows.map((r) => <Text size={12}>{r}</Text>)}
   </Col>
   ```

5. **제목을 뒤따르는 내용과 함께 둡니다.** 제목에 `breakPolicy="avoidBreakAfter"`를 주면 다음 블록의 시작 부분도 여기에 들어갈 때만 이 페이지에 머뭅니다. 아니면 제목이 다음 블록과 함께 다음 페이지로 갑니다. 빈 페이지에서는 그냥 놓입니다. 제목이 페이지 끝에 홀로 남거나(예: `Section` 조각의 마지막 자식), 빈 페이지에 놓였는데 뒤 내용이 다음 페이지로 가면 `HEADING_SEPARATED` 경고(`severity: 'warning'`)가 진단에 남습니다. 경고는 `strictLayout`이나 `hasOverflow`에서 실패로 세지 않습니다.

   ```tsx
   <Text size={18} bold breakPolicy="avoidBreakAfter">2. 상세</Text>
   ```

6. **장식된 카드를 `boxBreak="slice"`로 자릅니다.** 기본값입니다. 첫 조각은 위 테두리·위 모서리·위 안쪽 여백을, 마지막 조각은 아래 것들을 갖고, 잘린 자리의 변은 곧게 열려 있어서 하나의 카드가 이어지는 것으로 보입니다.

7. **또는 `boxBreak="clone"`으로 조각마다 닫습니다.** 각 조각이 네 변 테두리, 모든 모서리, 위아래 안쪽 여백을 모두 가져서 독자는 완전한 카드 여러 개를 봅니다. 안쪽 여백이 반복되므로 페이지마다 행이 조금 덜 들어갑니다.

   ```tsx
   <Section bg="#FFF7ED" border="1 solid caution" radius={14} p={16} gap={8} boxBreak="clone">
     {lines.map((l) => <Text size={12}>{l}</Text>)}
   </Section>
   ```

## 속성

`PageBreak`:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `sectionTitle` | `string` | 현재 값 유지 | 다음 페이지부터 `header`·`footer`·`watermark`에 넘기는 새 제목. |

`Flow`의 어느 블록(`Col`, `Section`, `Text`, `Table` 등)에나 주는 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `breakPolicy` | `'keepTogether' \| 'split' \| 'avoidBreakAfter'` | `'keepTogether'`. `Section`·`Table`은 `'split'` | 블록이 남은 공간에 들어가지 않을 때의 동작. |
| `boxBreak` | `'slice' \| 'clone'` | `'slice'` | 잘린 `Col`·`Section`의 조각마다 `bg`·`border`·`radius`·안쪽 여백을 그리는 방식. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

## 자주 하는 실수

- **Flow 맨 앞의 `PageBreak`가 아무 일도 하지 않습니다.** 의도된 동작입니다. 맨 앞이나 연달은 `PageBreak`는 `sectionTitle`만 바꾸고 빈 페이지를 남기지 않습니다.
- **새 페이지의 머리글이 여전히 옛 제목입니다.** `sectionTitle`은 제목 `Text`가 아니라 `PageBreak`에 줍니다. `sectionTitle`을 가진 것은 `Flow`와 `PageBreak`만입니다.
- **카드가 다음 페이지로 넘어가고 반 페이지가 비어 있습니다.** 정책이 `keepTogether`입니다. `Section`을 쓰거나 `Col`에 `breakPolicy="split"`을 주세요.
- **잘린 카드가 `justify`와 `reverse`를 따르지 않습니다.** 잘린 `Col`이나 `Section`의 조각은 자식을 적힌 순서대로 위에서부터 쌓습니다. `justify`와 `reverse`는 한 덩어리로 남는 상자에 쓰세요.
- **`Row`나 `Image`에 준 `split`이 효과가 없습니다.** `Col`·`Section`·`Text`·`Table`만 잘릴 수 있습니다. 긴 내용이 `Flow` 바로 아래의 세로 자식 묶음이 되도록 구조를 바꾸세요.
- **Section 안의 표가 행 단위로 잘리지 않습니다.** Section은 자식 사이에서 잘리고 표는 자식 하나입니다. 표를 Section 밖, `Flow` 바로 아래로 옮기세요.
- **진단에 `UNBREAKABLE_OVERFLOW` 오류가 납니다.** 블록 하나, 또는 잘릴 수 있는 블록의 첫 자식이 빈 페이지보다 큽니다. 그대로 놓이며 여백을 넘어 흘러나옵니다. 더 작게 만들거나 자식을 더 나누세요.

## 직접 해보기

- 예제 파일: [examples/guide/05-page-break.tsx](../../examples/guide/05-page-break.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **05 · PageBreak**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-05-page-break.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Flow](./03-flow.md): 이 속성들이 작용하는 흐름과 머리글의 `sectionTitle`.
- [Section과 북마크](./04-section-and-bookmarks.md): 기본으로 잘리는 블록.
- [Table](./16-table.md): 표가 행 단위로 잘리고 머리글 행을 반복하는 방식.
- [넘침 진단](./31-overflow-diagnostics.md): `UNBREAKABLE_OVERFLOW`와 다른 진단의 뜻, 제목이 홀로 남을 때의 `HEADING_SEPARATED`.
- [배경·테두리·반경](./10-background-border-radius.md): `boxBreak`가 마감하는 장식.
