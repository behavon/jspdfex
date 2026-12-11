# behavon-jspdfex

[English](./README.md) · **한국어**

[jsPDF](https://github.com/parallax/jsPDF) 4.x 위에서 동작하는 선언형 레이아웃 엔진입니다. 문서를 순수 데이터 노드 트리로 기술하고
(`.ts`에서는 함수형 DSL, `.tsx`에서는 React 없는 JSX) 브라우저·Web Worker·Node(SSR) 어디서든 인쇄 품질의 **벡터** PDF로 컴파일합니다.
Figma식 1200px 디자인 좌표, 자동 페이지 나눔, 표, 한글/라틴 글리프 폴백이 있는 리치 텍스트, 벡터 SVG 차트, AcroForm 입력 필드,
그리고 코어를 무의존성으로 유지하는 온디맨드 `.woff2` / 가변 폰트 애드온을 제공합니다.

```bash
npm i behavon-jspdfex jspdf
```

## 빠른 시작 (JSX)

```tsx
/** @jsxImportSource behavon-jspdfex */
import { Document, Page, Flow, Section, Col, Row, Text, Table, Sparkline, downloadPdf } from 'behavon-jspdfex';

type SlaRow = { region: string; p95: number };
const rows: SlaRow[] = [{ region: 'Seoul', p95: 142 }, { region: 'Tokyo', p95: 155 }];

const Report = ({ rows }: { rows: SlaRow[] }) => (
  <Document title="월간 보고서">
    <Page p={64} bg="#0F172A">
      <Text size={40} bold color="#FFFFFF">월간 SLA 보고서</Text>
    </Page>
    <Flow
      margin={48}
      gap={16}
      header={({ page, totalPages, sectionTitle }) => <Text size={10} color="muted">{sectionTitle} · {page}/{totalPages}</Text>}
    >
      <Section bookmark="1. 요약" gap={10}>
        <Text size={22} bold breakPolicy="avoidBreakAfter">1. 요약</Text>
        <Row gap={12}>
          <Col flex={1} p={16} border="1 solid border" radius={10} gap={8}>
            <Text size={11} color="muted">p95 응답</Text>
            <Text size={26} bold>142 ms</Text>
            <Sparkline data={[120, 131, 128, 142, 139]} h={34} />
          </Col>
        </Row>
      </Section>
      <Table data={rows} autoPageBreak zebra columns={[{ header: '지역', field: 'region', w: 'auto' }, { header: 'p95', field: 'p95', w: '1fr', align: 'right' }]} />
    </Flow>
  </Document>
);

await downloadPdf(<Report rows={rows} />, 'report.pdf', { paper: { format: 'a4', unit: 'pt' } });
```

같은 문서를 DSL로 (JSX·빌드 단계 없음):

```ts
import { Document, Page, Text, renderPdfToBytes } from 'behavon-jspdfex';
const bytes = await renderPdfToBytes(Document({ title: 'x' }, Page({ p: 40 }, Text({ size: 24, bold: true }, '안녕하세요'))));
```

한글은 그냥 됩니다. 트리에 비라틴 문자가 있고 `webFonts`를 생략하면 OFL Pretendard 프리셋을 jsDelivr에서 받아(브라우저에서는 CacheStorage에 캐시) 씁니다.

## 문서

매뉴얼은 [`docs/en`](./docs/en/README.md)(영문, 기본)과 [`docs/ko`](./docs/ko/README.md)(한국어)에 있습니다. 처음 써 보는 사람을 위해 썼습니다. 기능 하나당 문서 한 장이고, 가장 작은 동작 예제로 시작하며, 플레이그라운드에서 열어 볼 수 있는 같은 번호의 예제 파일이 [`examples/guide`](./examples/guide)에 있습니다.

| 그룹 | 문서 |
| --- | --- |
| 문서 구조 | [시작하기](./docs/ko/01-getting-started.md) · [Document와 Page](./docs/ko/02-document-and-page.md) · [Flow](./docs/ko/03-flow.md) · [Section과 북마크](./docs/ko/04-section-and-bookmarks.md) · [페이지 나누기](./docs/ko/05-page-break.md) · [목차](./docs/ko/06-table-of-contents.md) · [다단](./docs/ko/07-multi-column.md) |
| 레이아웃 | [Col과 Row](./docs/ko/08-col-and-row.md) · [크기와 간격](./docs/ko/09-sizes-and-spacing.md) · [배경·테두리·반경](./docs/ko/10-background-border-radius.md) · [Grid](./docs/ko/11-grid.md) · [ZBox와 Anchor](./docs/ko/12-zbox-and-anchor.md) |
| 텍스트 | [Text](./docs/ko/13-text.md) · [리치 텍스트](./docs/ko/14-rich-text.md) · [각주](./docs/ko/15-footnote.md) |
| 표와 차트 | [Table](./docs/ko/16-table.md) · [Sparkline](./docs/ko/17-sparkline.md) · [ProgressBar](./docs/ko/18-progress-bar.md) · [Chart.js](./docs/ko/42-chartjs.md) |
| 미디어와 직접 그리기 | [Image](./docs/ko/19-image.md) · [Svg](./docs/ko/20-svg.md) · [Custom](./docs/ko/21-custom.md) |
| 폼 | [TextField](./docs/ko/22-text-field.md) · [CheckBox](./docs/ko/23-check-box.md) · [SelectField](./docs/ko/24-select-field.md) |
| 폰트 | [한글 폰트 프리셋](./docs/ko/25-korean-font-preset.md) · [폰트 매니페스트](./docs/ko/26-font-manifest.md) · [woff2 애드온](./docs/ko/27-woff2-addon.md) · [가변 폰트 애드온](./docs/ko/28-variable-font-addon.md) · [페이지의 폰트 재사용](./docs/ko/29-fonts-from-page.md) |
| 설정과 출력 | [테마와 색](./docs/ko/30-theme-and-colors.md) · [넘침 진단](./docs/ko/31-overflow-diagnostics.md) · [디버그 플래그](./docs/ko/32-debug-flags.md) · [출력 필터](./docs/ko/33-output-filters.md) · [출력 옵션과 보안](./docs/ko/34-output-options-and-security.md) · [렌더링 API](./docs/ko/35-rendering-api.md) |
| 런타임과 다른 작성 방법 | [Web Worker](./docs/ko/36-web-worker.md) · [Node (SSR)](./docs/ko/37-node-ssr.md) · [JSON 템플릿](./docs/ko/38-json-templates.md) · [JSX 없는 DSL](./docs/ko/39-dsl-without-jsx.md) |
| Behavon과 React (behavon-jspdfex의 의존성이 아님) | [React 플레이그라운드](./docs/ko/40-react-behavon-playground.md) · [Worker 렌더와 50회 벤치](./docs/ko/41-react-behavon-worker-bench.md) |

패키지 루트의 [`llms.txt`](./llms.txt)는 AI 코딩 에이전트용 1쪽 요약입니다.

## 기능

| 영역 | 제공 내용 |
| --- | --- |
| 레이아웃 | `Col` / `Row` 플렉스박스(gap, padding, flex, justify/align), `Grid` 트랙(`1fr`, `auto`, px, `repeat()`), `ZBox` + `Anchor` 오버레이, 다단 본문 |
| 페이지 나눔 | `<Flow>` 자동 페이지 나눔과 `header`/`footer`/`watermark` 렌더 함수, 그리기 전에 확정되는 `1/N` 스탬프, `Section` 북마크(`/Outlines`), `TableOfContents`, `#id` 링크, `breakPolicy`, 장식 카드 `boxBreak="slice"` |
| 표 | 2단계 행 높이 측정, `auto`/px/`fr` 열, 얼룩말 행, 구분선, 페이지 조각마다 헤더 반복, 푸터 행, 조건부 색상, 임의 노드 셀(스파크라인·막대·폼 필드) |
| 텍스트 | 중첩 스팬, `` t`…` `` 태그드 템플릿, 양쪽 맞춤, 밑줄/링크, `<Footnote>`, cmap 기반 패밀리 간 글리프 폴백 |
| 차트 | 순수 벡터 `Sparkline` / `ProgressBar`; `<Svg mode="vector">`가 SVG 마크업(path, arc, transform, text)을 PDF 벡터로 변환; `captureChartsSequentially`로 Chart.js 같은 캔버스 차트를 PNG 바이트로 캡처해 `<Image>`로 배치 |
| 미디어·폼 | `<Image>` PNG/JPEG 바이트 또는 data URL, `<Custom paint>` jsPDF 직접 그리기, AcroForm `TextField` / `CheckBox` / `SelectField` |
| 폰트 | TTF / WOFF 기본 지원; `.woff2`는 `behavon-jspdfex/woff2` 애드온; `behavon-jspdfex/variable-font` 애드온이 `wght` 축을 인스턴싱; `webFonts: 'from-page'`가 페이지의 `@font-face`를 `unicode-range`별로 재사용 |
| 진단 | 오버플로우는 예외 대신 보고(페이지, px, 노드 경로, JSX 소스 위치); 디버그 플래그 레이어; `measurePdf` 드라이런 |
| 런타임 | 브라우저 메인 스레드, 모듈 Web Worker(벡터 SVG는 단독, 래스터 SVG는 페이지 브리지 `svgAdapter`), Node ≥ 18 SSR(DOM 불필요) |

## 예제

모든 예제는 이중 언어입니다. 하나의 레이아웃에서 `build(variant, lang)`으로 영문판(기본)과 한국어판을 만듭니다.

- `npm run playground` — Vite 플레이그라운드. 예제 목록, 용지/단위/방향/테마, 필터, 디버그 플래그, **Language** 선택, 50회 Heap 벤치, Worker 렌더.
- `npm run examples:render` — 모든 예제를 Node에서 `examples/output/en/`과 `examples/output/ko/`에 렌더하고 색인(`examples/output/README.md`)을 만듭니다. 이 폴더는 git에서 제외되므로 로컬에서 다시 생성합니다.
- **온라인**: 렌더된 PDF 전부와 플레이그라운드 두 개를 GitHub Pages [behavon.github.io/jspdfex](https://behavon.github.io/jspdfex/)에서 볼 수 있습니다 — [playground](https://behavon.github.io/jspdfex/playground/), [Behavon + React](https://behavon.github.io/jspdfex/react/).
- `npm run examples:react` — Behavon + React 예제(매뉴얼 40·41번): 상태를 behavon Model에 두는 React 플레이그라운드, behavon Resource가 소유하는 Worker 렌더 / 50회 벤치. Behavon과 React는 이 저장소의 개발 의존성일 뿐입니다.

| 그룹 | 폴더 | 내용 |
| --- | --- | --- |
| 가이드 예제 01–39, 42 | [`examples/guide`](./examples/guide) | 매뉴얼 문서 한 장당 작은 페이지 하나. 문서와 같은 번호 |
| Behavon + React 40–41 | [`examples/react-behavon`](./examples/react-behavon) | React 화면 + behavon 상태 + behavon-jspdfex 렌더: 이전 렌더를 취소하는 플레이그라운드, Stop이 있는 Worker 렌더와 50회 벤치 |
| 기능 예제 01–05 | [`examples/features`](./examples/features) | 좌표계/Grid/ZBox, 타이포그래피와 웹 폰트, 동적 표와 마이크로차트, 페이지 흐름·북마크·스탬핑, 하이브리드 SVG와 차트 |
| 쇼케이스 A | [`examples/showcases/saas-executive-report`](./examples/showcases/saas-executive-report) | 경영진용 SaaS 보고서: 8열 메타 그리드, KPI 카드, 벡터 시계열/도넛 차트, 15열 지연 시간 표 |
| 쇼케이스 B | [`examples/showcases/enterprise-invoice-statement`](./examples/showcases/enterprise-invoice-statement) | B2B 거래명세서 5/18/120건, 직인 오버레이, JSON 템플릿 |
| 쇼케이스 C | [`examples/showcases/memory-stress-and-worker-bench`](./examples/showcases/memory-stress-and-worker-bench) | 10쪽 스트레스 리포트, Heap 벤치, 모듈 Worker |
| 샘플 01–12 | [`examples/samples`](./examples/samples) | 실제 문서 양식을 가상 내용과 코드 생성 이미지로 재현: 상표 지침, 이용자 헌장 포스터, 연구 브리프, 공급망 보고서, 우선순위 체크리스트 폼, 입법조사 보고서, 의료 확인서 폼, 11×17 포스터, 미니멀 인보이스, 레시피 카드, 이력서, 로컬 공개 폰트의 A3 영어 연습 문제지 |

전체 목록은 [docs/ko/examples-catalog.md](./docs/ko/examples-catalog.md)를 보세요.

[영어 연습 문제지](./docs/ko/csat-english.md)는 나눔명조·Liberation Serif와 라이선스를 함께 보관하며, 이 예제의 A3 3쪽만 한영 PDF로 만드는 명령을 제공합니다.

## 폰트

```ts
// 1. 설정 없음: 비라틴 문자가 있으면 한글 프리셋
await downloadPdf(tree, 'a.pdf');

// 2. 웹 페이지의 @font-face 재사용 (동일 출처 또는 CORS 허용 스타일시트, TrueType 계열 소스)
await downloadPdf(tree, 'a.pdf', { webFonts: 'from-page' });

// 3. 명시적 목록 (.ttf / .woff / .woff2 / 가변 폰트). 트리가 쓰는 (패밀리, 굵기) 조합만 로드된다.
import 'behavon-jspdfex/woff2';          // 온디맨드: .woff2 지원 (Node: node:zlib Brotli; 브라우저: installWoff2({ decodeBrotli }))
import 'behavon-jspdfex/variable-font';  // 온디맨드: 가변 폰트 URL 하나로 트리가 쓰는 굵기(300/400/500/600/700)를 만든다
await downloadPdf(tree, 'a.pdf', {
  webFonts: {
    cacheStorageName: 'acme-pdf-fonts-v1',
    families: {
      Inter: { normal: '/fonts/Inter-Regular.woff2', bold: '/fonts/Inter-Bold.woff2' },
      Pretendard: '/fonts/PretendardVariable.ttf',
    },
  },
});
```

참고
- jsPDF는 TrueType(`glyf`) 폰트만 임베드합니다. CFF 기반 `.otf`는 명확한 오류와 함께 거부됩니다.
- `'from-page'`는 `document.styleSheets`가 필요하므로 브라우저 메인 스레드용입니다. CORS 접근이 안 되는 스타일시트는 `console.warn`과 함께 건너뜁니다. 페이지에서 찾은 `.woff2` 소스는 `behavon-jspdfex/woff2` 애드온을 import해야 합니다.
- 브라우저의 `DecompressionStream`에는 Brotli가 없으므로 디코더를 직접 넘깁니다: `installWoff2({ decodeBrotli: (bytes) => decompress(bytes) })`.
- 폰트 바이트는 속도를 위해 렌더 사이에 유지됩니다. `disposeFontCache()`로 해제합니다.

## Web Worker / Node

```ts
// worker.ts (모듈 워커)
import { renderPdfToBytes } from 'behavon-jspdfex';
self.onmessage = async (e) => {
  const bytes = await renderPdfToBytes(buildTree(e.data), { webFonts: 'preset-ko' });
  self.postMessage(bytes, [bytes.buffer]);
};
```

```ts
// node (SSR)
import { readFileSync, writeFileSync } from 'node:fs';
import { renderPdfToBytes } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';
// 파일 하나는 보통 굵기로만 등록되고 굵은 글자는 같은 파일로 대체된다. 진짜 굵게 쓰려면 { normal, bold } 바이트를 넘긴다.
const bytes = await renderPdfToBytes(tree, { webFonts: { families: { Pretendard: new Uint8Array(readFileSync('Pretendard-Regular.ttf')) } } });
writeFileSync('out.pdf', bytes);
```

## 요리책

- **표지 + 목차**: `<Flow>` 앞의 고정 `<Page>`에 `<TableOfContents/>`를 둡니다. 북마크 페이지 번호는 레이아웃 패스에서 확정됩니다.
- **쪼개질 수 있는 카드**: `<Flow>` 바로 아래에 두고 `breakPolicy="split"`을 줍니다(`Col`은 기본이 한 덩어리 유지이고, 기본으로 나뉘는 것은 `Section`과 `Table`뿐입니다). `boxBreak="slice"`는 잘린 자리에서 테두리를 열어 두고, `"clone"`은 조각마다 닫습니다.
- **조건부 셀 색상**: `color: (v) => (v > 200 ? 'danger' : v > 160 ? 'caution' : 'text')`, `bg: (v) => 'danger/12'`.
- **JSON 템플릿**: 노드는 순수 `{ type, props, children }`입니다. JSON 문자열에 `{{필드}}`를 바인딩하고 `JSON.parse`한 뒤 렌더합니다.
- **Heap이 안정적인 대량 생성**: 루프에서 렌더하면 렌더마다 jsPDF 인스턴스와 레이아웃 캐시가 해제됩니다. `examples/showcases/memory-stress-and-worker-bench`(50회 Heap 벤치, Worker fps 확인) 참고.
- **오버플로우 QA**: 테스트에서 `measurePdf(tree)`를 돌리고 `diagnostics.length === 0`을 단언합니다. (`flags`는 그리기 단계에만 적용되므로 `measurePdf`에서는 효과가 없습니다. 넘친 노드를 눈으로 보려면 `renderPdf`에 `flags: ['overflow']`를 줍니다.)

## 개발

```bash
npm run typecheck        # tsc
npm test                 # vitest
npm run build            # dist/
npm run playground       # Vite 플레이그라운드
npm run examples:render  # examples/output/{en,ko}
```

## 라이선스

MIT. Pretendard 프리셋은 원저작자가 SIL Open Font License로 배포하며 실행 시 jsDelivr에서 받아옵니다.

## 유지보수 정책

이 프로젝트는 개인 여가 시간에 유지보수하고 있습니다.
이슈와 PR은 환영하지만, 정해진 응답 시간이나 수정 일정을 보장하지 않습니다.
모든 기능 요청이 수용되는 것은 아니며, 프로젝트의 방향과 유지보수 가능성을 기준으로 결정합니다.
