# Chart.js (Chart.js 차트 캡처)

> `captureChartsSequentially`가 분리된 캔버스에 Chart.js 차트를 차례로 그려 PNG 바이트로 인코딩하고 `Image`로 넘겨 줍니다.

**이 문서에서 배우는 것**

- 분리된 캔버스에서 Chart.js가 빈 화면이나 잘못된 크기 없이 그려지도록 필수 옵션을 설정하는 법.
- 여러 차트를 순차 캡처하고, `alias`로 재사용하며, `render`가 반환한 차트 인스턴스를 자동으로 정리하는 법.
- 래스터 캔버스 차트 대신 벡터 `Sparkline`, `ProgressBar`, `Svg`를 선택해야 하는 경우.

## 무엇인가요

Chart.js는 PDF 벡터가 아니라 HTML `<canvas>`에 그림을 그립니다. Chart.js 차트를 PDF에 넣으려면 브라우저의 분리된 캔버스에 그린 뒤 PNG 바이트(`Uint8Array`)로 캡처하고 [Image](./19-image.md) 노드로 배치합니다. `captureChartsSequentially`가 이 과정을 대신 처리합니다. 항목마다 새 캔버스를 하나씩 만들고, 브라우저 폰트 로드를 기다린 뒤, Base64 변환 없이 PNG를 인코딩하고, 반환받은 차트의 `destroy()`를 호출한 다음 캔버스 메모리를 비우고 다음 항목으로 넘어갑니다.

Chart.js는 behavon-jspdfex의 의존성이 아니므로 애플리케이션에서 `chart.js`를 직접 설치합니다. Chart.js 출력은 래스터 비트맵이므로 차트 안의 텍스트는 선택할 수 없고 크게 확대하면 흐려집니다. 확대해도 선명한 벡터 그래픽이 필요하면 [Sparkline](./17-sparkline.md), [ProgressBar](./18-progress-bar.md), 또는 SVG 차트 라이브러리와 [Svg](./20-svg.md)를 사용합니다.

## 가장 작은 예제

```tsx
import { Chart, BarController, BarElement, CategoryScale, LinearScale } from 'chart.js';
import { Document, Page, Image, captureChartsSequentially, downloadPdf } from 'behavon-jspdfex';

Chart.register(BarController, BarElement, CategoryScale, LinearScale);

const charts = await captureChartsSequentially({
  pixelRatio: 2,
  items: [
    {
      key: 'revenue',
      w: 560,
      h: 220,
      render: (canvas, pixelRatio) => {
        canvas.width = 560;
        canvas.height = 220;
        return new Chart(canvas, {
          type: 'bar',
          data: { labels: ['1분기', '2분기', '3분기', '4분기'], datasets: [{ data: [42, 68, 55, 91] }] },
          options: { animation: false, responsive: false, devicePixelRatio: pixelRatio },
        });
      },
    },
  ],
});

const Report = () => (
  <Document title="Chart.js">
    <Page p={48}>
      <Image src={charts.revenue!} w={560} alias="revenue" />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'chartjs.pdf');
```

A4 페이지 한 장에 2배 해상도의 선명한 막대 차트가 너비 560 px(behavon-jspdfex의 가상 픽셀; [크기와 간격](./09-sizes-and-spacing.md) 참고)로 들어가며, 높이는 캡처된 PNG의 비율에 맞춰 계산됩니다.

## 하나씩 살펴보기

1. **애니메이션과 반응형 크기 조절을 끕니다.** Chart.js는 기본으로 애니메이션을 켜고 부모 DOM 요소 크기에 맞춰 리사이즈합니다. 분리된 캔버스에서 애니메이션을 켜 두면 첫 프레임(빈 차트)이 캡처되고, `responsive: true`는 `0×0` 캔버스를 만들 수 있습니다. 항상 `animation: false`와 `responsive: false`를 지정합니다.

2. **논리 크기를 되돌리고 `devicePixelRatio`를 `pixelRatio`와 맞춥니다.** `captureChartsSequentially`는 직접 2D 그리기 호출자를 위해 캔버스를 미리 `w × pixelRatio`로 키우고, 적용된 `pixelRatio`(기본값 `2`)를 `render(canvas, pixelRatio)`의 두 번째 인자로 넘겨 줍니다. Chart.js는 `canvas.width`·`canvas.height`를 논리 크기로 읽은 뒤 `devicePixelRatio`를 한 번 더 곱하므로, `new Chart(...)` 전에 `canvas.width = w; canvas.height = h;`로 논리 크기를 맞추고 `options.devicePixelRatio: pixelRatio`를 넘깁니다. 정수 `w`와 `h`를 주면 PNG 크기가 정확히 `w × pixelRatio`, `h × pixelRatio`가 됩니다.

3. **`render`에서 `Chart` 인스턴스를 반환합니다.** `render`가 `destroy()` 메서드를 가진 객체를 돌려주면, `captureChartsSequentially`는 PNG 인코딩이 끝난 뒤(인코딩에 실패해도) `destroy()`를 호출하고 캔버스를 `0×0`으로 되돌립니다. PDF를 반복 생성할 때 인스턴스가 누적되는 것을 막아 줍니다.

4. **여러 차트를 순차로 캡처합니다.** `items` 배열에 서로 다른 `key`를 가진 항목을 추가합니다. 한 번에 살아 있는 캔버스는 하나뿐이며, 반환 객체는 각 `key`에 PNG `Uint8Array`를 담아 돌려줍니다.

   ```tsx
   const charts = await captureChartsSequentially({
     pixelRatio: 2,
     items: [
       {
         key: 'bar',
         w: 560,
         h: 220,
         render: (cv, pr) => {
           cv.width = 560;
           cv.height = 220;
           return new Chart(cv, barConfig(pr));
         },
       },
       {
         key: 'donut',
         w: 220,
         h: 220,
         render: (cv, pr) => {
           cv.width = 220;
           cv.height = 220;
           return new Chart(cv, donutConfig(pr));
         },
       },
     ],
   });
   ```

5. **`Image`에 `w`만 주고 `alias`로 재사용합니다.** `w`만 넘기면 `Image`가 PNG 원본 비율을 유지해 찌그러짐을 막습니다. 같은 차트를 본문과 축소본처럼 여러 번 넣을 때는 같은 `alias`를 지정해 PDF 안에 PNG 바이트를 한 번만 저장합니다.

6. **브라우저 폰트, 배경, 비-DOM 런타임을 처리합니다.** Chart.js는 behavon-jspdfex의 `webFonts` 프리셋이 아니라 브라우저의 CSS 폰트로 텍스트를 그립니다. 차트에 맞춤 폰트를 쓰려면 `@font-face`로 폰트를 선언하고, 캡처 전에 `await document.fonts.load('12px "Your Family"')`로 불러온 뒤, `Chart.defaults.font.family`(모든 차트)나 요소별 `font`(예: `scales.x.ticks.font`, `plugins.legend.labels.font`)에 패밀리를 지정합니다. 차트 단위 `options.font`는 무시됩니다. `syncBrowserFonts`는 `document.fonts.ready`만 기다리며, 아직 어떤 DOM 요소도 쓰지 않는 `@font-face`는 이것으로 로드되지 않습니다. Chart.js 캔버스는 기본이 투명하므로 흰 배경이 필요하면 흰 상자 위에 올리거나 플러그인으로 채웁니다. `captureChartsSequentially`는 브라우저 `document`가 필요합니다(없으면 오류를 던집니다). Node나 Web Worker에서는 캡처를 건너뛰거나 같은 높이의 대체 영역을 직접 보여 주세요.

## 옵션

`captureChartsSequentially(options)`의 옵션입니다.

| 옵션 | 타입 | 기본값 | 역할 |
| --- | --- | --- | --- |
| `items` | `CaptureItem[]` | 필수 | 순서대로 캡처할 차트 목록. 각 항목은 `key`, 정수 `w`·`h`(논리 px), `render(canvas, pixelRatio)`를 가집니다. |
| `pixelRatio` | `number` | `2` | 캡처 PNG 해상도 배율(`w × pixelRatio` × `h × pixelRatio`). `render`의 두 번째 인자로 전달됩니다. |
| `syncBrowserFonts` | `boolean` | `true` | 그리기 전에 `document.fonts.ready`를 기다려 페이지 `@font-face` 폰트가 준비되게 합니다. |
| `createCanvas` | `() => HTMLCanvasElement` | `document.createElement('canvas')` | 테스트용 커스텀 캔버스 팩토리. |

## 자주 하는 실수

- **차트가 비어 있거나 축만 그려집니다.** `animation: false`가 빠져 첫 프레임이 캡처되었습니다. `animation: false`(또는 `animations: false`)를 지정합니다.
- **캡처가 `PNG encoding failed`를 던지거나 차트가 300×150으로 나옵니다.** 분리된 캔버스에서 `responsive: false`가 빠졌습니다. `responsive: false`(차트가 캔버스 높이를 무시하면 `maintainAspectRatio: false`도)를 지정합니다.
- **차트가 두 배(`w × pixelRatio²`)로 커지고 글자가 작아집니다.** `captureChartsSequentially`가 `canvas.width`를 `w × pixelRatio`로 설정한 상태에서 Chart.js가 `devicePixelRatio`를 한 번 더 곱했습니다. `new Chart(...)` 전에 `canvas.width = w; canvas.height = h;`를 설정하고 `devicePixelRatio: pixelRatio`를 넘깁니다.
- **일반 모니터나 CI에서 차트가 흐릿하게 나옵니다.** `options.devicePixelRatio`를 생략해 Chart.js가 `window.devicePixelRatio`(`1`)을 사용했습니다. `render`의 두 번째 인자로 받은 `pixelRatio`를 `devicePixelRatio: pixelRatio`로 넘깁니다.
- **PDF를 여러 번 생성할수록 메모리가 늘어납니다.** `render`에서 `new Chart(...)`를 반환하지 않아 `destroy()`가 호출되지 않았습니다. `render`에서 `Chart` 인스턴스를 반환합니다.
- **Node나 Web Worker에서 오류가 납니다.** `captureChartsSequentially`는 브라우저 `document`가 필요합니다. `typeof document !== 'undefined'`로 가드하고 Node·Worker에서는 대체 표시를 렌더합니다.
- **차트 라벨에 한글 PDF 폰트 프리셋이 적용되지 않습니다.** `preset-ko`는 PDF 엔진에만 로드되며 브라우저 `<canvas>` 폰트에는 올라가지 않습니다. CSS `@font-face`로 폰트를 선언하고, 캡처 전에 `await document.fonts.load('12px "Your Family"')`로 불러온 뒤 `Chart.defaults.font.family`나 요소별 `font`를 지정합니다. 차트 단위 `options.font.family`는 효과가 없습니다.

## 직접 해보기

- 예제 파일: [examples/guide/42-chartjs.tsx](../../examples/guide/42-chartjs.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **42 · Chart.js**를 고릅니다. **Language**를 바꿔 영문과 한국어를 비교합니다.
- 렌더링된 PDF: `npm run examples:render`를 실행하고 `examples/output/ko/guide-42-chartjs.pdf`(또는 `en/`)를 엽니다. Node에는 브라우저 DOM 캔버스가 없어 정적 PDF에는 대체 영역이 표시됩니다. 실제 Chart.js 캡처는 플레이그라운드에서 확인합니다.

## 관련 문서

- [Image](./19-image.md): PNG 바이트 배치, 비율 유지, `alias` 중복 제거, `imageCompression`.
- [Sparkline](./17-sparkline.md): 캔버스 없이 그리는 순수 벡터 추세선.
- [ProgressBar](./18-progress-bar.md): 순수 벡터 구간 막대.
- [Svg](./20-svg.md): 벡터 SVG 차트를 PDF 패스로 직변환.
