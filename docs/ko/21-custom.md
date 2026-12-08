# Custom (직접 그리기)

> `Custom`은 레이아웃에 상자 하나를 확보하고, 그 안에 원하는 것을 그릴 수 있도록 jsPDF 문서를 넘겨줍니다.

**이 문서에서 배우는 것**

- 레이아웃이 배치해 준 상자 안에 jsPDF로 선·도형·글자를 직접 그리는 법
- 상자의 px 좌표를 jsPDF가 기대하는 단위로 `ctx`로 바꾸는 법
- 그리기 코드에서 문서 폰트와 테마 색을 쓰는 법

## 무엇인가요

behavon-jspdfex는 노드로 페이지를 만들지만, 가끔은 없는 모양이 필요합니다. 게이지, 도장, 특별한 눈금자 같은 것입니다. `Custom`이 그 탈출구입니다. 높이, 선택적 너비, 그리고 `paint`라는 함수를 받습니다. 레이아웃은 다른 박스와 똑같이 이 노드에 사각형을 주고, 그릴 때 함수를 세 인자로 호출합니다. `doc`은 바탕의 jsPDF 문서, `rect`는 px 단위 상자, `ctx`는 단위·폰트·색을 위한 도우미 모음입니다.

jsPDF는 문서 단위(보통 포인트)로 재지만 `rect`는 px(behavon-jspdfex의 가상 픽셀, [크기와 간격](./09-sizes-and-spacing.md) 참고)입니다. jsPDF에 넘기는 모든 숫자는 먼저 `ctx.tx()`를 거쳐야 합니다. `paint` 안에서 `doc`에 설정한 색·선 두께 등은 끝난 뒤 되돌려지므로, 그린 것이 페이지의 나머지에 영향을 주지 않습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Custom, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="Custom">
    <Page p={48}>
      <Custom
        h={40}
        paint={(doc, rect, ctx) => {
          doc.setDrawColor('#64748B');
          doc.setLineWidth(ctx.tx(0.75));
          doc.line(ctx.tx(rect.x), ctx.tx(rect.y + rect.h), ctx.tx(rect.x + rect.w), ctx.tx(rect.y + rect.h));
          for (let x = 0; x <= rect.w; x += 50) {
            const tick = x % 100 === 0 ? rect.h : rect.h / 2;
            doc.line(ctx.tx(rect.x + x), ctx.tx(rect.y + rect.h - tick), ctx.tx(rect.x + x), ctx.tx(rect.y + rect.h));
          }
        }}
      />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'custom.pdf');
```

A4 한 페이지의 콘텐츠 너비에 걸쳐 눈금자가 생깁니다. 위 여백에서 40px 아래의 기준선과 50px마다 눈금, 100px마다 긴 눈금입니다.

## 하나씩 살펴보기

1. **높이와 paint 함수를 줍니다.** `h`는 필수입니다. 레이아웃은 정확히 그 높이를 확보하고, 그린 내용은 절대 측정하지 않습니다. `paint(doc, rect, ctx)`는 노드가 나타나는 페이지마다 한 번 실행됩니다. `rect`에는 페이지 왼쪽 위 모서리 기준 px 단위의 `x`, `y`, `w`, `h`가 있습니다.

2. **모든 길이를 `ctx.tx()`로 바꿉니다.** `ctx.tx(px)`는 px 값을 문서 단위로 바꿉니다. x, y, 너비, 높이, 반지름, 선 두께 모두 같습니다. `ctx.ty(px)`는 세로 값에 같은 일을 합니다. px로 계산하고 jsPDF 호출 자리에서 바꾸는 것이 보통의 방식입니다.

   ```tsx
   const r = ctx.tx(rect.h / 2);
   doc.roundedRect(ctx.tx(rect.x), ctx.tx(rect.y), ctx.tx(rect.w * 0.7), ctx.tx(rect.h), r, r, 'F');
   ```

3. **다른 박스처럼 크기를 정합니다.** `w`가 없으면 노드는 남은 너비를 차지하므로 `rect.w`는 부모의 콘텐츠 너비입니다. `Row` 안에서는 `w`나 `flex`를 줍니다. 함수는 최종 너비를 `rect.w`에서 읽으므로 하나의 paint 함수가 둘 다에 쓰입니다.

   ```tsx
   <Row gap={12} align="center">
     <Custom w={120} h={12} paint={gauge} />
     <Custom flex={1} h={12} paint={gauge} />
   </Row>
   ```

4. **문서 폰트로 글자를 그립니다.** `ctx.applyFont({ family, style, sizePx })`는 `Text`가 하는 방식대로 `doc`에 폰트를 설정합니다. `ctx.defaultFontFamily`가 문서의 폰트이고 `style`은 `'normal'`이나 `'bold'`입니다. `ctx.measureText(str)`는 px 단위 너비를 돌려주므로 `rect`에 맞춰 가운데 정렬할 수 있습니다. `ctx.fontMetrics(font).ascent`는 크기 대비 비율로 어센트를 주며 세로 가운데 정렬에 씁니다. 크기를 직접 정한다면 `doc.setFontSize`에는 `ctx.coords.fontPt(px)`를 씁니다.

   ```tsx
   const font = { family: ctx.defaultFontFamily, style: 'bold', sizePx: 20 };
   ctx.applyFont(font);
   const w = ctx.measureText('42 ms');
   const asc = ctx.fontMetrics(font).ascent;
   doc.setTextColor('#FFFFFF');
   doc.text('42 ms', ctx.tx(rect.x + (rect.w - w) / 2), ctx.tx(rect.y + rect.h / 2 + (20 * asc) / 2), { baseline: 'alphabetic' });
   ```

5. **테마 색과 선 단축 문법을 씁니다.** `ctx.tokens`에는 테마 색이 이름별로 들어 있어서 `ctx.tokens.primary`는 다른 모든 노드가 쓰는 것과 같은 파란색입니다. `ctx.drawLine(x1, y1, x2, y2, '1 dashed #2E5DCC')`는 px 좌표에서 `border`와 같은 문자열 형태로 선을 긋고, `border` 등의 토큰도 됩니다.

   ```tsx
   ctx.drawLine(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, `1 dashed ${ctx.tokens.primary}`);
   ctx.drawLine(rect.x, rect.y + rect.h / 2, rect.x + rect.w, rect.y + rect.h / 2, '0.5 solid border');
   ```

6. **jsPDF가 준 숫자는 되돌려 바꿉니다.** `doc.getTextWidth()`처럼 `doc`에서 온 값은 문서 단위입니다. `ctx.coords.fromUnit(u)`가 px로 바꿔 주므로 `rect`와 비교할 수 있습니다.

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `paint` | `(doc, rect, ctx) => void` | 필수 | 그리기 함수. `doc`은 jsPDF 문서, `rect`는 px 단위 상자, `ctx`는 아래 도우미. |
| `h` | `number` | 필수 | px 단위 높이. |
| `w` | `number` | 남은 너비 | px 단위 너비. |
| `flex` | `number` | – | `Row`·`Col` 안에서 남는 공간을 나눠 갖는 비율. 다른 박스의 `flex`와 같습니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`paint`가 가장 많이 쓰는 `ctx`의 도우미:

| 멤버 | 하는 일 |
| --- | --- |
| `ctx.tx(px)`, `ctx.ty(px)` | px를 문서 단위로. `doc`에 넘기는 모든 숫자에. |
| `ctx.coords.fontPt(px)` | px 글자 크기를 포인트로. `doc.setFontSize`에. |
| `ctx.coords.fromUnit(u)` | 문서 단위를 다시 px로. |
| `ctx.applyFont({ family, style, sizePx })` | `Text`처럼 `doc`에 폰트를 설정. |
| `ctx.measureText(str)` | 현재 폰트로 잰 `str`의 px 너비. |
| `ctx.fontMetrics(font)` | 폰트의 `ascent`·`descent`를 크기 대비 비율로. |
| `ctx.drawLine(x1, y1, x2, y2, 단축 문자열)` | px 좌표에서 `'1 dashed 색'` 형태로 선 긋기. |
| `ctx.tokens`, `ctx.theme` | 이름별 테마 색과 테마 전체. |
| `ctx.defaultFontFamily` | 문서의 폰트 패밀리. |
| `ctx.dryRun` | `measurePdf` 안에서 `true`. 그때는 `paint`가 호출되지 않습니다. |

## 자주 하는 실수

- **그림이 아주 작거나, 거대하거나, 엉뚱한 자리에 있습니다.** px 값이 `ctx.tx()` 없이 jsPDF에 들어갔습니다. 모든 좌표와 길이를 변환하세요.
- **글자가 너무 큽니다.** `doc.setFontSize`에 px 값이 들어갔습니다. `ctx.coords.fontPt(px)`를 쓰거나 `ctx.applyFont`가 크기를 정하게 하세요.
- **한글 등 라틴 외 글자가 네모로 나옵니다.** 표준 폰트에는 라틴 글리프만 있습니다. `ctx.defaultFontFamily`로 `ctx.applyFont`를 호출하고 웹 폰트가 로드됐는지 확인하세요. [한글 폰트 프리셋](./25-korean-font-preset.md)을 보세요.
- **그림이 다음 노드와 겹칩니다.** `paint`가 `rect.h` 밖에 그렸습니다. 레이아웃은 `h`를 믿으므로 상자 안에 그리거나 `h`를 키우세요.
- **`measurePdf`에서 노드가 비어 있습니다.** 정상입니다. 측정은 그리지 않습니다. `renderPdf`나 `downloadPdf`로 렌더링해서 보세요.
- **선이 흐리거나 너무 굵습니다.** 선 두께를 px로 넘겼습니다. `doc.setLineWidth(ctx.tx(0.75))`처럼 쓰세요.

## 직접 해보기

- 예제 파일: [examples/guide/21-custom.tsx](../../examples/guide/21-custom.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **21 · Custom**을 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-21-custom.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [크기와 간격](./09-sizes-and-spacing.md): px가 무엇이고 용지에 어떻게 대응되는지.
- [Svg](./20-svg.md): 코드 대신 마크업으로 적을 수 있는 그림.
- [테마와 색](./30-theme-and-colors.md): `ctx.tokens`에서 쓸 수 있는 이름.
- [한글 폰트 프리셋](./25-korean-font-preset.md): `ctx.applyFont`가 쓸 수 있는 폰트.
- [렌더링 API](./35-rendering-api.md): 어느 호출이 그리고 어느 호출이 측정만 하는지.
