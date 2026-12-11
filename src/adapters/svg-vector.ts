/**
 * SVG → jsPDF 네이티브 벡터 직변환기 (Phase 3). 의존성 없음 (DOMParser를 쓰지 않는 자체 XML 토크나이저).
 *
 * 지원: <svg viewBox/width/height>, <g transform>, <path d>(M L H V C S Q T A Z), <rect rx>, <circle>, <ellipse>,
 *       <line>, <polyline>, <polygon>, <text>(x y font-size font-weight text-anchor fill; <tspan>은 원문 순서, x y dx dy는 글자별 목록 가능; <textPath href startOffset>), display:none·visibility, fill/stroke/stroke-width/
 *       opacity/fill-opacity/stroke-opacity/stroke-dasharray, style="" 인라인, transform(matrix translate scale rotate skewX skewY),
 *       <defs><linearGradient/radialGradient>는 첫 stop 색으로 근사(href로 물려받은 stop 포함), <clipPath>는 사각형 1개일 때만 클립.
 * 폴백 판정(`needsRaster`): <filter>, <feGaussianBlur> 등 fe*, <image>, <pattern>, <mask>, <foreignObject>가 있으면 래스터.
 * 모든 좌표는 아핀 행렬을 JS에서 누적해 Virtual px로 바꾼 뒤 ctx.coords.tx로 jsPDF 단위가 된다.
 */

import type { PdfRenderContext, ResolvedFont } from '../core/compiler.js';
import type { Rect } from '../core/layout-math.js';
import { withGraphicsState } from '../core/paint.js';

// ---------------------------------------------------------------------------
// 최소 XML 파서
// ---------------------------------------------------------------------------

export interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
  /** 글자 조각과 자식 요소를 원문 순서대로 (text·children은 순서가 섞여 있어 <text> 안의 <tspan> 배치에 쓴다) */
  content: Array<string | XmlNode>;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: '\u00a0' };

/** 유니코드 범위(서로게이트 제외) 밖의 문자 참조는 대체 문자로 둔다. fromCodePoint는 범위 밖에서 RangeError를 던진다 */
function codePointChar(cp: number): string {
  return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : '\ufffd';
}

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e.startsWith('#x')) return codePointChar(parseInt(e.slice(2), 16));
    if (e.startsWith('#')) return codePointChar(parseInt(e.slice(1), 10));
    return ENTITIES[e] ?? m;
  });
}

/** SVG 숫자 문법의 토큰 (구분자 없이 붙은 "10-20", "1.5.5"도 나눈다) */
const SVG_NUMBER = /[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi;

/**
 * 공백·쉼표로 나뉜 숫자 목록. 구분자 없이 붙은 숫자도 SVG 문법대로 나누고, 숫자가 아닌 글자가 나오면 거기서 멈춘다
 * (SVG 2: 목록은 오류 지점까지만 쓴다).
 */
export function svgNumberList(v: string | undefined): number[] {
  const out: number[] = [];
  if (!v) return out;
  const re = new RegExp(`\\s*,?\\s*(${SVG_NUMBER.source})(?:px)?`, 'iy');
  let p = 0;
  const s = v.trim();
  while (p < s.length) {
    re.lastIndex = p;
    const m = re.exec(s);
    if (!m) break;
    out.push(Number(m[1]));
    p = re.lastIndex;
  }
  return out;
}

/** rx·ry 값. 없음·'auto'·음수·읽을 수 없는 값은 undefined(다른 축 값을 따른다) */
function radiusOf(v: string | undefined): number | undefined {
  if (v === undefined || v.trim() === 'auto') return undefined;
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** viewBox 네 값. 숫자가 넷이 아니거나 너비·높이가 0 이하면 없는 것으로 본다 */
function viewBoxOf(v: string | undefined): number[] {
  const vb = svgNumberList(v);
  return vb.length === 4 && (vb[2] as number) > 0 && (vb[3] as number) > 0 ? vb : [];
}

/** 경로 명령별 인자 수 */
const PATH_ARGC: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 };

export function parseXml(src: string): XmlNode {
  const root: XmlNode = { tag: '#root', attrs: {}, children: [], text: '', content: [] };
  const stack: XmlNode[] = [root];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) {
      appendText(stack, src.slice(i));
      break;
    }
    if (lt > i) appendText(stack, src.slice(i, lt));
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      i = end < 0 ? n : end + 3;
      continue;
    }
    if (src.startsWith('<![CDATA[', lt)) {
      const end = src.indexOf(']]>', lt + 9);
      appendText(stack, src.slice(lt + 9, end < 0 ? n : end), true);
      i = end < 0 ? n : end + 3;
      continue;
    }
    if (src.startsWith('<?', lt) || src.startsWith('<!', lt)) {
      const end = src.indexOf('>', lt);
      i = end < 0 ? n : end + 1;
      continue;
    }
    const end = findTagEnd(src, lt);
    const raw = src.slice(lt + 1, end);
    i = end + 1;
    if (raw.startsWith('/')) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const selfClose = raw.endsWith('/');
    const body = selfClose ? raw.slice(0, -1) : raw;
    const m = /^([^\s/>]+)\s*([\s\S]*)$/.exec(body.trim());
    if (!m) continue;
    const node: XmlNode = { tag: (m[1] as string).toLowerCase(), attrs: parseAttrs(m[2] ?? ''), children: [], text: '', content: [] };
    (stack[stack.length - 1] as XmlNode).children.push(node);
    (stack[stack.length - 1] as XmlNode).content.push(node);
    if (!selfClose) stack.push(node);
  }
  // 최상위 요소가 하나(보통 <svg>)면 그 요소를, 아니면 '#root' 래퍼를 돌려준다
  return root.children.length === 1 ? (root.children[0] as XmlNode) : root;
}

function findTagEnd(src: string, from: number): number {
  let quote: string | null = null;
  for (let i = from + 1; i < src.length; i++) {
    const ch = src[i] as string;
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return i;
  }
  return src.length - 1;
}

function parseAttrs(s: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) attrs[(m[1] as string).toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

function appendText(stack: XmlNode[], text: string, raw = false): void {
  const top = stack[stack.length - 1] as XmlNode;
  const t = raw ? text : decodeEntities(text);
  top.text += t;
  top.content.push(t);
}

// ---------------------------------------------------------------------------
// 아핀 행렬 [a b c d e f]
// ---------------------------------------------------------------------------

export type Matrix = [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export function mul(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** 행렬의 평균 스케일 (선 두께·폰트 크기용) */
function scaleOf(m: Matrix): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
}

export function parseTransform(s: string | undefined): Matrix {
  if (!s) return IDENTITY;
  let m: Matrix = IDENTITY;
  const re = /(matrix|translate|scale|rotate|skewx|skewy)\s*\(([^)]*)\)/gi;
  let r: RegExpExecArray | null;
  while ((r = re.exec(s)) !== null) {
    // 숫자 토큰으로 자른다: "translate(10-5)"·"scale(1.5-2)"처럼 구분자 없이 붙은 음수도 SVG 문법상 두 인자다
    const args = ((r[2] as string).match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const kind = (r[1] as string).toLowerCase();
    let t: Matrix = IDENTITY;
    if (kind === 'matrix' && args.length === 6) t = args as Matrix;
    else if (kind === 'translate') t = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
    else if (kind === 'scale') t = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0];
    else if (kind === 'rotate') {
      const a = ((args[0] ?? 0) * Math.PI) / 180;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      t = [cos, sin, -sin, cos, 0, 0];
      if (args.length >= 3) {
        const cx = args[1] as number;
        const cy = args[2] as number;
        t = mul(mul([1, 0, 0, 1, cx, cy], t), [1, 0, 0, 1, -cx, -cy]);
      }
    } else if (kind === 'skewx') t = [1, 0, Math.tan(((args[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
    else if (kind === 'skewy') t = [1, Math.tan(((args[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
    m = mul(m, t);
  }
  return m;
}

// ---------------------------------------------------------------------------
// 패스 데이터 → 세그먼트
// ---------------------------------------------------------------------------

export type Seg = { op: 'm' | 'l'; x: number; y: number } | { op: 'c'; x1: number; y1: number; x2: number; y2: number; x: number; y: number } | { op: 'z' };

export function parsePathData(d: string): Seg[] {
  const segs: Seg[] = [];
  // 토크나이저: 명령 문자·숫자. A/a의 4·5번째 인자(large-arc, sweep 플래그)는 한 글자라 "a1 1 0 00 50 50"처럼 붙어 온다.
  const tokens: Array<string | number> = [];
  const numRe = /[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/iy;
  let tcmd = '';
  let argIdx = 0;
  for (let p = 0; p < d.length; ) {
    const ch = d[p] as string;
    if (/[MmLlHhVvCcSsQqTtAaZz]/.test(ch)) {
      tokens.push(ch);
      tcmd = ch.toUpperCase();
      argIdx = 0;
      p++;
      continue;
    }
    if (/[\s,]/.test(ch)) {
      p++;
      continue;
    }
    if (tcmd === 'A' && (argIdx % 7 === 3 || argIdx % 7 === 4) && (ch === '0' || ch === '1')) {
      tokens.push(Number(ch));
      argIdx++;
      p++;
      continue;
    }
    numRe.lastIndex = p;
    const nm = numRe.exec(d);
    if (!nm) {
      p++;
      continue;
    }
    tokens.push(Number(nm[0]));
    argIdx++;
    p += nm[0].length;
  }
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let px = 0;
  let py = 0; // 이전 제어점 (S/T)
  let prev = '';
  const num = () => {
    const v = tokens[i++];
    return typeof v === 'number' ? v : 0;
  };
  const hasNum = () => typeof tokens[i] === 'number';
  while (i < tokens.length) {
    const tkn = tokens[i];
    if (typeof tkn === 'string') {
      cmd = tkn;
      i++;
      if (cmd === 'Z' || cmd === 'z') {
        segs.push({ op: 'z' });
        cx = sx;
        cy = sy;
        prev = 'z';
        continue;
      }
    } else if (!cmd) {
      i++;
      continue;
    }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (!hasNum()) {
      // 숫자가 없으면 다음 명령으로
      if (typeof tokens[i] !== 'string') i++;
      continue;
    }
    // 인자가 모자라면 오류 지점까지만 그린다 (SVG 2 §9.5.4). 모자란 자리를 0으로 채우면 다음 명령 글자까지 먹어 경로가 어긋난다
    const need = PATH_ARGC[C] ?? 0;
    let enough = true;
    for (let k = 0; k < need; k++) if (typeof tokens[i + k] !== 'number') enough = false;
    if (!enough) break;
    switch (C) {
      case 'M': {
        let x = num();
        let y = num();
        if (rel) {
          x += cx;
          y += cy;
        }
        segs.push({ op: 'm', x, y });
        cx = sx = x;
        cy = sy = y;
        cmd = rel ? 'l' : 'L'; // 후속 좌표는 lineto
        break;
      }
      case 'L': {
        let x = num();
        let y = num();
        if (rel) {
          x += cx;
          y += cy;
        }
        segs.push({ op: 'l', x, y });
        cx = x;
        cy = y;
        break;
      }
      case 'H': {
        let x = num();
        if (rel) x += cx;
        segs.push({ op: 'l', x, y: cy });
        cx = x;
        break;
      }
      case 'V': {
        let y = num();
        if (rel) y += cy;
        segs.push({ op: 'l', x: cx, y });
        cy = y;
        break;
      }
      case 'C': {
        let x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num();
        if (rel) {
          x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy;
        }
        segs.push({ op: 'c', x1, y1, x2, y2, x, y });
        px = x2; py = y2; cx = x; cy = y;
        break;
      }
      case 'S': {
        let x2 = num(), y2 = num(), x = num(), y = num();
        if (rel) {
          x2 += cx; y2 += cy; x += cx; y += cy;
        }
        const x1 = prev === 'C' || prev === 'S' ? 2 * cx - px : cx;
        const y1 = prev === 'C' || prev === 'S' ? 2 * cy - py : cy;
        segs.push({ op: 'c', x1, y1, x2, y2, x, y });
        px = x2; py = y2; cx = x; cy = y;
        break;
      }
      case 'Q': {
        let qx = num(), qy = num(), x = num(), y = num();
        if (rel) {
          qx += cx; qy += cy; x += cx; y += cy;
        }
        segs.push(quadToCubic(cx, cy, qx, qy, x, y));
        px = qx; py = qy; cx = x; cy = y;
        break;
      }
      case 'T': {
        let x = num(), y = num();
        if (rel) {
          x += cx; y += cy;
        }
        const qx = prev === 'Q' || prev === 'T' ? 2 * cx - px : cx;
        const qy = prev === 'Q' || prev === 'T' ? 2 * cy - py : cy;
        segs.push(quadToCubic(cx, cy, qx, qy, x, y));
        px = qx; py = qy; cx = x; cy = y;
        break;
      }
      case 'A': {
        const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
        let x = num(), y = num();
        if (rel) {
          x += cx; y += cy;
        }
        segs.push(...arcToCubics(cx, cy, rx, ry, rot, large !== 0, sweep !== 0, x, y));
        cx = x; cy = y;
        break;
      }
      default:
        i++;
    }
    prev = C;
  }
  return segs;
}

function quadToCubic(x0: number, y0: number, qx: number, qy: number, x: number, y: number): Seg {
  return { op: 'c', x1: x0 + (2 / 3) * (qx - x0), y1: y0 + (2 / 3) * (qy - y0), x2: x + (2 / 3) * (qx - x), y2: y + (2 / 3) * (qy - y), x, y };
}

/** SVG 타원 호 → 3차 베지어 (W3C 구현 노트 F.6.5) */
function arcToCubics(x1: number, y1: number, rx: number, ry: number, phiDeg: number, large: boolean, sweep: boolean, x2: number, y2: number): Seg[] {
  if (rx === 0 || ry === 0) return [{ op: 'l', x: x2, y: y2 }];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (phiDeg * Math.PI) / 180;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosP * dx + sinP * dy;
  const y1p = -sinP * dx + cosP * dy;
  let lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
    lambda = 1;
  }
  const sign = large === sweep ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = sign * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cosP * cxp - sinP * cyp + (x1 + x2) / 2;
  const cy = sinP * cxp + cosP * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.sqrt(ux * ux + uy * uy) * Math.sqrt(vx * vx + vy * vy);
    let a = Math.acos(Math.max(-1, Math.min(1, dot / len)));
    if (ux * vy - uy * vx < 0) a = -a;
    return a;
  };
  const theta1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
  else if (sweep && dTheta < 0) dTheta += 2 * Math.PI;
  const segsN = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const delta = dTheta / segsN;
  const t = (4 / 3) * Math.tan(delta / 4);
  const out: Seg[] = [];
  let th = theta1;
  for (let k = 0; k < segsN; k++) {
    const cos1 = Math.cos(th), sin1 = Math.sin(th);
    const cos2 = Math.cos(th + delta), sin2 = Math.sin(th + delta);
    const p1 = [cos1 - t * sin1, sin1 + t * cos1];
    const p2 = [cos2 + t * sin2, sin2 - t * cos2];
    const map = (ex: number, ey: number): [number, number] => [cx + rx * cosP * ex - ry * sinP * ey, cy + rx * sinP * ex + ry * cosP * ey];
    const [c1x, c1y] = map(p1[0] as number, p1[1] as number);
    const [c2x, c2y] = map(p2[0] as number, p2[1] as number);
    const [ex, ey] = map(cos2, sin2);
    out.push({ op: 'c', x1: c1x, y1: c1y, x2: c2x, y2: c2y, x: ex, y: ey });
    th += delta;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 폴백 판정
// ---------------------------------------------------------------------------

const RASTER_TAGS = /<\s*(filter|fe[a-z]+|image|pattern|mask|foreignobject)\b/i;

/** 벡터 직변환이 불가능한 요소가 있으면 true (mode='auto'에서 래스터 폴백) */
export function needsRaster(svg: string): boolean {
  return RASTER_TAGS.test(svg);
}

// ---------------------------------------------------------------------------
// 렌더
// ---------------------------------------------------------------------------

interface Style {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  opacity: number;
  fillOpacity: number;
  strokeOpacity: number;
  /** fill·stroke 색 자체의 알파 (rgba()의 넷째 값). 색과 함께 상속되고, fill-opacity·opacity와 곱해진다 */
  fillAlpha: number;
  strokeAlpha: number;
  dash: number[] | null;
  fontSize: number;
  fontWeight: string;
  fontFamily: string | undefined;
  textAnchor: 'start' | 'middle' | 'end';
  /** CSS `color` (currentColor가 가리키는 값; 상속) */
  color: string;
  fillRule: 'nonzero' | 'evenodd';
  /** visibility (상속). hidden이면 그리지 않지만 자식이 visible로 되돌릴 수 있다 */
  visible: boolean;
}

const DEFAULT_STYLE: Style = { fill: '#000000', stroke: null, strokeWidth: 1, opacity: 1, fillOpacity: 1, strokeOpacity: 1, fillAlpha: 1, strokeAlpha: 1, dash: null, fontSize: 16, fontWeight: 'normal', fontFamily: undefined, textAnchor: 'start', color: '#000000', fillRule: 'nonzero', visible: true };

/** CSS 명명 색 148종 (CSS Color Level 4) */
const NAMED: Record<string, string> = Object.fromEntries(
  (
    'aliceblue:f0f8ff,antiquewhite:faebd7,aqua:00ffff,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,black:000000,blanchedalmond:ffebcd,blue:0000ff,' +
    'blueviolet:8a2be2,brown:a52a2a,burlywood:deb887,cadetblue:5f9ea0,chartreuse:7fff00,chocolate:d2691e,coral:ff7f50,cornflowerblue:6495ed,cornsilk:fff8dc,crimson:dc143c,' +
    'cyan:00ffff,darkblue:00008b,darkcyan:008b8b,darkgoldenrod:b8860b,darkgray:a9a9a9,darkgreen:006400,darkgrey:a9a9a9,darkkhaki:bdb76b,darkmagenta:8b008b,darkolivegreen:556b2f,' +
    'darkorange:ff8c00,darkorchid:9932cc,darkred:8b0000,darksalmon:e9967a,darkseagreen:8fbc8f,darkslateblue:483d8b,darkslategray:2f4f4f,darkslategrey:2f4f4f,darkturquoise:00ced1,darkviolet:9400d3,' +
    'deeppink:ff1493,deepskyblue:00bfff,dimgray:696969,dimgrey:696969,dodgerblue:1e90ff,firebrick:b22222,floralwhite:fffaf0,forestgreen:228b22,fuchsia:ff00ff,gainsboro:dcdcdc,' +
    'ghostwhite:f8f8ff,gold:ffd700,goldenrod:daa520,gray:808080,green:008000,greenyellow:adff2f,grey:808080,honeydew:f0fff0,hotpink:ff69b4,indianred:cd5c5c,' +
    'indigo:4b0082,ivory:fffff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,lawngreen:7cfc00,lemonchiffon:fffacd,lightblue:add8e6,lightcoral:f08080,lightcyan:e0ffff,' +
    'lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightgrey:d3d3d3,lightpink:ffb6c1,lightsalmon:ffa07a,lightseagreen:20b2aa,lightskyblue:87cefa,lightslategray:778899,lightslategrey:778899,' +
    'lightsteelblue:b0c4de,lightyellow:ffffe0,lime:00ff00,limegreen:32cd32,linen:faf0e6,magenta:ff00ff,maroon:800000,mediumaquamarine:66cdaa,mediumblue:0000cd,mediumorchid:ba55d3,' +
    'mediumpurple:9370db,mediumseagreen:3cb371,mediumslateblue:7b68ee,mediumspringgreen:00fa9a,mediumturquoise:48d1cc,mediumvioletred:c71585,midnightblue:191970,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,' +
    'navajowhite:ffdead,navy:000080,oldlace:fdf5e6,olive:808000,olivedrab:6b8e23,orange:ffa500,orangered:ff4500,orchid:da70d6,palegoldenrod:eee8aa,palegreen:98fb98,' +
    'paleturquoise:afeeee,palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,peru:cd853f,pink:ffc0cb,plum:dda0dd,powderblue:b0e0e6,purple:800080,rebeccapurple:663399,' +
    'red:ff0000,rosybrown:bc8f8f,royalblue:4169e1,saddlebrown:8b4513,salmon:fa8072,sandybrown:f4a460,seagreen:2e8b57,seashell:fff5ee,sienna:a0522d,silver:c0c0c0,' +
    'skyblue:87ceeb,slateblue:6a5acd,slategray:708090,slategrey:708090,snow:fffafa,springgreen:00ff7f,steelblue:4682b4,tan:d2b48c,teal:008080,thistle:d8bfd8,' +
    'tomato:ff6347,turquoise:40e0d0,violet:ee82ee,wheat:f5deb3,white:ffffff,whitesmoke:f5f5f5,yellow:ffff00,yellowgreen:9acd32'
  )
    .split(',')
    .map((kv) => {
      const [k, v] = kv.split(':') as [string, string];
      return [k, '#' + v] as const;
    }),
);

function styleAttrs(node: XmlNode): Record<string, string> {
  const out: Record<string, string> = { ...node.attrs };
  const style = node.attrs.style;
  if (style) {
    for (const decl of style.split(';')) {
      const idx = decl.indexOf(':');
      if (idx < 0) continue;
      out[decl.slice(0, idx).trim().toLowerCase()] = decl.slice(idx + 1).trim();
    }
  }
  return out;
}

/** 색 문자열(명명 색, rgb()/rgba(), hsl()/hsla(), #rgb, #rgba, #rrggbb, #rrggbbaa) → '#rrggbb'와 알파. 해석하지 못하면 undefined (호출자가 이전 값을 유지한다) */
function parseColorValue(v: string): { hex: string; alpha: number } | undefined {
  const t = v.trim().toLowerCase();
  if (NAMED[t]) return { hex: NAMED[t] as string, alpha: 1 };
  const rgb = /^rgba?\(([^)]+)\)/.exec(t);
  if (rgb) {
    // 채널은 0~255 숫자 또는 백분율. 숫자가 아니면(NaN) 색을 바꾸지 않는다 — 'NaNNaNNaN' 같은 hex가 jsPDF로 가면 안 된다
    const parts = (rgb[1] as string).split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return undefined;
    const ch = parts.slice(0, 3).map((p) => (p.endsWith('%') ? (parseFloat(p) * 255) / 100 : Number(p)));
    if (ch.some((c) => !Number.isFinite(c))) return undefined;
    // 넷째 값은 알파 (0~1 숫자 또는 백분율). 숫자가 아니면 불투명으로 둔다
    const ap = parts[3];
    const av = ap === undefined ? 1 : ap.endsWith('%') ? parseFloat(ap) / 100 : Number(ap);
    const alpha = Number.isFinite(av) ? Math.max(0, Math.min(1, av)) : 1;
    return { hex: '#' + ch.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join(''), alpha };
  }
  const hsl = /^hsla?\(([^)]+)\)/.exec(t);
  if (hsl) {
    // CSS Color 4: 색상(도, deg 생략 가능)·채도%·명도%·선택적 알파
    const parts = (hsl[1] as string).split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return undefined;
    const h = parseFloat(parts[0] as string);
    const sat = parseFloat(parts[1] as string) / 100;
    const lig = parseFloat(parts[2] as string) / 100;
    if (![h, sat, lig].every(Number.isFinite)) return undefined;
    const S = Math.max(0, Math.min(1, sat));
    const L = Math.max(0, Math.min(1, lig));
    const f = (n: number) => {
      const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
      return L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    const ap = parts[3];
    const av = ap === undefined ? 1 : ap.endsWith('%') ? parseFloat(ap) / 100 : Number(ap);
    const alpha = Number.isFinite(av) ? Math.max(0, Math.min(1, av)) : 1;
    return { hex: '#' + [f(0), f(8), f(4)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join(''), alpha };
  }
  // #rgba·#rrggbbaa의 마지막 자리는 알파
  if (/^#[0-9a-f]{3}$/.test(t)) return { hex: '#' + t.slice(1).split('').map((c) => c + c).join(''), alpha: 1 };
  if (/^#[0-9a-f]{4}$/.test(t)) return { hex: '#' + t.slice(1, 4).split('').map((c) => c + c).join(''), alpha: parseInt(t[4]! + t[4]!, 16) / 255 };
  if (/^#[0-9a-f]{8}$/.test(t)) return { hex: t.slice(0, 7), alpha: parseInt(t.slice(7, 9), 16) / 255 };
  if (/^#[0-9a-f]{6}/.test(t)) return { hex: t.slice(0, 7), alpha: 1 };
  return undefined;
}

/** opacity 값: 0~1 숫자 또는 백분율("50%"). 범위 밖은 자른다 */
function alphaOf(v: string): number {
  const t = v.trim();
  const n = t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
}

function inherit(parent: Style, node: XmlNode, defs: Map<string, string>): Style {
  const a = styleAttrs(node);
  const s: Style = { ...parent };
  type Paint = { c: string | null; a: number };
  const color = (v: string | undefined, cur: Paint, current: string): Paint => {
    if (v === undefined) return cur;
    const raw = v.trim();
    const t = raw.toLowerCase();
    if (t === 'none' || t === 'transparent') return { c: null, a: 1 };
    if (t === 'currentcolor') return { c: current, a: 1 }; // CSS `color`가 가리키는 값 (상속된 fill이 아니다)
    // id는 대소문자를 구분한다: 소문자로 바꾼 t가 아니라 원문에서 꺼낸다 (Inkscape 기본 id 'linearGradient1234')
    // url(#id)·url('#id')·url("#id")
    const url = /^url\(\s*['"]?#([^)'"]+)['"]?\s*\)/i.exec(raw);
    if (url) {
      // gradient는 첫 stop 색으로 근사한다. stop-color도 fill과 같은 해석을 거친다 (원문을 그대로 jsPDF에 넘기면 rgba()·hsl()·currentColor에서 예외가 난다)
      const stop = defs.get(url[1] as string);
      if (stop === undefined) return cur;
      if (stop.trim().toLowerCase() === 'currentcolor') return { c: current, a: 1 };
      const p = parseColorValue(stop);
      return p ? { c: p.hex, a: p.alpha } : cur;
    }
    const p = parseColorValue(raw);
    return p ? { c: p.hex, a: p.alpha } : cur;
  };
  // `color`를 먼저 푼다: 이 요소의 fill/stroke="currentColor"는 이 요소의 color를 본다
  s.color = color(a.color, { c: parent.color, a: 1 }, parent.color).c ?? parent.color;
  const fill = color(a.fill, { c: parent.fill, a: parent.fillAlpha }, s.color);
  s.fill = fill.c;
  s.fillAlpha = fill.a;
  const stroke = color(a.stroke, { c: parent.stroke, a: parent.strokeAlpha }, s.color);
  s.stroke = stroke.c;
  s.strokeAlpha = stroke.a;
  if (a['fill-rule'] === 'evenodd' || a['fill-rule'] === 'nonzero') s.fillRule = a['fill-rule'];
  if (a['stroke-width'] !== undefined) s.strokeWidth = parseFloat(a['stroke-width']) || 0;
  if (a.opacity !== undefined) s.opacity = parent.opacity * alphaOf(a.opacity);
  if (a['fill-opacity'] !== undefined) s.fillOpacity = alphaOf(a['fill-opacity']);
  if (a['stroke-opacity'] !== undefined) s.strokeOpacity = alphaOf(a['stroke-opacity']);
  if (a['stroke-dasharray'] !== undefined) {
    // 음수·읽을 수 없는 값이 있으면 속성이 무효이고, 합이 0이면 실선이다 (SVG 2 stroke-dasharray). PDF 대시 배열도 음수·모두 0을 허용하지 않는다
    const raw = a['stroke-dasharray'].trim();
    const d = raw === 'none' ? [] : raw.split(/[\s,]+/).filter(Boolean).map((t) => parseFloat(t));
    const valid = d.length > 0 && d.every((n) => Number.isFinite(n) && n >= 0) && d.some((n) => n > 0);
    s.dash = valid ? d : null;
  }
  if (a['font-size'] !== undefined) s.fontSize = parseFloat(a['font-size']) || s.fontSize;
  if (a['font-weight'] !== undefined) s.fontWeight = a['font-weight'];
  if (a['font-family'] !== undefined) s.fontFamily = a['font-family'].split(',')[0]?.trim().replace(/^['"]|['"]$/g, '');
  const vis = a.visibility?.trim().toLowerCase();
  if (vis === 'hidden' || vis === 'collapse') s.visible = false;
  else if (vis === 'visible') s.visible = true;
  if (a['text-anchor'] === 'middle' || a['text-anchor'] === 'end' || a['text-anchor'] === 'start') s.textAnchor = a['text-anchor'];
  return s;
}

function collectDefs(node: XmlNode, defs: Map<string, string>, clips: Map<string, Rect>, hrefs: Map<string, string>): void {
  for (const c of node.children) {
    if ((c.tag === 'lineargradient' || c.tag === 'radialgradient') && c.attrs.id) {
      const stop = c.children.find((s) => s.tag === 'stop');
      const sa = stop ? styleAttrs(stop) : {};
      const col = sa['stop-color'];
      if (col) defs.set(c.attrs.id, col);
      else if (!stop) {
        // 자기 stop이 없고 href로 다른 gradient를 가리키면 그쪽 stop을 물려받는다 (Inkscape·Illustrator 내보내기)
        const ref = c.attrs.href ?? c.attrs['xlink:href'];
        if (ref && ref.startsWith('#')) hrefs.set(c.attrs.id, ref.slice(1));
      }
    }
    if (c.tag === 'clippath' && c.attrs.id) {
      const r = c.children.find((s) => s.tag === 'rect');
      if (r && c.children.length === 1) {
        clips.set(c.attrs.id, { x: num(r.attrs.x), y: num(r.attrs.y), w: num(r.attrs.width), h: num(r.attrs.height) });
      }
    }
    collectDefs(c, defs, clips, hrefs);
  }
}

const num = (v: string | undefined, d = 0): number => {
  if (v === undefined) return d;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
};

interface PathPoint { x: number; y: number; len: number }

/** 패스를 선분으로 편다 (곡선 하나 = 선분 16개). len은 패스 시작부터의 거리이고, 서브패스 사이의 건너뜀은 길이 0이다 */
function flattenPath(segs: Seg[], m: Matrix): PathPoint[] {
  const out: PathPoint[] = [];
  let len = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const lineTo = (x: number, y: number) => {
    const [ax, ay] = apply(m, cx, cy);
    const [bx, by] = apply(m, x, y);
    len += Math.hypot(bx - ax, by - ay);
    out.push({ x: bx, y: by, len });
    cx = x;
    cy = y;
  };
  for (const s of segs) {
    if (s.op === 'm') {
      cx = sx = s.x;
      cy = sy = s.y;
      const [x, y] = apply(m, cx, cy);
      out.push({ x, y, len });
    } else if (s.op === 'l') lineTo(s.x, s.y);
    else if (s.op === 'c') {
      const x0 = cx;
      const y0 = cy;
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        const u = 1 - t;
        lineTo(u * u * u * x0 + 3 * u * u * t * s.x1 + 3 * u * t * t * s.x2 + t * t * t * s.x, u * u * u * y0 + 3 * u * u * t * s.y1 + 3 * u * t * t * s.y2 + t * t * t * s.y);
      }
    } else lineTo(sx, sy);
  }
  return out;
}

/** 패스 시작에서 d만큼 간 지점과 그 자리의 단위 접선 */
function pointOnPath(line: PathPoint[], d: number): { x: number; y: number; tx: number; ty: number } {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as PathPoint;
    const b = line[i] as PathPoint;
    const span = b.len - a.len;
    if (span <= 0 || d > b.len) continue;
    const t = (d - a.len) / span;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: (b.x - a.x) / span, ty: (b.y - a.y) / span };
  }
  const end = line[line.length - 1] as PathPoint;
  return { x: end.x, y: end.y, tx: 1, ty: 0 };
}

export interface SvgVectorOptions {
  /** <text> 폰트 패밀리 (기본 ctx.defaultFontFamily) */
  fontFamily?: string;
}

/** SVG 마크업을 rect(Virtual px) 안에 벡터로 그린다. viewBox(또는 width/height)를 rect에 맞춰 스케일한다. */
export function paintSvgVector(ctx: PdfRenderContext, svg: string, rect: Rect, options: SvgVectorOptions = {}): void {
  const parsed = parseXml(svg);
  const root = parsed.tag === 'svg' ? parsed : parsed.children.find((c) => c.tag === 'svg');
  if (!root) throw new Error('behavon-jspdfex: <svg> root element not found');
  const vb = viewBoxOf(root.attrs.viewbox);
  // width="100%"처럼 백분율이면 그 축의 뷰포트는 출력 rect 자체다 (parseFloat로 100px로 읽으면 100배 확대된다)
  const dim = (v: string | undefined, fallback: number): number => (v !== undefined && v.trim().endsWith('%') ? fallback : num(v, fallback));
  const vw = vb.length === 4 ? (vb[2] as number) : dim(root.attrs.width, rect.w);
  const vh = vb.length === 4 ? (vb[3] as number) : dim(root.attrs.height, rect.h);
  const vx = vb.length === 4 ? (vb[0] as number) : 0;
  const vy = vb.length === 4 ? (vb[1] as number) : 0;
  const sx = rect.w / (vw || 1);
  const sy = rect.h / (vh || 1);
  const base: Matrix = [sx, 0, 0, sy, rect.x - vx * sx, rect.y - vy * sy];
  const defs = new Map<string, string>();
  const clips = new Map<string, Rect>();
  const hrefs = new Map<string, string>();
  collectDefs(root, defs, clips, hrefs);
  // href 사슬을 따라가 stop 색을 가진 gradient를 찾는다 (순환 참조는 사슬 길이만큼만 돈다)
  for (const [id, first] of hrefs) {
    let target: string | undefined = first;
    for (let i = 0; i < hrefs.size && target !== undefined && !defs.has(target); i++) target = hrefs.get(target);
    const col = target !== undefined ? defs.get(target) : undefined;
    if (col !== undefined) defs.set(id, col);
  }
  const { doc, coords } = ctx;
  const fontFamily = options.fontFamily ?? ctx.defaultFontFamily;
  // <textPath href="#id">가 가리킬 수 있는 <path> (defs 안팎 모두)
  const pathsById = new Map<string, XmlNode>();
  const indexPaths = (n: XmlNode) => {
    if (n.tag === 'path' && n.attrs.id) pathsById.set(n.attrs.id, n);
    for (const c of n.children) indexPaths(c);
  };
  indexPaths(root);

  const drawSegs = (segs: Seg[], m: Matrix) => {
    for (const s of segs) {
      if (s.op === 'm') {
        const [x, y] = apply(m, s.x, s.y);
        doc.moveTo(coords.tx(x), coords.tx(y));
      } else if (s.op === 'l') {
        const [x, y] = apply(m, s.x, s.y);
        doc.lineTo(coords.tx(x), coords.tx(y));
      } else if (s.op === 'c') {
        const [x1, y1] = apply(m, s.x1, s.y1);
        const [x2, y2] = apply(m, s.x2, s.y2);
        const [x, y] = apply(m, s.x, s.y);
        doc.curveTo(coords.tx(x1), coords.tx(y1), coords.tx(x2), coords.tx(y2), coords.tx(x), coords.tx(y));
      } else doc.close();
    }
  };

  const paintPath = (segs: Seg[], st: Style, m: Matrix, closed: boolean) => {
    if (segs.length === 0 || !st.visible) return;
    const fo = st.fillOpacity * st.fillAlpha * st.opacity;
    const so = st.strokeOpacity * st.strokeAlpha * st.opacity;
    const fillOn = st.fill !== null && fo > 0;
    const strokeOn = st.stroke !== null && st.strokeWidth > 0 && so > 0;
    if (!fillOn && !strokeOn) return;
    withGraphicsState(ctx, () => {
      if (fo < 1 || so < 1) doc.setGState(new (doc as unknown as { GState: new (p: Record<string, number>) => unknown }).GState({ opacity: fo, 'stroke-opacity': so }) as never);
      if (fillOn) doc.setFillColor(st.fill as string);
      if (strokeOn) {
        doc.setDrawColor(st.stroke as string);
        doc.setLineWidth(coords.tx(st.strokeWidth * scaleOf(m)));
        if (st.dash) doc.setLineDashPattern(st.dash.map((d) => coords.tx(d * scaleOf(m))), 0);
      }
      drawSegs(segs, m);
      if (closed && segs[segs.length - 1]?.op !== 'z') doc.close();
      const evenOdd = st.fillRule === 'evenodd';
      if (fillOn && strokeOn) evenOdd ? doc.fillStrokeEvenOdd() : doc.fillStroke();
      else if (fillOn) evenOdd ? doc.fillEvenOdd() : doc.fill();
      else doc.stroke();
      if (st.dash) doc.setLineDashPattern([], 0);
    });
  };

  // rx/ry: undefined = auto(다른 쪽 값을 따른다). 명시한 0은 0이라 둥글지 않다 (SVG 2 "rx='0' ry='5'"는 직각)
  const rectSegs = (x: number, y: number, w: number, h: number, rxIn: number | undefined, ryIn: number | undefined): Seg[] => {
    let rx = rxIn ?? ryIn ?? 0;
    let ry = ryIn ?? rxIn ?? 0;
    if (rx <= 0 || ry <= 0) {
      return [{ op: 'm', x, y }, { op: 'l', x: x + w, y }, { op: 'l', x: x + w, y: y + h }, { op: 'l', x, y: y + h }, { op: 'z' }];
    }
    rx = Math.min(rx, w / 2);
    ry = Math.min(ry, h / 2);
    const k = 0.5522847498;
    return [
      { op: 'm', x: x + rx, y },
      { op: 'l', x: x + w - rx, y },
      { op: 'c', x1: x + w - rx + rx * k, y1: y, x2: x + w, y2: y + ry - ry * k, x: x + w, y: y + ry },
      { op: 'l', x: x + w, y: y + h - ry },
      { op: 'c', x1: x + w, y1: y + h - ry + ry * k, x2: x + w - rx + rx * k, y2: y + h, x: x + w - rx, y: y + h },
      { op: 'l', x: x + rx, y: y + h },
      { op: 'c', x1: x + rx - rx * k, y1: y + h, x2: x, y2: y + h - ry + ry * k, x, y: y + h - ry },
      { op: 'l', x, y: y + ry },
      { op: 'c', x1: x, y1: y + ry - ry * k, x2: x + rx - rx * k, y2: y, x: x + rx, y },
      { op: 'z' },
    ];
  };

  const ellipseSegs = (cx: number, cy: number, rx: number, ry: number): Seg[] => {
    const k = 0.5522847498;
    return [
      { op: 'm', x: cx + rx, y: cy },
      { op: 'c', x1: cx + rx, y1: cy + ry * k, x2: cx + rx * k, y2: cy + ry, x: cx, y: cy + ry },
      { op: 'c', x1: cx - rx * k, y1: cy + ry, x2: cx - rx, y2: cy + ry * k, x: cx - rx, y: cy },
      { op: 'c', x1: cx - rx, y1: cy - ry * k, x2: cx - rx * k, y2: cy - ry, x: cx, y: cy - ry },
      { op: 'c', x1: cx + rx * k, y1: cy - ry, x2: cx + rx, y2: cy - ry * k, x: cx + rx, y: cy },
      { op: 'z' },
    ];
  };

  const pointsSegs = (pts: string | undefined, close: boolean): Seg[] => {
    const nums = svgNumberList(pts);
    const segs: Seg[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) segs.push({ op: i === 0 ? 'm' : 'l', x: nums[i] as number, y: nums[i + 1] as number });
    if (close && segs.length > 0) segs.push({ op: 'z' });
    return segs;
  };

  /** 글자 채우기 알파(fill-opacity × 색 알파 × opacity)를 걸고 그린다. 0이면 그리지 않는다 */
  const withTextAlpha = (st: Style, draw: () => void) => {
    const alpha = st.fillOpacity * st.fillAlpha * st.opacity;
    if (alpha <= 0) return;
    if (alpha >= 1) return draw();
    withGraphicsState(ctx, () => {
      doc.setGState(new (doc as unknown as { GState: new (p: Record<string, number>) => unknown }).GState({ opacity: alpha }) as never);
      draw();
    });
  };

  const paintText = (node: XmlNode, st: Style, m: Matrix) => {
    // 행렬의 회전각 (SVG 좌표는 y가 아래라 양수가 시계 방향). 글자 방향과 text-anchor 보정이 이 각을 따른다
    const rot = Math.atan2(m[1], m[0]);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const list = doc.getFontList();
    const fontOf = (s: Style): ResolvedFont => {
      const weight = s.fontWeight === 'bold' || Number(s.fontWeight) >= 600 ? 'bold' : 'normal';
      const family = s.fontFamily && list[s.fontFamily] ? s.fontFamily : fontFamily;
      const styles = list[family] ?? [];
      return { family, style: styles.includes(weight) ? weight : (styles[0] ?? 'normal'), sizePx: s.fontSize * scaleOf(m) };
    };
    // 글자 조각을 원문 순서대로 모은다. x·y가 걸린 글자는 새 덩어리를 시작하고(text-anchor는 덩어리마다 적용), dx·dy는 그 글자에서 민다.
    // x·y·dx·dy는 목록일 수 있다: n번째 값이 그 요소 안의 n번째 글자에 걸리고, 안쪽 요소의 값이 바깥 요소의 값보다 먼저다
    interface Run { text: string; st: Style; dx: number; dy: number }
    interface Chunk { x: number; y: number; runs: Run[] }
    interface Frame { x: number[]; y: number[]; dx: number[]; dy: number[]; i: number }
    const listOf = (v: string | undefined): number[] => svgNumberList(v);
    const frameOf = (n: XmlNode): Frame => ({ x: listOf(n.attrs.x), y: listOf(n.attrs.y), dx: listOf(n.attrs.dx), dy: listOf(n.attrs.dy), i: 0 });
    const frames: Frame[] = [frameOf(node)];
    const pick = (k: 'x' | 'y' | 'dx' | 'dy'): number | undefined => {
      for (let f = frames.length - 1; f >= 0; f--) {
        const fr = frames[f] as Frame;
        const v = fr[k][fr.i];
        if (v !== undefined) return v;
      }
      return undefined;
    };
    const chunks: Chunk[] = [{ x: 0, y: 0, runs: [] }];
    const onPaths: Array<{ node: XmlNode; runs: Array<{ text: string; st: Style }> }> = [];
    let lineDy = 0; // 지금 덩어리에서 쌓인 dy (x만 준 글자가 같은 줄 높이를 잇는다)
    const collapse = (c: string, prev: { text: string } | undefined): string => {
      const t = c.replace(/\s+/g, ' ');
      return t.startsWith(' ') && (!prev || prev.text.endsWith(' ')) ? t.slice(1) : t;
    };
    const walk = (n: XmlNode, s: Style) => {
      for (const c of n.content) {
        if (typeof c === 'string') {
          const start = chunks[chunks.length - 1] as Chunk;
          const t = collapse(c, start.runs[start.runs.length - 1]);
          let buf: Run | null = null;
          for (const ch of Array.from(t)) {
            const ax = pick('x');
            const ay = pick('y');
            const ddx = pick('dx') ?? 0;
            const ddy = pick('dy') ?? 0;
            for (const fr of frames) fr.i++;
            if (ax !== undefined || ay !== undefined) {
              const cur = chunks[chunks.length - 1] as Chunk;
              chunks.push({ x: ax ?? cur.x, y: ay ?? cur.y + lineDy, runs: [] });
              lineDy = 0;
              buf = null;
            }
            if (buf === null || ddx !== 0 || ddy !== 0) {
              buf = { text: '', st: s, dx: ddx, dy: ddy };
              (chunks[chunks.length - 1] as Chunk).runs.push(buf);
              lineDy += ddy;
            }
            buf.text += ch;
          }
        } else if (c.tag === 'tspan' || c.tag === 'a') {
          if (styleAttrs(c).display?.trim().toLowerCase() === 'none') continue;
          if (c.tag === 'tspan') frames.push(frameOf(c));
          walk(c, inherit(s, c, defs));
          if (c.tag === 'tspan') frames.pop();
        } else if (c.tag === 'textpath') {
          if (styleAttrs(c).display?.trim().toLowerCase() === 'none') continue;
          const runs: Array<{ text: string; st: Style }> = [];
          const gather = (p: XmlNode, ps: Style) => {
            for (const k of p.content) {
              if (typeof k === 'string') {
                const t = collapse(k, runs[runs.length - 1]);
                if (t) runs.push({ text: t, st: ps });
              } else if ((k.tag === 'tspan' || k.tag === 'a') && styleAttrs(k).display?.trim().toLowerCase() !== 'none') gather(k, inherit(ps, k, defs));
            }
          };
          gather(c, inherit(s, c, defs));
          const tail = runs[runs.length - 1];
          if (tail) tail.text = tail.text.replace(/ $/, '');
          onPaths.push({ node: c, runs });
        }
      }
    };
    walk(node, st);
    for (const chunk of chunks) {
      const last = chunk.runs[chunk.runs.length - 1];
      if (last) last.text = last.text.replace(/ $/, '');
      const runs = chunk.runs.filter((r) => r.text !== '');
      if (runs.length === 0) continue;
      withGraphicsState(ctx, () => {
        const widths = runs.map((r) => {
          ctx.applyFont(fontOf(r.st));
          return ctx.measureText(r.text);
        });
        // dx·dy는 사용자 좌표의 벡터다: 행렬의 선형 부분만 적용한다
        const shifts = runs.map((r) => [m[0] * r.dx + m[2] * r.dy, m[1] * r.dx + m[3] * r.dy] as const);
        const total = widths.reduce((a, w) => a + w, 0);
        const anchor = (runs[0] as Run).st.textAnchor;
        let adv = anchor === 'middle' ? -total / 2 : anchor === 'end' ? -total : 0;
        let [px, py] = apply(m, chunk.x, chunk.y);
        // jsPDF의 angle은 도 단위, 양수가 반시계 방향이다
        const angle = Math.abs(rot) > 1e-9 ? { angle: (-rot * 180) / Math.PI } : {};
        runs.forEach((r, i) => {
          px += (shifts[i] as readonly [number, number])[0];
          py += (shifts[i] as readonly [number, number])[1];
          if (r.st.fill !== null && r.st.visible) {
            const [tx, ty] = [px + adv * cos, py + adv * sin];
            withTextAlpha(r.st, () => {
              ctx.applyFont(fontOf(r.st));
              doc.setTextColor(r.st.fill as string);
              doc.text(r.text, coords.tx(tx), coords.tx(ty), { baseline: 'alphabetic', align: 'left', ...angle });
            });
          }
          adv += widths[i] as number;
        });
      });
    }
    // <textPath>: 글자를 하나씩, 글자 가운데가 놓이는 패스 지점의 접선 방향으로 그린다. 가운데가 패스 밖이면 그리지 않는다 (SVG 규칙)
    const k = scaleOf(m) || 1;
    for (const tp of onPaths) {
      const ref = (tp.node.attrs.href ?? tp.node.attrs['xlink:href'] ?? '').replace(/^#/, '');
      const pathNode = pathsById.get(ref);
      if (!pathNode || tp.runs.length === 0) continue;
      const line = flattenPath(parsePathData(pathNode.attrs.d ?? ''), parseTransform(pathNode.attrs.transform));
      const total = line.length > 0 ? (line[line.length - 1] as PathPoint).len : 0;
      if (total <= 0) continue;
      withGraphicsState(ctx, () => {
        const glyphs: Array<{ ch: string; st: Style; w: number }> = [];
        for (const r of tp.runs) {
          ctx.applyFont(fontOf(r.st));
          for (const ch of Array.from(r.text)) glyphs.push({ ch, st: r.st, w: ctx.measureText(ch) / k });
        }
        const width = glyphs.reduce((a, g) => a + g.w, 0);
        const so = tp.node.attrs.startoffset?.trim();
        const offset = so === undefined ? 0 : so.endsWith('%') ? (num(so) / 100) * total : num(so);
        const anchor = (tp.runs[0] as { st: Style }).st.textAnchor;
        let pos = offset + (anchor === 'middle' ? -width / 2 : anchor === 'end' ? -width : 0);
        for (const g of glyphs) {
          const mid = pos + g.w / 2;
          pos += g.w;
          if (mid < 0 || mid > total || g.ch === ' ' || g.st.fill === null || !g.st.visible) continue;
          const at = pointOnPath(line, mid);
          const [px, py] = apply(m, at.x - (at.tx * g.w) / 2, at.y - (at.ty * g.w) / 2);
          const ang = Math.atan2(m[1] * at.tx + m[3] * at.ty, m[0] * at.tx + m[2] * at.ty);
          withTextAlpha(g.st, () => {
            ctx.applyFont(fontOf(g.st));
            doc.setTextColor(g.st.fill as string);
            doc.text(g.ch, coords.tx(px), coords.tx(py), { baseline: 'alphabetic', align: 'left', ...(Math.abs(ang) > 1e-9 ? { angle: (-ang * 180) / Math.PI } : {}) });
          });
        }
      });
    }
  };

  const visit = (node: XmlNode, parentStyle: Style, parentM: Matrix) => {
    if (node.tag === 'defs' || node.tag === 'clippath' || node.tag === 'title' || node.tag === 'desc' || node.tag === 'metadata' || node.tag === 'style') return;
    // display:none은 이 요소와 자식 전부를 그리지 않는다 (상속 값이 아니라 자식이 되돌릴 수 없다)
    if (styleAttrs(node).display?.trim().toLowerCase() === 'none') return;
    const st = inherit(parentStyle, node, defs);
    const m = mul(parentM, parseTransform(node.attrs.transform));
    const clipRef = /^url\(\s*['"]?#([^)'"]+)['"]?\s*\)/.exec(node.attrs['clip-path'] ?? '');
    const clip = clipRef ? clips.get(clipRef[1] as string) : undefined;
    const body = () => {
      switch (node.tag) {
        case 'svg': {
          if (node === root) {
            for (const c of node.children) visit(c, st, m);
            break;
          }
          // 중첩 <svg>: x/y/width/height가 새 뷰포트, viewBox가 있으면 그 안으로 스케일하고 뷰포트로 클립한다
          const x = num(node.attrs.x);
          const y = num(node.attrs.y);
          const w = dim(node.attrs.width, vw);
          const h = dim(node.attrs.height, vh);
          const nvb = viewBoxOf(node.attrs.viewbox);
          let nm = mul(m, [1, 0, 0, 1, x, y]);
          if (nvb.length === 4) {
            const nsx = w / ((nvb[2] as number) || 1);
            const nsy = h / ((nvb[3] as number) || 1);
            nm = mul(nm, [nsx, 0, 0, nsy, -(nvb[0] as number) * nsx, -(nvb[1] as number) * nsy]);
          }
          withGraphicsState(ctx, () => {
            drawSegs(rectSegs(x, y, w, h, 0, 0), m);
            doc.clip();
            doc.discardPath();
            for (const c of node.children) visit(c, st, nm);
          });
          break;
        }
        case 'g':
        case 'a':
        case 'switch':
          for (const c of node.children) visit(c, st, m);
          break;
        case 'path':
          paintPath(parsePathData(node.attrs.d ?? ''), st, m, false);
          break;
        case 'rect': {
          // 너비·높이가 0 이하면 그리지 않는다 (SVG 2 §10.2: 0은 렌더링 끔, 음수는 오류)
          const w = num(node.attrs.width);
          const h = num(node.attrs.height);
          if (w > 0 && h > 0) paintPath(rectSegs(num(node.attrs.x), num(node.attrs.y), w, h, radiusOf(node.attrs.rx), radiusOf(node.attrs.ry)), st, m, true);
          break;
        }
        case 'circle': {
          const r = num(node.attrs.r);
          if (r > 0) paintPath(ellipseSegs(num(node.attrs.cx), num(node.attrs.cy), r, r), st, m, true);
          break;
        }
        case 'ellipse': {
          // rx·ry 한쪽이 auto(또는 없음)면 다른 쪽 값을 쓴다 (SVG 2 §10.4). 0 이하면 그리지 않는다
          const rxv = radiusOf(node.attrs.rx);
          const ryv = radiusOf(node.attrs.ry);
          const rx = rxv ?? ryv ?? 0;
          const ry = ryv ?? rxv ?? 0;
          if (rx > 0 && ry > 0) paintPath(ellipseSegs(num(node.attrs.cx), num(node.attrs.cy), rx, ry), st, m, true);
          break;
        }
        case 'line':
          paintPath([{ op: 'm', x: num(node.attrs.x1), y: num(node.attrs.y1) }, { op: 'l', x: num(node.attrs.x2), y: num(node.attrs.y2) }], { ...st, fill: null }, m, false);
          break;
        case 'polyline':
          // SVG 사양: polyline도 fill을 상속하고 기본값은 black. style="fill:…"·부모의 fill도 그대로 적용된다 (브라우저 래스터와 같은 결과).
          paintPath(pointsSegs(node.attrs.points, false), st, m, false);
          break;
        case 'polygon':
          paintPath(pointsSegs(node.attrs.points, true), st, m, true);
          break;
        case 'text':
          paintText(node, st, m);
          break;
        default:
          break;
      }
    };
    if (clip) {
      withGraphicsState(ctx, () => {
        drawSegs(rectSegs(clip.x, clip.y, clip.w, clip.h, 0, 0), m);
        doc.clip();
        doc.discardPath();
        body();
      });
    } else body();
  };

  withGraphicsState(ctx, () => {
    // svg 요소 자체의 영역으로 클립
    drawSegs(rectSegs(vx, vy, vw, vh, 0, 0), base);
    doc.clip();
    doc.discardPath();
    visit(root, DEFAULT_STYLE, base);
  });
}
