/**
 * Text 노드 (Phase 3: 중첩 스팬 리치 텍스트, justify, underline/link, 각주 마커, cmap 한·영 폴백, 줄 단위 분할).
 *
 *  - 자식 문자열 런과 중첩 <Text>(스팬)를 한 흐름으로 토큰화해 폰트가 섞여도 한 줄 안에서 줄바꿈한다.
 *  - 줄 상자 높이 = max(size) × lineHeight, 베이스라인 = 줄 안 최대 ascent 기준 (Row align='baseline'과 공유).
 *  - 글리프가 없는 문자(예: Inter 안의 한글)는 ctx.fontSupports로 판정해 폴백 패밀리 런으로 쪼갠다.
 *  - align='justify': 마지막 줄을 제외한 줄의 잔여 폭을 어간에, 어간이 없으면 setCharSpace(Tc)로 배분한다.
 *  - <Footnote>는 위첨자 번호 토큰으로 바뀌고 내용은 docState.footnotes에 등록된다 (페이지 하단은 Flow/Page가 그림).
 *
 * 레거시 이슈 2 픽스: 정렬 x 좌표를 엔진이 직접 계산하고 jsPDF에는 항상 align 'left'로 넘긴다.
 * jsPDF 'top' 베이스라인은 fontSize×(2−lineHeightFactor) 상수(jspdf.es.js:3915-3923)라 'alphabetic'으로 직접 찍는다.
 */

import { pageRect, registerNode, sliceOf, type BreakParts, type LayoutConstraints, type NodeImpl, type PdfRenderContext, type ResolvedFont } from '../core/compiler.js';
import { computeLineBaseline, type Rect, type Size } from '../core/layout-math.js';
import { applyTextColor, withGraphicsState } from '../core/paint.js';
import { parseColor, type ResolvedColor } from '../core/shorthand.js';
import { createNode, defineContainer, isPropsObject, type PdfChild, type PdfNode } from '../core/vnode.js';
import type { NodeMetaProps } from './box.js';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type TextVAlign = 'top' | 'middle' | 'bottom';
export type FontWeight = number | 'normal' | 'medium' | 'semibold' | 'bold';

export interface TextProps extends NodeMetaProps {
  /** 폰트 크기 (Virtual px, 기본 theme.font.body) */
  size?: number;
  /** 폰트 패밀리 (jsPDF에 등록된 이름 또는 webFonts 패밀리, 기본 테마/프리셋 패밀리) */
  font?: string;
  weight?: FontWeight;
  bold?: boolean;
  semibold?: boolean;
  italic?: boolean;
  /** Hex 또는 테마 토큰 (기본 text 토큰) */
  color?: string;
  /** 'justify'는 마지막 줄 제외 양쪽 맞춤 */
  align?: TextAlign;
  /** 주어진 rect 높이 안에서의 수직 위치 (기본 top) */
  valign?: TextVAlign;
  /** 자동 줄바꿈 (기본 true) */
  wrap?: boolean;
  /** 줄높이 배수 (기본 theme.font.lineHeight) */
  lineHeight?: number;
  /** 최대 줄 수. 초과 시 마지막 줄 끝에 말줄임 */
  maxLines?: number;
  ellipsis?: string;
  underline?: boolean;
  /** 고정 폭 (Virtual px) */
  w?: number;
  /** 부모 Row 잔여 폭 비율 */
  flex?: number;
  children?: PdfChild;
}

export interface FootnoteProps {
  children?: PdfChild;
}

export const DEFAULT_FONT_SIZE = 14;
export const DEFAULT_LINE_HEIGHT = 1.38;
const EPS = 0.01;
const SUP_SCALE = 0.62;
const SUP_RAISE = 0.38;

// ---------------------------------------------------------------------------
// 스타일 해석
// ---------------------------------------------------------------------------

/** 자식 문자열 런을 이어 붙인다 (중첩 스팬·각주 마커 포함, 평문). */
export function collectText(node: PdfNode): string {
  let out = '';
  for (const child of node.children) {
    if (typeof child === 'string') out += child;
    else if (child.type === 'footnote') continue;
    else out += collectText(child);
  }
  return out;
}

/** props가 요구하는 jsPDF 스타일 이름 (normal/bold/semibold/medium/light + italic 조합) */
export function requestedStyle(props: Pick<TextProps, 'weight' | 'bold' | 'semibold' | 'italic'>): string {
  let weight = 'normal';
  if (props.bold) weight = 'bold';
  else if (props.semibold) weight = 'semibold';
  else if (typeof props.weight === 'number') {
    if (props.weight >= 700) weight = 'bold';
    else if (props.weight >= 600) weight = 'semibold';
    else if (props.weight >= 500) weight = 'medium';
    else if (props.weight <= 300) weight = 'light';
  } else if (props.weight === 'bold' || props.weight === 'semibold' || props.weight === 'medium') weight = props.weight;
  if (!props.italic) return weight;
  return weight === 'normal' ? 'italic' : `${weight}italic`;
}

const FALLBACK: Record<string, string[]> = {
  semibold: ['bold', 'medium', 'normal'],
  medium: ['normal', 'semibold', 'bold'],
  light: ['normal'],
  bold: ['semibold', 'medium', 'normal'],
  italic: ['normal'],
  bolditalic: ['bold', 'italic', 'normal'],
  semibolditalic: ['semibold', 'bolditalic', 'bold', 'normal'],
  mediumitalic: ['medium', 'italic', 'normal'],
  lightitalic: ['light', 'italic', 'normal'],
};

const WEIGHT_OF: Record<string, number> = { light: 300, normal: 400, medium: 500, semibold: 600, bold: 700 };
const weightOfStyle = (style: string): number => WEIGHT_OF[style.replace(/italic$/, '') || 'normal'] ?? 400;

/** 요구 스타일이 등록돼 있지 않으면 가까운 웨이트로 폴백한다 (문서 25·26 "가진 것 중 가장 가까운 것으로 대체"). */
export function resolveStyle(requested: string, available: readonly string[]): string {
  if (available.length === 0 || available.includes(requested)) return requested;
  for (const alt of FALLBACK[requested] ?? []) if (available.includes(alt)) return alt;
  if (available.includes('normal')) return 'normal';
  // 폴백 사슬이 끝나면 객체 키 순서가 아니라 웨이트 거리로 고른다 (같은 이탤릭 여부 우선)
  const wantItalic = requested.endsWith('italic');
  const want = weightOfStyle(requested);
  let best = available[0] as string;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const s of available) {
    const score = Math.abs(weightOfStyle(s) - want) + (s.endsWith('italic') === wantItalic ? 0 : 1000);
    if (score < bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

function resolveFamilyStyle(family: string, requested: string, ctx: PdfRenderContext): string {
  const list = ctx.doc.getFontList();
  const styles = list[family] ?? list[family.toLowerCase()] ?? [];
  return resolveStyle(requested, styles);
}

export function resolveFont(props: TextProps, ctx: PdfRenderContext): ResolvedFont {
  const family = props.font ?? ctx.theme.font.family ?? ctx.defaultFontFamily;
  return { family, style: resolveFamilyStyle(family, requestedStyle(props), ctx), sizePx: props.size ?? ctx.theme.font.body };
}

/** 스팬이 상속·오버라이드하는 인라인 스타일 */
interface InlineStyle {
  font: ResolvedFont;
  requested: string;
  color: ResolvedColor;
  underline: boolean;
  link: string | undefined;
}

function styleFrom(props: TextProps, parent: InlineStyle | null, ctx: PdfRenderContext): InlineStyle {
  if (!parent) {
    return {
      font: resolveFont(props, ctx),
      requested: requestedStyle(props),
      color: parseColor(props.color ?? 'text', ctx.tokens),
      underline: props.underline ?? false,
      link: props.link,
    };
  }
  const hasWeight = props.bold !== undefined || props.semibold !== undefined || props.weight !== undefined || props.italic !== undefined;
  const requested = hasWeight ? requestedStyle({ ...props, italic: props.italic ?? parent.requested.endsWith('italic') }) : parent.requested;
  const family = props.font ?? parent.font.family;
  return {
    font: { family, style: resolveFamilyStyle(family, requested, ctx), sizePx: props.size ?? parent.font.sizePx },
    requested,
    color: props.color ? parseColor(props.color, ctx.tokens) : parent.color,
    underline: props.underline ?? parent.underline,
    link: props.link ?? parent.link,
  };
}

// ---------------------------------------------------------------------------
// 런 · 토큰 · 줄
// ---------------------------------------------------------------------------

interface Run {
  text: string;
  style: InlineStyle;
  /** 위첨자 각주 번호 */
  sup: boolean;
  /** 각주 번호 런이면 그 <Footnote> 노드 */
  note?: PdfNode;
}

interface Token {
  text: string;
  run: Run;
  w: number;
  kind: 'word' | 'space' | 'break';
  /** 이 토큰 앞에서는 줄을 끊을 수 없다 (앞 낱말 토큰과 한 묶음으로 움직인다) */
  glue?: boolean;
}

interface Line {
  tokens: Token[];
  w: number;
  /** 줄 상자 높이 */
  h: number;
  /** 줄 상단에서 베이스라인까지 */
  baseline: number;
  /** 명시적 줄바꿈으로 끝났는지 (justify 제외) */
  hard: boolean;
  /** 각 토큰의 x 오프셋 (justify 반영) */
  xs: number[];
  /** justify 글자 간격 (Virtual px) */
  charSpace: number;
}

interface TextLayoutData {
  lines: Line[];
  lineH: number;
  maxW: number;
}

const CJK = /[\u1100-\u11FF\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;
/** 줄 첫머리에 올 수 없는 글자 (닫는 문장부호·위첨자 숫자) */
const NO_LINE_START = /^[.,!?:;)\]}%'"’”»…·¹²³⁰⁴-⁹₀-₉。、，．！？：；）」』】〉》〕]/;
/** 줄 끝에 올 수 없는 글자 (여는 괄호·따옴표) */
const NO_LINE_END = /[(\[{‘“«（「『【〈《〔]$/;
/** 줄을 끊지 않는 공백 (NBSP·FIGURE SPACE·NARROW NBSP) */
const NB_SPACE = /([\u00a0\u2007\u202f]+)/;
/** 줄을 끊을 수 있는 공백: \s에서 위 셋을 뺀 것 */
const BREAK_SPACE = /([^\S\u00a0\u2007\u202f]+)/;
const SUP_DIGITS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

/** 런의 글자 중 폰트에 없는 것을 폴백 패밀리로 쪼갠다. */
function splitByGlyphSupport(run: Run, ctx: PdfRenderContext): Run[] {
  const { font } = run.style;
  const out: Run[] = [];
  let buf = '';
  let bufFont: ResolvedFont = font;
  const flush = () => {
    if (buf.length > 0) out.push({ ...run, text: buf, style: { ...run.style, font: bufFont } });
    buf = '';
  };
  for (const ch of Array.from(run.text)) {
    const cp = ch.codePointAt(0) as number;
    let target = font;
    if (!/\s/.test(ch) && !ctx.fontSupports(font, cp)) {
      for (const fam of ctx.fallbackFamilies) {
        if (fam === font.family) continue;
        const cand: ResolvedFont = { family: fam, style: resolveFamilyStyle(fam, run.style.requested, ctx), sizePx: font.sizePx };
        if (ctx.fontSupports(cand, cp)) {
          target = cand;
          break;
        }
      }
    }
    if (target.family !== bufFont.family || target.style !== bufFont.style) {
      flush();
      bufFont = target;
    }
    buf += ch;
  }
  flush();
  return out;
}

/** 한 줄 글자를 글리프가 있는 글꼴별 조각으로 나눈다 (Text와 같은 폴백 순서). placeholder·차트 라벨처럼 Text 노드를 거치지 않고 그리는 글자용 */
export function splitByFont(text: string, font: ResolvedFont, ctx: PdfRenderContext): Array<{ text: string; font: ResolvedFont }> {
  const style: InlineStyle = { font, requested: font.style, color: parseColor('text', ctx.tokens), underline: false, link: undefined };
  return splitByGlyphSupport({ text, style, sup: false }, ctx).map((r) => ({ text: r.text, font: r.style.font }));
}

function collectRuns(node: PdfNode, style: InlineStyle, ctx: PdfRenderContext, out: Run[]): void {
  for (const child of node.children) {
    if (typeof child === 'string') {
      out.push(...splitByGlyphSupport({ text: child, style, sup: false }, ctx));
    } else if (child.type === 'footnote') {
      if (ctx.docState.skippedFootnotes.has(child)) continue;
      ctx.docState.droppedFootnotes.delete(child);
      const entries = ctx.docState.footnotes;
      // 각주 번호는 이 문서의 측정 1회차에 확정한다 (재측정 시 재사용). 문서(docState) 단위라 다른 렌더에 번호가 새지 않는다.
      const key = child as PdfNode;
      let n = ctx.docState.footnoteNumbers.get(key);
      if (n === undefined) {
        n = ++ctx.docState.footnoteSeq;
        ctx.docState.footnoteNumbers.set(key, n);
      }
      const owner = currentOwner as PdfNode;
      const list = entries.get(owner) ?? [];
      if (!list.some((e) => e.node === child)) list.push({ n, node: child });
      entries.set(owner, list);
      const supFont: ResolvedFont = { ...style.font, sizePx: style.font.sizePx * SUP_SCALE };
      const digits = String(n);
      const useSup = Array.from(digits).every((d) => ctx.fontSupports(style.font, SUP_DIGITS[Number(d)]!.codePointAt(0) as number));
      out.push({
        text: useSup ? Array.from(digits).map((d) => SUP_DIGITS[Number(d)] as string).join('') : digits,
        style: { ...style, font: useSup ? style.font : supFont, underline: false, link: undefined },
        sup: !useSup,
        note: key,
      });
    } else if (child.type === 'text') {
      collectRuns(child, styleFrom(child.props as TextProps, style, ctx), ctx, out);
    } else {
      // 인라인에 들어온 다른 노드는 평문으로
      out.push(...splitByGlyphSupport({ text: collectText(child), style, sup: false }, ctx));
    }
  }
}

let currentOwner: PdfNode | null = null;

function tokenize(runs: Run[], ctx: PdfRenderContext): Token[] {
  const tokens: Token[] = [];
  const cache = new Map<string, number>();
  const measure = (run: Run, text: string) => {
    const key = `${run.style.font.family}|${run.style.font.style}|${run.style.font.sizePx}|${text}`;
    let w = cache.get(key);
    if (w === undefined) {
      ctx.applyFont(run.style.font);
      w = ctx.measureText(text);
      cache.set(key, w);
    }
    return w;
  };
  // 낱말 토큰을 넣으면서 앞 토큰과 붙는지 정한다. 공백·줄바꿈이 사이에 있으면 붙지 않는다
  let forceGlue = false;
  const word = (run: Run, text: string, nb = false) => {
    const prev = tokens[tokens.length - 1];
    let glue = false;
    if (prev && prev.kind === 'word') {
      const a = prev.text.slice(-1);
      const b = Array.from(text)[0] as string;
      glue =
        forceGlue || nb || // 끊지 않는 공백의 앞뒤
        (!CJK.test(a) && !CJK.test(b)) || // 공백 없이 이어진 낱말이 런 경계로 갈린 것 (굵게·첨자 섞인 'H₂O', 다른 런의 마침표)
        run.sup || NO_LINE_START.test(b) || // 닫는 문장부호·첨자·각주 번호는 앞 글자를 따라간다
        NO_LINE_END.test(a); // 여는 괄호 뒤
    }
    tokens.push({ text, run, w: measure(run, text), kind: 'word', ...(glue ? { glue } : {}) });
    forceGlue = nb;
  };
  for (const run of runs) {
    const parts = run.text.split('\n');
    parts.forEach((part, pi) => {
      if (pi > 0) {
        tokens.push({ text: '', run, w: 0, kind: 'break' });
        forceGlue = false;
      }
      for (const piece of part.split(BREAK_SPACE)) {
        if (piece.length === 0) continue;
        if (!NB_SPACE.test(piece) && /^\s+$/.test(piece)) {
          tokens.push({ text: piece, run, w: measure(run, piece), kind: 'space' });
          forceGlue = false;
          continue;
        }
        for (const seg of piece.split(NB_SPACE)) {
          if (seg.length === 0) continue;
          if (NB_SPACE.test(seg)) {
            // 끊지 않는 공백: 보통 공백 폭으로 그리되 낱말처럼 다뤄 줄 끝에서 잘리지도, 여기서 줄이 갈리지도 않는다
            word(run, ' '.repeat(seg.length), true);
          } else if (CJK.test(seg)) {
            // 한글·CJK는 글자 사이 어디서나 줄을 바꿀 수 있다
            let latin = '';
            const flushLatin = () => {
              if (latin) word(run, latin);
              latin = '';
            };
            for (const ch of Array.from(seg)) {
              if (CJK.test(ch)) {
                flushLatin();
                word(run, ch);
              } else latin += ch;
            }
            flushLatin();
          } else {
            word(run, seg);
          }
        }
      }
    });
  }
  return tokens;
}

function lineMetrics(tokens: Token[], lineHeightFactor: number, fallbackSize: number, ctx: PdfRenderContext): { h: number; baseline: number } {
  let maxSize = 0;
  let maxAscent = 0;
  for (const t of tokens) {
    const size = t.run.sup ? t.run.style.font.sizePx / SUP_SCALE : t.run.style.font.sizePx;
    maxSize = Math.max(maxSize, size);
    const base: ResolvedFont = t.run.sup ? { ...t.run.style.font, sizePx: size } : t.run.style.font;
    maxAscent = Math.max(maxAscent, size * ctx.fontMetrics(base).ascent);
  }
  if (maxSize === 0) maxSize = fallbackSize;
  const h = maxSize * lineHeightFactor;
  return { h, baseline: computeLineBaseline(h, [maxSize]) + maxAscent };
}

function widthOf(tokens: Token[]): number {
  let end = tokens.length;
  while (end > 0 && (tokens[end - 1] as Token).kind === 'space') end--;
  let w = 0;
  for (let i = 0; i < end; i++) w += (tokens[i] as Token).w;
  return w;
}

interface RawLine {
  tokens: Token[];
  hard: boolean;
}

function breakTokens(tokens: Token[], maxW: number, wrap: boolean): RawLine[] {
  const lines: RawLine[] = [];
  let cur: Token[] = [];
  let curW = 0;
  const flush = (hard: boolean) => {
    while (cur.length > 0 && (cur[cur.length - 1] as Token).kind === 'space') cur.pop();
    lines.push({ tokens: cur, hard });
    cur = [];
    curW = 0;
  };
  for (const t of tokens) {
    if (t.kind === 'break') {
      flush(true);
      continue;
    }
    if (t.kind === 'space') {
      if (cur.length > 0) {
        cur.push(t);
        curW += t.w;
      }
      continue;
    }
    if (!wrap || cur.length === 0 || curW + t.w <= maxW + EPS) {
      cur.push(t);
      curW += t.w;
      continue;
    }
    // t 앞에서 끊을 수 없으면 붙은 묶음의 첫 토큰까지 되돌아가 함께 다음 줄로 보낸다. 묶음이 줄 전체면 보낼 곳이 없으므로 t 앞에서 끊는다
    let k = cur.length;
    while (k > 0 && (k === cur.length ? t.glue : (cur[k] as Token).glue)) k--;
    const carried = k > 0 ? cur.splice(k) : [];
    flush(false);
    cur = [...carried, t];
    curW = cur.reduce((s, x) => s + x.w, 0);
  }
  if (cur.length > 0 || lines.length === 0) flush(false);
  return lines;
}

function ellipsize(body: Token[], maxW: number, ellipsis: string, ctx: PdfRenderContext): Token[] {
  const last = body[body.length - 1];
  if (!last) return body;
  const run = last.run;
  ctx.applyFont(run.style.font);
  const ellW = ctx.measureText(ellipsis);
  const out = [...body];
  while (out.length > 0 && widthOf(out) + ellW > maxW + EPS) {
    const t = out[out.length - 1] as Token;
    const chars = Array.from(t.text);
    if (t.kind === 'word' && chars.length > 1 && widthOf(out.slice(0, -1)) + ellW <= maxW) {
      // 마지막 단어 안에서 코드포인트 단위로 이진 탐색 (서로게이트 쌍을 가르지 않는다)
      let lo = 0;
      let hi = chars.length - 1;
      let best = '';
      // 잘린 단어 앞의 공백도 그려지므로 base에 넣는다 (widthOf는 끝 공백을 빼서 줄이 공백 폭만큼 maxW를 넘었다)
      const base = out.slice(0, -1).reduce((s, tk) => s + tk.w, 0);
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const cand = chars.slice(0, mid).join('');
        ctx.applyFont(t.run.style.font);
        const w = ctx.measureText(cand);
        if (base + w + ellW <= maxW) {
          best = cand;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      out.pop();
      if (best.length > 0) {
        ctx.applyFont(t.run.style.font);
        out.push({ text: best, run: t.run, w: ctx.measureText(best), kind: 'word' });
      }
      break;
    }
    out.pop();
  }
  while (out.length > 0 && (out[out.length - 1] as Token).kind === 'space') out.pop();
  // 말줄임표는 마지막 토큰의 런을 그대로 쓴다 (같은 런이어야 앞 글자와 한 번에 그려진다).
  // 그 런이 각주 번호일 때만 번호 표시를 뗀 런으로 바꾼다: 그대로 쓰면 잘린 각주가 보이는 것으로 세어진다
  let ellRun = run;
  if (run.note) {
    const { note: _note, ...plain } = run;
    ellRun = plain;
  }
  out.push({ text: ellipsis, run: ellRun, w: ellW, kind: 'word' });
  return out;
}

function layoutLines(node: PdfNode<TextProps>, ctx: PdfRenderContext, maxW: number): TextLayoutData {
  const props = node.props;
  const rootStyle = styleFrom(props, null, ctx);
  const runs: Run[] = [];
  const seqBefore = ctx.docState.footnoteSeq;
  currentOwner = node;
  collectRuns(node, rootStyle, ctx, runs);
  currentOwner = null;
  const tokens = tokenize(runs, ctx);
  let rawLines = breakTokens(tokens, maxW, props.wrap !== false);
  const ellipsis = props.ellipsis ?? '...';
  if (props.maxLines !== undefined && props.maxLines > 0 && rawLines.length > props.maxLines) {
    const kept = rawLines.slice(0, props.maxLines - 1);
    const rest: Token[] = [];
    rawLines.slice(props.maxLines - 1).forEach((l, i) => {
      const first = l.tokens[0];
      if (i > 0 && rest.length > 0 && first) {
        // 줄을 합칠 때 넣는 공백도 실제 폭을 가져야 한다. 0이면 paint가 공백을 그리는데 측정에는 빠져 align=right 줄이 오른쪽을 넘는다.
        ctx.applyFont(first.run.style.font);
        rest.push({ text: ' ', run: first.run, w: ctx.measureText(' '), kind: 'space' });
      }
      rest.push(...l.tokens);
    });
    kept.push({ tokens: ellipsize(rest, maxW, ellipsis, ctx), hard: false });
    rawLines = kept;
    // 잘려서 번호 표시가 안 보이는 각주는 쪽 아래에도 내지 않는다 (본문에 가리키는 곳이 없는 각주가 남는다)
    const entries = ctx.docState.footnotes.get(node);
    if (entries) {
      const shown = new Set<PdfNode>();
      for (const l of rawLines) for (const t of l.tokens) if (t.run.note) shown.add(t.run.note);
      const cut = entries.filter((e) => !shown.has(e.node));
      if (cut.length > 0) {
        const left = entries.filter((e) => shown.has(e.node));
        if (left.length > 0) ctx.docState.footnotes.set(node, left);
        else ctx.docState.footnotes.delete(node);
        // 이번 측정에서 새로 받은 번호이고 남은 각주보다 모두 뒤면 번호를 되돌려 다음 각주가 이어 받게 한다
        const fresh = cut.every((e) => e.n > seqBefore) && cut.every((e) => left.every((k) => k.n < e.n));
        if (fresh && ctx.docState.footnoteSeq === seqBefore + entries.filter((e) => e.n > seqBefore).length) {
          for (const e of cut) ctx.docState.footnoteNumbers.delete(e.node);
          ctx.docState.footnoteSeq -= cut.length;
        } else {
          // 번호가 이미 굳었다 (넓은 폭으로 먼저 재는 동안 뒤 각주가 다음 번호를 받았다). 세션이 이 각주를 빼고 다시 배치한다
          for (const e of cut) ctx.docState.droppedFootnotes.add(e.node);
        }
      }
    }
  }
  const factor = props.lineHeight ?? ctx.theme.font.lineHeight;
  const fallbackSize = rootStyle.font.sizePx;
  const lines: Line[] = rawLines.map((raw, li) => {
    const hard = raw.hard;
    const toks = raw.tokens;
    const m = lineMetrics(toks, factor, fallbackSize, ctx);
    const w = widthOf(toks);
    const xs: number[] = [];
    let charSpace = 0;
    const justify = props.align === 'justify' && !hard && li < rawLines.length - 1 && props.wrap !== false;
    let extraPerSpace = 0;
    if (justify && maxW - w > EPS) {
      const spaces = toks.filter((t) => t.kind === 'space').length;
      if (spaces > 0) extraPerSpace = (maxW - w) / spaces;
      else {
        const glyphs = toks.reduce((s, t) => s + Array.from(t.text).length, 0);
        if (glyphs > 1) charSpace = (maxW - w) / (glyphs - 1);
      }
    }
    let x = 0;
    toks.forEach((t) => {
      xs.push(x);
      x += t.w + (t.kind === 'space' ? extraPerSpace : 0) + charSpace * Array.from(t.text).length;
    });
    return { tokens: toks, w: justify ? maxW : w, h: m.h, baseline: m.baseline, hard, xs, charSpace };
  });
  // wrap=false의 긴 줄도, wrap=true에서 끊을 수 없는 긴 단어도 상자를 넘으면 진단한다 (문서 31 "넘침 … 진단을 기록합니다")
  const widest = lines.reduce((m, l) => Math.max(m, l.w), 0);
  if (widest > maxW + EPS) ctx.diagnostics.report('HORIZONTAL_OVERFLOW', node, widest, maxW);
  return { lines, lineH: fallbackSize * factor, maxW };
}

// ---------------------------------------------------------------------------
// NodeImpl
// ---------------------------------------------------------------------------

const textImpl: NodeImpl<TextProps> = {
  measure(node, ctx, c: LayoutConstraints): Size {
    const props = node.props;
    const maxW = Math.max(0, props.w ?? c.maxW);
    const data = layoutLines(node, ctx, maxW);
    const widest = data.lines.reduce((m, l) => Math.max(m, l.w), 0);
    const w = props.w ?? (c.stretchW ? c.maxW : Math.min(widest, maxW));
    const h = data.lines.reduce((s, l) => s + l.h, 0);
    const size: Size = { w, h };
    const first = data.lines[0];
    ctx.layoutCache.set(node, first ? { size, data, baseline: first.baseline } : { size, data });
    return size;
  },

  breakParts(node, ctx): BreakParts | null {
    if (node.props.breakPolicy !== 'split') return null;
    const cached = ctx.layoutCache.get(node);
    if (!cached) return null;
    const data = cached.data as TextLayoutData;
    return { head: 0, items: data.lines.map((l) => l.h), gap: 0, foot: 0, padTop: 0, padBottom: 0, cloneChrome: false };
  },

  paint(node, ctx, rect: Rect): void {
    const cached = ctx.layoutCache.get(node);
    if (!cached) throw new Error('behavon-jspdfex: paint before measure (text)');
    const data = cached.data as TextLayoutData;
    const props = node.props;
    const slice = sliceOf(node, ctx);
    const lines = slice ? data.lines.slice(slice.from, slice.to) : data.lines;
    const contentH = lines.reduce((s, l) => s + l.h, 0);
    const vOffset = props.valign === 'middle' ? (rect.h - contentH) / 2 : props.valign === 'bottom' ? rect.h - contentH : 0;
    const { doc, coords } = ctx;
    withGraphicsState(ctx, () => {
      let y = rect.y + vOffset;
      for (const line of lines) {
        const startX = props.align === 'center' ? rect.x + (rect.w - line.w) / 2 : props.align === 'right' ? rect.x + rect.w - line.w : rect.x;
        const baseY = y + line.baseline;
        if (line.charSpace > 0) doc.setCharSpace(coords.tx(line.charSpace));
        // 같은 런(스타일)에 속한 연속 토큰은 한 번의 text()로 찍는다 (justify는 어간이 늘어나므로 토큰별)
        const segs: Array<{ text: string; x: number; w: number; run: Run }> = [];
        line.tokens.forEach((t, i) => {
          if (t.kind !== 'word' && t.kind !== 'space') return;
          const x = startX + (line.xs[i] as number);
          const last = segs[segs.length - 1];
          const joinable = last !== undefined && last.run === t.run && line.charSpace === 0 && Math.abs(last.x + last.w - x) < EPS;
          if (joinable) {
            last.text += t.text;
            last.w += t.w;
          } else if (t.kind === 'word' || t.run.style.underline) {
            // 런 경계의 선행 공백은 x 오프셋에 이미 반영되어 있으므로 세그먼트를 시작하지 않는다
            segs.push({ text: t.text, x, w: t.w, run: t.run });
          }
        });
        for (const seg of segs) {
          const { style } = seg.run;
          const word = seg.text.trimEnd();
          if (word.length === 0 && !style.underline) continue;
          ctx.applyFont(style.font);
          applyTextColor(ctx, style.color);
          const raise = seg.run.sup ? style.font.sizePx * (SUP_RAISE / SUP_SCALE) : 0;
          if (word.length > 0) doc.text(word, coords.tx(seg.x), coords.tx(baseY - raise), { baseline: 'alphabetic', align: 'left' });
          if (style.underline) {
            const advance = seg.w + line.charSpace * Array.from(seg.text).length;
            const uy = baseY + style.font.sizePx * 0.1;
            doc.setDrawColor(style.color.hex);
            doc.setLineWidth(coords.tx(Math.max(0.5, style.font.sizePx * 0.06)));
            doc.line(coords.tx(seg.x), coords.tx(uy), coords.tx(seg.x + advance), coords.tx(uy), 'S');
          }
          // 바깥 Text의 link는 노드 상자 하나로 남는다(compiler). 단어별 영역은 자기 link를 단 스팬만 남긴다.
          if (style.link && style.link !== props.link && word.length > 0 && !ctx.dryRun) {
            ctx.docState.pendingLinks.push({ page: ctx.docState.currentPage, rect: pageRect(ctx.docState, { x: seg.x, y: baseY - style.font.sizePx, w: seg.w, h: style.font.sizePx * 1.3 }), target: style.link });
          }
        }
        if (line.charSpace > 0) doc.setCharSpace(0);
        y += line.h;
      }
    });
  },
};

const footnoteImpl: NodeImpl<FootnoteProps> = {
  measure(node, ctx): Size {
    // 블록 위치에 쓰인 각주는 크기 0 (본문 Text 안에서만 마커가 된다)
    ctx.layoutCache.set(node, { size: { w: 0, h: 0 }, data: undefined });
    return { w: 0, h: 0 };
  },
  paint(): void {},
};

registerNode<TextProps>('text', textImpl);
registerNode<FootnoteProps>('footnote', footnoteImpl);

/**
 * 텍스트 노드.
 *  - DSL: `Text('내용', { size: 13 })`, `Text({ size: 14 }, 'a', Text('b', { bold: true }))`, `Text('내용')`
 *  - JSX: `<Text size={13}>내용 <Text bold>강조</Text></Text>`
 * 문자열 자식은 승격하지 않고 런(run)으로 보존한다.
 */
export function Text(first?: TextProps | PdfChild, second?: TextProps | PdfChild, ...rest: PdfChild[]): PdfNode<TextProps> {
  if ((typeof first === 'string' || typeof first === 'number') && isPropsObject(second)) {
    return createNode<TextProps>('text', second as TextProps, [first, ...rest], { promoteStrings: false });
  }
  if (isPropsObject(first)) {
    return createNode<TextProps>('text', first as TextProps, [second as PdfChild, ...rest], { promoteStrings: false });
  }
  return createNode<TextProps>('text', undefined, [first as PdfChild, second as PdfChild, ...rest], { promoteStrings: false });
}

/** 본문 Text 안에 넣는 각주. 위첨자 번호로 치환되고 내용은 페이지 하단에 그려진다. */
export const Footnote = defineContainer<FootnoteProps>('footnote');

// ---------------------------------------------------------------------------
// t 태그드 템플릿 (함수형 DSL용 인라인 스팬)
// ---------------------------------------------------------------------------

type SpanFactory = (text: PdfChild) => PdfNode<TextProps>;

function spanFactory(props: TextProps): SpanFactory {
  return (text) => createNode<TextProps>('text', props, [text], { promoteStrings: false });
}

/**
 * `t\`${t.bold(28, 'good')('142')} ${t.muted(12)('ms')}\`` → 스팬이 섞인 Text 노드.
 * 보간값은 문자열·숫자·Text 노드 모두 받는다.
 */
export function t(strings: TemplateStringsArray, ...values: PdfChild[]): PdfNode<TextProps> {
  const children: PdfChild[] = [];
  strings.forEach((s, i) => {
    if (s.length > 0) children.push(s);
    if (i < values.length) children.push(values[i]);
  });
  return createNode<TextProps>('text', undefined, children, { promoteStrings: false });
}

t.span = (props: TextProps): SpanFactory => spanFactory(props);
t.bold = (size?: number, color?: string): SpanFactory => spanFactory({ bold: true, ...(size !== undefined ? { size } : {}), ...(color ? { color } : {}) });
t.semibold = (size?: number, color?: string): SpanFactory => spanFactory({ semibold: true, ...(size !== undefined ? { size } : {}), ...(color ? { color } : {}) });
t.italic = (size?: number, color?: string): SpanFactory => spanFactory({ italic: true, ...(size !== undefined ? { size } : {}), ...(color ? { color } : {}) });
t.muted = (size?: number): SpanFactory => spanFactory({ color: 'muted', ...(size !== undefined ? { size } : {}) });
t.color = (color: string, size?: number): SpanFactory => spanFactory({ color, ...(size !== undefined ? { size } : {}) });
t.link = (href: string, color = 'primary'): SpanFactory => spanFactory({ link: href, underline: true, color });
