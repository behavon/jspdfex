/**
 * Core(non-layout) 감사 테스트. 기대값은 문서(docs/ko/02·09·10·30~39)와 손 계산에서 독립적으로 유도했다.
 * 현재 출력값을 복사한 단언은 없다. "회귀: " 접두 테스트는 감사에서 찾아 고친 결함이 다시 생기지 않는지 지킨다.
 */
import { describe, expect, it, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import * as lib from 'behavon-jspdfex';
import * as woff2 from 'behavon-jspdfex/woff2';
import * as vf from 'behavon-jspdfex/variable-font';
import * as jsxRuntime from 'behavon-jspdfex/jsx-runtime';
import * as jsxDevRuntime from 'behavon-jspdfex/jsx-dev-runtime';
import {
  Col, Row, Text, Custom, Document, Page, Flow, Fragment,
  renderPdf, renderPdfToBytes, renderPdfToBlob, measurePdf, downloadPdf,
  makeCoords, coordsFromDoc,
  normalizeRadii, roundedRectPath, roundedRectSidesPath, KAPPA,
  createTheme, cleanTheme, reportTheme, compactTheme,
  parseColor, parseBorder,
  DiagnosticsCollector,
  applyFilters, pageMatches,
  normalizeChildren, createNode, isPdfNode,
  registerNode, hasNode, measureNode, paintNode, paintNodeSlice, sliceOf, createDocumentState,
  type PdfNode, type PdfRenderContext, type Rect, type LayoutDiagnostic,
} from 'behavon-jspdfex';
import { jsx, jsxs } from 'behavon-jspdfex/jsx-runtime';
import { jsxDEV } from 'behavon-jspdfex/jsx-dev-runtime';
import { latin1, RAW } from './helpers';
import { inBrowser } from './isolated';

// ---------------------------------------------------------------------------
// 상수·도우미 (jsPDF A4 pt: 595.28 × 841.89)
// ---------------------------------------------------------------------------
const W = 595.28;
const H = 841.89;
const F = W / 1200; // 1 Virtual px 당 pt
const r2 = (n: number) => Math.round(n * 100) / 100;
const quiet = { onOverflow: () => {} };

/** 콘텐츠 스트림에서 `n1 n2 ... op` 형태 연산자의 피연산자를 숫자 배열로 모두 뽑는다. */
function ops(text: string, op: string): number[][] {
  // jsPDF hpf/f2는 "1." "0." "841.89" "-99.213" 처럼 쓴다 (toFixed 뒤 0 제거)
  const re = new RegExp(`(?:^|[\\s])((?:-?(?:\\d+\\.?\\d*|\\.\\d+)\\s+)+)${op}(?=\\s)`, 'g');
  const out: number[][] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out.push(m[1]!.trim().split(/\s+/).map(Number));
  return out;
}
/** 선폭 연산자 값. jsPDF가 페이지 시작마다 쓰는 기본 선폭 0.200025(2mm)는 뺀다. */
const lineWidths = (text: string) => ops(text, 'w').map((v) => v[0]!).filter((v) => Math.abs(v - 0.200025) > 1e-6);
const strip = (s: string) => s.replace(/\/CreationDate \([^)]*\)/g, '').replace(/\/ID \[[^\]]*\]/g, '');
const mediaBoxes = (s: string) => [...s.matchAll(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Number(m[1]), Number(m[2])]);

// ---------------------------------------------------------------------------
// coords
// ---------------------------------------------------------------------------
describe('coords (docs/ko/09)', () => {
  it('a4 pt designWidth 1200: ratio=595.28/1200, pageHeightPx=841.89/ratio, fontPt(14)≈6.94', () => {
    const c = coordsFromDoc(new jsPDF({ unit: 'pt', format: 'a4' }), 1200);
    expect(c.ratio).toBeCloseTo(0.49606667, 7);
    expect(c.pageHeightPx).toBeCloseTo((841.89 * 1200) / 595.28, 4); // 1697.13
    expect(c.tx(100)).toBeCloseTo(49.606667, 5);
    expect(c.fromUnit(c.tx(123.4))).toBeCloseTo(123.4, 9);
    expect(c.fontPt(14)).toBeCloseTo(6.944933, 5);
  });

  it('letter pt: ratio 0.51, pageHeightPx = 792/0.51 ≈ 1552.94 (문서: 약 1553px)', () => {
    const c = coordsFromDoc(new jsPDF({ unit: 'pt', format: 'letter' }), 1200);
    expect(c.ratio).toBeCloseTo(0.51, 10);
    expect(c.pageHeightPx).toBeCloseTo(792 / 0.51, 6);
    expect(Math.round(c.pageHeightPx)).toBe(1553);
  });

  it('a4 landscape: ratio = 841.89/1200, pageHeightPx = 595.28/ratio ≈ 848.45', () => {
    const c = coordsFromDoc(new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' }), 1200);
    expect(c.ratio).toBeCloseTo(841.89 / 1200, 9);
    expect(c.pageHeightPx).toBeCloseTo((595.28 * 1200) / 841.89, 4);
  });

  it('mm 단위 a4: scaleFactor=72/25.4, ratio=210/1200, fontPt는 pt 단위와 같다', () => {
    // jsPDF는 a4를 pt(595.28×841.89)로 정의하고 mm로 나누므로 210.0015×297.0000mm
    const c = coordsFromDoc(new jsPDF({ unit: 'mm', format: 'a4' }), 1200);
    expect(c.scaleFactor).toBeCloseTo(72 / 25.4, 6);
    expect(c.ratio).toBeCloseTo(210 / 1200, 5);
    expect(c.pageHeightPx).toBeCloseTo(297 / (210 / 1200), 1);
    expect(c.fontPt(14)).toBeCloseTo(14 * (210 / 1200) * (72 / 25.4), 3);
    expect(c.fontPt(14)).toBeCloseTo(coordsFromDoc(new jsPDF({ unit: 'pt', format: 'a4' }), 1200).fontPt(14), 1);
  });

  it('custom [300,500] pt: ratio 0.25, pageHeightPx 2000; designWidth 800이면 14px≈10.4pt (문서 09: 약 10pt)', () => {
    const c = makeCoords({ pageWidthUnit: 300, pageHeightUnit: 500, scaleFactor: 1, designWidth: 1200 });
    expect(c.ratio).toBe(0.25);
    expect(c.pageHeightPx).toBe(2000);
    const d = coordsFromDoc(new jsPDF({ unit: 'pt', format: 'a4' }), 800);
    expect(d.fontPt(14)).toBeCloseTo((14 * 595.28) / 800, 6); // 10.4174
    expect(Math.round(d.fontPt(14))).toBe(10);
  });

  it('Page designWidth prop: 그 페이지의 ctx.coords.designWidth가 바뀌고 tx(designWidth)=용지 폭', async () => {
    let seen: { dw: number; full: number } | null = null;
    const tree = Document({}, Page({ p: 0, designWidth: 600 }, Custom({ h: 10, paint: (_d, _r, ctx) => { seen = { dw: ctx.coords.designWidth, full: ctx.tx(600) }; } })));
    await renderPdfToBytes(tree, RAW);
    expect(seen).not.toBeNull();
    expect(seen!.dw).toBe(600);
    expect(seen!.full).toBeCloseTo(W, 6);
  });
});

// ---------------------------------------------------------------------------
// paint: 콘텐츠 스트림 수치
// ---------------------------------------------------------------------------
describe('paint 콘텐츠 스트림 (compat 모드: y는 H - y·f 로 뒤집힌다)', () => {
  it('Virtual (100,50,300,200) 빨간 bg → "x·f  H-y·f  w·f  -h·f re" 와 1 0 0 rg', async () => {
    const tree = Document({}, Page({ pt: 50, pl: 100, pr: 0, pb: 0 }, Col({ w: 300, h: 200, bg: '#FF0000' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const rects = ops(text, 're');
    expect(rects).toHaveLength(1);
    const [x, y, w, h] = rects[0]!;
    expect(x).toBeCloseTo(100 * F, 3); // 49.607
    expect(y).toBeCloseTo(H - 50 * F, 3); // 817.087
    expect(w).toBeCloseTo(300 * F, 3); // 148.82
    expect(h).toBeCloseTo(-200 * F, 3); // -99.213
    const rg = ops(text, 'rg').find((v) => v.length === 3 && v[0]! > 0.99);
    expect(rg).toBeDefined();
    expect(rg!.slice(1)).toEqual([0, 0]);
    expect(text).toMatch(/re\s+f\b/);
  });

  it('#000000/50 bg → ExtGState /ca 0.5 와 gs 적용; border 색 알파 → /CA 0.8', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 10, bg: '#FF0000/50', border: '1 solid #2E5DCC/80' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    expect(text).toMatch(/\/ca 0\.50?\b/);
    expect(text).toMatch(/\/CA 0\.80?\b/);
    expect(text).toMatch(/\/GS\d+ gs/);
  });

  it('알파 없는 색은 ExtGState를 만들지 않는다 (#000/100 → alpha 생략)', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 10, bg: '#FF0000/100' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    expect(text).not.toContain('/ExtGState');
  });

  it('border "2 dashed #2E5DCC" at (0,0,1200,100): 선폭 2·f pt, 대시 [6f 6f] 0 d, 경로는 1px 안쪽에서 시작', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 100, border: '2 dashed #2E5DCC' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const w = lineWidths(text);
    expect(w).toHaveLength(1);
    expect(w[0]).toBeCloseTo(2 * F, 4); // 0.99213
    const dash = /\[([\d.]+) ([\d.]+)\] ([\d.]+) d/.exec(text);
    expect(dash).not.toBeNull();
    expect(Number(dash![1])).toBeCloseTo(6 * F, 4);
    expect(Number(dash![2])).toBeCloseTo(6 * F, 4);
    expect(Number(dash![3])).toBe(0);
    // inset = width/2 = 1px → 사각형 (1,1,1198,98). 반경 0이므로 시작점 = (x, y) = (1,1)
    const m = ops(text, 'm');
    expect(m).toHaveLength(1);
    expect(m[0]![0]).toBeCloseTo(1 * F, 4);
    expect(m[0]![1]).toBeCloseTo(H - 1 * F, 4);
    // 닫힌 사각형: 위·오른쪽·아래·왼콽 4개의 l 뒤 h (왼쪽 변은 시작점 (1,1)로 돌아온다)
    const l = ops(text, 'l');
    expect(l).toHaveLength(4);
    expect(l[0]).toEqual([expect.closeTo(1199 * F, 4), expect.closeTo(H - 1 * F, 4)]);
    expect(l[1]).toEqual([expect.closeTo(1199 * F, 4), expect.closeTo(H - 99 * F, 4)]);
    expect(l[2]).toEqual([expect.closeTo(1 * F, 4), expect.closeTo(H - 99 * F, 4)]);
    expect(l[3]).toEqual([expect.closeTo(1 * F, 4), expect.closeTo(H - 1 * F, 4)]);
    expect(text).toMatch(/\bh\s+S\b/);
    // RG 색: #2E5DCC = (46,93,204)/255
    const RG = ops(text, 'RG').find((v) => v.length === 3);
    expect(RG).toBeDefined();
    expect(RG![0]).toBeCloseTo(46 / 255, 2);
    expect(RG![1]).toBeCloseTo(93 / 255, 2);
    expect(RG![2]).toBeCloseTo(204 / 255, 2);
  });

  it('borderBottom만: 열린 경로 1개 (m 1, l 1), 좌표 = 아래변 (y = h - width/2)', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 100, borderBottom: '2 solid #2E5DCC' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const m = ops(text, 'm');
    const l = ops(text, 'l');
    expect(m).toHaveLength(1);
    expect(l).toHaveLength(1);
    // inset 1: 사각형 (1,1,1198,98); 아래변은 (1199,99) → (1,99)
    expect(m[0]![0]).toBeCloseTo(1199 * F, 4);
    expect(m[0]![1]).toBeCloseTo(H - 99 * F, 4);
    expect(l[0]![0]).toBeCloseTo(1 * F, 4);
    expect(l[0]![1]).toBeCloseTo(H - 99 * F, 4);
    expect(text).not.toMatch(/\bh\s+S\b/);
  });

  it('ctx.drawLine(0,10,100,10,"1 solid #2E5DCC") → m/l 좌표와 선폭 1·f', async () => {
    const tree = Document({}, Page({ p: 0 }, Custom({ h: 20, paint: (_d, _r, ctx) => ctx.drawLine(0, 10, 100, 10, '1 solid #2E5DCC') })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const m = ops(text, 'm');
    const l = ops(text, 'l');
    expect(m).toHaveLength(1);
    expect(l).toHaveLength(1);
    expect(m[0]).toEqual([expect.closeTo(0, 6), expect.closeTo(H - 10 * F, 4)]);
    expect(l[0]).toEqual([expect.closeTo(100 * F, 4), expect.closeTo(H - 10 * F, 4)]);
    expect(lineWidths(text)).toEqual([expect.closeTo(F, 5)]);
  });

  it('overflow="hidden"이면 클립 W n 이 있고, 없으면 없다', async () => {
    const mk = (overflow?: 'hidden') => Document({}, Page({ p: 0 }, Col({ h: 50, radius: 8, overflow }, Col({ h: 10, bg: '#FF0000' }))));
    const on = latin1(await renderPdfToBytes(mk('hidden'), RAW));
    const off = latin1(await renderPdfToBytes(mk(), RAW));
    expect(on).toMatch(/\bW\s+n\b/);
    expect(off).not.toMatch(/\bW\s+n\b/);
  });

  it('radius 8 채우기는 re 대신 베지어 c 4개 + h + f', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 50, radius: 8, bg: '#FF0000' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    expect(ops(text, 're')).toHaveLength(0);
    expect(ops(text, 'c')).toHaveLength(4);
    expect(text).toMatch(/\bh\s+f\b/);
  });

  it('linear-gradient(90deg) on (0,0,1200,100) → /Coords [0 50f 1200f 50f] (상단 원점 doc 단위), 플립 cm 뒤 sh', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ h: 100, bg: 'linear-gradient(90deg, #000000, #FFFFFF)' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const m = /\/Coords \[([^\]]+)\]/.exec(text);
    expect(m).not.toBeNull();
    const c = m![1]!.trim().split(/\s+/).map(Number);
    expect(c).toHaveLength(4);
    expect(c[0]).toBeCloseTo(0, 6);
    expect(c[1]).toBeCloseTo(50 * F, 4);
    expect(c[2]).toBeCloseTo(1200 * F, 4);
    expect(c[3]).toBeCloseTo(50 * F, 4);
    expect(text).toMatch(/\/ShadingType 2/);
    expect(text).toMatch(/\bsh\b/);
  });

  it('회귀(BUG-010): stop마다 알파가 다르면 알파를 회색 셰이딩 소프트 마스크로 건다 (첫 알파를 전체에 걸지 않는다)', async () => {
    const fade = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ h: 100, bg: 'linear-gradient(90deg, #FF0000, #FF0000/0)' }))), RAW));
    expect(fade).toMatch(/\/SMask << \/Type \/Mask \/S \/Luminosity \/G \d+ 0 R >>/);
    expect(fade).toMatch(/\/FunctionType 2 \/Domain \[0 1\] \/C0 \[1\] \/C1 \[0\] \/N 1/);
    // 마스크 셰이딩은 색 셰이딩과 같은 좌표를 쓴다
    const coords = [...fade.matchAll(/\/Coords \[([^\]]+)\]/g)].map((m) => m[1]!.trim().split(/\s+/).map(Number));
    expect(coords).toHaveLength(2);
    coords[0]!.forEach((v, i) => expect(coords[1]![i]).toBeCloseTo(v, 3));
    expect(fade).toMatch(/\/ColorSpace \/DeviceGray/);
    // 쪽 내용이 마스크를 켜고(gs) 칠한다. 리소스 사전에 그 이름이 있다
    expect(fade).toMatch(/\/BJXAM1 gs/);
    expect(fade).toMatch(/\/ExtGState <<[^>]*\/BJXAM1 \d+ 0 R/);
    // 전체에 건 반투명(/ca 0)은 없다: 예전에는 둘째 stop이 아니라 "알파가 있는 첫 stop"의 값이 전체에 걸렸다
    expect(fade).not.toMatch(/\/ca 0\.?0*\n/);

    // 가운데 stop이 있으면 구간별 함수를 잇는다
    const three = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ h: 100, bg: 'linear-gradient(90deg, #000000/0, #000000 30%, #000000/50)' }))), RAW));
    expect(three).toMatch(/\/FunctionType 3 \/Domain \[0 1\] \/Functions \[.*\/C0 \[0\] \/C1 \[1\].*\/C0 \[1\] \/C1 \[0\.5\].*\] \/Bounds \[0\.3\] \/Encode \[0 1 0 1\]/);

    // 알파가 모두 같으면 마스크 없이 GState 하나
    const flat = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ h: 100, bg: 'linear-gradient(90deg, #FF0000/50, #0000FF/50)' }))), RAW));
    expect(flat).not.toContain('/SMask');
    expect(flat).toMatch(/\/ca 0\.5/);
    // 알파가 없으면 둘 다 없다
    const opaque = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ h: 100, bg: 'linear-gradient(90deg, #FF0000, #0000FF)' }))), RAW));
    expect(opaque).not.toContain('/SMask');
    expect(opaque).not.toContain('/ExtGState');
  });

  it('radial-gradient → /Coords [cx cy 0 cx cy r], r = hypot(w/2, h/2)', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ w: 300, h: 400, bg: 'radial-gradient(#FFFFFF, #000000)' })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const c = /\/Coords \[([^\]]+)\]/.exec(text)![1]!.trim().split(/\s+/).map(Number);
    expect(c).toHaveLength(6);
    expect(c[0]).toBeCloseTo(150 * F, 4);
    expect(c[1]).toBeCloseTo(200 * F, 4);
    expect(c[2]).toBe(0);
    expect(c[5]).toBeCloseTo(250 * F, 4);
    expect(text).toMatch(/\/ShadingType 3/);
  });

  it('회귀: 방향이 다른 쪽의 그라디언트는 각자 자기 셰이딩을 쓴다 (쪽 사양별 컨텍스트가 키 번호를 1부터 다시 세면 jsPDF가 둘째 패턴을 버려 앞 쪽 것으로 칠한다)', async () => {
    const tree = Document(
      {},
      Page({ p: 0 }, Col({ h: 100, bg: 'linear-gradient(90deg, #FF0000, #0000FF)' })),
      Page({ p: 0, orientation: 'landscape' }, Col({ h: 300, bg: 'linear-gradient(180deg, #00FF00, #FFFF00)' })),
    );
    const text = latin1(await renderPdfToBytes(tree, RAW));
    const coords = [...text.matchAll(/\/Coords \[([^\]]+)\]/g)].map((m) => m[1]!.trim().split(/\s+/).map(Number));
    expect(coords).toHaveLength(2);
    // 1쪽: 90deg → 가로선 (y 같음). 2쪽: 180deg → 세로선 (x 같음)
    expect(coords[0]![1]).toBeCloseTo(coords[0]![3]!, 4);
    expect(coords[1]![0]).toBeCloseTo(coords[1]![2]!, 4);
    expect(coords[1]![1]).not.toBeCloseTo(coords[1]![3]!, 1);
  });
});

// ---------------------------------------------------------------------------
// bezier-box
// ---------------------------------------------------------------------------
describe('bezier-box (docs/ko/10 §6)', () => {
  it('radius 999 on 200×40 → 알약: 모두 20 (h/2)', () => {
    expect(normalizeRadii(999, 200, 40)).toEqual([20, 20, 20, 20]);
  });

  it('[a,b]는 좌상·우하=a, 우상·좌하=b; 음수는 0', () => {
    expect(normalizeRadii([16, 4], 100, 100)).toEqual([16, 4, 16, 4]);
    expect(normalizeRadii([-5, 3, -1, 2], 100, 100)).toEqual([0, 3, 0, 2]);
  });

  it('인접 반경 합이 변을 넘으면 비율대로 축소: [60,60,0,0] on w=100 → [50,50,0,0]', () => {
    expect(normalizeRadii([60, 60, 0, 0], 100, 1000)).toEqual([50, 50, 0, 0]);
  });

  it('roundedRectPath (0,0,100,50) r=10: 세그먼트 좌표가 κ 공식과 일치', () => {
    const k = KAPPA;
    const segs = roundedRectPath({ x: 0, y: 0, w: 100, h: 50 }, [10, 10, 10, 10]);
    expect(segs).toEqual([
      { op: 'm', x: 0, y: 10 },
      { op: 'c', x1: 0, y1: 10 - 10 * k, x2: 10 - 10 * k, y2: 0, x: 10, y: 0 },
      { op: 'l', x: 90, y: 0 },
      { op: 'c', x1: 90 + 10 * k, y1: 0, x2: 100, y2: 10 - 10 * k, x: 100, y: 10 },
      { op: 'l', x: 100, y: 40 },
      { op: 'c', x1: 100, y1: 40 + 10 * k, x2: 90 + 10 * k, y2: 50, x: 90, y: 50 },
      { op: 'l', x: 10, y: 50 },
      { op: 'c', x1: 10 - 10 * k, y1: 50, x2: 0, y2: 40 + 10 * k, x: 0, y: 40 },
      { op: 'l', x: 0, y: 10 },
      { op: 'h' },
    ]);
  });

  it('roundedRectSidesPath bottom만(반경 0) → [[m(100,50), l(0,50)]]', () => {
    const runs = roundedRectSidesPath({ x: 0, y: 0, w: 100, h: 50 }, [0, 0, 0, 0], { top: false, right: false, bottom: true, left: false });
    expect(runs).toEqual([[{ op: 'm', x: 100, y: 50 }, { op: 'l', x: 0, y: 50 }]]);
  });

  it('top+bottom with r=10: 각 run은 인접 호를 포함 (m + c + l + c), 선택 없음 → []', () => {
    const runs = roundedRectSidesPath({ x: 0, y: 0, w: 100, h: 50 }, [10, 10, 10, 10], { top: true, right: false, bottom: true, left: false });
    expect(runs).toHaveLength(2);
    for (const r of runs) expect(r.map((s) => s.op)).toEqual(['m', 'c', 'l', 'c']);
    expect(roundedRectSidesPath({ x: 0, y: 0, w: 100, h: 50 }, [0, 0, 0, 0], { top: false, right: false, bottom: false, left: false })).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// theme · colors
// ---------------------------------------------------------------------------
describe('theme (docs/ko/30 표)', () => {
  it('cleanTheme 토큰 9개와 수치', () => {
    expect(cleanTheme.colors).toEqual({ primary: '#2E5DCC', good: '#1D82FF', caution: '#F59E0B', danger: '#E11D48', muted: '#666666', text: '#333333', surface: '#F6F7FB', border: '#D8D8D8', inverse: '#FFFFFF' });
    expect(cleanTheme.font).toMatchObject({ body: 14, small: 12, caption: 11, heading: 18, title: 28, lineHeight: 1.38 });
    expect(cleanTheme.spacing).toEqual({ gap: 12, pad: 16, radius: 8 });
  });

  it('reportTheme: primary #1E3A8A, muted #6B7280, text #1F2937, surface #F8FAFC, border #CBD5E1, 나머지 같음; 13/11/10/16/24, 1.45, 14/20/10', () => {
    expect(reportTheme.colors).toEqual({ ...cleanTheme.colors, primary: '#1E3A8A', muted: '#6B7280', text: '#1F2937', surface: '#F8FAFC', border: '#CBD5E1' });
    expect(reportTheme.font).toMatchObject({ body: 13, small: 11, caption: 10, heading: 16, title: 24, lineHeight: 1.45 });
    expect(reportTheme.spacing).toEqual({ gap: 14, pad: 20, radius: 10 });
    expect(reportTheme.name).toBe('report');
  });

  it('compactTheme: 색은 clean과 같고 11.5/10/9/14/20, 1.3, 8/10/6', () => {
    expect(compactTheme.colors).toEqual(cleanTheme.colors);
    expect(compactTheme.font).toMatchObject({ body: 11.5, small: 10, caption: 9, heading: 14, title: 20, lineHeight: 1.3 });
    expect(compactTheme.spacing).toEqual({ gap: 8, pad: 10, radius: 6 });
  });

  it('createTheme(overrides, base): colors 병합·새 토큰 추가, name 기본은 base 이름, base 불변', () => {
    const brand = createTheme({ colors: { primary: '#7C3AED', accent: '#0EA5E9' }, font: { body: 13, family: 'Inter' } }, reportTheme);
    expect(brand.name).toBe('report');
    expect(brand.colors.primary).toBe('#7C3AED');
    expect(brand.colors.accent).toBe('#0EA5E9');
    expect(brand.colors.muted).toBe('#6B7280');
    expect(brand.font).toEqual({ ...reportTheme.font, body: 13, family: 'Inter' });
    expect(brand.spacing).toEqual(reportTheme.spacing);
    expect(reportTheme.colors.primary).toBe('#1E3A8A');
    expect(parseColor('accent/50', brand.colors)).toEqual({ hex: '#0EA5E9', alpha: 0.5 });
  });

  it('theme.font.family=courier → Text가 /BaseFont /Courier 를 쓴다', async () => {
    const text = latin1(await renderPdfToBytes(Document({}, Page({}, Text('abc'))), { ...RAW, theme: createTheme({ font: { family: 'courier' } }) }));
    expect(text).toContain('/BaseFont /Courier');
    expect(text).not.toContain('/BaseFont /Helvetica');
  });

  it('테마에 없는 토큰은 unknown color 오류 (문서 30 "자주 하는 실수")', async () => {
    await expect(renderPdfToBytes(Document({}, Page({}, Col({ h: 10, bg: 'accent' }))), RAW)).rejects.toThrow(/unknown color "accent"/);
  });
});

describe('colors: 문서가 허용하는 표기만 받는다 (docs/ko/10·30)', () => {
  it('#RGB·#RRGGBB·토큰·/알파 OK; #RRGGBBAA·rgb()·CSS 이름·소수 알파는 throw', () => {
    expect(parseColor('#abc')).toEqual({ hex: '#AABBCC' });
    expect(parseColor('good/12')).toEqual({ hex: '#1D82FF', alpha: 0.12 });
    expect(parseColor(' #FFFFFF/0 ')).toEqual({ hex: '#FFFFFF', alpha: 0 });
    expect(() => parseColor('#2E5DCC80')).toThrow(/unknown color/);
    expect(() => parseColor('rgb(1,2,3)')).toThrow(/unknown color/);
    expect(() => parseColor('rgba(1,2,3,0.5)')).toThrow(/invalid color alpha|unknown color/);
    expect(() => parseColor('red')).toThrow(/unknown color/);
    expect(() => parseColor('primary/101')).toThrow(/invalid color alpha/);
    expect(() => parseColor('primary/-1')).toThrow(/invalid color alpha/);
  });

  it('회귀: 소수 알파 "primary/0.5"는 invalid color alpha 오류여야 한다 (문서 30·10: "소수는 받지 않습니다")', () => {
    expect(() => parseColor('primary/0.5')).toThrow(/invalid color alpha/);
  });

  it('parseBorder 기본: 스타일 solid, 색 #333333; 두께 0은 null', () => {
    expect(parseBorder('1.5')).toEqual({ width: 1.5, style: 'solid', color: { hex: '#333333' } });
    expect(parseBorder('0 solid #FFF')).toBeNull();
    expect(parseBorder('1 dotted border', cleanTheme.colors)).toEqual({ width: 1, style: 'dotted', color: { hex: '#D8D8D8' } });
  });
});

// ---------------------------------------------------------------------------
// diagnostics
// ---------------------------------------------------------------------------
describe('diagnostics (docs/ko/31)', () => {
  it('BOX_VERTICAL_OVERFLOW: 필드와 message 문장이 정확하다', async () => {
    const { diagnostics } = await measurePdf(Document({}, Page({ p: 0 }, Col({ label: 'hero', h: 100 }, Col({ h: 300 })))), quiet);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toEqual({
      code: 'BOX_VERTICAL_OVERFLOW',
      severity: 'error',
      page: 1,
      overflowPx: 200,
      measuredSize: 300,
      limitSize: 100,
      nodePath: 'Document > Page[1] > Col(hero)',
      message: 'BOX_VERTICAL_OVERFLOW: Document > Page[1] > Col(hero) height 300px exceeds 100px by +200px on page 1',
    });
  });

  it('HORIZONTAL_OVERFLOW: 문서 예제 (Row 492, 220×3 + gap 16×2 = 692) → +200', async () => {
    const tree = Document({}, Page({ p: 0 }, Row({ label: 'toolbar', w: 492, gap: 16 }, Col({ w: 220, h: 10 }), Col({ w: 220, h: 10 }), Col({ w: 220, h: 10 }))));
    const { diagnostics } = await measurePdf(tree, quiet);
    expect(diagnostics.map((d) => d.code)).toEqual(['HORIZONTAL_OVERFLOW']);
    expect(diagnostics[0]).toMatchObject({ measuredSize: 692, limitSize: 492, overflowPx: 200, nodePath: 'Document > Page[1] > Row(toolbar)' });
    expect(diagnostics[0]!.message).toBe('HORIZONTAL_OVERFLOW: Document > Page[1] > Row(toolbar) width 692px exceeds 492px by +200px on page 1');
  });

  it('PAGE_VERTICAL_OVERFLOW on 둘째 Page: page 2, Page[2], limit = 용지 높이 px', async () => {
    const tree = Document({}, Page({}, Text('ok')), Page({ p: 0 }, Col({ h: 5000 })));
    const { diagnostics } = await measurePdf(tree, quiet);
    expect(diagnostics).toHaveLength(1);
    const pageH = (H * 1200) / W;
    expect(diagnostics[0]).toMatchObject({ code: 'PAGE_VERTICAL_OVERFLOW', page: 2, nodePath: 'Document > Page[2]', measuredSize: 5000, limitSize: r2(pageH), overflowPx: r2(5000 - pageH) });
  });

  it('UNBREAKABLE_OVERFLOW: Flow(margin 40) 안 h=5000 → limit = pageHeightPx - 80, page 1', async () => {
    const tree = Document({}, Flow({}, Col({ label: 'big', h: 5000 })));
    const { diagnostics, pageCount } = await measurePdf(tree, quiet);
    expect(pageCount).toBe(1);
    expect(diagnostics.map((d) => d.code)).toEqual(['UNBREAKABLE_OVERFLOW']);
    const limit = (H * 1200) / W - 80;
    expect(diagnostics[0]).toMatchObject({ page: 1, nodePath: 'Document > Flow > Col(big)', measuredSize: 5000, limitSize: r2(limit), overflowPx: r2(5000 - limit) });
  });

  it('경로 라벨: id가 label보다 우선 (Col#kpi), label만이면 Col(kpi)', async () => {
    const a = await measurePdf(Document({}, Page({ p: 0 }, Col({ id: 'kpi', label: 'x', h: 10 }, Col({ h: 20 })))), quiet);
    const b = await measurePdf(Document({}, Page({ p: 0 }, Col({ label: 'kpi', h: 10 }, Col({ h: 20 })))), quiet);
    expect(a.diagnostics[0]!.nodePath).toBe('Document > Page[1] > Col#kpi');
    expect(b.diagnostics[0]!.nodePath).toBe('Document > Page[1] > Col(kpi)');
  });

  it('DiagnosticsCollector.report: (노드, 코드) 1건만, 재보고는 null, 다른 코드는 별건', () => {
    const d = new DiagnosticsCollector();
    const node: PdfNode = { type: 'col', props: {}, children: [] };
    d.page = 3;
    const first = d.report('BOX_VERTICAL_OVERFLOW', node, 120.456, 100);
    expect(first).toMatchObject({ page: 3, overflowPx: 20.46, measuredSize: 120.46, limitSize: 100, nodePath: 'col' });
    expect(d.report('BOX_VERTICAL_OVERFLOW', node, 500, 100)).toBeNull();
    expect(d.report('HORIZONTAL_OVERFLOW', node, 10, 5)).not.toBeNull();
    expect(d.items).toHaveLength(2);
    expect(d.hasOverflow(node)).toBe(true);
    expect(d.hasOverflow({ type: 'col', props: {}, children: [] })).toBe(false);
  });

  it('strictLayout이면 onOverflow는 호출되지 않고 LayoutOverflowError.diagnostics에 같은 배열', async () => {
    const onOverflow = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tree = Document({}, Page({ p: 0 }, Col({ h: 10 }, Col({ h: 20 }))));
    let caught: unknown;
    try {
      await measurePdf(tree, { strictLayout: true, onOverflow });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(lib.LayoutOverflowError);
    expect((caught as lib.LayoutOverflowError).diagnostics).toHaveLength(1);
    expect(onOverflow).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('회귀: Flow 안 블록의 BOX_VERTICAL_OVERFLOW page는 1부터 센다 (문서 31: "1부터 세고")', async () => {
    const tree = Document({}, Flow({}, Col({ label: 'card', h: 100 }, Col({ h: 300 }))));
    const { diagnostics } = await measurePdf(tree, quiet);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]!.code).toBe('BOX_VERTICAL_OVERFLOW');
    expect(diagnostics[0]!.page).toBe(1);
    expect(diagnostics[0]!.message).toContain('on page 1');
  });

  it('회귀: Flow header가 넘치면 measurePdf와 renderPdf의 진단 수가 같아야 한다 (문서 35 §5·31 §6)', async () => {
    const tree = Document({}, Flow({ header: () => Col({ label: 'hdr', h: 10 }, Col({ h: 50 })) }, Text('x')));
    const m = await measurePdf(tree, quiet);
    const r = await renderPdf(tree, quiet);
    expect(m.diagnostics.map((d) => d.code)).toEqual(['BOX_VERTICAL_OVERFLOW']);
    expect(r.diagnostics.length).toBe(m.diagnostics.length);
  });
});

// ---------------------------------------------------------------------------
// filters
// ---------------------------------------------------------------------------
describe('filters (docs/ko/33)', () => {
  it('pageMatches: 역순 범위도 포함, 잘못된 표기는 throw', () => {
    expect(pageMatches(['5-3'], 4)).toBe(true);
    expect(pageMatches(['5-3'], 6)).toBe(false);
    expect(pageMatches(['2+'], 2)).toBe(true);
    expect(pageMatches(['2+'], 1)).toBe(false);
    expect(() => pageMatches(['a-b' as never], 1)).toThrow(/invalid page spec/);
  });

  it('applyFilters: hidden true/collapse 제거, placeholder 표시, filterNode 모드 반환, includeTags는 태그 없는 노드 유지', () => {
    const tree = Document(
      {},
      Page({}, Col({ hidden: true, label: 'a' }), Col({ hidden: 'collapse', label: 'b' }), Col({ hidden: 'placeholder', label: 'c' }), Col({ label: 'd', tag: 'x' }), Col({ label: 'e' })),
    );
    const page = (t: PdfNode) => (t.children[0] as PdfNode).children as PdfNode[];
    const labels = (t: PdfNode) => page(t).map((n) => `${(n.props as { label: string }).label}:${String((n.props as { hidden?: unknown }).hidden)}`);
    expect(labels(applyFilters(tree, {}))).toEqual(['c:placeholder', 'd:undefined', 'e:undefined']);
    expect(labels(applyFilters(tree, { includeTags: ['y'] }))).toEqual(['c:placeholder', 'e:undefined']);
    expect(labels(applyFilters(tree, { includeTags: ['y'], hideMode: 'placeholder' }))).toEqual(['c:placeholder', 'd:placeholder', 'e:undefined']);
    expect(labels(applyFilters(tree, { filterNode: (n) => ((n.props as { label?: string }).label === 'e' ? 'placeholder' : true) }))).toEqual(['c:placeholder', 'd:undefined', 'e:placeholder']);
    expect(labels(applyFilters(tree, { filterNode: (n) => (n.props as { label?: string }).label !== 'd', hideMode: 'placeholder' }))).toEqual(['c:placeholder', 'd:placeholder', 'e:undefined']);
    // 원본 불변
    expect(page(tree)).toHaveLength(5);
  });

  it('excludeTypes는 Page 안 깊은 곳의 타입도 뺀다', () => {
    const tree = Document({}, Page({}, Col({}, Row({}, Text('t')), Text('u'))));
    const out = applyFilters(tree, { excludeTypes: ['text'] });
    const count = (n: PdfNode): number => (n.type === 'text' ? 1 : 0) + n.children.reduce((s, c) => s + (typeof c === 'string' ? 0 : count(c)), 0);
    expect(count(out)).toBe(0);
    expect(count(tree)).toBe(2);
  });

  it('pages 필터는 레이아웃 뒤: pageCount 1, totalPages 3, footer는 "2/3"', async () => {
    const tree = Document({}, Flow({ footer: ({ page, totalPages }) => Text(`${page}/${totalPages}`) }, Col({ h: 1500 }), Col({ h: 1500 }), Col({ h: 1500 })));
    const { pageCount, totalPages, blob } = await renderPdf(tree, { ...RAW, pages: [2], ...quiet });
    expect(totalPages).toBe(3);
    expect(pageCount).toBe(1);
    const text = latin1(new Uint8Array(await blob.arrayBuffer()));
    expect(text).toContain('(2/3) Tj');
    expect(text).not.toContain('(1/3) Tj');
    expect(text).toContain('/Count 1');
  });

  it('pages가 아무 페이지도 고르지 않으면 throw', async () => {
    await expect(renderPdfToBytes(Document({}, Page({}, Text('x'))), { pages: [9] })).rejects.toThrow(/selected no page/);
  });

  it('페이지가 0장인 문서는 pages 필터 오류가 아닌 자기 메시지로 throw', async () => {
    const tree = Document({}, Flow({}, lib.PageBreak({})));
    await expect(renderPdfToBytes(tree, quiet)).rejects.toThrow('behavon-jspdfex: the document produced no page');
  });

  it('페이지가 0장이거나 pages가 아무 페이지도 고르지 않으면 measurePdf도 render와 같은 메시지로 throw (docs/ko/33, 35)', async () => {
    const noPage = 'behavon-jspdfex: the document produced no page';
    const onlyBreak = Document({}, Flow({}, lib.PageBreak({})));
    await expect(measurePdf(onlyBreak, quiet)).rejects.toThrow(noPage);
    const empty = Document({}, Flow({}));
    await expect(measurePdf(empty, quiet)).rejects.toThrow(noPage);
    await expect(renderPdfToBytes(empty, quiet)).rejects.toThrow(noPage);
    const filtered = Document({}, Flow({}, Col({ h: 50, tag: 'x' })));
    const cfg = { ...quiet, excludeTags: ['x'] };
    await expect(measurePdf(filtered, cfg)).rejects.toThrow(noPage);
    await expect(renderPdfToBytes(filtered, cfg)).rejects.toThrow(noPage);
    const onePage = Document({}, Page({}, Text('x')));
    await expect(measurePdf(onePage, { ...quiet, pages: [9] })).rejects.toThrow(/`pages` filter selected no page/);
  });

  it("hidden='placeholder' 노드는 bg도 그리지 않는다 (re 0개)", async () => {
    const text = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ h: 10, bg: '#FF0000', hidden: 'placeholder' }))), RAW));
    expect(ops(text, 're')).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// flags
// ---------------------------------------------------------------------------
describe('flags (docs/ko/32)', () => {
  const withFlag = () => Document({}, Page({ p: 0 }, Col({ flag: 'section', label: 'Hero', w: 300, h: 100, bg: '#FF0000' })));
  const noFlag = () => Document({}, Page({ p: 0 }, Col({ w: 300, h: 100, bg: '#FF0000' })));

  it('flags 생략: flag/label이 있어도 출력이 바이트 단위로 같다 ("1바이트도 늘지 않습니다")', async () => {
    const a = strip(latin1(await renderPdfToBytes(withFlag(), RAW)));
    const b = strip(latin1(await renderPdfToBytes(noFlag(), RAW)));
    expect(a).toBe(b);
  });

  it("section 프리셋: 1.5px 선폭, #2563EB RG + /CA 0.8, 배지 'Hero · 300×100'", async () => {
    const text = latin1(await renderPdfToBytes(withFlag(), { ...RAW, flags: ['section'] }));
    expect(lineWidths(text).map(r2)).toContain(r2(1.5 * F));
    const RG = ops(text, 'RG').find((v) => v.length === 3);
    expect(RG![0]).toBeCloseTo(37 / 255, 2);
    expect(RG![1]).toBeCloseTo(99 / 255, 2);
    expect(RG![2]).toBeCloseTo(235 / 255, 2);
    expect(text).toMatch(/\/CA 0\.80?\b/);
    expect(text).toContain('(Hero \xb7 300\xd7100) Tj');
    // 배지 폰트 9px → 9·f pt
    expect(ops(text, 'Tf').map((v) => r2(v[v.length - 1]!))).toContain(r2(9 * F));
  });

  it('slot 프리셋: bg #16A34A/6 → /ca 0.06, dashed 1px → [3f 3f] 0 d', async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ flag: 'slot', w: 300, h: 100 })));
    const text = latin1(await renderPdfToBytes(tree, { ...RAW, flags: ['slot'] }));
    expect(text).toMatch(/\/ca 0\.06\b/);
    expect(text).toMatch(/\/CA 0\.85\b/);
    const dash = /\[([\d.]+) ([\d.]+)\] 0\.?0* d/.exec(text);
    expect(dash).not.toBeNull();
    expect(Number(dash![1])).toBeCloseTo(3 * F, 4);
    expect(text).toContain('(slot \xb7 300\xd7100) Tj'); // label 없음 → 플래그 이름
  });

  it('leaf 프리셋은 배지가 없다; 라벨 없는 알 수 없는 플래그는 아무것도 그리지 않는다', async () => {
    const leaf = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ flag: 'leaf', label: 'L', w: 300, h: 100 }))), { ...RAW, flags: ['leaf'] }));
    expect(leaf).not.toContain('Tj');
    expect(lineWidths(leaf)).toEqual([expect.closeTo(0.75 * F, 4)]);
    const unknown = strip(latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ flag: 'focus', label: 'F', w: 300, h: 100 }))), { ...RAW, flags: ['focus'] })));
    const plain = strip(latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ w: 300, h: 100 }))), RAW)));
    expect(unknown).toBe(plain);
  });

  it('print-guide는 underlay: 테두리 S가 노드 bg의 re보다 먼저 나온다; section은 뒤에', async () => {
    const mk = (flag: string) => Document({}, Page({ p: 0 }, Col({ flag, w: 300, h: 100, bg: '#FF0000' })));
    const under = latin1(await renderPdfToBytes(mk('print-guide'), { ...RAW, flags: ['print-guide'] }));
    const over = latin1(await renderPdfToBytes(mk('section'), { ...RAW, flags: ['section'] }));
    expect(under.search(/\bS\b/)).toBeLessThan(under.search(/\bre\s+f\b/));
    expect(over.search(/\bS\b/)).toBeGreaterThan(over.search(/\bre\s+f\b/));
  });

  it('우선순위: 노드 flagStyle > config flagStyles > 프리셋', async () => {
    const node = Document({}, Page({ p: 0 }, Col({ flag: 'section', w: 300, h: 100, flagStyle: { bg: '#0000FF' } })));
    const cfg = Document({}, Page({ p: 0 }, Col({ flag: 'section', w: 300, h: 100 })));
    const a = latin1(await renderPdfToBytes(node, { ...RAW, flags: ['section'], flagStyles: { section: { bg: '#00FF00' } } }));
    const b = latin1(await renderPdfToBytes(cfg, { ...RAW, flags: ['section'], flagStyles: { section: { bg: '#00FF00' } } }));
    const rgb = (s: string) => ops(s, 'rg').filter((v) => v.length === 3).map((v) => v.map((n) => Math.round(n)));
    expect(rgb(a)).toContainEqual([0, 0, 1]);
    expect(rgb(a)).not.toContainEqual([0, 1, 0]);
    expect(rgb(b)).toContainEqual([0, 1, 0]);
    expect(lineWidths(b)).toHaveLength(0); // 프리셋 border는 덮어써져 사라진다
  });

  it("flagStyle 맵: flag={['slot','focus']} 에서 focus만 켜면 focus 스타일만", async () => {
    const tree = Document({}, Page({ p: 0 }, Col({ flag: ['slot', 'focus'], w: 300, h: 100, flagStyle: { focus: { bg: '#0000FF' } } })));
    const text = latin1(await renderPdfToBytes(tree, { ...RAW, flags: ['focus'] }));
    expect(ops(text, 'rg').filter((v) => v.length === 3).map((v) => v.map(Math.round))).toEqual([[0, 0, 1]]);
    expect(text).not.toMatch(/\/ca 0\.06\b/);
  });

  it('measurePdf는 flags를 무시하고 같은 결과를 준다', async () => {
    const a = await measurePdf(withFlag(), { flags: true });
    const b = await measurePdf(withFlag(), {});
    expect(a).toEqual(b);
  });
});

// ---------------------------------------------------------------------------
// vnode · JSON AST
// ---------------------------------------------------------------------------
describe('vnode (docs/ko/38·39)', () => {
  it('중첩 배열 평탄화, null/false/undefined/true 제거, 숫자 문자열화, 빈 문자열 제거', () => {
    expect(normalizeChildren([[['a', [null, 0, [false, 'b', undefined, true, '', 1.5]]]]], { promoteStrings: false })).toEqual(['a', '0', 'b', '1.5']);
  });

  it("컨테이너 첫 인자가 객체가 아니면 첫 자식: Col('hi') → text 노드", () => {
    expect(Col('hi')).toEqual({ type: 'col', props: {}, children: [{ type: 'text', props: {}, children: ['hi'] }] });
    expect(Col(Text('a'), Text('b')).children).toHaveLength(2);
  });

  it('createNode: props.children 먼저, rest children 뒤; children 키는 props에서 제거', () => {
    const n = createNode('col', { gap: 1, children: ['a'] }, ['b'], { promoteStrings: false });
    expect(n).toEqual({ type: 'col', props: { gap: 1 }, children: ['a', 'b'] });
  });

  it('JSON 왕복: 배열 props(radius, tag, data)와 중첩 노드가 보존된다', () => {
    const tree = Document({ title: 'T' }, Page({ p: 4 }, Col({ radius: [1, 2, 3, 4], tag: ['a', 'b'] }, lib.Sparkline({ data: [1, 2, 3], h: 10 }), Text({ size: 10 }, 'x', Text({ bold: true }, 'y')))));
    const round = JSON.parse(JSON.stringify(tree)) as PdfNode;
    expect(round).toEqual(tree);
    expect(isPdfNode(round)).toBe(true);
  });

  it('isPdfNode: 세 필드 타입 검사 (props는 object, children은 배열)', () => {
    expect(isPdfNode({ type: 'text', props: {}, children: [] })).toBe(true);
    expect(isPdfNode({ type: 'text', props: {} })).toBe(false);
    expect(isPdfNode({ type: 'text', children: [] })).toBe(false);
    expect(isPdfNode({ type: 1, props: {}, children: [] })).toBe(false);
    expect(isPdfNode([])).toBe(false);
  });

  it('회귀: isPdfNode는 props:null을 노드로 받아들인다 (문서 38: props는 object)', () => {
    expect(isPdfNode({ type: 'text', props: null, children: [] })).toBe(false);
  });
});

describe('jsx-runtime / jsx-dev-runtime', () => {
  it('key는 props로 전달되지 않는다', () => {
    const n = <Col key="k1" gap={2}><Text key="t">a</Text></Col>;
    expect(n.props).toEqual({ gap: 2 });
    expect((n.children[0] as PdfNode).props).toEqual({});
    expect(jsx(Col, { gap: 3 }, 'kk').props).toEqual({ gap: 3 });
  });

  it('자식 하나 vs 여럿: children 길이 1 / 2, jsxs === jsx', () => {
    expect((<Col><Text>a</Text></Col>).children).toHaveLength(1);
    expect((<Col><Text>a</Text><Text>b</Text></Col>).children).toHaveLength(2);
    expect(jsxs).toBe(jsx);
  });

  it('Fragment는 부모에 펼쳐지고 Text 안 숫자는 문자열 런', () => {
    const n = (
      <Col>
        <>
          <Text>a</Text>
          <>
            <Text>b</Text>
            {false}
          </>
        </>
        {[<Text key="c">c</Text>, null]}
      </Col>
    );
    expect(n.children.map((c) => (c as PdfNode).children[0])).toEqual(['a', 'b', 'c']);
    expect((<Text>n={1 + 1}</Text>).children).toEqual(['n=', '2']);
    expect(Fragment({ children: ['x'] })).toEqual({ type: 'fragment', props: {}, children: ['x'] });
  });

  it('intrinsic 태그는 throw; jsxDEV는 source를 넣고 이미 있으면 덮지 않는다', () => {
    expect(() => jsx('div' as never, {})).toThrow(/intrinsic element <div> is not supported/);
    const src = { fileName: 'a.tsx', lineNumber: 1, columnNumber: 2 };
    const n = jsxDEV(Col, { children: Text('x') }, undefined, false, src);
    expect(n.source).toEqual(src);
    const shared = Col({});
    const again = jsxDEV(() => shared, {}, undefined, false, { fileName: 'b.tsx', lineNumber: 9, columnNumber: 9 });
    expect(again.source).toEqual({ fileName: 'b.tsx', lineNumber: 9, columnNumber: 9 });
    const third = jsxDEV(() => shared, {}, undefined, false, { fileName: 'c.tsx', lineNumber: 1, columnNumber: 1 });
    expect(third.source!.fileName).toBe('b.tsx');
  });
});

// ---------------------------------------------------------------------------
// session
// ---------------------------------------------------------------------------
describe('session (docs/ko/34·35)', () => {
  it('Document 메타데이터 5종이 Info 사전에 들어간다', async () => {
    const text = latin1(await renderPdfToBytes(Document({ title: 'T1', author: 'A1', subject: 'S1', keywords: 'k1, k2', creator: 'C1' }, Page({}, Text('x'))), RAW));
    expect(text).toContain('/Title (T1)');
    expect(text).toContain('/Author (A1)');
    expect(text).toContain('/Subject (S1)');
    expect(text).toContain('/Keywords (k1, k2)');
    expect(text).toContain('/Creator (C1)');
  });

  it('한글 title은 PDF 텍스트 문자열(UTF-16BE BOM)로 인코딩된다 (문서 34 예제 "분기 보고서"; jsPDF to8bitStream)', async () => {
    const text = latin1(await renderPdfToBytes(Document({ title: '분기' }, Page({}, Text('x'))), RAW));
    // '분' U+BD84, '기' U+AE30 → FE FF BD 84 AE 30
    expect(text).toContain('/Title (\xFE\xFF\xBD\x84\xAE\x30)');
  });

  it('compress 기본 true → /FlateDecode; RAW(compress:false) → 없음', async () => {
    const tree = Document({}, Page({}, Text('x')));
    expect(latin1(await renderPdfToBytes(tree))).toContain('/FlateDecode');
    expect(latin1(await renderPdfToBytes(tree, RAW))).not.toContain('/FlateDecode');
  });

  it('ownerPassword만 있어도 /Encrypt (문서 34 §4)', async () => {
    const text = latin1(await renderPdfToBytes(Document({}, Page({}, Text('x'))), { security: { ownerPassword: 'o', permissions: ['print'] } }));
    expect(text).toContain('/Encrypt');
    expect(text).toContain('/Filter /Standard');
  });

  it('renderPdfToBlob / renderPdf: application/pdf Blob, %PDF- 시작, 결과 필드', async () => {
    const tree = Document({}, Page({}, Text('x')));
    const blob = await renderPdfToBlob(tree);
    expect(blob.type).toBe('application/pdf');
    expect(latin1(new Uint8Array(await blob.arrayBuffer()).subarray(0, 5))).toBe('%PDF-');
    const r = await renderPdf(tree);
    expect(Object.keys(r).sort()).toEqual(['blob', 'diagnostics', 'hasOverflow', 'pageCount', 'totalPages']);
    expect(r).toMatchObject({ pageCount: 1, totalPages: 1, diagnostics: [], hasOverflow: false });
    const m = await measurePdf(tree);
    expect(Object.keys(m).sort()).toEqual(['diagnostics', 'hasOverflow', 'pageCount', 'totalPages']);
  });

  it.skipIf(inBrowser)('downloadPdf는 Node에서 문서의 메시지로 throw', async () => {
    await expect(downloadPdf(Document({}, Page({}, Text('x'))), 'a.pdf')).rejects.toThrow(/downloadPdf needs a browser; use renderPdfToBytes elsewhere/);
  });

  it.runIf(inBrowser)('브라우저: downloadPdf는 blob: 주소와 파일 이름으로 내려받기를 누르고 { pageCount, totalPages, diagnostics, hasOverflow }를 돌려준다 (docs/ko/35)', async () => {
    const clicked: Array<{ href: string; download: string }> = [];
    const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.href, download: this.download });
    });
    try {
      const r = await downloadPdf(Document({}, Page({}, Text('x'))), 'a.pdf');
      expect(r).toEqual({ pageCount: 1, totalPages: 1, diagnostics: [], hasOverflow: false });
      expect(clicked).toHaveLength(1);
      expect(clicked[0]!.href).toMatch(/^blob:/);
      expect(clicked[0]!.download).toBe('a.pdf');
    } finally {
      spy.mockRestore();
    }
  });

  it('회귀: paper가 jsPDFOptions 객체여도 config.orientation은 모든 페이지에 적용된다 (문서 01: "자기 방향을 정하지 않은 모든 페이지의 방향")', async () => {
    const tree = Document({}, Page({}, Text('1')), Page({}, Text('2')));
    const text = latin1(await renderPdfToBytes(tree, { paper: { unit: 'pt', format: 'a4', compress: false }, orientation: 'landscape' }));
    const boxes = mediaBoxes(text);
    expect(boxes).toHaveLength(2);
    for (const [w, h] of boxes) {
      expect(w).toBeCloseTo(841.89, 2);
      expect(h).toBeCloseTo(595.28, 2);
    }
  });

  it('문자열 paper + orientation landscape: 두 페이지 모두 가로', async () => {
    const tree = Document({}, Page({}, Text('1')), Page({}, Text('2')));
    const text = latin1(await renderPdfToBytes(tree, { paper: 'a4', orientation: 'landscape' }));
    expect(mediaBoxes(text)).toEqual([[expect.closeTo(841.89, 2), expect.closeTo(595.28, 2)], [expect.closeTo(841.89, 2), expect.closeTo(595.28, 2)]]);
  });

  it('첫 Page만 landscape: /Count 1, MediaBox 가로, Custom rect 폭 = 1200px', async () => {
    let rect: Rect | null = null;
    const tree = Document({}, Page({ orientation: 'landscape', p: 0 }, Custom({ h: 10, paint: (_d, r) => { rect = r; } })));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    expect(text).toContain('/Count 1');
    expect(mediaBoxes(text)).toEqual([[expect.closeTo(841.89, 2), expect.closeTo(595.28, 2)]]);
    expect(rect!.w).toBe(1200);
  });

  it('둘째 Page만 letter: MediaBox 순서 [a4, letter]', async () => {
    const tree = Document({}, Page({}, Text('1')), Page({ paper: 'letter' }, Text('2')));
    const text = latin1(await renderPdfToBytes(tree, RAW));
    expect(mediaBoxes(text)).toEqual([[expect.closeTo(595.28, 2), expect.closeTo(841.89, 2)], [612, 792]]);
  });
});

// ---------------------------------------------------------------------------
// compiler
// ---------------------------------------------------------------------------
describe('compiler', () => {
  const minimalCtx = (): PdfRenderContext =>
    ({ docState: createDocumentState(), diagnostics: new DiagnosticsCollector(), flags: new Set<string>(), flagStyles: {}, dryRun: true }) as unknown as PdfRenderContext;

  it('registry: 내장 타입 등록, 알 수 없는 타입은 이름을 밝히며 throw', () => {
    for (const t of ['document', 'page', 'flow', 'section', 'col', 'row', 'grid', 'zbox', 'anchor', 'text', 'footnote', 'image', 'svg', 'custom', 'table', 'sparkline', 'progressbar', 'multicol', 'textfield', 'checkbox', 'selectfield', 'pagebreak', 'toc']) {
      expect(hasNode(t), t).toBe(true);
    }
    expect(hasNode('hologram')).toBe(false);
    expect(() => measureNode({ type: 'hologram', props: {}, children: [] }, minimalCtx(), { maxW: 1, maxH: 1, stretchW: false })).toThrow(/unknown node type "hologram"/);
  });

  it('createDocumentState 초기값', () => {
    const s = createDocumentState();
    expect(s).toMatchObject({ currentPage: 1, totalPages: 0, bookmarks: [], pendingLinks: [], footnoteSeq: 0 });
    expect(s.bookmarkPages.size).toBe(0);
    expect(s.idPages.size).toBe(0);
    expect(s.footnotes.size).toBe(0);
  });

  it('paintNodeSlice: paint 중 sliceOf가 보이고, 끝나면(예외 포함) 지워진다; placeholder는 paint를 호출하지 않는다', () => {
    const seen: unknown[] = [];
    registerNode('audit-probe', {
      measure: () => ({ w: 0, h: 0 }),
      paint(node, ctx) {
        seen.push(sliceOf(node, ctx));
        if ((node.props as { boom?: boolean }).boom) throw new Error('boom');
      },
    });
    const ctx = minimalCtx();
    const node: PdfNode = { type: 'audit-probe', props: {}, children: [] };
    const rect = { x: 0, y: 0, w: 1, h: 1 };
    expect(sliceOf(node, ctx)).toBeUndefined();
    paintNodeSlice(node, ctx, rect, { from: 1, to: 3, isFirst: false, isLast: true });
    expect(seen).toEqual([{ from: 1, to: 3, isFirst: false, isLast: true }]);
    expect(sliceOf(node, ctx)).toBeUndefined();
    paintNode(node, ctx, rect);
    expect(seen[1]).toBeUndefined();
    const bad: PdfNode = { type: 'audit-probe', props: { boom: true }, children: [] };
    expect(() => paintNodeSlice(bad, ctx, rect, { from: 0, to: 1, isFirst: true, isLast: true })).toThrow('boom');
    expect(sliceOf(bad, ctx)).toBeUndefined();
    const hidden: PdfNode = { type: 'audit-probe', props: { hidden: 'placeholder' }, children: [] };
    paintNode(hidden, ctx, rect);
    expect(seen).toHaveLength(3);
  });

  it('link prop은 dryRun이 아닐 때만 pendingLinks에 현재 페이지와 rect를 쌓는다', () => {
    const ctx = minimalCtx();
    const node: PdfNode = { type: 'audit-probe', props: { link: 'https://x' }, children: [] };
    paintNode(node, ctx, { x: 1, y: 2, w: 3, h: 4 });
    expect(ctx.docState.pendingLinks).toEqual([]);
    const live = { ...ctx, dryRun: false } as PdfRenderContext;
    live.docState.currentPage = 7;
    paintNode(node, live, { x: 1, y: 2, w: 3, h: 4 });
    expect(live.docState.pendingLinks).toEqual([{ page: 7, rect: { x: 1, y: 2, w: 3, h: 4 }, target: 'https://x' }]);
  });
});

// ---------------------------------------------------------------------------
// index.ts exports
// ---------------------------------------------------------------------------
describe('exports: 문서(docs/ko/*.md, README)에 나오는 이름이 모두 있다', () => {
  const documented = [
    'Document', 'Page', 'Flow', 'Section', 'PageBreak', 'TableOfContents', 'MultiCol',
    'Col', 'Row', 'Grid', 'ZBox', 'Anchor', 'Text', 't', 'Footnote',
    'Table', 'Sparkline', 'ProgressBar', 'Image', 'Svg', 'Custom',
    'TextField', 'CheckBox', 'SelectField',
    'downloadPdf', 'renderPdf', 'renderPdfToBlob', 'renderPdfToBytes', 'measurePdf',
    'createTheme', 'cleanTheme', 'reportTheme', 'compactTheme',
    'LayoutOverflowError', 'isPdfNode', 'walkNodes', 'disposeFontCache',
  ] as const;

  it.each(documented)('behavon-jspdfex exports %s', (name) => {
    expect((lib as Record<string, unknown>)[name], name).toBeDefined();
  });

  it('함수형 심볼의 typeof', () => {
    const fns = ['Document', 'Page', 'Flow', 'Col', 'Row', 'Text', 't', 'Table', 'renderPdf', 'renderPdfToBlob', 'renderPdfToBytes', 'measurePdf', 'downloadPdf', 'createTheme', 'isPdfNode', 'walkNodes', 'disposeFontCache', 'LayoutOverflowError'];
    for (const f of fns) expect(typeof (lib as Record<string, unknown>)[f], f).toBe('function');
    for (const th of ['cleanTheme', 'reportTheme', 'compactTheme']) expect(typeof (lib as Record<string, unknown>)[th], th).toBe('object');
  });

  it('서브패스: woff2.installWoff2, variable-font.installVariableFont, jsx-runtime {jsx, jsxs, Fragment}, jsx-dev-runtime {jsxDEV, Fragment}', () => {
    expect(typeof woff2.installWoff2).toBe('function');
    expect(typeof vf.installVariableFont).toBe('function');
    expect(typeof jsxRuntime.jsx).toBe('function');
    expect(typeof jsxRuntime.jsxs).toBe('function');
    expect(typeof jsxRuntime.Fragment).toBe('function');
    expect(typeof jsxDevRuntime.jsxDEV).toBe('function');
    expect(jsxDevRuntime.Fragment).toBe(jsxRuntime.Fragment);
    expect(lib.Fragment).toBe(jsxRuntime.Fragment);
  });
});

// 타입 전용 import 사용 표시 (noUnusedLocals 회피)
void (null as unknown as LayoutDiagnostic | null);
