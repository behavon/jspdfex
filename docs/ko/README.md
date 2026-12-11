# behavon-jspdfex 매뉴얼

behavon-jspdfex는 JSX나 일반 함수 호출로 쓴 노드 트리를 벡터 PDF로 만듭니다. 이 매뉴얼은 behavon-jspdfex를 처음 써 보는 사람을 위해 썼습니다. 문서 한 장이 기능 하나를 다루고, 가장 작은 동작 예제로 시작하며, [`examples/guide/`](../../examples/guide/) 아래에 플레이그라운드에서 열어 볼 수 있는 같은 번호의 예제 파일이 있습니다.

언어: [English](../en/README.md) · **한국어**

[01 · 시작하기](./01-getting-started.md)부터 읽으세요. 그다음은 어떤 순서로 읽어도 됩니다. 문서마다 독립적으로 읽히도록 썼습니다.

## 문서 목록

### 문서 구조

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 01 | [시작하기](./01-getting-started.md) | 설치, JSX 설정, 첫 한 장짜리 PDF |
| 02 | [Document와 Page](./02-document-and-page.md) | 최상위 노드, PDF 메타데이터, 용지 크기와 안쪽 여백이 있는 고정 페이지 |
| 03 | [Flow](./03-flow.md) | 필요한 만큼 페이지를 넘기는 본문과 머리글·바닥글·워터마크 |
| 04 | [Section과 북마크](./04-section-and-bookmarks.md) | PDF 뷰어의 북마크 패널과 문서 안 링크 |
| 05 | [페이지 나누기](./05-page-break.md) | 강제로 넘기기, 함께 두기, 카드를 여러 페이지로 나누기 |
| 06 | [목차](./06-table-of-contents.md) | 페이지 번호가 자동으로 채워지는 목차 페이지 |
| 07 | [다단](./07-multi-column.md) | 신문처럼 여러 단으로 흐르는 본문과 전체 너비 블록 |

### 레이아웃

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 08 | [Col과 Row](./08-col-and-row.md) | 자식을 세로·가로로 쌓기, 간격, 정렬, 유연한 크기 |
| 09 | [크기와 간격](./09-sizes-and-spacing.md) | behavon-jspdfex의 "px"가 뜻하는 것, 용지로 바뀌는 방식, 너비·높이·안쪽 여백 단축 표기 |
| 10 | [배경·테두리·반경](./10-background-border-radius.md) | 색, 그라디언트, 테두리, 둥근 모서리, 잘라내기 |
| 11 | [Grid](./11-grid.md) | 고정·자동·비율 열을 한 컨테이너에 |
| 12 | [ZBox와 Anchor](./12-zbox-and-anchor.md) | 자식을 겹쳐 놓고 모서리에 붙이기 |

### 텍스트

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 13 | [Text](./13-text.md) | 크기, 굵기, 색, 정렬, 줄 간격, 줄임 |
| 14 | [리치 텍스트](./14-rich-text.md) | 한 문단 안의 서로 다른 스타일, 밑줄, 링크, `t` 템플릿 |
| 15 | [각주](./15-footnote.md) | 페이지 아래에 번호와 함께 모이는 주석 |

### 표와 차트

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 16 | [Table](./16-table.md) | 열, 너비, 줄무늬 행, 머리글 반복, 푸터 행, 조건부 색, 어떤 노드든 들어가는 셀 |
| 17 | [Sparkline](./17-sparkline.md) | 숫자 배열로 그리는 작은 추세선 |
| 18 | [ProgressBar](./18-progress-bar.md) | 색 구간으로 나뉜 막대와 선택적 라벨 |
| 42 | [Chart.js](./42-chartjs.md) | Chart.js 캔버스를 PNG 바이트로 캡처해 `Image`로 넣기 |

### 미디어와 직접 그리기

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 19 | [Image](./19-image.md) | 바이트나 URL로 넣는 PNG·JPEG |
| 20 | [Svg](./20-svg.md) | 벡터로 그려지는 SVG와 비트맵으로 바뀌는 경우 |
| 21 | [Custom](./21-custom.md) | 레이아웃 안에서 jsPDF로 직접 그리기 |

### 폼

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 22 | [TextField](./22-text-field.md) | PDF 뷰어에서 글자를 입력하는 칸 |
| 23 | [CheckBox](./23-check-box.md) | 체크하는 칸 |
| 24 | [SelectField](./24-select-field.md) | 드롭다운 목록 |

### 폰트

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 25 | [한글 폰트 프리셋](./25-korean-font-preset.md) | 설정 없이 한글이 나오는 이유와 명시적으로 켜는 법 |
| 26 | [폰트 매니페스트](./26-font-manifest.md) | 직접 가진 `.ttf` / `.woff` 파일이나 URL 쓰기 |
| 27 | [woff2 애드온](./27-woff2-addon.md) | `.woff2` 폰트 켜기 |
| 28 | [가변 폰트 애드온](./28-variable-font-addon.md) | 가변 폰트 파일 하나로 모든 굵기 |
| 29 | [페이지의 폰트 재사용](./29-fonts-from-page.md) | 웹 페이지의 `@font-face` 규칙 재사용 |

### 설정과 출력

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 30 | [테마와 색](./30-theme-and-colors.md) | 색 토큰, `색/불투명도` 표기, 프리셋 테마, 직접 만드는 테마 |
| 31 | [넘침 진단](./31-overflow-diagnostics.md) | 무엇이 어디서 들어가지 않았는지 알아내기 |
| 32 | [디버그 플래그](./32-debug-flags.md) | 모든 상자를 보여 주는 와이어프레임 |
| 33 | [출력 필터](./33-output-filters.md) | 일부 페이지만 렌더링하거나 태그된 노드 숨기기 |
| 34 | [출력 옵션과 보안](./34-output-options-and-security.md) | 메타데이터, 암호와 권한, 압축 |
| 35 | [렌더링 API](./35-rendering-api.md) | 어떤 렌더 함수를 부를지와 각각이 돌려주는 것 |

### 런타임과 다른 작성 방법

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 36 | [Web Worker](./36-web-worker.md) | 메인 스레드 밖에서 렌더링 |
| 37 | [Node (SSR)](./37-node-ssr.md) | 브라우저 없이 서버에서 렌더링 |
| 38 | [JSON 템플릿](./38-json-templates.md) | 문서를 데이터로 저장했다가 나중에 채우기 |
| 39 | [JSX 없는 DSL](./39-dsl-without-jsx.md) | 같은 문서를 일반 `.ts` 파일로 쓰기 |

### Behavon과 React

이 두 문서는 화면에 React를, 상태에 [behavon](https://github.com/behavon/behavon)을 씁니다. 둘 다 behavon-jspdfex의 의존성이 아닙니다. 예제는 [`examples/react-behavon/`](../../examples/react-behavon/)에 있고 `npm run examples:react`로 실행합니다.

| # | 문서 | 배우는 것 |
| --- | --- | --- |
| 40 | [React 플레이그라운드](./40-react-behavon-playground.md) | 상태를 behavon Model에 두는 React 화면. 바뀔 때마다 PDF를 다시 렌더링하고 이전 렌더는 취소 |
| 41 | [Worker 렌더와 50회 벤치](./41-react-behavon-worker-bench.md) | behavon Resource가 소유하는 Web Worker, 한 번 또는 50회 연속 렌더, Stop 버튼 |

### 부록

- [공개 폰트 영어 시험지](./csat-english.md): 폰트를 함께 보관하는 A3 3쪽 예제와 개별 Node 렌더 명령.
- [예제 카탈로그](./examples-catalog.md): `examples/` 아래의 큰 기능 예제, 쇼케이스, 샘플 문서.
- [매뉴얼 스타일 가이드](../STYLE-GUIDE.md): 이 문서들을 고치는 사람을 위한 규칙.

## 예제 실행

- `npm run playground`는 브라우저 플레이그라운드를 엽니다. 등록된 모든 가이드 예제(36, 37, 40, 41번 제외)가 자기 번호로 목록에 있습니다. **Language**로 영문·한국어를 바꿉니다.
- `npm run examples:render`는 모든 예제를 Node에서 `examples/output/en/`과 `examples/output/ko/`에 렌더링하고 `examples/output/README.md`에 색인을 만듭니다.
- 설치 없이 보려면: 렌더된 PDF와 플레이그라운드 두 개가 [behavon.github.io/jspdfex](https://behavon.github.io/jspdfex/)에 올라가 있습니다.
- `npm run examples:react`는 Behavon + React 예제(40·41번 문서)를 5174 포트에서 엽니다.
