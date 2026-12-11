# 공개 폰트 영어 시험지 예제

샘플 **12 · 영어 연습 문제지 (A3, 공개 폰트)**는 A3 세로 용지의 고정 2단 시험지를 만듭니다. 2024학년도 수능 영어 문제지의 지면 구성을 참고했으며, 문항·지문·그림은 예제용 창작 자료입니다. 원본 16쪽을 복제한 문서가 아니며 듣기 음원은 포함하지 않습니다.

파일명 `sample-12-csat-english.pdf`의 **`english`는 시험과목인 영어를 뜻하며, 문서 전체가 영어로 작성되었다는 뜻은 아닙니다.** 지시문·안내문 등의 언어는 출력 폴더 `ko/`(한국어)·`en/`(영어)와 플레이그라운드의 **Language**로 구분합니다. 영어 독해 지문은 두 버전에 공통으로 포함됩니다. 두 버전의 파일명은 동일하게 유지합니다.

## 실행

```bash
npm run playground
```

목록에서 **12 · 영어 연습 문제지 (A3, 공개 폰트)**를 고릅니다. **Language**로 한영 지시문을 바꿉니다. 영어 지문은 두 언어에서 동일합니다. 용지 크기는 예제에서 A3로 고정하며, 선택한 pt/mm/px 단위에 맞춰 치수를 변환합니다.

이 예제만 Node에서 렌더링할 수도 있습니다. 다른 예제나 외부 폰트 CDN에 접근하지 않습니다.

```bash
node node_modules/vite-node/vite-node.mjs --config vitest.config.ts examples/samples/csat-english/render.ts
```

결과는 `examples/output/ko/sample-12-csat-english.pdf`와 `examples/output/en/sample-12-csat-english.pdf`에 저장합니다. 어느 한 언어라도 레이아웃 진단 없이 3쪽으로 나오지 않으면 명령이 실패합니다. 전체 예제 생성 명령인 `npm run examples:render`에도 등록되어 있습니다.

이 예제의 개별 생성 명령은 pt로 검사합니다. `measurePdf`는 mm·px 용지에서도 실제 렌더와 같은 쪽 수와 진단을 줍니다.

## 구성

| 쪽 | 구성 | 사용하는 기능 |
| --- | --- | --- |
| 1 | 제목·교시·유형, 듣기형 문항, 정원 그림, 상품 비교표, 공지문 | 고정 `Page`, `Row`·`Col`·`Grid`, 벡터 `Svg`, 리치 텍스트 |
| 2 | 막대그래프, 독해 지문, 관측 행사 안내문, 의미 추론 | 높이가 지정된 막대, 양쪽 맞춤, 굵게·기울임·부분 밑줄 |
| 3 | 공통 지문, 문단 순서, 요약문 빈칸, 확인 사항 | 테두리 상자, 수동 단 배치, `Custom` 선 그리기 |

`designWidth={842}`와 용지 `[842, 1191]`pt를 사용해 디자인 좌표 1이 1pt에 대응하도록 구성합니다. 문항을 자동으로 다른 단에 흘리지 않고, 각 페이지의 좌우 단을 직접 지정합니다. 문항을 늘리면 고정 높이 안에 들어가는지 다시 확인해야 합니다.

## 폰트와 라이선스

| 용도 | 파일 | 매니페스트 패밀리 |
| --- | --- | --- |
| 한글 지시문·선택지 | 나눔명조 Regular·Bold | `ExamNanumMyeongjo` |
| 영역 제목 | 나눔명조 ExtraBold | `ExamNanumTitle` |
| 영문 지문·선택지 | Liberation Serif Regular·Bold·Italic·BoldItalic | `ExamLiberationSerif` |

7개 TTF 합계는 10,830,092바이트입니다. 원본 파일·라이선스·출처·SHA-256은 [폰트 자산 폴더](../../examples/assets/fonts/README.md)에 있습니다. 폰트는 예제 자산이며 npm 라이브러리의 기본 폰트와 배포 파일 목록은 바꾸지 않습니다.

브라우저에서는 정적인 `new URL(..., import.meta.url)`로 Vite가 배포하는 자산을 참조합니다. 카탈로그를 불러오는 시점에는 폰트를 읽지 않습니다. Node는 이 예제에 한해 로컬 파일을 `Uint8Array`로 읽고 같은 매니페스트에 넣습니다. Node의 `fetch()`에 `file:` URL을 전달하지 않습니다. 전체 렌더러도 이 예제의 폰트를 Pretendard로 대체하지 않습니다.

모든 본문 `Text`에 폰트를 지정해 플레이그라운드 테마의 기본 폰트가 끼어들지 않도록 구성합니다. 선택지의 동그라미 번호는 대체 폰트의 글리프 범위에 의존하지 않고 테두리 원과 숫자로 그립니다. 빈칸도 공백 문자열의 밑줄 대신 `Custom`으로 선을 그립니다.

## 코드 사용

```ts
import example from './examples/samples/s12-csat-english';
import { loadExamFonts } from './examples/samples/csat-english/node-fonts';
import { renderPdfToBytes } from 'behavon-jspdfex';

const variant = { format: 'a4', unit: 'pt', orientation: 'portrait' } as const;
const tree = await example.build(variant, 'ko');
const bytes = await renderPdfToBytes(tree, {
  ...example.config,
  paper: { unit: 'pt' },
  webFonts: loadExamFonts(), // Node 전용. 브라우저는 example.config를 사용합니다.
});
```

| 파일 | 역할 |
| --- | --- |
| [s12-csat-english.tsx](../../examples/samples/s12-csat-english.tsx) | 레이아웃·문항·벡터 그림 |
| [fonts.ts](../../examples/samples/csat-english/fonts.ts) | 브라우저 자산 URL과 공통 폰트 매니페스트 |
| [node-fonts.ts](../../examples/samples/csat-english/node-fonts.ts) | Node 전용 파일 읽기 |
| [render.ts](../../examples/samples/csat-english/render.ts) | 이 예제만 생성하는 명령 |

공개 대체 서체로 비슷한 인쇄물 분위기를 만드는 예제이므로 원본의 글자 폭·자간·줄바꿈이 일치한다고 보장하지 않습니다. 문항 1·2는 음원 없는 듣기형 지면 예시입니다. 나머지 정답은 3⑤, 4③, 5②, 6①, 7④, 8②, 9④, 10①, 11①, 12②, 13②, 14①입니다.
