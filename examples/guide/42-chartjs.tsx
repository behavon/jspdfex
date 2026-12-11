/**
 * Guide example 42 — Chart.js capture
 *
 * One page that walks through capturing Chart.js charts with captureChartsSequentially() and placing them
 * with <Image>, matching docs/en/42-chartjs.md:
 *  1. Bar chart captured on a detached canvas (animation: false, responsive: false, devicePixelRatio: pixelRatio)
 *  2. Sequential capture of a second chart (doughnut) — one canvas alive at a time, destroy() called automatically
 *  3. Reusing the captured bar chart with `alias` so the PNG bytes are stored once in the PDF
 *
 * chart.js is dynamically imported only when `document` exists (browser main thread), so Node (`examples:render`)
 * and Web Workers never load it and render matching-height placeholder boxes instead.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Image, Document, Page, captureChartsSequentially, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 42 — Chart.js',
  heading: '42 · Chart.js 캡처',
  intro: 'Chart.js 캔버스를 captureChartsSequentially로 PNG 바이트로 캡처해 Image로 넣는 예제입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. 막대 차트 — animation: false, responsive: false, devicePixelRatio: pixelRatio',
  cap2: '2. 순차 캡처 — 두 번째 차트(도넛), 항목마다 새 캔버스·자동 destroy()',
  cap3: '3. alias="quarterly-bar" — 같은 캡처 PNG를 축소 재사용 (PDF 안에 1회만 저장)',
  barLabels: ['1분기', '2분기', '3분기', '4분기'],
  barDataset: '매출',
  donutLabels: ['웹', '앱', 'API'],
  noDom: '브라우저 DOM 캔버스가 없는 런타임(Node·Web Worker)이라 캡처를 건너뛰었습니다.\n브라우저 플레이그라운드에서 실제 Chart.js 캡처를 확인하세요.',
  noDomShort: '브라우저 플레이그라운드에서 확인 (Node·Worker 대체 영역)',
  note: 'Chart.js 출력은 래스터 이미지이므로 확대 선명도나 텍스트 선택이 필요하면 Sparkline, ProgressBar 또는 SVG 차트 + <Svg mode="vector">를 사용합니다.',
  exampleTitle: '42 · Chart.js',
  exampleDescription: 'captureChartsSequentially로 Chart.js 막대·도넛 차트를 순차 캡처해 Image(alias)로 배치',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 42 — Chart.js',
  heading: '42 · Chart.js Capture',
  intro: 'Captures Chart.js canvases into PNG bytes with captureChartsSequentially and places them with Image. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. Bar chart — animation: false, responsive: false, devicePixelRatio: pixelRatio',
  cap2: '2. Sequential capture — second chart (doughnut), one detached canvas at a time, automatic destroy()',
  cap3: '3. alias="quarterly-bar" — reuses the captured PNG at a smaller size (stored once in the PDF)',
  barLabels: ['Q1', 'Q2', 'Q3', 'Q4'],
  barDataset: 'Revenue',
  donutLabels: ['Web', 'App', 'API'],
  noDom: 'Capture skipped: this runtime (Node or Web Worker) has no browser DOM canvas.\nOpen this example in the browser playground to see live Chart.js output.',
  noDomShort: 'Open in browser playground (Node / Worker placeholder)',
  note: 'Chart.js output is a raster image. When you need sharp zoom or selectable text, use Sparkline, ProgressBar, or an SVG chart library with <Svg mode="vector">.',
  exampleTitle: '42 · Chart.js',
  exampleDescription: 'Sequential Chart.js bar and doughnut capture with captureChartsSequentially and Image alias dedup',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const BAR_W = 560;
const BAR_H = 220;
const DONUT_SIZE = 220;
const THUMB_W = 336;
const THUMB_H = Math.round((THUMB_W * BAR_H) / BAR_W); // 132

let chartRegistered = false;

async function captureChartJs(s: typeof KO): Promise<Record<string, Uint8Array> | null> {
  if (typeof document === 'undefined') return null;
  const {
    ArcElement,
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    DoughnutController,
    Legend,
    LinearScale,
  } = await import('chart.js');
  if (!chartRegistered) {
    Chart.register(BarController, BarElement, DoughnutController, ArcElement, CategoryScale, LinearScale, Legend);
    chartRegistered = true;
  }

  return captureChartsSequentially({
    pixelRatio: 2,
    items: [
      {
        key: 'bar',
        w: BAR_W,
        h: BAR_H,
        render: (canvas, pixelRatio) => {
          canvas.width = BAR_W;
          canvas.height = BAR_H;
          return new Chart(canvas, {
            type: 'bar',
            data: {
              labels: s.barLabels,
              datasets: [
                {
                  label: s.barDataset,
                  data: [42, 68, 55, 91],
                  backgroundColor: ['#2E5DCC', '#1D82FF', '#2E5DCC', '#1D82FF'],
                  borderRadius: 4,
                },
              ],
            },
            options: {
              animation: false,
              responsive: false,
              devicePixelRatio: pixelRatio,
              plugins: { legend: { display: false } },
              scales: {
                y: { beginAtZero: true, max: 100, ticks: { stepSize: 25, font: { size: 11 } } },
                x: { ticks: { font: { size: 11 } } },
              },
            },
          });
        },
      },
      {
        key: 'donut',
        w: DONUT_SIZE,
        h: DONUT_SIZE,
        render: (canvas, pixelRatio) => {
          canvas.width = DONUT_SIZE;
          canvas.height = DONUT_SIZE;
          return new Chart(canvas, {
            type: 'doughnut',
            data: {
              labels: s.donutLabels,
              datasets: [
                {
                  data: [52, 31, 17],
                  backgroundColor: ['#2E5DCC', '#1D82FF', '#F59E0B'],
                  borderWidth: 2,
                  borderColor: '#FFFFFF',
                },
              ],
            },
            options: {
              animation: false,
              responsive: false,
              devicePixelRatio: pixelRatio,
              plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
              },
            },
          });
        },
      },
    ],
  });
}

const CARD = { p: 16, gap: 10, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, flex, children }: { caption: string; flex?: number; children?: PdfChild }) {
  return (
    <Col {...CARD} flex={flex}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function Placeholder({ w, h, label }: { w: number; h: number; label: string }) {
  return (
    <Col w={w} h={h} bg="surface" radius={6} p={12} justify="center" align="center">
      <Text size={10} color="muted" align="center">{label}</Text>
    </Col>
  );
}

async function buildChartJsGuide(lang: Lang) {
  const s = STR[lang];
  const charts = await captureChartJs(s);

  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Row gap={14} align="stretch">
          <Card caption={s.cap1} flex={3}>
            <Row justify="center">
              {charts ? (
                <Image src={charts.bar!} w={BAR_W} alias="quarterly-bar" />
              ) : (
                <Placeholder w={BAR_W} h={BAR_H} label={s.noDom} />
              )}
            </Row>
          </Card>

          <Card caption={s.cap2} flex={2}>
            <Row justify="center">
              {charts ? (
                <Image src={charts.donut!} w={DONUT_SIZE} alias="channel-donut" />
              ) : (
                <Placeholder w={DONUT_SIZE} h={DONUT_SIZE} label={s.noDomShort} />
              )}
            </Row>
          </Card>
        </Row>

        <Card caption={s.cap3}>
          <Row gap={16} align="center">
            {charts ? (
              <Image src={charts.bar!} w={THUMB_W} alias="quarterly-bar" />
            ) : (
              <Placeholder w={THUMB_W} h={THUMB_H} label={s.noDomShort} />
            )}
            <Col flex={1} gap={6}>
              <Text size={11} color="muted">{s.note}</Text>
            </Col>
          </Row>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-42-chartjs',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildChartJsGuide(lang),
  config: { imageCompression: 'FAST' },
};

export default example;
