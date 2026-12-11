# Image (이미지)

> `Image`는 바이트나 data URL로 받은 PNG·JPEG·WEBP·GIF·BMP 그림을, 지정한 크기 또는 그림 고유 비율로 페이지에 놓습니다.

**이 문서에서 배우는 것**

- 그림 바이트를 페이지에 놓고 높이를 그림 비율에 맞추는 법
- 크기를 강제하고, 그림을 잘라내고, 한 그림을 여러 번 써도 파일이 커지지 않게 하는 법
- 문서 전체의 이미지 압축을 고르는 법

## 무엇인가요

이미지는 래스터 그림, 즉 사진·PNG로 내보낸 로고·캔버스에서 캡처한 차트처럼 픽셀 격자로 된 그림입니다. `Image`에 그림을 바이트(`Uint8Array`)나 data URL 문자열로 넘기고 너비나 높이를 줍니다. behavon-jspdfex가 그림 고유의 너비·높이를 읽고, 두 크기를 모두 주지 않는 한 비율을 유지하며, 다른 상자처럼 배치합니다.

`Image`는 아무것도 내려받지 않습니다. 그림이 서버에 있으면 직접 가져와서 바이트를 넘기세요. 아무리 확대해도 선명해야 하는 그림에는 대신 [Svg](./20-svg.md)를 씁니다.

## 가장 작은 예제

```tsx
import { Document, Page, Image, downloadPdf } from 'behavon-jspdfex';

const png = new Uint8Array(await (await fetch('/logo.png')).arrayBuffer());

const Report = () => (
  <Document title="Image">
    <Page p={48}>
      <Image src={png} w={160} />
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'image.pdf');
```

A4 한 페이지의 콘텐츠 영역 왼쪽 위에 너비 160px의 그림이 놓이고, 높이는 그림 고유 비율로 계산됩니다. (여기서 px는 behavon-jspdfex의 가상 픽셀입니다. [크기와 간격](./09-sizes-and-spacing.md)을 보세요.)

## 하나씩 살펴보기

1. **바이트와 크기 하나를 줍니다.** `src`는 그림입니다. `Uint8Array`에 든 PNG·JPEG·WEBP·GIF·BMP 바이트입니다. `w`만 주면 높이가 그림 비율을 따르고, `h`만 주면 너비가 따릅니다. 형식은 behavon-jspdfex가 바이트에서 알아냅니다.

2. **두 크기를 모두 주면 상자가 강제되고, 필요하면 잘라냅니다.** `w`와 `h`를 함께 주면 그림이 정확히 그 상자에 맞게 늘어나므로, 80×50 그림을 `w={160} h={60}`으로 놓으면 눌려 보입니다. 고정 상자에 그림의 일부만 보이게 하려면 `overflow="hidden"`을 준 `Col` 안에 넣습니다.

   ```tsx
   <Col w={60} h={60} radius={30} overflow="hidden">
     <Image src={avatar} w={60} h={60} />
   </Col>
   ```

3. **부모를 채우게 둡니다.** `w`와 `h`가 없으면 이미지는 부모가 주는 너비를 전부 쓰고 비율을 유지합니다. 작은 그림은 커지면서 픽셀이 눈에 띄게 보이므로, 충분히 넓은 그림에만 씁니다.

4. **바이트 대신 문자열을 넘깁니다.** `src`는 data URL(`'data:image/png;base64,…'`)이나 순수 base64 문자열도 받습니다. 보통의 `http://`·`https://` 주소는 가져오지 않으므로 먼저 바이트로 바꿉니다.

   ```tsx
   const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
   <Image src={bytes} w={120} />
   ```

5. **한 그림을 여러 번 씁니다.** 같은 그림을 여러 번 놓으면 PDF에 여러 번 저장됩니다. 모든 복사본에 같은 `alias`(직접 정하는 이름)를 주면 PDF는 바이트를 한 번만 저장합니다. 다른 그림에는 다른 alias를 씁니다.

   ```tsx
   <Image src={logo} w={64} alias="logo" />
   <Image src={logo} w={32} alias="logo" />
   ```

6. **압축은 문서마다 한 번 고릅니다.** 렌더링 호출이 `imageCompression`을 받습니다. `'NONE'`, `'FAST'`(기본), `'MEDIUM'`, `'SLOW'`입니다. 느린 설정일수록 파일이 작아지고, 문서의 모든 이미지에 적용됩니다.

   ```tsx
   await downloadPdf(<Report />, 'image.pdf', { imageCompression: 'MEDIUM' });
   ```

## 속성

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `src` | `Uint8Array \| string` | 필수 | PNG·JPEG·WEBP·GIF·BMP 바이트, 또는 data URL / base64 문자열. 웹 주소는 가져오지 않습니다. |
| `w` | `number` | 가용 너비 | px 단위 너비. `h`를 빼면 높이가 그림 비율을 따릅니다. |
| `h` | `number` | 비율로 계산 | px 단위 높이. `w`를 빼면 너비가 그림 비율을 따릅니다. |
| `alias` | `string` | 없음 | 같은 alias의 그림은 PDF에 한 번만 저장됩니다. |
| `label`, `id`, `flag`, `tag`, `hidden` | | | 모든 노드가 공유하는 속성. [디버그 플래그](./32-debug-flags.md)와 [출력 필터](./33-output-filters.md)를 보세요. |

`imageCompression`은 `Image`의 속성이 아니라 렌더링 호출의 옵션입니다. [출력 옵션과 보안](./34-output-options-and-security.md)을 보세요.

## 자주 하는 실수

- **지원하지 않는 이미지 형식이라는 오류가 나거나 아무것도 그려지지 않습니다.** `src`가 웹 주소입니다. `Image`는 내려받지 않으므로 직접 바이트를 가져와 `Uint8Array`를 넘기세요.
- **그림이 눌리거나 늘어나 보입니다.** `w`와 `h`가 모두 있는데 그림 비율과 맞지 않습니다. 하나를 빼거나, `Col`과 `overflow="hidden"`으로 잘라내세요.
- **그림이 거대하고 네모가 보입니다.** `w`도 `h`도 없고 부모가 넓어서 작은 그림이 너비 전체를 채웠습니다. `w`를 주세요.
- **다른 두 그림이 같은 그림으로 나옵니다.** 두 그림이 `alias` 하나를 공유합니다. alias는 저장된 바이트의 이름이므로 그림마다 하나씩 쓰세요.
- **`measurePdf`가 이미지에서 실패합니다.** 측정도 비율을 얻으려고 그림을 읽으므로, 측정만 할 때도 바이트가 올바라야 합니다.
- **`Row` 안의 이미지가 `flex`를 무시합니다.** `Image`에는 `flex`가 없습니다. `w`를 주거나, `Col flex={1}`로 감싸고 그 안의 이미지에 `w`를 주세요.

## 직접 해보기

- 예제 파일: [examples/guide/19-image.tsx](../../examples/guide/19-image.tsx) (그림은 코드로 만든 작은 PNG라 예제에 파일이 필요 없습니다)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **19 · Image**를 고릅니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-19-image.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Svg](./20-svg.md): 아무리 확대해도 선명한 그림과 차트.
- [배경·테두리·반경](./10-background-border-radius.md): 잘라내기에 쓰는 `overflow="hidden"`과 `radius`.
- [출력 옵션과 보안](./34-output-options-and-security.md): `imageCompression`과 그 밖의 렌더링 옵션.
- [Node (SSR)](./37-node-ssr.md): 디스크에서 읽은 이미지 바이트로 렌더링하기.
- [Chart.js](./42-chartjs.md): Chart.js 캔버스를 PNG 바이트로 캡처해 `Image`로 넣기.
