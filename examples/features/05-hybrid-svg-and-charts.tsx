/**
 * 기능 예제 05 — 하이브리드 미디어: 벡터 SVG 직변환 · 캔버스 차트 캡처 · 압축 (Phase 1 + Phase 3 범위)
 *
 * 검증 항목
 *  - <Svg mode="vector">(기본 auto): 도넛·라인 SVG를 래스터 없이 PDF 패스로 직변환 — 확대해도 선명, 이미지 객체 0
 *  - <Svg mode="raster">: 같은 SVG를 OffscreenCanvas 래스터(pixelRatio 3)로 — 비교용. mode="auto"는 filter/image 등이 있을 때만 래스터
 *  - captureChartsSequentially: 항목마다 분리 <canvas>를 새로 만들어 그리고·캡처하고·0×0으로 반납한다(한 번에 하나만 살아 있음).
 *    Chart.js류 캔버스 차트를 순차 PNG Uint8Array로 캡처 (Base64 0회, DOM 마운트 없음)
 *  - <Image src={Uint8Array}> + alias 중복 제거, config.imageCompression='FAST'
 */
import { Col, Row, Text, Image, Svg, Document, Page, captureChartsSequentially } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from './types';

// ---------------------------------------------------------------------------
// 사용자에게 보이는 문자열 (언어별). 레이아웃은 공유하므로 길이를 비슷하게 유지한다
// ---------------------------------------------------------------------------
const KO = {
  docTitle: 'behavon-jspdfex 05 — hybrid svg & charts',
  heading: '05 · 벡터 SVG · 캔버스 차트 캡처',
  captureNote: (kb: string) => `imageCompression: FAST · 캡처 PNG ${kb} KB`,
  vectorTitle: 'Svg mode="vector" · 도넛 (stroke-dasharray → 벡터 패스)',
  vectorNote: '이미지 객체 없음. 확대해도 선명하고 텍스트는 PDF 텍스트로 남는다.',
  rasterTitle: 'Svg mode="raster" · 같은 도넛 (OffscreenCanvas, pixelRatio 3)',
  rasterNote: '비교용. mode="auto"(기본)는 filter·image·mask 같은 래스터 전용 요소가 있을 때만 이 경로를 탄다.',
  lineTitle: 'Svg (auto → vector) · 라인 + 그라디언트 배경(첫 stop 색 근사) + 점',
  chartsTitle: 'captureChartsSequentially · 항목마다 분리 캔버스 하나씩 → Uint8Array PNG → Image(alias 중복 제거)',
  aliasNote: '아래 축소본은 alias="bars"가 같아 PDF 안에 다시 저장되지 않는다.',
  noCanvas: '(이 런타임에는 canvas가 없어 캡처를 건너뛰었다)',
  cacheNote: '래스터 SVG는 세션 간 16MB LRU 캐시에 남고, 세션 끝에 캔버스는 0×0으로 반환된다. 벡터 SVG는 캐시가 필요 없다.',
  version: 'behavon-jspdfex v0.1.1',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex 05 — hybrid svg & charts',
  heading: '05 · Vector SVG · Canvas Chart Capture',
  captureNote: (kb: string) => `imageCompression: FAST · captured PNG ${kb} KB`,
  vectorTitle: 'Svg mode="vector" · donut (stroke-dasharray → vector paths)',
  vectorNote: 'No image object. Stays sharp when zoomed and the text remains PDF text.',
  rasterTitle: 'Svg mode="raster" · same donut (OffscreenCanvas, pixelRatio 3)',
  rasterNote: 'For comparison. mode="auto" (default) takes this path only when raster-only elements such as filter, image or mask are present.',
  lineTitle: 'Svg (auto → vector) · line + gradient background (first stop color approximated) + dots',
  chartsTitle: 'captureChartsSequentially · one detached canvas per item → Uint8Array PNG → Image (alias dedup)',
  aliasNote: 'The thumbnail below shares alias="bars", so it is not stored again inside the PDF.',
  noCanvas: '(No canvas in this runtime; capture was skipped)',
  cacheNote: 'Rasterized SVGs stay in a 16MB LRU cache across sessions, and the canvas is returned to 0×0 at session end. Vector SVGs need no cache.',
  version: 'behavon-jspdfex v0.1.1',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

/** 캔버스에 막대 차트를 그린다 (Chart.js 자리) */
function drawBars(canvas: HTMLCanvasElement | OffscreenCanvas, values: number[]) {
  const g = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!g) throw new Error('2d context unavailable');
  const { width, height } = canvas;
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, width, height);
  const max = Math.max(...values);
  const pad = width * 0.02;
  const bw = (width - pad * 2) / values.length;
  values.forEach((v, i) => {
    const h = ((height - pad * 2) * v) / max;
    g.fillStyle = i % 2 ? '#1D82FF' : '#2E5DCC';
    g.fillRect(pad + i * bw + bw * 0.1, height - pad - h, bw * 0.8, h);
    g.fillStyle = '#666666';
    g.font = `${Math.round(height * 0.07)}px sans-serif`;
    g.textAlign = 'center';
    g.fillText(String(v), pad + i * bw + bw / 2, height - pad - h - height * 0.03);
  });
  g.strokeStyle = '#D8D8D8';
  g.beginPath();
  g.moveTo(pad, height - pad);
  g.lineTo(width - pad, height - pad);
  g.stroke();
}

/** 브라우저: captureChartsSequentially(항목마다 새 캔버스, 한 번에 하나). Node: OffscreenCanvas 있으면 직접, 없으면 null */
async function captureCharts(): Promise<Record<string, Uint8Array> | null> {
  const values = [42, 58, 35, 77, 64, 91, 70];
  if (typeof document !== 'undefined') {
    return captureChartsSequentially({
      pixelRatio: 2,
      items: [
        { key: 'bars', w: 560, h: 150, render: (canvas) => drawBars(canvas, values) },
        { key: 'bars-small', w: 260, h: 80, render: (canvas) => drawBars(canvas, values.slice(0, 4)) },
      ],
    });
  }
  if (typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(1120, 300);
  drawBars(canvas, values);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  canvas.width = 0;
  canvas.height = 0;
  const png = new Uint8Array(await blob.arrayBuffer());
  return { bars: png, 'bars-small': png };
}

function donutSvg(parts: Array<{ value: number; color: string }>): string {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 40;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const rings = parts
    .map((p) => {
      const len = (p.value / total) * c;
      const el = `<circle r="${r}" cx="60" cy="60" fill="none" stroke="${p.color}" stroke-width="18" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
      offset += len;
      return el;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${rings}<text x="60" y="66" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#333">${total}</text></svg>`;
}

function lineSvg(points: number[]): string {
  const w = 400;
  const h = 120;
  const max = Math.max(...points);
  const step = w / (points.length - 1);
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(h - (p / max) * (h - 10) - 5).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) => `<circle cx="${(i * step).toFixed(1)}" cy="${(h - (p / max) * (h - 10) - 5).toFixed(1)}" r="3" fill="#E11D48"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FDE2E8"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient></defs><rect width="${w}" height="${h}" rx="8" fill="url(#g)"/><path d="${d}" fill="none" stroke="#E11D48" stroke-width="3" stroke-linejoin="round"/>${dots}</svg>`;
}

async function build(_v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const charts = await captureCharts();
  const donut = donutSvg([
    { value: 48, color: '#2E5DCC' },
    { value: 27, color: '#1D82FF' },
    { value: 15, color: '#F59E0B' },
    { value: 10, color: '#E11D48' },
  ]);
  const line = lineSvg([12, 18, 15, 24, 31, 28, 36, 42, 39, 47]);
  const kb = charts ? (charts.bars!.byteLength / 1024).toFixed(1) : '-';

  return (
    <Document title={s.docTitle}>
      <Page p={40} gap={16}>
        <Row justify="between" align="end">
          <Text size={28} bold>{s.heading}</Text>
          <Text size={12} color="muted" align="right">{s.captureNote(kb)}</Text>
        </Row>

        <Row gap={16}>
          <Col flex={1} gap={6} bg="surface" radius={8} p={16}>
            <Text size={14} semibold>{s.vectorTitle}</Text>
            <Row justify="center"><Svg src={donut} w={200} h={200} mode="vector" /></Row>
            <Text size={10} color="muted">{s.vectorNote}</Text>
          </Col>
          <Col flex={1} gap={6} bg="surface" radius={8} p={16}>
            <Text size={14} semibold>{s.rasterTitle}</Text>
            <Row justify="center"><Svg src={donut} w={200} h={200} mode="raster" pixelRatio={3} /></Row>
            <Text size={10} color="muted">{s.rasterNote}</Text>
          </Col>
        </Row>

        <Col gap={6}>
          <Text size={14} semibold>{s.lineTitle}</Text>
          <Svg src={line} w={1120} h={200} />
        </Col>

        <Col gap={6}>
          <Text size={14} semibold>{s.chartsTitle}</Text>
          {charts ? (
            <Row gap={16} align="start">
              <Image src={charts.bars!} w={736} h={197} alias="bars" />
              <Col gap={6} flex={1}>
                <Image src={charts['bars-small']!} w={368} h={113} alias="bars-small" />
                <Image src={charts.bars!} w={368} h={99} alias="bars" />
                <Text size={10} color="muted">{s.aliasNote}</Text>
              </Col>
            </Row>
          ) : (
            <Col h={120} bg="surface" radius={8} justify="center" align="center">
              <Text size={12} color="muted">{s.noCanvas}</Text>
            </Col>
          )}
        </Col>

        <Row justify="between" align="center" border="1 solid #D8D8D8" radius={6} px={16} py={10}>
          <Text size={11} color="muted">{s.cacheNote}</Text>
          <Text size={11} color="primary" bold>{s.version}</Text>
        </Row>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: '05-hybrid-svg-and-charts',
  title: {
    en: '05 · Vector SVG · Canvas Chart Capture',
    ko: '05 · 벡터 SVG · 캔버스 차트 캡처',
  },
  description: {
    en: 'Svg mode vector/raster/auto direct-conversion comparison, captureChartsSequentially one-canvas-at-a-time capture, alias dedup, FAST compression',
    ko: 'Svg mode vector/raster/auto 직변환 비교, captureChartsSequentially 한 번에 캔버스 하나 캡처, alias 중복 제거, FAST 압축',
  },
  build,
  config: { imageCompression: 'FAST' },
};

export default example;
