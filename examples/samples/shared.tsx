/**
 * samples 예제 공용 헬퍼 — 외부 이미지·원문 없이 코드로 만드는 재료들
 *
 *  - makePng(): 픽셀 함수 → PNG 바이트. CompressionStream('deflate')만 쓰므로 Node ≥ 18 · 브라우저 · Worker 어디서나 canvas 없이 동작한다.
 *  - 벡터 로고 · QR 모양 패턴 · 막대/선 차트: <Svg mode="vector"> 마크업 문자열 (그라디언트는 쓰지 않는다 — 벡터 직변환이 첫 stop 색으로 근사하므로)
 *  - prose(): 시드 고정 한국어 문단 생성기 (장문 샘플의 분량 재현용)
 */
import { Col, Row, Text, type PdfNode } from 'behavon-jspdfex';

// ---------------------------------------------------------------------------
// 난수 · 문단
// ---------------------------------------------------------------------------

/** mulberry32 — 시드가 같으면 어디서 렌더해도 같은 결과 */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POOLS = {
  ko: {
    subjects: ['이 연구는', '조사 결과는', '본 절은', '위원회는', '각 기관은', '최근 10년간의 자료는', '분석 모형은', '참여 지자체는', '본 보고서는', '전문가 패널은'],
    verbs: [
      '측정 지점별 편차를 계절 요인과 분리해 제시한다',
      '정책 수단의 효과를 사전·사후 비교로 평가한다',
      '세 가지 시나리오의 비용과 편익을 같은 기준으로 환산한다',
      '데이터 수집 주기와 공개 범위를 명시한다',
      '국제 비교에서 드러난 제도 차이를 항목별로 정리한다',
      '지표 산정 방식의 한계를 각주에 밝힌다',
      '표본 설계와 가중치 적용 절차를 부록에 수록한다',
      '현장 점검 결과와 서면 조사 결과를 교차 검증한다',
      '권고안 이행 여부를 분기마다 점검하도록 제안한다',
      '추가 검토가 필요한 쟁점을 별도 장으로 분리한다',
    ],
    tails: ['', ' 다만 자료의 공백 구간은 추정치로 보완하였다.', ' 세부 수치는 부록 표를 참고한다.', ' 이 과정에서 외부 자문단의 검토를 거쳤다.', ' 결과 해석에는 지역별 맥락을 함께 고려해야 한다.'],
    join: (a: string, b: string) => `${a} ${b}.`,
  },
  en: {
    subjects: ['This study', 'The survey', 'This section', 'The committee', 'Each agency', 'The ten-year series', 'The analytical model', 'The participating municipalities', 'This report', 'The expert panel'],
    verbs: [
      'presents the deviation at each measurement site separately from seasonal factors',
      'evaluates the effect of each policy instrument with a before-and-after comparison',
      'converts the costs and benefits of the three scenarios to a common baseline',
      'specifies the data collection cycle and the scope of publication',
      'itemises the institutional differences that the international comparison revealed',
      'notes the limits of the indicator methodology in the footnotes',
      'documents the sample design and weighting procedure in the annex',
      'cross-checks the field inspection results against the written survey',
      'proposes that the implementation of the recommendations be reviewed every quarter',
      'separates the issues that need further review into a dedicated chapter',
    ],
    tails: ['', ' Gaps in the series were filled with estimates.', ' Detailed figures are given in the annex tables.', ' An external advisory group reviewed this step.', ' Regional context must be taken into account when reading the results.'],
    join: (a: string, b: string) => `${a} ${b}.`,
  },
} as const;

/** 시드 고정 문단 (sentences개 문장). 같은 시드면 두 언어의 문장 구조가 대응한다 */
export function prose(seed: number, sentences = 5, lang: 'en' | 'ko' = 'en'): string {
  const r = rng(seed);
  const pool = POOLS[lang];
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)] as T;
  const out: string[] = [];
  for (let i = 0; i < sentences; i++) out.push(`${pool.join(pick(pool.subjects), pick(pool.verbs))}${pick(pool.tails)}`);
  return out.join(' ');
}

// ---------------------------------------------------------------------------
// PNG 인코더 (truecolor 8bit, 필터 0, deflate는 CompressionStream)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = (CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8)) >>> 0;
  return (c ^ 0xffffffff) >>> 0;
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  dv.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
}

export type Rgb = [number, number, number];

/** (x, y) → [r, g, b] 픽셀 함수로 w×h PNG를 만든다 */
export async function makePng(w: number, h: number, shade: (x: number, y: number) => Rgb): Promise<Uint8Array> {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = shade(x, y);
      const o = row + 1 + x * 3;
      raw[o] = clamp255(r);
      raw[o + 1] = clamp255(g);
      raw[o + 2] = clamp255(b);
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor
  const idat = await deflate(raw);
  const sig = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    png.set(p, off);
    off += p.length;
  }
  return png;
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** 부드러운 2D 값 잡음 (0~1) — 표지 아트워크·사진 대용 질감 */
export function valueNoise(seed: number, cell: number): (x: number, y: number) => number {
  const r = rng(seed);
  const lattice = new Map<string, number>();
  const at = (i: number, j: number) => {
    const k = `${i},${j}`;
    let v = lattice.get(k);
    if (v === undefined) {
      v = r();
      lattice.set(k, v);
    }
    return v;
  };
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / cell;
    const gy = y / cell;
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const fx = fade(gx - i);
    const fy = fade(gy - j);
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
    const bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
    return top + (bot - top) * fy;
  };
}

// ---------------------------------------------------------------------------
// 벡터 SVG 재료
// ---------------------------------------------------------------------------

/** 원형 워드마크 로고 (예: 'HD') */
export function logoSvg(initials: string, bg: string, fg = '#FFFFFF', size = 96): string {
  const r = size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <circle cx="${r}" cy="${r}" r="${r}" fill="${bg}"/>
  <circle cx="${r}" cy="${r}" r="${r * 0.72}" fill="none" stroke="${fg}" stroke-width="${size * 0.04}"/>
  <text x="${r}" y="${r + size * 0.14}" font-size="${size * 0.38}" font-weight="700" text-anchor="middle" fill="${fg}">${initials}</text>
</svg>`;
}

/** 방패형 엠블럼 (기관 인장 대용) */
export function emblemSvg(color: string, size = 120): string {
  const s = size;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">
  <path d="M${s * 0.5} ${s * 0.04} L${s * 0.92} ${s * 0.2} V${s * 0.52} C${s * 0.92} ${s * 0.76} ${s * 0.72} ${s * 0.92} ${s * 0.5} ${s * 0.97} C${s * 0.28} ${s * 0.92} ${s * 0.08} ${s * 0.76} ${s * 0.08} ${s * 0.52} V${s * 0.2} Z" fill="${color}"/>
  <path d="M${s * 0.5} ${s * 0.14} L${s * 0.82} ${s * 0.26} V${s * 0.52} C${s * 0.82} ${s * 0.7} ${s * 0.67} ${s * 0.82} ${s * 0.5} ${s * 0.87} C${s * 0.33} ${s * 0.82} ${s * 0.18} ${s * 0.7} ${s * 0.18} ${s * 0.52} V${s * 0.26} Z" fill="none" stroke="#FFFFFF" stroke-width="${s * 0.025}"/>
  <circle cx="${s * 0.5}" cy="${s * 0.5}" r="${s * 0.13}" fill="#FFFFFF"/>
  <rect x="${s * 0.47}" y="${s * 0.3}" width="${s * 0.06}" height="${s * 0.4}" fill="${color}"/>
  <rect x="${s * 0.3}" y="${s * 0.47}" width="${s * 0.4}" height="${s * 0.06}" fill="${color}"/>
</svg>`;
}

/** QR 코드처럼 보이는 결정적 패턴 (실제 코드는 아님) */
export function qrLikeSvg(seed: number, size = 120, cells = 21): string {
  const r = rng(seed);
  const c = size / cells;
  const parts: string[] = [];
  const finder = (ox: number, oy: number) => {
    parts.push(`<rect x="${ox * c}" y="${oy * c}" width="${7 * c}" height="${7 * c}" fill="#000"/>`);
    parts.push(`<rect x="${(ox + 1) * c}" y="${(oy + 1) * c}" width="${5 * c}" height="${5 * c}" fill="#FFF"/>`);
    parts.push(`<rect x="${(ox + 2) * c}" y="${(oy + 2) * c}" width="${3 * c}" height="${3 * c}" fill="#000"/>`);
  };
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const inFinder = (x < 8 && y < 8) || (x >= cells - 8 && y < 8) || (x < 8 && y >= cells - 8);
      if (!inFinder && r() < 0.45) parts.push(`<rect x="${x * c}" y="${y * c}" width="${c}" height="${c}" fill="#000"/>`);
    }
  }
  finder(0, 0);
  finder(cells - 7, 0);
  finder(0, cells - 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="#FFF"/>${parts.join('')}</svg>`;
}

/** 세로 막대 차트 (값·라벨·색) */
export function barChartSvg(values: number[], labels: string[], w: number, h: number, color = '#2563EB', max?: number): string {
  const top = Math.max(...values, max ?? 0) || 1;
  const padL = 36;
  const padB = 22;
  const plotW = w - padL - 8;
  const plotH = h - padB - 10;
  const slot = plotW / values.length;
  const barW = slot * 0.6;
  const bars = values
    .map((v, i) => {
      const bh = (v / top) * plotH;
      const x = padL + i * slot + (slot - barW) / 2;
      const y = 10 + plotH - bh;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${color}"/><text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" font-size="10" text-anchor="middle" fill="#6B7280">${labels[i] ?? ''}</text>`;
    })
    .join('');
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = 10 + plotH - f * plotH;
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 8}" y2="${y.toFixed(1)}" stroke="#E5E7EB" stroke-width="1"/><text x="${padL - 6}" y="${(y + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#9CA3AF">${Math.round(top * f)}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${grid}${bars}</svg>`;
}

/** 다중 선 차트 */
export function lineChartSvg(series: Array<{ values: number[]; color: string }>, w: number, h: number, labels: string[] = []): string {
  const all = series.flatMap((s) => s.values);
  const top = Math.max(...all) || 1;
  const bottom = Math.min(0, ...all);
  const padL = 36;
  const padB = 22;
  const plotW = w - padL - 8;
  const plotH = h - padB - 10;
  const n = Math.max(...series.map((s) => s.values.length));
  const px = (i: number) => padL + (i / Math.max(1, n - 1)) * plotW;
  const py = (v: number) => 10 + plotH - ((v - bottom) / (top - bottom)) * plotH;
  const grid = [0, 0.5, 1]
    .map((f) => {
      const y = 10 + plotH - f * plotH;
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 8}" y2="${y.toFixed(1)}" stroke="#E5E7EB"/><text x="${padL - 6}" y="${(y + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#9CA3AF">${Math.round(bottom + (top - bottom) * f)}</text>`;
    })
    .join('');
  const lines = series
    .map((s) => `<polyline fill="none" stroke="${s.color}" stroke-width="2" points="${s.values.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ')}"/>`)
    .join('');
  const xs = labels.map((l, i) => `<text x="${px(i).toFixed(1)}" y="${h - 6}" font-size="9" text-anchor="middle" fill="#6B7280">${l}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${grid}${lines}${xs}</svg>`;
}

/** 가로 누적 막대 1개 (비율 시각화) */
export function stackedBarSvg(parts: Array<{ value: number; color: string }>, w: number, h: number): string {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let x = 0;
  const rects = parts
    .map((p) => {
      const pw = (p.value / total) * w;
      const r = `<rect x="${x.toFixed(1)}" y="0" width="${pw.toFixed(1)}" height="${h}" fill="${p.color}"/>`;
      x += pw;
      return r;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${rects}</svg>`;
}

// ---------------------------------------------------------------------------
// 작은 조판 컴포넌트
// ---------------------------------------------------------------------------

export function Bullets({ items, size = 12, color = 'text', gap = 4, bullet = '•', indent = 14 }: { items: PdfNode[] | string[]; size?: number; color?: string; gap?: number; bullet?: string; indent?: number }) {
  return (
    <Col gap={gap}>
      {items.map((it, i) => (
        <Row gap={6} key={i} align="start">
          <Text w={indent} size={size} color={color}>{bullet}</Text>
          {typeof it === 'string' ? <Text flex={1} size={size} color={color}>{it}</Text> : <Col flex={1}>{it}</Col>}
        </Row>
      ))}
    </Col>
  );
}

export function Numbered({ items, size = 12, start = 1, gap = 6, width = 22 }: { items: Array<PdfNode | string>; size?: number; start?: number; gap?: number; width?: number }) {
  return (
    <Col gap={gap}>
      {items.map((it, i) => (
        <Row gap={6} key={i} align="start">
          <Text w={width} size={size}>{`${start + i}.`}</Text>
          {typeof it === 'string' ? <Text flex={1} size={size}>{it}</Text> : <Col flex={1}>{it}</Col>}
        </Row>
      ))}
    </Col>
  );
}

/** 밑줄 그은 소제목 (성명서·규정 문서의 흔한 양식) */
export function UnderlinedHeading({ children, size = 13 }: { children: string; size?: number }) {
  return <Text size={size} underline breakPolicy="avoidBreakAfter">{children}</Text>;
}

/** 라벨: 값 메타 줄 */
export function MetaLine({ label, value, labelW = 150, size = 12 }: { label: string; value: string; labelW?: number; size?: number }) {
  return (
    <Row gap={8} align="start">
      <Text w={labelW} size={size} color="muted">{label}</Text>
      <Text flex={1} size={size}>{value}</Text>
    </Row>
  );
}

// ---------------------------------------------------------------------------
// 용지 치수 (가상 px)
// ---------------------------------------------------------------------------

import type { PaperVariant } from '../features/types';

const PAPER_PT: Record<PaperVariant['format'], [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };

/** 96dpi CSS px 기준 용지 폭 — samples는 config.designWidth에 이 값을 줘서 size={12}가 9pt(≈ 웹 문서 본문)로 찍히게 한다 */
export const CSS_PX = { a4: 794, letter: 816, tabloid: 1056 } as const;

/** 현재 variant의 페이지 높이(가상 px, designWidth=1200 기준). 고정 Page에서 푸터를 바닥에 붙일 때 쓴다 */
export function designHeight(v: PaperVariant, designWidth = 1200, format: PaperVariant['format'] = v.format): number {
  const [w, h] = PAPER_PT[format];
  const ratio = v.orientation === 'landscape' ? w / h : h / w;
  return designWidth * ratio;
}

/** 임의 용지(pt 단위 치수)를 현재 variant의 단위로 환산한 [w, h] — Page paper={...}에 넘긴다 */
export function paperTuple(v: PaperVariant, wPt: number, hPt: number): [number, number] {
  const k = v.unit === 'pt' ? 1 : v.unit === 'mm' ? 25.4 / 72 : 96 / 72;
  return [wPt * k, hPt * k];
}
