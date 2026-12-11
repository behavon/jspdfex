# Svg (SVG)

> `Svg`는 SVG 마크업 문자열을 페이지에 그립니다. 가능하면 PDF 벡터 도형으로, 어쩔 수 없을 때는 그림으로 그립니다.

**이 문서에서 배우는 것**

- SVG 마크업을 고정 크기로 놓고 아무리 확대해도 선명하게 유지하는 법
- 어떤 SVG 기능이 벡터가 되고, 어떤 것이 근사되며, 언제 behavon-jspdfex가 그림으로 대체하는지
- SVG 글자를 문서 폰트로 렌더링하는 법과, 래스터 모드가 브라우저·Node에서 필요로 하는 것

## 무엇인가요

SVG는 그림을 위한 텍스트 형식입니다. 도형·패스·글자를 마크업으로 적습니다. 차트 라이브러리, 아이콘 모음, 디자인 도구가 모두 이 형식으로 내보냅니다. `Svg`에 마크업을 `src`라는 문자열로 넘기고 너비와 높이를 줍니다. behavon-jspdfex가 마크업을 읽어 도형·패스·변환·글자를 PDF 그리기 명령으로 바꾸므로, 확대해도 선명하고 글자는 선택할 수 있는 채로 남습니다.

흐림 필터나 내장 그림처럼 PDF에 대응물이 없는 SVG 기능도 있습니다. 그런 경우 behavon-jspdfex는 SVG를 래스터화, 즉 그림으로 칠한 뒤 그 그림을 넣을 수 있습니다. 여기에는 캔버스가 필요한데, 브라우저에는 있고 Node에는 없습니다.

## 가장 작은 예제

```tsx
import { Document, Page, Svg, downloadPdf } from 'behavon-jspdfex';

const donut = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <circle cx="60" cy="60" r="44" fill="none" stroke="#E2E8F0" stroke-width="16"/>
  <circle cx="60" cy="60" r="44" fill="none" stroke="#2E5DCC" stroke-width="16" stroke-dasharray="180 276"/>
</svg>`;

const Report = () => (
  <Document title="Svg">
    <Page p={48}>
      <Svg src={donut} w={120} h={120} />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'svg.pdf');
```

A4 한 페이지의 콘텐츠 영역 왼쪽 위에 120px 도넛 차트가 생깁니다. 연한 회색 고리 위에 파란 호가 약 3분의 2를 덮으며, 벡터 패스로 그려집니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **마크업과 두 크기를 줍니다.** `src`에는 `<svg>` 요소가 있어야 합니다. `w`와 `h`는 px 단위로 둘 다 필수입니다. 그림의 `viewBox`(또는 `width`/`height` 속성)가 정확히 `w` × `h`를 채우도록 늘어나고, 그 상자 밖은 잘립니다. 마크업은 템플릿 문자열로 적으면 되고 라이브러리는 필요 없습니다.

2. **모드가 정하게 두거나 벡터를 강제합니다.** `mode`의 기본은 `'auto'`입니다. 마크업에 `<filter>`, 모든 `<fe…>` 요소, `<image>`, `<pattern>`, `<mask>`, `<foreignObject>`가 없으면 벡터가 되고, 있으면 래스터화됩니다. `mode="vector"`는 항상 변환하고 그릴 수 없는 것은 건너뜁니다. SVG가 Node에서도 렌더링돼야 하면 이것을 씁니다. `mode="raster"`는 항상 래스터화합니다.

   ```tsx
   <Svg src={donut} w={120} h={120} mode="vector" />
   ```

3. **벡터 모드가 그리는 것을 알아 둡니다.** 도형 `rect`(`rx`/`ry` 포함), `circle`, `ellipse`, `line`, `polyline`, `polygon`, 모든 명령(`M L H V C S Q T A Z`)을 쓴 `path`; `transform`(`matrix`, `translate`, `scale`, `rotate`, `skewX`, `skewY`)이 있는 `g` 그룹; `fill`, `stroke`, `stroke-width`, `opacity`, `fill-opacity`, `stroke-opacity`, `stroke-dasharray`(`style=""` 안에서도); `#rgb`, `#rrggbb`, `rgb()`, `rgba()`, `none`, `currentColor`, 흔한 색 이름. `display="none"`인 요소는 자식까지 그리지 않습니다. `visibility="hidden"`은 그 요소를 숨기고, 자식은 `visibility="visible"`로 다시 보일 수 있습니다. 그리지 않는 것: `<use>`, `<symbol>`, `<marker>`, `<style>`의 CSS 클래스, `stroke-linecap`/`stroke-linejoin`. SVG가 이것들을 필요로 하면 평탄화하거나 `mode="raster"`를 쓰세요.

4. **두 가지 근사를 예상합니다.** `url(#id)`로 참조한 `linearGradient`·`radialGradient`는 첫 `<stop>` 색 하나로만 칠해집니다. `clip-path`는 그 `<clipPath>`에 `<rect>`가 정확히 하나 있을 때만 적용되고, 다른 클립 모양은 무시됩니다. `opacity`는 유지됩니다.

5. **글자를 문서 폰트로 렌더링합니다.** `x`, `y`, `font-size`, `font-weight`, `text-anchor`(`start`, `middle`, `end`), `fill`이 있는 `<text>`는 진짜 PDF 글자가 됩니다. 그 `font-family`는 문서에 로드된 패밀리일 때만 쓰이고, 아니면 `fontFamily` 속성, 그다음 문서 기본 폰트를 씁니다. `font-weight`가 `bold`이거나 600 이상이면 폰트에 굵은 스타일이 있을 때 그것을 고릅니다. `<tspan>`은 적힌 순서대로 이어 그리며 자기 `font-weight`·`fill`을 가질 수 있습니다. `<text>`와 `<tspan>`의 `x`·`y`는 그 자리에서 새로 시작하고, `dx`·`dy`는 그만큼 밉니다. `x="10 30 50"`처럼 값을 여러 개 적으면 n번째 값이 n번째 글자에 걸리고, `<tspan>`의 값이 `<text>`의 값보다 우선합니다. `text-anchor`는 새로 시작한 자리마다 그 덩어리 전체 너비를 기준으로 맞춥니다. `<textPath href="#id">`는 그 `id`의 `<path>`를 따라 글자를 한 자씩 놓습니다. `startOffset`은 숫자나 패스 길이의 `%`이고, 패스 끝을 넘는 글자는 그리지 않습니다.

   ```tsx
   <Svg src={chart} w={240} h={80} mode="vector" fontFamily="Pretendard" />
   ```

6. **`w`와 `h`의 비율을 `viewBox`에 맞춥니다.** 그림은 방향별로 따로 늘어나므로, `viewBox="0 0 100 50"`을 `w={200} h={50}`에 놓으면 높이가 절반으로 눌립니다. 늘리는 것이 의도가 아니라면 `w / h`를 viewBox 비율과 같게 두세요. `w`가 남은 너비보다 크면 `w`는 줄지만 `h`는 줄지 않습니다.

7. **SVG를 디코드할 수 있는 곳에서 래스터 모드를 씁니다.** 브라우저 메인 스레드에서는 래스터 모드가 설정 없이 동작하고, `pixelRatio`(기본 2)가 px당 몇 픽셀을 칠할지 정합니다. Web Worker는 벡터 SVG는 혼자 그리지만, 래스터 SVG에는 워커에 없을 수 있는 SVG 디코더가 필요합니다. Chromium의 `createImageBitmap`은 SVG Blob을 거부하고 워커에는 `Image`가 없습니다. 페이지에 그려 달라고 하는 `svgAdapter`를 넘기세요([Web Worker](./36-web-worker.md)). Node에는 캔버스가 없어서, 렌더링 호출에 `svgAdapter`를 넘기지 않으면 래스터 SVG는 오류를 냅니다. `svgAdapter`는 PNG 바이트를 돌려주는 `rasterize({ svg, widthPx, heightPx, pixelRatio })`와 `reset()` 메서드를 가진 객체입니다.

   ```tsx
   import { Resvg } from '@resvg/resvg-js';

   const svgAdapter = {
     async rasterize({ svg, widthPx, pixelRatio }) {
       return new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(widthPx * pixelRatio) } }).render().asPng();
     },
     reset() {},
   };
   const bytes = await renderPdfToBytes(<Report />, { svgAdapter });
   ```

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `src` | `string` | 필수 | `<svg>` 루트가 있는 SVG 마크업. |
| `w` | `number` | 필수 | px 단위 너비. 가용 너비보다 크면 줄어듭니다. |
| `h` | `number` | 필수 | px 단위 높이. |
| `mode` | `'auto' \| 'vector' \| 'raster'` | `'auto'` | `'auto'`: 마크업에 필터, `<image>`, `<pattern>`, `<mask>`, `<foreignObject>`가 없으면 벡터. `'vector'`: 항상 벡터. `'raster'`: 항상 그림. |
| `pixelRatio` | `number` | `2` | 래스터 모드 전용: px당 칠하는 픽셀 수. |
| `fontFamily` | `string` | 문서 기본 폰트 | 자기 `font-family`가 로드되지 않은 `<text>`의 폰트. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`svgAdapter`는 `Svg`의 속성이 아니라 렌더링 호출의 옵션이며, 래스터 모드에서만 쓰입니다.

래스터 결과는 렌더 사이에 캐시되며(전체 16 MB), `svgAdapter` 객체마다 따로 둡니다. 같은 어댑터 객체로 같은 SVG를 같은 크기로 그리면 다시 래스터화하지 않고, 다른 어댑터 객체가 앞 어댑터의 그림을 받는 일은 없습니다. 같은 어댑터 객체가 다른 그림을 내게 되면(옵션을 바꾼 경우 등) `clearSvgRasterCache()`를 부르거나 새 어댑터 객체를 넘기세요. 어댑터를 넘기지 않을 때 쓰는 내장 어댑터는 캐시 하나를 같이 씁니다. 내장 어댑터 하나에 겹쳐 들어온 요청(같은 워커에서 동시에 돌아가는 렌더 두 개 등)은 차례로 그립니다.

## 자주 하는 실수

- **오류 `<Svg> requires both w and h`.** 크기 하나가 빠졌습니다. `Svg`는 마크업에서 크기를 읽지 않으므로 둘 다 주세요.
- **캔버스가 없다는 오류, 또는 `Svg was not rasterized`.** SVG가 Node에서 래스터 경로를 탔습니다. `mode="vector"`를 쓰거나, 래스터 전용 요소를 빼거나, `svgAdapter`를 넘기세요.
- **그림이 눌려 보입니다.** `w / h`가 `viewBox` 비율과 다릅니다. 둘 중 하나를 바꾸세요.
- **그라디언트가 단색으로 나옵니다.** 벡터 모드는 첫 stop만 칠합니다. 그대로 두거나, 그라디언트를 단색으로 바꾸거나, `mode="raster"`를 쓰세요.
- **벡터 모드에서 도형이 빠집니다.** `<use>`로 그려지거나, `<style>` 시트에서 오거나, 지원하지 않는 요소 아래에 있습니다. 만든 도구에서 SVG를 평탄화하거나 `mode="raster"`를 쓰세요.
- **SVG 글자가 네모나 엉뚱한 글리프로 나옵니다.** 문서 폰트에 없는 문자, 예를 들어 표준 라틴 폰트로 한글을 쓰고 있습니다. 웹 폰트를 로드하고 `fontFamily`로 가리키세요. [한글 폰트 프리셋](./25-korean-font-preset.md)을 보세요.

## 직접 해보기

- 예제 파일: [examples/guide/20-svg.tsx](../../examples/guide/20-svg.tsx) (모든 카드가 `mode="vector"`라 Node에서도 렌더링됩니다)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **20 · Svg**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-20-svg.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Image](./19-image.md): 마크업이 아니라 픽셀이 있을 때.
- [Sparkline](./17-sparkline.md)과 [ProgressBar](./18-progress-bar.md): SVG가 필요 없는 내장 벡터 차트.
- [Custom](./21-custom.md): SVG가 과할 때 jsPDF에 직접 그리기.
- [Node (SSR)](./37-node-ssr.md): 캔버스 없이 되는 것.
- [한글 폰트 프리셋](./25-korean-font-preset.md): SVG 글자가 쓸 수 있는 폰트.
