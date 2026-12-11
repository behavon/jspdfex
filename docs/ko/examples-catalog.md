# Examples catalog (예제 목록)

> `examples/` 아래 각 예제가 무엇을 보여 주는지 정리한 목록입니다. 만들려는 문서와 가장 가까운 예제를 찾아 열 수 있습니다.

## 무엇인가요

저장소에는 이 매뉴얼에 딸린 한 페이지 가이드 예제 외에 세 묶음의 예제가 있습니다. 기능 예제는 한 영역의 여러 속성을 예제 하나(한 쪽 이상)에 모아 놓았습니다. 쇼케이스는 회사가 실제로 내보낼 만한 완성 문서입니다: 월간 리포트, 거래명세서, 스트레스 테스트. 샘플은 실제 문서 유형의 레이아웃을 가상의 내용으로 재현합니다. 모두 영어와 한국어로 렌더링되고, 플레이그라운드의 예제 목록에 나타나며, 명령 하나로 모두 PDF로 렌더링됩니다.

아래 페이지 수는 예제가 용지를 직접 정하지 않는 한 A4 세로로 Node에서 렌더링한 결과입니다. Letter, 가로, 다른 테마에서는 달라질 수 있습니다.

## 기능 예제

빽빽한 예제 열두 개입니다. 영역별로 하나씩(01–05)과 한 파일에서 나온 표 예제 일곱 개(06a–06g)이며, 여러 쪽인 것도 있습니다. 각각 여러 속성을 한 번에 다루므로 스니펫을 가져오기 좋습니다.

| 예제 | 파일 | 페이지 | 보여 주는 것 | PDF |
| --- | --- | ---: | --- | --- |
| `01-coords-grid-and-zbox` | [features/01-coords-grid-and-zbox.tsx](../../examples/features/01-coords-grid-and-zbox.tsx) | 1 | 1200px 디자인 너비가 어떤 용지·단위·방향에도 같은 비율로 맞춰지는 것; `Col`/`Row`의 justify, align, gap, flex, wrap, reverse, 구분선; 구분선이 있는 `Grid` 트랙; 아홉 위치 가운데 두 곳에 `Anchor`를 둔 `ZBox`; 모서리별 radius와 변별 테두리; 원으로 잘라 낸 그라디언트 배너; 와이어프레임 플래그; 폼 필드; `Custom` 눈금자. | [en](https://behavon.github.io/jspdfex/en/01-coords-grid-and-zbox.pdf) · [ko](https://behavon.github.io/jspdfex/ko/01-coords-grid-and-zbox.pdf) |
| `02-typography-richtext-webfonts` | [features/02-typography-richtext-webfonts.tsx](../../examples/features/02-typography-richtext-webfonts.tsx) | 1 | 설정 없이 붙는 한글 폰트 프리셋; 쓰인 굵기만 로드; 줄바꿈, `lineHeight`, 말줄임이 있는 `maxLines`, align과 valign, 한·영 혼용 텍스트; 테마 전환; 진단을 볼 수 있게 의도적으로 넘치는 카드 하나. | [en](https://behavon.github.io/jspdfex/en/02-typography-richtext-webfonts.pdf) · [ko](https://behavon.github.io/jspdfex/ko/02-typography-richtext-webfonts.pdf) |
| `03-dynamic-tables-microcharts` | [features/03-dynamic-tables-microcharts.tsx](../../examples/features/03-dynamic-tables-microcharts.tsx) | 1 | 내용에 따라 높아지는 `Table` 행; `auto`, px, `1fr` 열 너비; 나란히 놓인 표 두 개; `columns` 배열과 `Column` 자식; 셀 안의 `Sparkline`과 `ProgressBar`; 바닥글 합계, 줄무늬 행, 열 구분선; 네 행마다 그린 그룹 구분선. | [en](https://behavon.github.io/jspdfex/en/03-dynamic-tables-microcharts.pdf) · [ko](https://behavon.github.io/jspdfex/ko/03-dynamic-tables-microcharts.pdf) |
| `04-page-flow-bookmarks-stamping` | [features/04-page-flow-bookmarks-stamping.tsx](../../examples/features/04-page-flow-bookmarks-stamping.tsx) | 10 | `TableOfContents`가 있는 표지 `Page`; 머리글·바닥글·페이지 번호·워터마크가 있는 `Flow`; 새 절 제목을 가진 `PageBreak`; `breakPolicy` 선택; 페이지를 넘어가며 머리글을 반복하는 150행 표; 각주; 내부 링크; `boxBreak`의 slice와 clone; 2단 Flow; 가로 Flow. | [en](https://behavon.github.io/jspdfex/en/04-page-flow-bookmarks-stamping.pdf) · [ko](https://behavon.github.io/jspdfex/ko/04-page-flow-bookmarks-stamping.pdf) |
| `05-hybrid-svg-and-charts` | [features/05-hybrid-svg-and-charts.tsx](../../examples/features/05-hybrid-svg-and-charts.tsx) | 1 | 벡터 경로로 그린 `Svg`와 같은 SVG의 래스터 이미지 비교; 캔버스에서 PNG 바이트로 캡처한 차트(실제 Chart.js 예제는 [Chart.js](./42-chartjs.md) 참고); 같은 이미지를 한 번만 저장하는 `Uint8Array` `Image`; `imageCompression` 옵션. | [en](https://behavon.github.io/jspdfex/en/05-hybrid-svg-and-charts.pdf) · [ko](https://behavon.github.io/jspdfex/ko/05-hybrid-svg-and-charts.pdf) |
| `06a-table-multi-row-header` | [features/06-table-header-spans.tsx](../../examples/features/06-table-header-spans.tsx) | 2 | `group` 경로로 쌓은 3단계 헤더(2025 > 상반기/하반기 > 월): 같은 경로 앞부분의 col-span, 세 단계를 차지하는 지역 머리글, 위 두 단계를 합친 합계 칸; 70행이 2쪽으로 나뉘며 모든 단계가 반복; 그룹 칸 안쪽에서 끊기는 `colDivider`. | [en](https://behavon.github.io/jspdfex/en/06a-table-multi-row-header.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06a-table-multi-row-header.pdf) |
| `06b-table-multi-col-header` | 같은 파일 | 2 | 왼쪽(대분류·소분류)과 오른쪽(담당 조·담당 부서) `merge` 열: 같은 값 세로 합치기, 왼쪽 블록은 왼쪽 열이·오른쪽 블록은 오른쪽 열이 바깥 단계; 쪽에 걸린 묶음은 다음 쪽 맨 위에 값을 다시 적음; `zebra`와 합친 칸 배경; 합친 칸 구간을 건너뛰는 `rowDivider`. | [en](https://behavon.github.io/jspdfex/en/06b-table-multi-col-header.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06b-table-multi-col-header.pdf) |
| `06c-table-spans-integrated` | 같은 파일 | 2 | 본부·팀 row헤더, 2025 > 상/하반기 > 매출·비용 3단계 헤더, 2단계 `footer` 배열(국내 소계·총계)을 한 표에: 팀 푸터 `null`은 본부 칸에 합쳐지고, 비고 푸터 한 항목이 두 단계를 차지; 푸터는 마지막 쪽에만. | [en](https://behavon.github.io/jspdfex/en/06c-table-spans-integrated.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06c-table-spans-integrated.pdf) |
| `06d-table-middle-row-header` | 같은 파일 | 2 | 옵션 시세표: CALL 열과 PUT 열 사이의 만기·행사가 `merge` 블록(가운데 블록은 왼쪽 열이 바깥); `bg` 함수로 칠한 내가격 행; 쪽에 걸린 만기 묶음의 값 다시 적기. | [en](https://behavon.github.io/jspdfex/en/06d-table-middle-row-header.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06d-table-middle-row-header.pdf) |
| `06e-table-vertical-cells` | 같은 파일 | 2 | 반시계 90도로 돌린 칸: 24px 날짜 열의 `headerVertical` 머리글, `{ text, vertical: true }` 출석 그룹 칸, `vertical` 반 합친 칸; 돌린 글자 길이만큼 늘어나는 헤더 단계. | [en](https://behavon.github.io/jspdfex/en/06e-table-vertical-cells.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06e-table-vertical-cells.pdf) |
| `06f-table-rotated` | 같은 파일 | 5 | `<Table rotate>`: 14열 표를 세로 쪽에 90도 돌려 넣음; 표 앞뒤 단락은 다른 쪽에, 돌린 쪽마다 조각 하나와 헤더 반복, 푸터는 마지막 돌린 쪽에만. | [en](https://behavon.github.io/jspdfex/en/06f-table-rotated.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06f-table-rotated.pdf) |
| `06g-table-landscape-page` | 같은 파일 | 4 | 06f와 같은 데이터를 돌리지 않고 `<Flow orientation="landscape">` 가로 쪽에 넣은 비교용 예제. 가로 쪽도 가상 너비가 1200px라 열은 `'1fr'`·`'auto'`로 내용 너비에 맞춤. | [en](https://behavon.github.io/jspdfex/en/06g-table-landscape-page.pdf) · [ko](https://behavon.github.io/jspdfex/ko/06g-table-landscape-page.pdf) |

## 쇼케이스

완성 문서 세 종입니다. 쇼케이스 B는 파일 하나에서 네 가지 변형을 등록합니다.

| 예제 | 파일 | 페이지 | 보여 주는 것 | PDF |
| --- | --- | ---: | --- | --- |
| `showcase-a-saas-executive-report` | [showcases/saas-executive-report/index.tsx](../../examples/showcases/saas-executive-report/index.tsx) | 4 | 월간 인프라·재무 리포트: 표지 `Page`와, 절 제목 머리글·바닥글·CONFIDENTIAL 워터마크·북마크 트리가 있는 `Flow`; 8열 메타 그리드; 스파크라인이 든 KPI 카드; 누적 진행 막대; 벡터 `Svg`로 그린 시계열·도넛 차트; 조건부 색과 합계가 있는 15열 표. 브라우저에서는 페이지의 폰트를 읽습니다(`webFonts: 'from-page'`). | [en](https://behavon.github.io/jspdfex/en/showcase-a-saas-executive-report.pdf) · [ko](https://behavon.github.io/jspdfex/ko/showcase-a-saas-executive-report.pdf) |
| `showcase-b-invoice-5` | [showcases/enterprise-invoice-statement/index.tsx](../../examples/showcases/enterprise-invoice-statement/index.tsx) | 1 | 품목 5건의 B2B 거래명세서: 페이지를 넘어가며 나뉘는 표가 있는 `Flow`, 첫 페이지에만 있는 공급자·공급받는자 블록, 다음 페이지의 "(계속 n/N)", 바닥글의 입금 계좌; 두 줄 품목 셀; `ZBox`와 `Anchor`로 합계 위에 겹친 반투명 벡터 직인. | [en](https://behavon.github.io/jspdfex/en/showcase-b-invoice-5.pdf) · [ko](https://behavon.github.io/jspdfex/ko/showcase-b-invoice-5.pdf) |
| `showcase-b-invoice-18` | 같은 파일 | 1 | 같은 명세서를 18건으로: 의도적으로 꽉 채운 한 장. | [en](https://behavon.github.io/jspdfex/en/showcase-b-invoice-18.pdf) · [ko](https://behavon.github.io/jspdfex/ko/showcase-b-invoice-18.pdf) |
| `showcase-b-invoice-120` | 같은 파일 | 5 | 같은 명세서를 120건으로 다섯 페이지에 나눠, 머리글을 매 페이지 반복하고 합계는 마지막에. | [en](https://behavon.github.io/jspdfex/en/showcase-b-invoice-120.pdf) · [ko](https://behavon.github.io/jspdfex/ko/showcase-b-invoice-120.pdf) |
| `showcase-b-invoice-json-template` | 같은 파일 | 2 | `{{field}}` 자리표시자가 든 JSON 문자열로 둔 표지를 채워 18건 명세서 앞에 렌더링. [JSON 템플릿](./38-json-templates.md)을 보세요. | [en](https://behavon.github.io/jspdfex/en/showcase-b-invoice-json-template.pdf) · [ko](https://behavon.github.io/jspdfex/ko/showcase-b-invoice-json-template.pdf) |
| `showcase-c-memory-stress` | [showcases/memory-stress-and-worker-bench/index.tsx](../../examples/showcases/memory-stress-and-worker-bench/index.tsx) | 10 | 문단, KPI 카드 40장, 벡터 차트 4개, 360행 표, 각주가 있는 10페이지 리포트. 같은 폴더에 이 문서를 50회 연속 렌더링하는 힙 벤치와, 플레이그라운드의 **Render in Worker** 버튼이 쓰는 모듈 Web Worker가 있습니다. [Web Worker](./36-web-worker.md)를 보세요. | [en](https://behavon.github.io/jspdfex/en/showcase-c-memory-stress.pdf) · [ko](https://behavon.github.io/jspdfex/ko/showcase-c-memory-stress.pdf) |

## 샘플

실제 문서 유형의 레이아웃을 재현한 문서 12종입니다. 기관·이름·숫자·이미지는 모두 가상이며 코드로 생성합니다. 샘플 01–11은 `designWidth`를 용지의 CSS 픽셀 너비로 설정해 `size={12}`가 웹 페이지의 9pt 본문처럼 찍힙니다. 샘플 12는 포인트 좌표와 로컬 공개 폰트를 사용합니다. [영어 연습 문제지 안내](./csat-english.md)를 보세요.

| 예제 | 파일 | 페이지 | 문서 유형 · 보여 주는 것 | PDF |
| --- | --- | ---: | --- | --- |
| `sample-01-trademark-guidelines` | [samples/s01-trademark-guidelines.tsx](../../examples/samples/s01-trademark-guidelines.tsx) | 1 | 한 페이지 상표 사용 지침: 가는 괘선이 있는 기관명 머리글, 우상단 로고, a/b/c 하위 항목이 있는 번호 규칙, 로고와 URL이 있는 바닥글. 바닥글을 아래에 붙인 고정 `Page`; 중첩 번호 목록. | [en](https://behavon.github.io/jspdfex/en/sample-01-trademark-guidelines.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-01-trademark-guidelines.pdf) |
| `sample-02-transit-charter-poster` | [samples/s02-transit-charter-poster.tsx](../../examples/samples/s02-transit-charter-poster.tsx) | 2 | Letter 용지의 대중교통 이용자 헌장 포스터: 인장과 두 줄 제목, 도입 문단, 불릿이 있는 2단 절, QR 모양 코드가 있는 연락처 격자, 2쪽의 진한 띠 제목. `Page paper="letter"`가 플레이그라운드 용지를 덮어씁니다. 인장과 QR은 벡터 `Svg`. | [en](https://behavon.github.io/jspdfex/en/sample-02-transit-charter-poster.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-02-transit-charter-poster.pdf) |
| `sample-03-research-brief` | [samples/s03-research-brief.tsx](../../examples/samples/s03-research-brief.tsx) | 8 | A4 연구 브리프: 두 로고와 오른쪽 정렬 제목, 가득 채운 아트워크가 있는 표지, 판권 쪽, 감사의 글, 큰 숫자와 차트가 있는 주요 결과 쪽, 지역별 표, 방법론, 각주. 아트워크는 생성한 PNG, 차트는 벡터 `Svg`, 본문은 `Section` 북마크가 있는 `Flow`. | [en](https://behavon.github.io/jspdfex/en/sample-03-research-brief.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-03-research-brief.pdf) |
| `sample-04-fair-labour-report` | [samples/s04-fair-labour-report.tsx](../../examples/samples/s04-fair-labour-report.tsx) | 2 | A4 공급망 공정노동 보고서: 가운데 정렬 굵은 세 줄 제목, 양쪽 맞춤 본문, 밑줄 소제목, 링크가 있는 번호 규칙, 채택 문구. `Flow`가 자동으로 페이지를 나눕니다. 제목은 `avoidBreakAfter`; `link`와 `underline`이 있는 `Text`. | [en](https://behavon.github.io/jspdfex/en/sample-04-fair-labour-report.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-04-fair-labour-report.pdf) |
| `sample-05-garden-priority-checklist` | [samples/s05-garden-priority-checklist.tsx](../../examples/samples/s05-garden-priority-checklist.tsx) | 1 | 폼으로 만든 공동텃밭 분양 100점 우선순위 체크리스트: 엠블럼 머리글, 서식 번호, 체크박스 열·항목명·증빙 코드·배점·점수 입력란이 있는 테두리 표, 두 항목 묶음 사이의 띠, 합계 입력란. `cell` 렌더러로 행마다 `CheckBox`와 `TextField`; 너비가 같은 표 두 개가 하나처럼 보입니다. | [en](https://behavon.github.io/jspdfex/en/sample-05-garden-priority-checklist.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-05-garden-priority-checklist.pdf) |
| `sample-06-legislative-report` | [samples/s06-legislative-report.tsx](../../examples/samples/s06-legislative-report.tsx) | 6–7 | A4 입법조사 현황보고: 엠블럼이 있는 절제된 표지, 면책 문구가 있는 문서 정보 쪽, 목차, 각주가 있는 번호 절, 부록 표. `Flow`의 `header` 함수로 만든 세 부분 머리글; `Section` 북마크로 채운 `TableOfContents`. 영문은 7페이지, 한국어는 6페이지입니다. | [en](https://behavon.github.io/jspdfex/en/sample-06-legislative-report.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-06-legislative-report.pdf) |
| `sample-07-return-to-play-form` | [samples/s07-return-to-play-form.tsx](../../examples/samples/s07-return-to-play-form.tsx) | 4 | Letter 용지의 경기 복귀 의료 확인서: 기관 로고가 있는 세 줄 제목, 굵은 주의 문구와 서식 번호 상자, 회색 띠 절 제목, 밑줄 입력란이 있는 번호 항목, 체크박스 선택지, 쪽·서식 번호 바닥글. 밑줄만 보이는 입력란은 `borderBottom`이 있는 `Col` 안의 `TextField border="0"`; 머리글·바닥글 컴포넌트를 재사용하는 네 장의 `Page paper="letter"`. | [en](https://behavon.github.io/jspdfex/en/sample-07-return-to-play-form.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-07-return-to-play-form.pdf) |
| `sample-08-tabloid-poster` | [samples/s08-tabloid-poster.tsx](../../examples/samples/s08-tabloid-poster.tsx) | 1 | 11×17인치 메이커스페이스 안내 포스터: 두 줄 초대형 보라색 제목, 굵은 스팬이 있는 2단 본문, 기관 인장과 QR 상자, 서식 번호. `[너비, 높이]` 쌍으로 준 임의 용지 크기; `Row` 안의 `Col` 두 개로 만든 수동 2단. | [en](https://behavon.github.io/jspdfex/en/sample-08-tabloid-poster.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-08-tabloid-poster.pdf) |
| `sample-09-minimal-invoice` | [samples/s09-minimal-invoice.tsx](../../examples/samples/s09-minimal-invoice.tsx) | 1 | A4 미니멀 인보이스: 번호·날짜가 있는 큰 제목, 청구 대상·발행자 2단, 두 줄 품목 표, "무상" 배지, 소계·할인·합계, 감사 문구 바닥글. 행 구분선만 남긴 테두리 없는 표; `cell` 렌더러로 만든 품목 셀. | [en](https://behavon.github.io/jspdfex/en/sample-09-minimal-invoice.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-09-minimal-invoice.pdf) |
| `sample-10-recipe-card` | [samples/s10-recipe-card.tsx](../../examples/samples/s10-recipe-card.tsx) | 2 | A4 레시피 카드: 로고 머리글; 1쪽은 큰 사진과 제목, 준비·조리·인분 배지, 메모, 재료 불릿; 2쪽은 번호 단계, 4칸 영양 정보, 바닥글 로고. 사진은 `Image`로 넣은 생성 PNG; 둥근 프레임은 `radius`와 `overflow="hidden"`이 있는 `Col`. | [en](https://behavon.github.io/jspdfex/en/sample-10-recipe-card.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-10-recipe-card.pdf) |
| `sample-11-resume` | [samples/s11-resume.tsx](../../examples/samples/s11-resume.tsx) | 1 | A4 이력서: 이름·직함이 있는 원형 사진, 연락처·기술·도구·언어·소셜 링크가 있는 좁은 왼쪽 단, 경력 4건·학력 2건의 회색 오른쪽 카드. 아바타는 `overflow="hidden"`인 원형 `Col` 안의 생성 PNG; 언어 숙련도는 `ProgressBar`. | [en](https://behavon.github.io/jspdfex/en/sample-11-resume.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-11-resume.pdf) |
| `sample-12-csat-english` | [samples/s12-csat-english.tsx](../../examples/samples/s12-csat-english.tsx) | 3 | 고정 A3 2단 시험지: 로컬 나눔명조·Liberation Serif, 벡터 그림, 상품표·막대그래프·리치 텍스트·요약문 빈칸. [안내와 개별 렌더 명령](./csat-english.md). | [en](https://behavon.github.io/jspdfex/en/sample-12-csat-english.pdf) · [ko](https://behavon.github.io/jspdfex/ko/sample-12-csat-english.pdf) |

## Behavon + React

[`examples/react-behavon/`](../../examples/react-behavon/) 아래의 브라우저 페이지 두 개로, behavon-jspdfex 앞에 React 화면과 behavon Model을 둡니다. 등록 예제가 아닙니다. `build` 항목이 없고 플레이그라운드 메뉴나 `examples:render`에 나오지 않습니다. Behavon과 React는 이 저장소의 개발 의존성이며 behavon-jspdfex의 의존성이 아닙니다.

| 문서 | 파일 | 보여 주는 것 |
| --- | --- | --- |
| [React 플레이그라운드](./40-react-behavon-playground.md) | [react-behavon/playground/](../../examples/react-behavon/playground/) | 예제 목록·언어·용지·테마·플래그·페이지 필터를 behavon `Selection` 하나로 둡니다. 바뀔 때마다 `concurrency: 'latest'`인 `useFuture`에서 렌더가 시작되므로 가장 새 PDF만 미리보기에 도달합니다. |
| [Worker 렌더와 50회 벤치](./41-react-behavon-worker-bench.md) | [react-behavon/worker-bench/](../../examples/react-behavon/worker-bench/) | 쇼케이스 워커를 behavon Resource(`open` / `render` action / `abort`)로 감싸고, 한 번 또는 50회 연속(`concurrency: 'serial'`) 렌더와 Stop 버튼, 회차별 시간과 메인 스레드 프레임 속도를 보여 줍니다. |

## 실행 방법

- **온라인.** 렌더된 PDF(위 표의 **PDF** 열)와 플레이그라운드 두 개가 [behavon.github.io/jspdfex](https://behavon.github.io/jspdfex/)에 올라가 있습니다: [playground](https://behavon.github.io/jspdfex/playground/), [Behavon + React](https://behavon.github.io/jspdfex/react/).
- **Behavon + React 페이지.** `npm run examples:react`가 5174 포트에서 띄웁니다. `/playground/` 또는 `/worker-bench/`를 엽니다.
- **플레이그라운드.** `npm run playground`는 예제 목록, 용지·단위·방향·테마 조절, 페이지·타입 필터, 디버그 플래그, **Language** 전환, 힙 벤치, **Render in Worker** 버튼이 있는 로컬 페이지를 띄웁니다. 예제를 고르면 바로 미리보기에 렌더링됩니다.
- **전부 PDF로 렌더링.** `npm run examples:render`는 등록된 모든 예제를 Node에서 렌더링해 `examples/output/en/<id>.pdf`와 `examples/output/ko/<id>.pdf`를 쓰고, 예제별 페이지 수와 진단이 담긴 `examples/output/README.md`를 만듭니다. 이 폴더는 커밋되지 않으므로 필요할 때 명령을 다시 실행합니다. Node 렌더링은 두 가지를 바꿉니다. 샘플 12를 뺀 모든 예제가 한글 프리셋 폰트를 쓰고(`examples/render-all.ts`), Node에는 캔버스가 없어 래스터 SVG 폴백은 빈 픽셀이 됩니다. Node 렌더링 일반은 [Node (SSR)](./37-node-ssr.md)을 보세요.
- **가이드 예제.** 매뉴얼 각 문서에 딸린 한 페이지 예제는 `examples/guide/NN-<slug>.tsx`에 있고, 같은 플레이그라운드 메뉴에 **NN · Name**으로 나타납니다. 각 문서의 "직접 해보기" 절에 파일 이름이 있습니다.
