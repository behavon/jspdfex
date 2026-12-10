/**
 * Audit: src/adapters/svg-vector.ts / svg-browser.ts / svg-adapter.ts / capture.ts
 * 기대값은 SVG 1.1/2 스펙·docs/en/20-svg.md·손계산으로 독립 도출 (현재 출력 복사 아님).
 * 좌표계: A4 pt (595.28 × 841.89), designWidth 1200 → K = 595.28/1200 px→pt, y는 아래 원점으로 플립.
 */
import { describe, it, expect, vi } from 'vitest';
import { Document, Page, Svg, renderPdfToBytes, sizeSvgMarkup, ByteLruCache, svgCacheKey, parsePathData, parseTransform, apply } from 'behavon-jspdfex';
import { captureChartsSequentially } from '../src/adapters/capture.js';
import { latin1, RAW } from './helpers';
import { inBrowser } from './isolated';

const K = 595.28 / 1200;
const H = 841.89;
const KAPPA = 0.5522847498;
/** Virtual px → PDF pt (x) */
const X = (px: number) => px * K;
/** Virtual px → PDF pt (y, 아래 원점) */
const Y = (px: number) => H - px * K;
const near = (v: number) => expect.closeTo(v, 4);

interface Op {
  op: string;
  nums: number[];
  raw: string;
}

async function render(svg: string, w = 100, h = 100, cfg = RAW): Promise<string> {
  return latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={w} h={h} mode="vector" /></Page></Document>, cfg));
}

function stream(pdf: string): string {
  const m = /stream\r?\n([\s\S]*?)endstream/.exec(pdf);
  if (!m) throw new Error('no content stream');
  return m[1] as string;
}

function parseOps(content: string): Op[] {
  const out: Op[] = [];
  for (const line of content.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const dash = /^\[([^\]]*)\]\s+(\S+)\s+d$/.exec(t);
    if (dash) {
      out.push({ op: 'd', nums: [...(dash[1] as string).split(/\s+/).filter(Boolean).map(Number), Number(dash[2])], raw: t });
      continue;
    }
    const tokens = t.split(/\s+/);
    const op = tokens[tokens.length - 1] as string;
    // 숫자 피연산자만 모은다 (/F1 같은 이름 피연산자는 건너뜀)
    const nums = tokens.slice(0, -1).filter((s) => /^-?\d*\.?\d+(?:e[-+]?\d+)?$|^-?\d+\.$/.test(s)).map(Number);
    out.push({ op, nums, raw: t });
  }
  return out;
}

/** 루트 <svg> 클립(W n) 다음의 도형 연산자들 */
async function shapeOps(svg: string, w = 100, h = 100): Promise<Op[]> {
  const ops = parseOps(stream(await render(svg, w, h)));
  const n = ops.findIndex((o) => o.op === 'n');
  return ops.slice(n + 1);
}

const wrap = (body: string, vb = '0 0 100 100', rootAttrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" ${rootAttrs}>${body}</svg>`;
const pathOps = (ops: Op[]) => ops.filter((o) => ['m', 'l', 'c', 'h', 're', 'f', 'f*', 'S', 'B', 'B*', 'W', 'n'].includes(o.op));
const pt = (xPx: number, yPx: number) => [near(X(xPx)), near(Y(yPx))];

// ---------------------------------------------------------------------------
// (a) rect
// ---------------------------------------------------------------------------
describe('rect', () => {
  it('x/y/width/height → m l l l h f (스펙 §9.2: 좌상단에서 시계방향)', async () => {
    const ops = pathOps(await shapeOps(wrap('<rect x="10" y="20" width="30" height="40" fill="#f00"/>')));
    expect(ops.map((o) => o.op)).toEqual(['m', 'l', 'l', 'l', 'h', 'f']);
    expect(ops[0]!.nums).toEqual(pt(10, 20));
    expect(ops[1]!.nums).toEqual(pt(40, 20));
    expect(ops[2]!.nums).toEqual(pt(40, 60));
    expect(ops[3]!.nums).toEqual(pt(10, 60));
  });

  it('rx만 주면 ry=rx; 첫 호의 제어점은 kappa 0.5523 (SVG 1.1 §9.2)', async () => {
    const ops = pathOps(await shapeOps(wrap('<rect x="10" y="20" width="30" height="40" rx="5" fill="#f00"/>')));
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(15, 20) });
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(35, 20) });
    // (35,20) → (40,25): c1 = (35 + 5κ, 20), c2 = (40, 25 - 5κ)
    expect(ops[2]!).toMatchObject({ op: 'c', nums: [...pt(35 + 5 * KAPPA, 20), ...pt(40, 25 - 5 * KAPPA), ...pt(40, 25)] });
    expect(ops[3]!).toMatchObject({ op: 'l', nums: pt(40, 55) });
    expect(ops.filter((o) => o.op === 'c')).toHaveLength(4);
  });

  it('rx > w/2, ry > h/2 는 각각 w/2, h/2로 클램프 (SVG 1.1 §9.2)', async () => {
    const ops = pathOps(await shapeOps(wrap('<rect x="10" y="20" width="30" height="40" rx="100" ry="100" fill="#f00"/>')));
    // rx=15, ry=20 → 시작점 (x+rx, y) = (25, 20), 첫 호 끝 (40, 40)
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(25, 20) });
    expect(ops[2]!.op).toBe('c');
    expect(ops[2]!.nums.slice(4)).toEqual(pt(40, 40));
  });

  it('회귀: rx="0" ry="5" 는 둘 다 명시된 값이므로 rx=0 (반경 0 호 = 직선 → 사각 모서리). 0을 auto로 취급하지 말 것', async () => {
    const ops = pathOps(await shapeOps(wrap('<rect x="10" y="20" width="30" height="40" rx="0" ry="5" fill="#f00"/>')));
    // rx=0 이면 첫 점은 (x+rx, y) = (10, 20)
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(10, 20) });
  });
});

// ---------------------------------------------------------------------------
// (b) circle / ellipse
// ---------------------------------------------------------------------------
describe('circle / ellipse', () => {
  it('circle은 4개 베지어, 제어점 거리 r·κ (κ=0.5523)', async () => {
    const ops = pathOps(await shapeOps(wrap('<circle cx="50" cy="50" r="20" fill="#f00"/>')));
    expect(ops.map((o) => o.op)).toEqual(['m', 'c', 'c', 'c', 'c', 'h', 'f']);
    expect(ops[0]!.nums).toEqual(pt(70, 50));
    const d = 20 * KAPPA; // 11.045695
    expect(ops[1]!.nums).toEqual([...pt(70, 50 + d), ...pt(50 + d, 70), ...pt(50, 70)]);
    expect(ops[2]!.nums).toEqual([...pt(50 - d, 70), ...pt(30, 50 + d), ...pt(30, 50)]);
    expect(ops[3]!.nums).toEqual([...pt(30, 50 - d), ...pt(50 - d, 30), ...pt(50, 30)]);
    expect(ops[4]!.nums).toEqual([...pt(50 + d, 30), ...pt(70, 50 - d), ...pt(70, 50)]);
  });

  it('ellipse rx/ry 별도 반경', async () => {
    const ops = pathOps(await shapeOps(wrap('<ellipse cx="50" cy="50" rx="30" ry="10" fill="#f00"/>')));
    expect(ops[0]!.nums).toEqual(pt(80, 50));
    expect(ops[1]!.nums).toEqual([...pt(80, 50 + 10 * KAPPA), ...pt(50 + 30 * KAPPA, 60), ...pt(50, 60)]);
  });
});

// ---------------------------------------------------------------------------
// (c) path 데이터
// ---------------------------------------------------------------------------
describe('path data', () => {
  it('M 뒤 암묵 반복은 L, m 뒤는 l (상대)', () => {
    expect(parsePathData('M 0 0 10 10 20 0')).toEqual([{ op: 'm', x: 0, y: 0 }, { op: 'l', x: 10, y: 10 }, { op: 'l', x: 20, y: 0 }]);
    expect(parsePathData('m 10 10 5 5')).toEqual([{ op: 'm', x: 10, y: 10 }, { op: 'l', x: 15, y: 15 }]);
  });

  it('L/H/V 암묵 반복과 상대 h/v', () => {
    const segs = parsePathData('M0 0 L10 0 20 0 H 30 40 V 10 20 h -5 v -5');
    expect(segs.slice(1)).toEqual([
      { op: 'l', x: 10, y: 0 }, { op: 'l', x: 20, y: 0 }, { op: 'l', x: 30, y: 0 }, { op: 'l', x: 40, y: 0 },
      { op: 'l', x: 40, y: 10 }, { op: 'l', x: 40, y: 20 }, { op: 'l', x: 35, y: 20 }, { op: 'l', x: 35, y: 15 },
    ]);
  });

  it('구분자 없는 음수·소수(SVGO 출력) "M10-5l.5.5"', () => {
    expect(parsePathData('M10-5l.5.5')).toEqual([{ op: 'm', x: 10, y: -5 }, { op: 'l', x: 10.5, y: -4.5 }]);
  });

  it('S는 이전 C의 두 번째 제어점을 현재점 기준으로 반사한 제어점을 쓴다 (§8.3.6)', () => {
    const segs = parsePathData('M0 0 C 10 10 20 10 30 0 S 50 -10 60 0');
    // 반사: 2·(30,0) − (20,10) = (40,−10)
    expect(segs[2]).toEqual({ op: 'c', x1: 40, y1: -10, x2: 50, y2: -10, x: 60, y: 0 });
    // 직전이 C/S가 아니면 첫 제어점 = 현재점
    expect(parsePathData('M0 0 S 10 10 20 0')[1]).toEqual({ op: 'c', x1: 0, y1: 0, x2: 10, y2: 10, x: 20, y: 0 });
  });

  it('Q→3차 변환(2/3 규칙)과 T 반사 (§8.3.7)', () => {
    const segs = parsePathData('M0 0 Q 10 10 20 0 T 40 0');
    // Q: c1 = P0 + 2/3(Q−P0) = (6.667,6.667); c2 = P1 + 2/3(Q−P1) = (13.333,6.667)
    expect(segs[1]).toMatchObject({ op: 'c', x1: expect.closeTo(20 / 3, 9), y1: expect.closeTo(20 / 3, 9), x2: expect.closeTo(40 / 3, 9), y2: expect.closeTo(20 / 3, 9), x: 20, y: 0 });
    // T: 반사 제어점 (30,−10) → c1 = (20,0)+2/3·(10,−10) = (26.667,−6.667), c2 = (40,0)+2/3·(−10,−10) = (33.333,−6.667)
    expect(segs[2]).toMatchObject({ op: 'c', x1: expect.closeTo(80 / 3, 9), y1: expect.closeTo(-20 / 3, 9), x2: expect.closeTo(100 / 3, 9), y2: expect.closeTo(-20 / 3, 9), x: 40, y: 0 });
    // 상대 q/t 도 같은 결과
    const rel = parsePathData('M0 0 q 10 10 20 0 t 20 0');
    expect(rel[2]).toMatchObject({ x1: expect.closeTo(80 / 3, 9), y1: expect.closeTo(-20 / 3, 9), x: 40, y: 0 });
  });

  it('A 반원: sweep=1은 양의 각 방향(y-down에서 시계) → 중간점 (10,−10); sweep=0 → (10,10) (F.6.5)', () => {
    const cw = parsePathData('M0 0 A 10 10 0 0 1 20 0').filter((s) => s.op === 'c') as Array<{ x: number; y: number }>;
    expect(cw).toHaveLength(2);
    expect(cw[0]!.x).toBeCloseTo(10, 9);
    expect(cw[0]!.y).toBeCloseTo(-10, 9);
    expect(cw[1]!.x).toBeCloseTo(20, 9);
    expect(cw[1]!.y).toBeCloseTo(0, 9);
    const ccw = parsePathData('M0 0 A 10 10 0 0 0 20 0').filter((s) => s.op === 'c') as Array<{ x: number; y: number }>;
    expect(ccw[0]!.x).toBeCloseTo(10, 9);
    expect(ccw[0]!.y).toBeCloseTo(10, 9);
  });

  it('A large-arc=1 sweep=0: 270° 호, 중심 (0,10), 90°마다 분할점 (−10,10) (0,20) (10,10)', () => {
    const cs = parsePathData('M0 0 A 10 10 0 1 0 10 10').filter((s) => s.op === 'c') as Array<{ x: number; y: number }>;
    expect(cs).toHaveLength(3);
    const r9 = (v: number) => +v.toFixed(9) + 0; // −0 → 0
    expect([cs[0]!.x, cs[0]!.y].map(r9)).toEqual([-10, 10]);
    expect([cs[1]!.x, cs[1]!.y].map(r9)).toEqual([0, 20]);
    expect([cs[2]!.x, cs[2]!.y].map(r9)).toEqual([10, 10]);
  });

  it('A 반경 부족 시 λ 보정으로 확대 (F.6.6.2): r=1 → r=10 반원과 동일', () => {
    const cs = parsePathData('M0 0 A 1 1 0 0 1 20 0').filter((s) => s.op === 'c') as Array<{ x: number; y: number }>;
    expect(cs[0]!.x).toBeCloseTo(10, 9);
    expect(cs[0]!.y).toBeCloseTo(-10, 9);
  });

  it('A rx=0 → 직선 (F.6.2)', () => {
    expect(parsePathData('M0 0 A 0 5 0 0 1 20 0')[1]).toEqual({ op: 'l', x: 20, y: 0 });
  });

  it('회귀: 압축 플래그 "A10 10 0 01 20 0" (플래그는 1문자, SVGO 출력) → 끝점 (20,0)에 도달해야 한다', () => {
    const segs = parsePathData('M0 0 A10 10 0 01 20 0');
    const last = segs[segs.length - 1] as { op: string; x?: number; y?: number };
    expect(last.op).toBe('c');
    expect(last.x).toBeCloseTo(20, 9);
    expect(last.y).toBeCloseTo(0, 9);
    // 다음 명령도 깨지지 않아야 한다
    const all = parsePathData('M0 0 a10 10 0 0120 0 l 5 5');
    expect(all[all.length - 1]).toEqual({ op: 'l', x: 25, y: 5 });
  });

  it('Z 뒤 상대 m은 서브패스 시작점 기준', () => {
    const segs = parsePathData('M10 10 L20 20 Z m 5 5 l 1 1');
    expect(segs[3]).toEqual({ op: 'm', x: 15, y: 15 });
    expect(segs[4]).toEqual({ op: 'l', x: 16, y: 16 });
  });
});

// ---------------------------------------------------------------------------
// (d) transform
// ---------------------------------------------------------------------------
describe('transform', () => {
  it('중첩 <g translate> × 자식 scale: (1,1) → (12,2); 두 번째 점 (2,2) → (14,4)', async () => {
    const ops = pathOps(await shapeOps(wrap('<g transform="translate(10,0)"><path transform="scale(2)" d="M1 1 L2 2" stroke="#000" fill="none"/></g>')));
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(12, 2) });
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(14, 4) });
  });

  it('한 속성 안의 목록도 좌→우 합성: translate(10,0) scale(2) → (1,1) → (12,2)', () => {
    expect(apply(parseTransform('translate(10,0) scale(2)'), 1, 1).map((v) => +v.toFixed(9))).toEqual([12, 2]);
  });

  it('rotate(90 5 5): (5,0) → (10,5), (10,5) → (5,10)', async () => {
    const ops = pathOps(await shapeOps(wrap('<path transform="rotate(90 5 5)" d="M5 0 L10 5" stroke="#000" fill="none"/>')));
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(10, 5) });
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(5, 10) });
  });

  it('rotate(90) 바깥 × translate(10,0) 안쪽: (0,0) → (0,10)', async () => {
    const ops = pathOps(await shapeOps(wrap('<g transform="rotate(90)"><g transform="translate(10,0)"><path d="M0 0 L1 0" stroke="#000" fill="none"/></g></g>')));
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(0, 10) });
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(0, 11) });
  });

  it('skewX(45): x′ = x + y·tan45 → (1,1) → (2,1); skewY(45): (1,1) → (1,2); matrix(2 0 0 2 5 5): (1,1) → (7,7)', () => {
    expect(apply(parseTransform('skewX(45)'), 1, 1).map((v) => +v.toFixed(9))).toEqual([2, 1]);
    expect(apply(parseTransform('skewY(45)'), 1, 1).map((v) => +v.toFixed(9))).toEqual([1, 2]);
    expect(apply(parseTransform('matrix(2 0 0 2 5 5)'), 1, 1)).toEqual([7, 7]);
  });

  it('회귀: 구분자 없는 음수 "translate(10-5)" (SVGO convertTransform 출력) → parseTransform = translate(10,−5)', () => {
    expect(apply(parseTransform('translate(10-5)'), 0, 0)).toEqual([10, -5]);
    expect(apply(parseTransform('matrix(1 0 0 1-5 3)'), 0, 0)).toEqual([-5, 3]);
  });

  it('회귀: "translate(10-5)" 렌더: (0,10) → (10,5) 가 나와야 하고 렌더가 reject 되면 안 된다', async () => {
    const svg = wrap('<path transform="translate(10-5)" d="M0 10 L1 10" stroke="#000" fill="none"/>');
    await expect(render(svg)).resolves.toBeTypeOf('string');
    const ops = pathOps(await shapeOps(svg));
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(10, 5) });
  });
});

// ---------------------------------------------------------------------------
// (e) stroke-width / dasharray / opacity
// ---------------------------------------------------------------------------
describe('stroke / opacity', () => {
  it('stroke-width는 변환 스케일을 따른다: scale(2)·width 3 → 6px = 6K pt; 기본 폭 1 → K pt', async () => {
    const ops = await shapeOps(wrap('<g transform="scale(2)"><path d="M0 0 L10 0" stroke="#000" stroke-width="3" fill="none"/></g><path d="M0 0 L10 0" stroke="#000" fill="none"/>'));
    const ws = ops.filter((o) => o.op === 'w').map((o) => o.nums[0]);
    expect(ws).toEqual([near(6 * K), near(1 * K)]);
  });

  it('stroke-dasharray "4 2"는 scale(2)에서 [8K 4K] 0 d', async () => {
    const ops = await shapeOps(wrap('<g transform="scale(2)"><path d="M0 0 L10 0" stroke="#000" stroke-dasharray="4 2" fill="none"/></g>'));
    const d = ops.find((o) => o.op === 'd')!;
    expect(d.nums).toEqual([near(8 * K), near(4 * K), 0]);
  });

  it('fill-opacity 0.5 → ExtGState /ca 0.5; opacity 0.5 × fill-opacity 0.5 → /ca 0.25; stroke-opacity 0.4 → /CA 0.4', async () => {
    const pdf1 = await render(wrap('<rect width="10" height="10" fill="#f00" fill-opacity="0.5"/>'));
    expect(pdf1).toMatch(/\/GS\d+ gs/);
    expect(pdf1).toMatch(/<<\s*\/ca 0\.5\s*\/CA 1\.\s*>>/);
    const pdf2 = await render(wrap('<g opacity="0.5"><rect width="10" height="10" fill="#f00" fill-opacity="0.5" stroke="#000" stroke-opacity="0.8"/></g>'));
    expect(pdf2).toMatch(/\/ca 0\.25\s*\/CA 0\.4/);
  });

  it('fill="none" + stroke → S만 (f/B 없음), 스트로크 색 RG', async () => {
    const ops = await shapeOps(wrap('<rect width="10" height="10" fill="none" stroke="#00f"/>'));
    const paints = ops.filter((o) => ['f', 'B', 'S', 'f*', 'B*'].includes(o.op)).map((o) => o.op);
    expect(paints).toEqual(['S']);
    expect(ops.some((o) => o.raw === '0. 0. 1. RG')).toBe(true);
  });

  it('fill + stroke → B 하나', async () => {
    const ops = await shapeOps(wrap('<rect width="10" height="10" fill="#f00" stroke="#00f"/>'));
    expect(ops.filter((o) => ['f', 'B', 'S'].includes(o.op)).map((o) => o.op)).toEqual(['B']);
  });
});

// ---------------------------------------------------------------------------
// (f) viewBox
// ---------------------------------------------------------------------------
describe('viewBox', () => {
  it('문서(20-svg.md 6항)대로 축별 독립 스케일: viewBox 100×50 at 200×50 → (100,50) → (200,50)px', async () => {
    const ops = pathOps(await shapeOps(wrap('<path d="M0 0 L100 50" stroke="#000" fill="none"/>', '0 0 100 50'), 200, 50));
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(200, 50) });
  });

  it('viewBox 원점 오프셋 "10 10 100 100": 사용자 (10,10) → 노드 (0,0)', async () => {
    const ops = pathOps(await shapeOps(wrap('<path d="M10 10 L20 10" stroke="#000" fill="none"/>', '10 10 100 100')));
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(0, 0) });
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(10, 0) });
  });

  it('루트 클립은 노드 rect 전체 (W n)', async () => {
    const ops = parseOps(stream(await render(wrap('<rect width="10" height="10"/>'), 100, 100)));
    const w = ops.findIndex((o) => o.op === 'W');
    // m l l l h W n
    expect(ops.slice(w - 5, w).map((o) => o.op)).toEqual(['m', 'l', 'l', 'l', 'h']);
    expect(ops[w - 5]!.nums).toEqual(pt(0, 0));
    expect(ops[w - 3]!.nums).toEqual(pt(100, 100));
    expect(ops[w + 1]!.op).toBe('n');
  });

  it('회귀: viewBox 없는 width="100%" height="100%" 루트: 사용자 단위 = 뷰포트 px (스펙 §7.2) → 50 단위 rect = 50px, 100%를 100 단위로 읽지 말 것', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect x="0" y="0" width="50" height="50" fill="#f00"/></svg>';
    const ops = pathOps(await shapeOps(svg, 200, 200));
    expect(ops[1]!).toMatchObject({ op: 'l', nums: pt(50, 0) });
  });

  it('회귀: 중첩 <svg x y width height viewBox>는 새 뷰포트 (§5.1.2): x=50 y=50 50×50 viewBox 0 0 10 10 → rect 10×10 = (50,50)–(100,100)', async () => {
    const ops = pathOps(await shapeOps(wrap('<svg x="50" y="50" width="50" height="50" viewBox="0 0 10 10"><rect width="10" height="10" fill="#f00"/></svg>')));
    const fill = ops.findIndex((o) => o.op === 'f');
    const m = ops.slice(0, fill).find((o) => o.op === 'm')!;
    const l2 = ops.slice(0, fill).filter((o) => o.op === 'l')[1]!;
    expect(m.nums).toEqual(pt(50, 50));
    expect(l2.nums).toEqual(pt(100, 100));
  });
});

// ---------------------------------------------------------------------------
// (g) <use> / <symbol> — 문서는 "그리지 않는다"고 명시
// ---------------------------------------------------------------------------
describe('use/symbol (doc: not drawn)', () => {
  it('<use href="#r"> 와 <symbol> 내용은 그리지 않는다 (문서 3항과 일치)', async () => {
    const ops = pathOps(await shapeOps(wrap('<defs><rect id="r" width="10" height="10"/></defs><symbol id="s"><rect width="5" height="5"/></symbol><use href="#r" x="10" y="10"/><use xlink:href="#s"/>')));
    expect(ops.filter((o) => ['f', 'B', 'S'].includes(o.op))).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// (h) style vs attribute, 상속, 색 문법
// ---------------------------------------------------------------------------
describe('style / color', () => {
  it('style="fill:#f00" 가 fill="#00f" 속성을 이긴다 (CSS 캐스케이드: 프레젠테이션 속성 < style)', async () => {
    const ops = await shapeOps(wrap('<rect width="10" height="10" fill="#00f" style="fill:#f00"/>'));
    expect(ops.some((o) => o.raw === '1. 0. 0. rg')).toBe(true);
    expect(ops.some((o) => o.raw === '0. 0. 1. rg')).toBe(false);
  });

  it('부모 <g fill>가 상속되고, 자식 fill이 덮어쓴다', async () => {
    const ops = await shapeOps(wrap('<g fill="#0f0"><rect width="10" height="10"/><rect y="20" width="10" height="10" fill="#00f"/></g>'));
    const colors = ops.filter((o) => o.op === 'rg').map((o) => o.raw);
    expect(colors).toEqual(['0. 1. 0. rg', '0. 0. 1. rg']);
  });

  it('rgb(255,0,0) / #f00 / red 모두 1 0 0 rg', async () => {
    const ops = await shapeOps(wrap('<rect width="10" height="10" fill="rgb(255,0,0)"/><rect width="10" height="10" fill="#f00"/><rect width="10" height="10" fill="red"/>'));
    expect(ops.filter((o) => o.op === 'rg').map((o) => o.raw)).toEqual(['1. 0. 0. rg', '1. 0. 0. rg', '1. 0. 0. rg']);
  });

  it('회귀: rgb(100%, 0%, 0%) (CSS Color 3 퍼센트 문법) → 1 0 0 rg', async () => {
    const ops = await shapeOps(wrap('<rect width="10" height="10" fill="rgb(100%, 0%, 0%)"/>'));
    // 콘텐츠 스트림에 NaN 토큰이 섞이면 PDF 자체가 깨진다
    expect(ops.filter((o) => /NaN/i.test(o.raw)).map((o) => o.raw)).toEqual([]);
    expect(ops.some((o) => o.raw === '1. 0. 0. rg')).toBe(true);
  });

  it('회귀: 기본 16색 이름 lime/maroon (문서: "common names") → 0 1 0 rg / 0.502 0 0 rg', async () => {
    const ops = await shapeOps(wrap('<rect width="10" height="10" fill="lime"/><rect width="10" height="10" fill="maroon"/>'));
    const rg = ops.filter((o) => o.op === 'rg').map((o) => o.raw);
    expect(rg[0]).toBe('0. 1. 0. rg');
    // jsPDF는 색 성분을 소수 2자리로 쓴다: 128/255 = 0.50196 → '0.5'
    const [r, g, b] = (rg[1] as string).split(' ').slice(0, 3).map(Number);
    expect(Math.abs((r as number) - 128 / 255)).toBeLessThan(0.006);
    expect([g, b]).toEqual([0, 0]);
  });

  it('회귀: currentColor는 color 속성값 (CSS Color §4.4; 문서 3항이 currentColor 지원 명시): <g color="#ff0000"><rect fill="currentColor"/> → 1 0 0 rg', async () => {
    const ops = await shapeOps(wrap('<g color="#ff0000"><rect width="10" height="10" fill="currentColor"/></g>'));
    expect(ops.some((o) => o.raw === '1. 0. 0. rg')).toBe(true);
  });

  it('회귀: 아이콘 관용구 <svg fill="none" stroke="currentColor">(Feather/Lucide): color 초기값 black → 스트로크 "0. G" + S 가 나와야 한다', async () => {
    const ops = await shapeOps(wrap('<path d="M0 0 L24 24"/>', '0 0 24 24', 'fill="none" stroke="currentColor" stroke-width="2"'), 24, 24);
    expect(ops.filter((o) => o.op === 'S')).toHaveLength(1);
    expect(ops.some((o) => o.raw === '0. G')).toBe(true);
  });

  it('CSS 클래스(<style>)는 문서대로 미지원: .a{fill:#f00} 를 적용하지 않고 기본 검정으로 그린다', async () => {
    const ops = await shapeOps(wrap('<style>.a{fill:#f00}</style><rect class="a" width="10" height="10"/>'));
    expect(ops.some((o) => o.raw === '1. 0. 0. rg')).toBe(false);
    expect(ops.filter((o) => o.op === 'f')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// (j) polygon / polyline / line
// ---------------------------------------------------------------------------
describe('polygon / polyline / line', () => {
  it('polygon은 h로 닫고, polyline은 닫지 않는다', async () => {
    const poly = pathOps(await shapeOps(wrap('<polygon points="0,0 10,0 10,10" fill="none" stroke="#000"/>')));
    expect(poly.map((o) => o.op)).toEqual(['m', 'l', 'l', 'h', 'S']);
    const line = pathOps(await shapeOps(wrap('<polyline points="0,0 10,0 10,10" fill="none" stroke="#000"/>')));
    expect(line.map((o) => o.op)).toEqual(['m', 'l', 'l', 'S']);
    expect(line[2]!.nums).toEqual(pt(10, 10));
  });

  it('<line>은 fill 무시, stroke만', async () => {
    const ops = pathOps(await shapeOps(wrap('<line x1="0" y1="0" x2="10" y2="20" stroke="#000" fill="#f00"/>')));
    expect(ops.map((o) => o.op)).toEqual(['m', 'l', 'S']);
    expect(ops[1]!.nums).toEqual(pt(10, 20));
  });

  it('회귀: polyline의 fill은 style="fill:…"·부모 상속도 적용돼야 한다 (fill은 상속 속성, 초기값 black)', async () => {
    // style 인라인
    const a = await shapeOps(wrap('<polyline points="0,0 10,0 10,10" style="fill:#f00"/>'));
    expect(a.some((o) => o.raw === '1. 0. 0. rg')).toBe(true);
    expect(a.filter((o) => o.op === 'f')).toHaveLength(1);
    // 부모 상속
    const b = await shapeOps(wrap('<g fill="#0f0"><polyline points="0,0 10,0 10,10"/></g>'));
    expect(b.some((o) => o.raw === '0. 1. 0. rg')).toBe(true);
    expect(b.filter((o) => o.op === 'f')).toHaveLength(1);
  });

  it('회귀: fill-rule="evenodd" → f* (PDF even-odd). 없으면 도넛 구멍이 메워진다', async () => {
    const ops = pathOps(await shapeOps(wrap('<path fill-rule="evenodd" d="M0 0 H10 V10 H0 Z M2 2 H8 V8 H2 Z" fill="#f00"/>')));
    expect(ops[ops.length - 1]!.op).toBe('f*');
  });
});

// ---------------------------------------------------------------------------
// clipPath / gradient
// ---------------------------------------------------------------------------
describe('clipPath / gradient', () => {
  it('clip-path=url(#c) (rect 1개) → 참조 요소의 사용자 좌표계로 W n (clipPathUnits 기본 userSpaceOnUse)', async () => {
    const ops = pathOps(await shapeOps(wrap('<defs><clipPath id="c"><rect x="10" y="10" width="20" height="20"/></clipPath></defs><g transform="translate(5,0)" clip-path="url(#c)"><rect width="100" height="100" fill="#f00"/></g>')));
    const w = ops.findIndex((o) => o.op === 'W');
    expect(w).toBeGreaterThan(0);
    expect(ops.slice(w - 5, w).map((o) => o.op)).toEqual(['m', 'l', 'l', 'l', 'h']);
    expect(ops[w - 5]!.nums).toEqual(pt(15, 10));
    expect(ops[w - 3]!.nums).toEqual(pt(35, 30));
    expect(ops[w + 1]!.op).toBe('n');
    expect(ops.slice(w + 2).filter((o) => o.op === 'f')).toHaveLength(1);
  });

  it('gradient는 첫 stop 색으로 근사 (문서 4항): stop-color 속성·style 모두', async () => {
    const ops = await shapeOps(wrap('<defs><linearGradient id="g"><stop offset="0" stop-color="#00ff00"/><stop offset="1" stop-color="#0000ff"/></linearGradient><radialGradient id="r"><stop offset="0" style="stop-color:#f00"/></radialGradient></defs><rect width="10" height="10" fill="url(#g)"/><rect width="10" height="10" fill="url(#r)"/>'));
    expect(ops.filter((o) => o.op === 'rg').map((o) => o.raw)).toEqual(['0. 1. 0. rg', '1. 0. 0. rg']);
  });
});

// ---------------------------------------------------------------------------
// <text>
// ---------------------------------------------------------------------------
describe('text', () => {
  it('text-anchor=start: Td = (x·K, H − y·K), Tf = font-size·K pt', async () => {
    const ops = await shapeOps(wrap('<text x="50" y="45" font-size="10" fill="#000">Hi</text>'));
    const td = ops.find((o) => o.op === 'Td')!;
    expect(td.nums).toEqual(pt(50, 45));
    const tf = ops.find((o) => o.op === 'Tf')!;
    expect(tf.nums[0]).toEqual(near(10 * K));
    expect(ops.some((o) => o.raw === '(Hi) Tj')).toBe(true);
  });

  it('text-anchor=middle은 측정 폭의 절반만큼 왼쪽, end는 전체 폭만큼 왼쪽 (start 기준)', async () => {
    const start = (await shapeOps(wrap('<text x="50" y="45" font-size="10">Hi</text>'))).find((o) => o.op === 'Td')!.nums[0]!;
    const mid = (await shapeOps(wrap('<text x="50" y="45" font-size="10" text-anchor="middle">Hi</text>'))).find((o) => o.op === 'Td')!.nums[0]!;
    const end = (await shapeOps(wrap('<text x="50" y="45" font-size="10" text-anchor="end">Hi</text>'))).find((o) => o.op === 'Td')!.nums[0]!;
    expect(start - end).toBeCloseTo(2 * (start - mid), 6);
    expect(mid).toBeLessThan(start);
    // Helvetica H(722)+i(222) = 0.944em → 9.44px → 반폭 4.72px (±0.05px 허용)
    expect((start - mid) / K).toBeCloseTo(4.72, 1);
  });
});

// ---------------------------------------------------------------------------
// (k) 미지원 요소 / 모드 선택 (node 환경)
// ---------------------------------------------------------------------------
describe('unsupported elements / mode', () => {
  it('mode=vector 에서 <filter>/<foreignObject>/<image>는 조용히 건너뛰고 나머지는 그린다 (문서 2항)', async () => {
    const ops = pathOps(await shapeOps(wrap('<filter id="f"><feGaussianBlur stdDeviation="2"/></filter><foreignObject width="10" height="10"><div/></foreignObject><image href="x.png" width="10" height="10"/><rect width="10" height="10" filter="url(#f)" fill="#f00"/>')));
    expect(ops.filter((o) => o.op === 'f')).toHaveLength(1);
    expect(ops[0]!).toMatchObject({ op: 'm', nums: pt(0, 0) });
  });

  it.skipIf(inBrowser)('mode=auto + 래스터 전용 요소 + node(canvas 없음) + svgAdapter 없음 → 캔버스 없음 오류로 reject', async () => {
    const svg = wrap('<filter id="f"><feGaussianBlur stdDeviation="2"/></filter><rect width="10" height="10"/>');
    await expect(renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={100} h={100} /></Page></Document>, RAW)).rejects.toThrow(/no canvas available/);
  });

  it.runIf(inBrowser)('브라우저: mode=auto + 래스터 전용 요소 + svgAdapter 없음 → 기본 BrowserSvgAdapter가 래스터로 바꿔 이미지 XObject 하나를 넣는다 (docs/ko/20)', async () => {
    const svg = wrap('<filter id="f"><feGaussianBlur stdDeviation="2"/></filter><rect width="10" height="10"/>');
    const s = latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={100} h={100} /></Page></Document>, RAW));
    // PNG에 알파가 있으면 jsPDF가 /SMask 이미지를 하나 더 만든다: 그려지는 이미지 = 전체 이미지 − SMask
    const images = (s.match(/\/Subtype \/Image/g) ?? []).length;
    const masks = (s.match(/\/SMask \d+ 0 R/g) ?? []).length;
    expect(images - masks).toBe(1);
  });

  it('mode=raster 는 벡터 가능한 SVG도 어댑터로 보낸다 (widthPx/heightPx/pixelRatio 전달값)', async () => {
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
    const rasterize = vi.fn(async () => png);
    const svg = wrap('<rect width="10" height="10"/>');
    await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={120} h={80} mode="raster" pixelRatio={3} /></Page></Document>, { ...RAW, svgAdapter: { rasterize, reset: vi.fn() } });
    expect(rasterize).toHaveBeenCalledWith({ svg, widthPx: 120, heightPx: 80, pixelRatio: 3 });
  });
});

// ---------------------------------------------------------------------------
// svg-browser.ts sizeSvgMarkup / svg-adapter.ts ByteLruCache / capture.ts
// ---------------------------------------------------------------------------
describe('sizeSvgMarkup', () => {
  it('width/height 를 출력 크기로 교체하고 viewBox가 없으면 원본 크기로 보존한다', () => {
    const out = sizeSvgMarkup('<svg width="30" height="20"><rect/></svg>', 300, 200);
    expect(out.match(/\swidth="/g)).toHaveLength(1);
    expect(out).toContain('width="300"');
    expect(out).toContain('height="200"');
    expect(out).toContain('viewBox="0 0 30 20"');
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it("회귀: 홑따옴표 width='30' 도 교체해야 한다 (중복 width 속성은 XML 오류 → 디코딩 실패)", () => {
    const out = sizeSvgMarkup("<svg width='30' height='20'><rect/></svg>", 300, 200);
    expect(out.match(/\swidth=/g)).toHaveLength(1);
    expect(out.match(/\sheight=/g)).toHaveLength(1);
    expect(out).toContain('viewBox="0 0 30 20"');
  });
});

describe('ByteLruCache / svgCacheKey', () => {
  it('바이트 상한 초과 시 가장 오래 쓰이지 않은 항목부터 제거하고 get은 최근성을 갱신한다', () => {
    const c = new ByteLruCache(10);
    c.set('a', new Uint8Array(4));
    c.set('b', new Uint8Array(4));
    c.get('a');
    c.set('c', new Uint8Array(4)); // 12 > 10 → b 제거
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBeDefined();
    expect(c.count).toBe(2);
    expect(c.size).toBe(8);
    c.set('big', new Uint8Array(11)); // 상한보다 큰 항목은 저장 안 함
    expect(c.count).toBe(2);
  });

  it('svgCacheKey 는 내용·길이·크기·배율에 따라 달라진다', () => {
    const k = svgCacheKey('<svg/>', 100, 50, 2);
    expect(k).toMatch(/:6:100x50@2$/);
    expect(svgCacheKey('<svg/>', 100, 50, 3)).not.toBe(k);
    expect(svgCacheKey('<svg></svg>', 100, 50, 2)).not.toBe(k);
  });
});

describe('captureChartsSequentially', () => {
  it('캔버스 픽셀 크기 = round(w·pixelRatio), destroy 호출, 종료 시 0×0 반납', async () => {
    const destroy = vi.fn();
    const canvas = {
      width: 0, height: 0, style: {} as Record<string, string>,
      getContext: () => ({ clearRect: vi.fn() }),
      toBlob: (cb: (b: Blob | null) => void) => cb({ arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer } as unknown as Blob),
    } as unknown as HTMLCanvasElement;
    const sizes: Array<[number, number]> = [];
    const out = await captureChartsSequentially({
      pixelRatio: 2,
      createCanvas: () => canvas,
      items: [{ key: 'k', w: 10.4, h: 5, render: (cv) => { sizes.push([cv.width, cv.height]); return { destroy }; } }],
    });
    expect(sizes).toEqual([[21, 10]]);
    expect(canvas.style.width).toBe('10.4px');
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(Array.from(out.k!)).toEqual([1, 2, 3]);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
