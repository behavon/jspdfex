/**
 * 마이크로 단축 속성 파서.
 * 패딩(createPadding 계승)·색상/알파·보더·그리드 트랙 문자열을 정규화한다.
 * jsPDF 비의존 순수 함수.
 */

export interface SpacingProps {
  p?: number;
  px?: number;
  py?: number;
  pt?: number;
  pr?: number;
  pb?: number;
  pl?: number;
}

export interface Spacing {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * `p` → `px`/`py` → `pt`/`pr`/`pb`/`pl` 순으로 구체적인 값이 우선한다.
 * src/pdfex.ts `createPadding({ all, left, right, top, bottom })` 계승.
 */
export function normalizeSpacing(props: SpacingProps): Spacing {
  const all = props.p ?? 0;
  const x = props.px ?? all;
  const y = props.py ?? all;
  return {
    top: props.pt ?? y,
    right: props.pr ?? x,
    bottom: props.pb ?? y,
    left: props.pl ?? x,
  };
}

/** Phase 1 기본 색상 토큰. Phase 2의 theme.ts가 이 표를 대체한다. */
export const DEFAULT_COLOR_TOKENS: Readonly<Record<string, string>> = {
  primary: '#2E5DCC',
  good: '#1D82FF',
  caution: '#F59E0B',
  danger: '#E11D48',
  muted: '#666666',
  text: '#333333',
};

export interface ResolvedColor {
  /** `#RRGGBB` 형식 */
  hex: string;
  /** 0~1. 생략 시 불투명 */
  alpha?: number;
}

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function expandHex(hex: string): string {
  if (hex.length === 4) {
    const r = hex[1] as string;
    const g = hex[2] as string;
    const b = hex[3] as string;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return hex.toUpperCase();
}

/**
 * `'#2E5DCC/80'`, `'#FFF'`, `'primary/12'`, `'muted'`를 `{ hex, alpha }`로 변환한다.
 * 알파는 0~100 백분율 표기만 받는다.
 */
export function parseColor(input: string, tokens: Readonly<Record<string, string>> = DEFAULT_COLOR_TOKENS): ResolvedColor {
  const trimmed = input.trim();
  const slash = trimmed.lastIndexOf('/');
  let base = trimmed;
  let alpha: number | undefined;
  if (slash > 0) {
    const alphaText = trimmed.slice(slash + 1);
    const pct = Number(alphaText);
    // 문서(10·30장)대로 정수 백분율만 받는다. '/0.5'를 0.5%로 조용히 받으면 거의 보이지 않게 그려진다.
    if (!/^\d{1,3}$/.test(alphaText) || pct > 100) {
      throw new Error(`behavon-jspdfex: invalid color alpha in "${input}" (expected 0~100)`);
    }
    alpha = pct / 100;
    base = trimmed.slice(0, slash);
  }
  const token = tokens[base];
  if (token !== undefined) base = token;
  if (!HEX_RE.test(base)) {
    throw new Error(`behavon-jspdfex: unknown color "${input}" (use #RRGGBB, #RGB or a theme token)`);
  }
  const resolved: ResolvedColor = { hex: expandHex(base) };
  if (alpha !== undefined && alpha < 1) resolved.alpha = alpha;
  return resolved;
}

export type BorderStyle = 'solid' | 'dashed' | 'dotted';

export interface Border {
  width: number;
  style: BorderStyle;
  color: ResolvedColor;
}

/**
 * `'1 solid #2E5DCC/80'`, `'2 dashed #D8D8D8'`, `'1 #333'`, `'0'`(없음)을 파싱한다.
 * 두께는 Virtual px.
 */
export function parseBorder(input: string, tokens?: Readonly<Record<string, string>>): Border | null {
  const parts = input.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const width = Number(parts[0]);
  if (!Number.isFinite(width) || width < 0) {
    throw new Error(`behavon-jspdfex: invalid border width in "${input}"`);
  }
  if (width === 0) return null;
  let style: BorderStyle = 'solid';
  let colorText = '#333333';
  for (const part of parts.slice(1)) {
    if (part === 'solid' || part === 'dashed' || part === 'dotted') style = part;
    else colorText = part;
  }
  return { width, style, color: parseColor(colorText, tokens) };
}

/** 보더 스타일별 점선 패턴(Virtual px). solid는 null. */
export function dashPatternFor(style: BorderStyle, width: number): [number, number] | null {
  if (style === 'dashed') return [3 * width, 3 * width];
  if (style === 'dotted') return [width, 2 * width];
  return null;
}

export type Track =
  | { kind: 'px'; value: number }
  | { kind: 'fr'; value: number }
  | { kind: 'auto' };

export type GridTrackSpec = number | string | Array<number | `${number}fr` | 'auto'>;

function parseTrackToken(token: string): Track {
  if (token === 'auto') return { kind: 'auto' };
  const fr = /^(\d*\.?\d+)fr$/.exec(token);
  if (fr) return { kind: 'fr', value: Number(fr[1]) };
  const px = Number(token);
  if (Number.isFinite(px) && px >= 0) return { kind: 'px', value: px };
  throw new Error(`behavon-jspdfex: invalid track "${token}"`);
}

/**
 * `cols={4}` → 1fr×4, `"repeat(7, 1fr) 80"`, `"2fr 1fr"`, `"auto 1fr auto"`,
 * `[120, '1fr', 'auto']`를 Track 배열로 변환한다.
 */
export function parseTracks(spec: GridTrackSpec): Track[] {
  if (typeof spec === 'number') {
    if (!Number.isInteger(spec) || spec < 1) throw new Error(`behavon-jspdfex: cols must be a positive integer, got ${spec}`);
    return Array.from({ length: spec }, () => ({ kind: 'fr', value: 1 }) as Track);
  }
  if (Array.isArray(spec)) {
    // 빈 배열은 열이 0개다: Grid는 자식을 0개씩 묶다가 끝나지 않고, Flow·MultiCol은 원인과 무관한 오류를 낸다
    if (spec.length === 0) throw new Error('behavon-jspdfex: empty track spec []');
    return spec.map((t) => (typeof t === 'number' ? ({ kind: 'px', value: t } as Track) : parseTrackToken(t)));
  }
  const tracks: Track[] = [];
  const re = /repeat\(\s*(\d+)\s*,\s*([^)]+)\)|\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(spec)) !== null) {
    if (m[1] !== undefined && m[2] !== undefined) {
      const count = Number(m[1]);
      const inner = m[2].trim().split(/\s+/).map(parseTrackToken);
      for (let i = 0; i < count; i++) tracks.push(...inner);
    } else {
      tracks.push(parseTrackToken(m[0]));
    }
  }
  if (tracks.length === 0) throw new Error(`behavon-jspdfex: empty track spec "${spec}"`);
  return tracks;
}

// ---------------------------------------------------------------------------
// 그라디언트 (Phase 2): 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)', 'radial-gradient(#FFF, #000)'
// ---------------------------------------------------------------------------

export interface GradientStop {
  /** 0~1 */
  offset: number;
  color: ResolvedColor;
}

export type Gradient =
  | { kind: 'linear'; angleDeg: number; stops: GradientStop[] }
  | { kind: 'radial'; stops: GradientStop[] };

export function isGradient(input: string): boolean {
  const t = input.trim();
  return t.startsWith('linear-gradient(') || t.startsWith('radial-gradient(');
}

/** 괄호 안 인자를 최상위 콤마로 나눈다 (rgb(…) 같은 중첩 괄호 보호). */
function splitArgs(inner: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of inner) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const DIRECTION_ANGLE: Record<string, number> = {
  'to top': 0,
  'to right': 90,
  'to bottom': 180,
  'to left': 270,
  'to top right': 45,
  'to right top': 45,
  'to bottom right': 135,
  'to right bottom': 135,
  'to bottom left': 225,
  'to left bottom': 225,
  'to top left': 315,
  'to left top': 315,
};

function parseStops(parts: string[], tokens: Readonly<Record<string, string>>): GradientStop[] {
  if (parts.length < 2) throw new Error('behavon-jspdfex: gradient needs at least two color stops');
  const raw = parts.map((p) => {
    const m = /^(\S+)(?:\s+([\d.]+)%)?$/.exec(p);
    if (!m) throw new Error(`behavon-jspdfex: invalid gradient stop "${p}"`);
    return { color: parseColor(m[1] as string, tokens), offset: m[2] !== undefined ? Number(m[2]) / 100 : undefined };
  });
  // 생략된 offset은 양 끝 0/1, 중간은 균등 보간
  const first = raw[0]!;
  const last = raw[raw.length - 1]!;
  if (first.offset === undefined) first.offset = 0;
  if (last.offset === undefined) last.offset = 1;
  let i = 0;
  while (i < raw.length) {
    if (raw[i]!.offset !== undefined) {
      i++;
      continue;
    }
    let j = i;
    while (raw[j]!.offset === undefined) j++;
    const from = raw[i - 1]!.offset as number;
    const to = raw[j]!.offset as number;
    const span = j - i + 1;
    for (let k = i; k < j; k++) raw[k]!.offset = from + ((to - from) * (k - i + 1)) / span;
    i = j;
  }
  return raw.map((r) => ({ offset: Math.min(1, Math.max(0, r.offset as number)), color: r.color }));
}

export function parseGradient(input: string, tokens: Readonly<Record<string, string>> = DEFAULT_COLOR_TOKENS): Gradient {
  const t = input.trim();
  const m = /^(linear|radial)-gradient\((.*)\)$/s.exec(t);
  if (!m) throw new Error(`behavon-jspdfex: invalid gradient "${input}"`);
  const kind = m[1] as 'linear' | 'radial';
  const args = splitArgs(m[2] as string);
  if (kind === 'linear') {
    let angleDeg = 180;
    const head = args[0] ?? '';
    const deg = /^(-?[\d.]+)deg$/.exec(head);
    if (deg) {
      angleDeg = Number(deg[1]);
      args.shift();
    } else if (DIRECTION_ANGLE[head] !== undefined) {
      angleDeg = DIRECTION_ANGLE[head] as number;
      args.shift();
    }
    return { kind: 'linear', angleDeg: ((angleDeg % 360) + 360) % 360, stops: parseStops(args, tokens) };
  }
  // radial: 'circle', 'circle at center', 'ellipse' 같은 형태 토큰은 무시한다
  const head = args[0] ?? '';
  if (/^(circle|ellipse|closest|farthest|at)\b/.test(head) && !/^#|^[a-z]+\/?\d*$/i.test(head.split(/\s+/)[0] ?? '')) args.shift();
  else if (/^(circle|ellipse)/.test(head)) args.shift();
  return { kind: 'radial', stops: parseStops(args, tokens) };
}

/** '#RRGGBB' → [r, g, b] (0~255) */
export function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
