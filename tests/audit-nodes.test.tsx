/**
 * Audit — media(Image/Svg) · micro-chart(Sparkline/ProgressBar) · form(TextField/CheckBox/SelectField) · Custom.
 * 기대값은 docs/ko/17~24와 손 계산으로 구했다: 1200 Virtual px → 595.28pt (R=0.496067), A4 높이 841.89pt,
 * jsPDF는 상단 원점 px를 하단 원점 pt로 쓴다 (y_pt = 841.89 − y_px·R). 현재 출력을 복사한 값은 없다.
 */
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Col, Row, Document, Page, Sparkline, ProgressBar, Image, Svg, Custom, TextField, CheckBox, SelectField, renderPdfToBytes, measurePdf } from 'behavon-jspdfex';
import { latin1, RAW, makeProbe } from './helpers';

const R = 595.28 / 1200;
const H = 841.89;
const pt = (px: number) => px * R;
const ypt = (topPx: number) => H - topPx * R;

function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    let c = (crc ^ (buf[n] as number)) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
/** 단색 truecolor PNG w×h */
function png(w: number, h: number): Uint8Array {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 200; raw[o + 1] = 50; raw[o + 2] = 50; }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 2;
  const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', new Uint8Array(deflateSync(raw))), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}
const PNG_2x1 = png(2, 1);
const PNG_1x2 = png(1, 2);
const noop = () => {};

const page = (...children: Parameters<typeof Page>[1][]) => Document({}, Page({ p: 0 }, ...children));
const render = async (tree: ReturnType<typeof Document>) => latin1(await renderPdfToBytes(tree, RAW));
/** 첫 콘텐츠 스트림 = 페이지 본문 */
const body = (text: string) => (text.match(/stream\r?\n([\s\S]*?)\r?\nendstream/) as RegExpMatchArray)[1] as string;
const pairs = (s: string, op: 'm' | 'l') => [...s.matchAll(new RegExp(`(-?[\\d.]+) (-?[\\d.]+) ${op}\\n`, 'g'))].map((m) => [Number(m[1]), Number(m[2])] as [number, number]);
const res = (s: string) => [...s.matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re\n/g)].map((m) => m.slice(1, 5).map(Number) as [number, number, number, number]);
const cms = (s: string) => [...s.matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) cm\n/g)].map((m) => m.slice(1, 7).map(Number));
const close = (a: number | undefined, b: number) => expect(a).toBeCloseTo(b, 2);
const fieldObj = (text: string, name: string) => text.split('endobj').find((o) => o.includes(`/T (${name})`)) ?? '';
const fieldRect = (text: string, name: string): [number, number, number, number] => {
  const m = fieldObj(text, name).match(/\/Rect \[(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)\]/);
  if (!m) throw new Error(`no /Rect for field ${name}`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
};
const ff = (text: string, name: string) => Number((fieldObj(text, name).match(/\/Ff (\d+)/) ?? [])[1] ?? 0);

describe('Sparkline (docs/ko/17-sparkline.md)', () => {
  it('[0,10,5] w300 h100: inset=1.5, plotH=97 → y px 98.5/1.5/50, x px 0/150/300', async () => {
    const s = body(await render(page(Sparkline({ data: [0, 10, 5], w: 300, h: 100, endDot: false }))));
    const m = pairs(s, 'm'); const l = pairs(s, 'l');
    expect(m).toHaveLength(1); expect(l).toHaveLength(2);
    close(m[0]![0], 0); close(m[0]![1], ypt(98.5));
    close(l[0]![0], pt(150)); close(l[0]![1], ypt(1.5));
    close(l[1]![0], pt(300)); close(l[1]![1], ypt(50));
    close(Number((s.match(/(-?[\d.]+) w\n1 j\n1 J/) as RegExpMatchArray)[1]), pt(1.5));
  });
  it('회귀: min만(또는 max만) 주고 데이터가 전부 그 밖이면 축이 뒤집히지 않는다 — 큰 값일수록 위(PDF y가 크다)', async () => {
    for (const extra of [{ max: 40 }, { min: 100 }]) {
      const s = body(await render(page(Sparkline({ data: [50, 60, 70], w: 300, h: 100, endDot: false, ...extra }))));
      expect(s).not.toMatch(/NaN/);
      const ys = [...pairs(s, 'm'), ...pairs(s, 'l')].map(([, y]) => y);
      expect(ys, JSON.stringify(extra)).toHaveLength(3);
      expect(ys[1]!, JSON.stringify(extra)).toBeGreaterThan(ys[0]!);
      expect(ys[2]!, JSON.stringify(extra)).toBeGreaterThan(ys[1]!);
    }
  });
  it('상수 수열 [5,5,5]: 범위를 ±1 넓혀 가운데(y=50px), NaN 없음', async () => {
    const s = body(await render(page(Sparkline({ data: [5, 5, 5], w: 300, h: 100, endDot: false }))));
    expect(s).not.toMatch(/NaN/);
    for (const [, y] of [...pairs(s, 'm'), ...pairs(s, 'l')]) close(y, ypt(50));
    expect(pairs(s, 'l')).toHaveLength(2);
  });
  it('단일 값 [7]: 선 없음, 끝점 원은 x=w/2, y=가운데 (원 시작점 = cx + r, r=1.4·1.5px)', async () => {
    const s = body(await render(page(Sparkline({ data: [7], w: 300, h: 100 }))));
    expect(pairs(s, 'l')).toHaveLength(0);
    const m = pairs(s, 'm');
    expect(m).toHaveLength(1);
    close(m[0]![0], pt(150 + 2.1)); close(m[0]![1], ypt(50));
  });
  it('빈 배열: 아무것도 그리지 않지만 자리는 차지한다', async () => {
    const p = makeProbe();
    const s = body(await render(page(Col({ gap: 0 }, Sparkline({ data: [], w: 300, h: 40 }), p.box('after')))));
    expect(pairs(s, 'm')).toHaveLength(0); expect(pairs(s, 'l')).toHaveLength(0);
    expect(p.rects.get('after')?.y).toBe(40);
  });
  it('NaN은 건너뛴다: [NaN,0,10] → 2점', async () => {
    const s = body(await render(page(Sparkline({ data: [NaN, 0, 10], w: 300, h: 100, endDot: false }))));
    const m = pairs(s, 'm'); const l = pairs(s, 'l');
    expect(l).toHaveLength(1);
    close(m[0]![1], ypt(98.5)); close(l[0]![0], pt(300)); close(l[0]![1], ypt(1.5));
  });
  it('음수 [-10,0,10]: lo=-10 hi=10 → y px 98.5/50/1.5', async () => {
    const s = body(await render(page(Sparkline({ data: [-10, 0, 10], w: 300, h: 100, endDot: false }))));
    const m = pairs(s, 'm'); const l = pairs(s, 'l');
    close(m[0]![1], ypt(98.5)); close(l[0]![1], ypt(50)); close(l[1]![1], ypt(1.5));
  });
  it('min/max 고정: [0,10] min0 max20 → 10은 가운데; max를 넘는 값은 상자 밖(위)', async () => {
    const s1 = body(await render(page(Sparkline({ data: [0, 10], w: 300, h: 100, min: 0, max: 20, endDot: false }))));
    close(pairs(s1, 'l')[0]![1], ypt(50));
    const s2 = body(await render(page(Sparkline({ data: [0, 30], w: 300, h: 100, min: 0, max: 20, endDot: false }))));
    // yOf(30) = 1.5 + (1 − 1.5)·97 = −47px → 상자 위 (pt로는 H보다 큼)
    close(pairs(s2, 'l')[0]![1], ypt(-47));
    expect(pairs(s2, 'l')[0]![1]).toBeGreaterThan(H);
  });
  it('band는 기본 범위에 포함되고 선 뒤에 re로 칠해진다: [5,6] band[0,10] → 띠 y 1.5~98.5px', async () => {
    const s = body(await render(page(Sparkline({ data: [5, 6], w: 300, h: 100, band: [0, 10], endDot: false }))));
    const r = res(s);
    expect(r).toHaveLength(1);
    close(r[0]![0], 0); close(r[0]![1], ypt(1.5)); close(r[0]![2], pt(300)); close(r[0]![3], -pt(97));
    close(pairs(s, 'm')[0]![1], ypt(50));
  });
  it('strokeWidth 2 → 선폭 2px, inset 2 → y px 98/2', async () => {
    const s = body(await render(page(Sparkline({ data: [0, 10], w: 300, h: 100, strokeWidth: 2, endDot: false }))));
    close(Number((s.match(/(-?[\d.]+) w\n1 j\n1 J/) as RegExpMatchArray)[1]), pt(2));
    close(pairs(s, 'm')[0]![1], ypt(98)); close(pairs(s, 'l')[0]![1], ypt(2));
  });
  it('fill: 아래 가장자리(y=h)에서 시작해 선을 따라가고 닫아 채운다', async () => {
    const s = body(await render(page(Sparkline({ data: [0, 10], w: 300, h: 100, fill: '#000000', endDot: false }))));
    const m = pairs(s, 'm');
    expect(m).toHaveLength(2);
    close(m[0]![0], 0); close(m[0]![1], ypt(100));
    expect(s).toMatch(/h\nf\n/);
  });
});

describe('ProgressBar (docs/ko/18-progress-bar.md)', () => {
  const bar = (segments: Array<{ value: number; color: string; label?: string }>, extra: Record<string, unknown> = {}) => ProgressBar({ w: 400, h: 20, radius: 0, total: 100, segments, ...extra });
  it('value 50/100 w400 → 트랙 re 400px, 채움 re 200px', async () => {
    const r = res(body(await render(page(bar([{ value: 50, color: '#FF0000' }])))));
    expect(r).toHaveLength(2);
    close(r[0]![0], 0); close(r[0]![1], H); close(r[0]![2], pt(400)); close(r[0]![3], -pt(20));
    close(r[1]![0], 0); close(r[1]![2], pt(200)); close(r[1]![3], -pt(20));
  });
  it('두 세그먼트 [30,20]/100 → 폭 120px·80px, 두 번째는 x=120px', async () => {
    const r = res(body(await render(page(bar([{ value: 30, color: '#FF0000' }, { value: 20, color: '#00FF00' }])))));
    expect(r).toHaveLength(3);
    close(r[1]![2], pt(120)); close(r[2]![0], pt(120)); close(r[2]![2], pt(80));
  });
  it('value 0과 음수는 건너뛴다 → 트랙만', async () => {
    expect(res(body(await render(page(bar([{ value: 0, color: '#FF0000' }])))))).toHaveLength(1);
    expect(res(body(await render(page(bar([{ value: -5, color: '#FF0000' }])))))).toHaveLength(1);
  });
  it('값이 total을 넘으면 비율대로 그리되 트랙 모양 클립(W n) 안에 갇힌다', async () => {
    const s = body(await render(page(bar([{ value: 150, color: '#FF0000' }]))));
    expect(s).toMatch(/W\nn/);
    close(res(s)[1]![2], pt(600));
    const clip = pairs(s, 'l');
    close(clip[0]![0], pt(400)); close(clip[1]![1], ypt(20));
  });
  it('total 생략 → 합이 100%: [1,1] → 각 200px', async () => {
    const r = res(body(await render(page(ProgressBar({ w: 400, h: 20, radius: 0, segments: [{ value: 1, color: '#000000' }, { value: 1, color: '#FF0000' }] })))));
    close(r[1]![2], pt(200)); close(r[2]![0], pt(200)); close(r[2]![2], pt(200));
  });
  it('total ≤ 0 → 트랙만', async () => {
    expect(res(body(await render(page(bar([{ value: 5, color: '#FF0000' }], { total: 0 })))))).toHaveLength(1);
  });
  it('h 기본 12px', async () => {
    const p = makeProbe();
    await render(page(Col({ gap: 0 }, ProgressBar({ segments: [{ value: 1, color: '#000000' }] }), p.box('after'))));
    expect(p.rects.get('after')?.y).toBe(12);
  });
  it('radius 기본 h/2 → 트랙·클립은 베지어(c×8), 세그먼트는 re', async () => {
    const s = body(await render(page(ProgressBar({ w: 400, h: 20, total: 100, segments: [{ value: 50, color: '#FF0000' }] }))));
    expect((s.match(/ c\n/g) ?? []).length).toBe(8);
    const r = res(s);
    expect(r).toHaveLength(1);
    close(r[0]![2], pt(200));
  });
  it('showLabels: 들어가는 라벨만 찍고 좁은 조각(4px)은 건너뛴다', async () => {
    const t = await render(page(bar([{ value: 50, color: '#FF0000', label: 'done' }, { value: 1, color: '#00FF00', label: 'tiny' }], { showLabels: true })));
    expect(t).toContain('(done) Tj');
    expect(t).not.toContain('(tiny) Tj');
  });
  it("hidden='placeholder': 자리는 차지하고 re는 없다", async () => {
    const p = makeProbe();
    const s = body(await render(page(Col({ gap: 0 }, ProgressBar({ h: 20, hidden: 'placeholder', segments: [{ value: 1, color: '#000000' }] }), p.box('after')))));
    expect(res(s)).toHaveLength(0);
    expect(p.rects.get('after')?.y).toBe(20);
  });
});

describe('Image (docs/ko/19-image.md)', () => {
  it('2×1 PNG, w=200 → h=100: cm [99.21 0 0 49.61 0 792.28], /Width 2 /Height 1', async () => {
    const t = await render(page(Image({ src: PNG_2x1, w: 200 })));
    const [c] = cms(body(t));
    close(c![0], pt(200)); close(c![3], pt(100)); close(c![4], 0); close(c![5], ypt(100));
    expect(t).toContain('/Width 2'); expect(t).toContain('/Height 1');
  });
  it('1×2 PNG, w=100 → h=200', async () => {
    const [c] = cms(body(await render(page(Row({ align: 'start' }, Image({ src: PNG_1x2, w: 100 }))))));
    close(c![0], pt(100)); close(c![3], pt(200));
  });
  it('h만 주면(Row 안) w=h×비율: 2×1, h=100 → w=200', async () => {
    const [c] = cms(body(await render(page(Row({}, Image({ src: PNG_2x1, h: 100 }))))));
    close(c![0], pt(200)); close(c![3], pt(100));
  });
  it('회귀: h만 준 Image가 Page/Col(기본 align stretch) 직속이면 폭이 1200px로 늘어나 비율이 깨진다', async () => {
    const [c] = cms(body(await render(page(Image({ src: PNG_2x1, h: 100 })))));
    close(c![0], pt(200)); // 문서: "h만 주면 너비가 따릅니다" → 200px. 실제: line.w=1200px (box.ts:317)
    close(c![3], pt(100));
  });
  it('회귀: w만 준 Image가 Row(기본 align stretch) 안에서 더 큰 형제와 있으면 높이가 행 높이로 늘어난다', async () => {
    const [c] = cms(body(await render(page(Row({}, Image({ src: PNG_2x1, w: 100 }), Custom({ h: 200, paint: noop }))))));
    close(c![0], pt(100));
    close(c![3], pt(50)); // 문서: "w만 주면 높이가 그림 비율을 따르고" → 50px. 실제: line.h=200px (box.ts:312)
  });
  it('w·h 둘 다 주면 그 상자에 맞춰 늘어난다 (2×1 → 100×100)', async () => {
    const [c] = cms(body(await render(page(Image({ src: PNG_2x1, w: 100, h: 100 })))));
    close(c![0], pt(100)); close(c![3], pt(100));
  });
  it('w·h 없으면 부모 폭(Col 300) + 비율 → 300×150', async () => {
    const [c] = cms(body(await render(page(Col({ w: 300 }, Image({ src: PNG_2x1 }))))));
    close(c![0], pt(300)); close(c![3], pt(150));
  });
  it('data URL과 순수 base64 문자열도 바이트와 같은 결과', async () => {
    const b64 = Buffer.from(PNG_2x1).toString('base64');
    for (const src of [`data:image/png;base64,${b64}`, b64]) {
      const t = await render(page(Image({ src, w: 200 })));
      const [c] = cms(body(t));
      close(c![0], pt(200)); close(c![3], pt(100));
      expect(t).toContain('/Width 2');
    }
  });
  it('같은 alias는 PDF에 한 번만 저장된다', async () => {
    const t = await render(page(Col({}, Image({ src: PNG_2x1, w: 200, alias: 'logo' }), Image({ src: PNG_2x1, w: 100, alias: 'logo' }))));
    expect((t.match(/\/Subtype \/Image/g) ?? []).length).toBe(1);
    expect((body(t).match(/ Do\n/g) ?? []).length).toBe(2);
  });
  it("hidden='placeholder': 100px 자리를 지키고 이미지는 넣지 않는다", async () => {
    const p = makeProbe();
    const t = await render(page(Col({ gap: 0 }, Image({ src: PNG_2x1, w: 200, hidden: 'placeholder' }), p.box('after'))));
    expect(t).not.toContain('/Subtype /Image');
    expect(p.rects.get('after')?.y).toBe(100);
  });
});

describe('Svg (docs/ko/20-svg.md)', () => {
  const rectSvg = (vb: string, x = 0, y = 0, w = 100, h = 50) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FF0000"/></svg>`;
  it('viewBox 0 0 100 50 in 200×200: 축별로 따로 늘어난다(sx=2, sy=4) — 문서 6항', async () => {
    const s = body(await render(page(Svg({ src: rectSvg('0 0 100 50'), w: 200, h: 200, mode: 'vector' }))));
    const l = pairs(s, 'l');
    // 첫 4개 l은 클립 패스, 다음 3개는 rect 채움 패스 (m 뒤 l l l h)
    const fill = l.slice(3, 6);
    close(fill[0]![0], pt(200)); close(fill[0]![1], H);
    close(fill[1]![0], pt(200)); close(fill[1]![1], ypt(200));
    close(fill[2]![0], 0); close(fill[2]![1], ypt(200));
  });
  it('viewBox 원점 오프셋(10 20 100 50): rect(10,20,100,50)이 상자 전체(200×100)에 맞는다', async () => {
    const s = body(await render(page(Svg({ src: rectSvg('10 20 100 50', 10, 20), w: 200, h: 100, mode: 'vector' }))));
    const m = pairs(s, 'm'); const l = pairs(s, 'l');
    close(m[1]![0], 0); close(m[1]![1], H);
    close(l[4]![0], pt(200)); close(l[4]![1], ypt(100));
  });
  it('svg 영역으로 클립(W n)하고 클립 사각형 = 상자', async () => {
    const s = body(await render(page(Svg({ src: rectSvg('0 0 100 50'), w: 200, h: 100, mode: 'vector' }))));
    expect(s).toMatch(/h\nW\nn/);
    const l = pairs(s, 'l');
    close(l[0]![0], pt(200)); close(l[0]![1], H); close(l[1]![1], ypt(100)); close(l[2]![0], 0);
  });
  it('w가 남은 폭보다 크면 w만 줄고 h는 유지 (Col 400 안 w2000 h100 → 400×100)', async () => {
    const p = makeProbe();
    const s = body(await render(page(Col({ w: 400, gap: 0 }, Svg({ src: rectSvg('0 0 100 50'), w: 2000, h: 100, mode: 'vector' }), p.box('after')))));
    const l = pairs(s, 'l');
    close(l[0]![0], pt(400)); close(l[1]![1], ypt(100));
    expect(p.rects.get('after')?.y).toBe(100);
  });
  it('w 또는 h가 빠지면 오류', async () => {
    await expect(renderPdfToBytes(page(Svg({ src: rectSvg('0 0 100 50'), w: 100 } as never)), RAW)).rejects.toThrow(/requires both w and h/);
  });
  it("래스터가 필요한 SVG라도 hidden='placeholder'면 Pre-Pass·Paint를 건너뛰고 자리만 지킨다", async () => {
    const p = makeProbe();
    const raster = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><filter id="f"><feGaussianBlur stdDeviation="1"/></filter><rect width="10" height="10"/></svg>';
    const t = await render(page(Col({ gap: 0 }, Svg({ src: raster, w: 100, h: 60, hidden: 'placeholder' }), p.box('after'))));
    expect(t).not.toContain('/Subtype /Image');
    expect(p.rects.get('after')?.y).toBe(60);
  });
});

describe('AcroForm fields (docs/ko/22~24)', () => {
  it('TextField (100,50) 300×40 → /Rect [49.61 797.24 198.43 817.09] (하단 원점 pt)', async () => {
    const p = makeProbe();
    const t = await render(page(Col({ gap: 0 }, p.box('sp', { h: 50 }), Row({ gap: 0 }, p.box('sp2', { w: 100 }), TextField({ name: 'fullName', h: 40, w: 300 })))));
    const [x1, y1, x2, y2] = fieldRect(t, 'fullName');
    close(x1, pt(100)); close(y1, H - pt(90)); close(x2, pt(400)); close(y2, H - pt(50));
    expect(fieldObj(t, 'fullName')).toContain('/FT /Tx');
  });
  it('TextField: /V, /MaxLen, /Q 2(right), Ff 비트(readOnly 1 · required 2 · multiline 4096), fontSize 20px → 9.92 Tf', async () => {
    const t = await render(page(TextField({ name: 'f', h: 40, w: 300, value: 'hello', maxLength: 5, align: 'right', readOnly: true, required: true, multiline: true, fontSize: 20 })));
    const o = fieldObj(t, 'f');
    expect(o).toContain('/V (hello)');
    expect(o).toMatch(/\/MaxLen 5\b/);
    expect(o).toMatch(/\/Q 2\b/);
    const bits = ff(t, 'f');
    expect(bits & 1).toBe(1); expect(bits & 2).toBe(2); expect(bits & 4096).toBe(4096);
    expect(t).toMatch(/\/F\d+ 9\.92\d* Tf/);
  });
  it('TextField align center → /Q 1; 기본(left) → /Q 없음; 기본 fontSize = body 14px → 6.94 Tf', async () => {
    const t = await render(page(Col({}, TextField({ name: 'c', h: 40, w: 300, value: 'x', align: 'center' }), TextField({ name: 'l', h: 40, w: 300, value: 'x' }))));
    expect(fieldObj(t, 'c')).toMatch(/\/Q 1\b/);
    expect(fieldObj(t, 'l')).not.toMatch(/\/Q \d/);
    expect(t).toMatch(/\/F\d+ 6\.94\d* Tf/);
  });
  it('CheckBox 18px (Row 안) → /Rect [0 832.96 8.93 841.89], checked → /AS /On, 아니면 /AS /Off', async () => {
    const t = await render(page(Row({ align: 'start' }, CheckBox({ name: 'on', checked: true }), CheckBox({ name: 'off' }))));
    const [x1, y1, x2, y2] = fieldRect(t, 'on');
    close(x1, 0); close(y1, ypt(18)); close(x2, pt(18)); close(y2, H);
    expect(fieldObj(t, 'on')).toContain('/FT /Btn');
    expect(fieldObj(t, 'on')).toContain('/AS /On');
    expect(fieldObj(t, 'off')).toContain('/AS /Off');
    // 회귀: 값(/V)도 상태를 따른다. jsPDF 기본값 /V /On이 꺼진 상자에 남으면 양식 데이터가 "체크됨"으로 나온다
    expect(fieldObj(t, 'on')).toContain('/V /On');
    expect(fieldObj(t, 'off')).toContain('/V /Off');
    expect(fieldObj(t, 'off')).not.toContain('/V /On');
  });
  it('CheckBox w=28 h 생략 → 28×28; radius는 테두리 패스에만', async () => {
    const [x1, y1, x2, y2] = fieldRect(await render(page(Row({ align: 'start' }, CheckBox({ name: 'big', w: 28 })))), 'big');
    close(x2 - x1, pt(28)); close(y2 - y1, pt(28));
  });
  it('회귀: CheckBox가 Col/Page(기본 align stretch) 직속이면 필드 폭이 1200px(595.28pt)로 늘어난다', async () => {
    const [x1, , x2] = fieldRect(await render(page(Col({}, CheckBox({ name: 'c' })))), 'c');
    close(x2 - x1, pt(18)); // 문서: 한 변 기본 18px. 실제: 1200px (box.ts:317, form.ts:113-117)
  });
  it('회귀: CheckBox가 Row(기본 align stretch) 안에서 더 큰 형제와 있으면 높이가 행 높이로 늘어나 정사각형이 아니다', async () => {
    const [, y1, , y2] = fieldRect(await render(page(Row({}, CheckBox({ name: 'c' }), Custom({ h: 40, paint: noop })))), 'c');
    close(y2 - y1, pt(18)); // 문서: h 기본 = w. 실제: 40px (box.ts:312)
  });
  it('SelectField: /FT /Ch, /Opt [(X) (Y)], /V (Y), editable → Ff 비트 19(262144)', async () => {
    const t = await render(page(Col({}, SelectField({ name: 's', h: 40, w: 300, options: ['X', 'Y'], value: 'Y', editable: true }), SelectField({ name: 'r', h: 40, w: 300, options: ['A'] }))));
    const o = fieldObj(t, 's');
    expect(o).toContain('/FT /Ch');
    expect(o).toMatch(/\/Opt \[\(X\) \(Y\)\]/);
    expect(o).toContain('/V (Y)');
    expect(ff(t, 's') & 262144).toBe(262144);
    expect(ff(t, 'r') & 262144).toBe(0);
    expect(fieldObj(t, 'r')).not.toContain('/V (');
  });
  it('SelectField /Rect: (0,0) 300×40 → [0 822.05 148.82 841.89]', async () => {
    const [x1, y1, x2, y2] = fieldRect(await render(page(SelectField({ name: 's', h: 40, w: 300, options: ['A'] }))), 's');
    close(x1, 0); close(y1, ypt(40)); close(x2, pt(300)); close(y2, H);
  });
  it("hidden: true → 필드 없음·자리 없음, 'placeholder' → 필드 없음·자리 유지", async () => {
    const p = makeProbe();
    const t1 = await render(page(Col({ gap: 0 }, TextField({ name: 'gone', h: 40, hidden: true }), p.box('a'))));
    expect(t1).not.toContain('/T (gone)');
    expect(p.rects.get('a')?.y).toBe(0);
    const t2 = await render(page(Col({ gap: 0 }, TextField({ name: 'ph', h: 40, hidden: 'placeholder' }), p.box('b'))));
    expect(t2).not.toContain('/T (ph)');
    expect(t2).not.toContain('/AcroForm');
    expect(p.rects.get('b')?.y).toBe(40);
  });
  it('2페이지의 필드는 2페이지 /Annots에 들어간다', async () => {
    const t = await render(Document({}, Page({ p: 0 }, TextField({ name: 'p1', h: 40, w: 300 })), Page({ p: 0 }, TextField({ name: 'p2', h: 40, w: 300 }))));
    const annots = [...t.matchAll(/\/Type \/Page\b(?:(?!endobj)[\s\S])*?\/Annots \[([^\]]*)\]/g)].map((m) => m[1] as string);
    expect(annots).toHaveLength(2);
    const id = (t.match(/(\d+) 0 obj\s*<<(?:(?!endobj)[\s\S])*?\/T \(p2\)/) as RegExpMatchArray)[1];
    expect(annots[1]).toContain(`${id} 0 R`);
    expect(annots[0]).not.toContain(`${id} 0 R`);
  });
  it('measurePdf는 필드를 추가하지 않고 페이지 수만 센다', async () => {
    const r = await measurePdf(page(TextField({ name: 'x', h: 40 })));
    expect(r.pageCount).toBe(1);
  });
});

describe('Custom (docs/ko/21-custom.md)', () => {
  it('w 생략 → 가용 폭 1200, h는 준 값, rect는 Virtual px', async () => {
    const p = makeProbe();
    await render(page(p.box('a', { h: 30 })));
    expect(p.rects.get('a')).toEqual({ x: 0, y: 0, w: 1200, h: 30 });
  });
  it('Row 안에서 w·flex: [w200][flex1][flex3] gap10 → 245/735', async () => {
    const p = makeProbe();
    await render(page(Row({ gap: 10 }, p.box('a', { w: 200 }), p.box('b', { flex: 1 }), p.box('c', { flex: 3 }))));
    expect(p.rects.get('b')).toEqual({ x: 210, y: 0, w: 245, h: 20 });
    expect(p.rects.get('c')).toEqual({ x: 465, y: 0, w: 735, h: 20 });
  });
  it('paint는 렌더 때 페이지당 1회, measurePdf에서는 0회', async () => {
    let n = 0;
    const node = () => Custom({ h: 10, paint: () => { n++; } });
    await renderPdfToBytes(page(node()), RAW);
    expect(n).toBe(1);
    n = 0;
    await measurePdf(page(node()));
    expect(n).toBe(0);
  });
  it("hidden: true → 제거, 'placeholder' → 자리 유지·paint 미호출", async () => {
    let n = 0;
    const p = makeProbe();
    await render(page(Col({ gap: 0 }, Custom({ h: 30, hidden: true, paint: () => { n++; } }), p.box('a'))));
    expect(n).toBe(0); expect(p.rects.get('a')?.y).toBe(0);
    await render(page(Col({ gap: 0 }, Custom({ h: 30, hidden: 'placeholder', paint: () => { n++; } }), p.box('b'))));
    expect(n).toBe(0); expect(p.rects.get('b')?.y).toBe(30);
  });
});
