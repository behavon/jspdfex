/**
 * 웹페이지 `@font-face` 자동 추출기 — `webFonts: 'from-page'`.
 *
 *  - `document.styleSheets`의 `@font-face` 규칙을 스캔한다 (`@import`로 끌어온 시트 포함).
 *    교차 출처(CORS 헤더 없는) 시트는 `cssRules` 접근이 SecurityError를 내므로 건너뛰고 `blockedSheets`에 기록한다.
 *  - `src: url(...) format(...)`에서 TrueType(glyf) 계열(.ttf / .woff / .woff2)만 고른다. CFF(.otf/opentype)·eot·svg는 제외.
 *    `.woff2`는 `behavon-jspdfex/woff2` 애드온이 import되어 있어야 복원된다.
 *  - `unicode-range`가 있는 서브셋 청크는 문서에 실제 등장한 코드포인트와 교집합이 있는 조각만 고른다
 *    (ASCII 0x20~0x7E는 페이지 번호·목차 점선 때문에 항상 포함). 첫 조각은 패밀리 본체, 나머지는 `Family#u<n>` 보조 패밀리
 *    (`WebFontConfig.chunksOf`)로 등록되어 cmap Run Splitter가 글리프 유무로 이어 붙인다.
 *  - `font-weight: 100 900`처럼 범위 웨이트는 가변 폰트로 보고 단일 소스로 등록한다(사용된 웨이트는 `behavon-jspdfex/variable-font`가 인스턴싱).
 *  - 헤더/푸터 렌더 함수가 만드는 글자는 트리에 없어 스캔할 수 없다. 그 글자가 비ASCII면 본문에도 같은 문자가 있어야 청크가 로드된다.
 */
import { walkNodes, type PdfNode } from '../core/vnode.js';
import { svgNeedsRaster, type SvgProps } from '../nodes/media.js';
import type { FontStyleKey, WebFontConfig } from './web-font-manager.js';

export type PageFaceStyle = FontStyleKey | 'variable' | 'variableitalic';

export interface PageFontFace {
  family: string;
  style: PageFaceStyle;
  url: string;
  /** 'truetype' | 'woff' | 'woff2' */
  format: 'truetype' | 'woff' | 'woff2';
  /** null이면 전체 범위 */
  unicodeRange: Array<[number, number]> | null;
}

export interface PageFontScan {
  faces: PageFontFace[];
  /** cssRules 접근이 거부된 시트(href 또는 '<inline>') */
  blockedSheets: string[];
  /** TrueType 계열 소스가 없어 버린 @font-face 패밀리 */
  skippedFamilies: string[];
}

/** 테스트와 DOM 비의존 호출을 위한 최소 Document 형태 */
export interface StyleSheetLike {
  href: string | null;
  cssRules: ArrayLike<CssRuleLike>;
}
export interface CssRuleLike {
  type?: number;
  cssText?: string;
  style?: { getPropertyValue(name: string): string };
  styleSheet?: StyleSheetLike | null;
}
export interface DocumentLike {
  styleSheets: ArrayLike<StyleSheetLike>;
  baseURI?: string;
}

const FONT_FACE_RULE = 5;
const IMPORT_RULE = 3;

/** `U+0-7F, U+AC00-D7A3, U+4??` → [[0,127],[44032,55203],[1024,1279]] */
export function parseUnicodeRange(text: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const part of text.split(',')) {
    const m = /^\s*U\+([0-9A-Fa-f?]+)(?:-([0-9A-Fa-f]+))?\s*$/i.exec(part);
    if (!m) continue;
    const a = m[1] as string;
    if (a.includes('?')) {
      out.push([parseInt(a.replace(/\?/g, '0'), 16), parseInt(a.replace(/\?/g, 'F'), 16)]);
    } else {
      const start = parseInt(a, 16);
      out.push([start, m[2] ? parseInt(m[2], 16) : start]);
    }
  }
  return out;
}

/** `src` 선언의 url()/format() 쌍 (local()은 버린다) */
export function parseFontFaceSrc(src: string): Array<{ url: string; format: string | null }> {
  const out: Array<{ url: string; format: string | null }> = [];
  const re = /url\(\s*(["']?)([^"')]+)\1\s*\)(?:\s*format\(\s*(["']?)([^"')]+)\3\s*\))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) out.push({ url: (m[2] as string).trim(), format: m[4] ? (m[4] as string).trim().toLowerCase() : null });
  return out;
}

function formatOf(url: string, format: string | null): PageFontFace['format'] | null {
  const f = format?.replace(/-variations$/, '');
  if (f === 'truetype' || f === 'woff' || f === 'woff2') return f;
  if (f) return null; // opentype(CFF 가능성)·embedded-opentype·svg 등
  const ext = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(url)?.[1]?.toLowerCase();
  if (ext === 'ttf') return 'truetype';
  if (ext === 'woff') return 'woff';
  if (ext === 'woff2') return 'woff2';
  return null;
}

const FORMAT_RANK: Record<PageFontFace['format'], number> = { truetype: 0, woff: 1, woff2: 2 };

/** font-weight/font-style → 스타일 키. 범위 웨이트("100 900")는 'variable' */
export function styleKeyOf(weight: string, fontStyle: string): PageFaceStyle {
  const w = weight.trim().toLowerCase();
  const italic = /italic|oblique/.test(fontStyle);
  const parts = w.split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && parts[0] !== parts[1]) return italic ? 'variableitalic' : 'variable';
  const n = parts[0] === 'bold' ? 700 : parts[0] === 'normal' || !parts[0] ? 400 : Number(parts[0]);
  // 문서 29 3단계·text.ts requestedStyle과 같은 경계: ≥700 bold, ≥600 semibold, ≥500 medium, ≤300 light, 그 외(301~499) normal
  let key: string;
  if (!Number.isFinite(n)) key = 'normal';
  else if (n >= 700) key = 'bold';
  else if (n >= 600) key = 'semibold';
  else if (n >= 500) key = 'medium';
  else if (n <= 300) key = 'light';
  else key = 'normal';
  if (!italic) return key as FontStyleKey;
  return (key === 'normal' ? 'italic' : `${key}italic`) as FontStyleKey;
}

const unquote = (s: string): string => s.trim().replace(/^["']|["']$/g, '');

function isFontFaceRule(rule: CssRuleLike): boolean {
  return rule.type === FONT_FACE_RULE || (rule.style !== undefined && (rule.cssText?.startsWith('@font-face') ?? false));
}

/** 현재 페이지의 @font-face를 스캔한다. 브라우저 밖에서는 doc을 넘겨야 한다. */
export function scanPageFontFaces(doc?: DocumentLike): PageFontScan {
  const d = doc ?? (typeof document !== 'undefined' ? (document as unknown as DocumentLike) : null);
  if (!d) throw new Error("behavon-jspdfex: webFonts 'from-page' needs a DOM (document.styleSheets). In a Worker or Node pass an explicit WebFontConfig");
  const faces: PageFontFace[] = [];
  const blockedSheets: string[] = [];
  const skipped = new Set<string>();
  const seen = new Set<StyleSheetLike>();
  const visit = (sheet: StyleSheetLike) => {
    if (seen.has(sheet)) return;
    seen.add(sheet);
    let rules: ArrayLike<CssRuleLike>;
    try {
      rules = sheet.cssRules;
    } catch {
      blockedSheets.push(sheet.href ?? '<inline>');
      return;
    }
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i] as CssRuleLike;
      if (rule.type === IMPORT_RULE && rule.styleSheet) {
        visit(rule.styleSheet);
        continue;
      }
      if (!isFontFaceRule(rule) || !rule.style) continue;
      const family = unquote(rule.style.getPropertyValue('font-family'));
      if (!family) continue;
      const style = styleKeyOf(rule.style.getPropertyValue('font-weight') || 'normal', rule.style.getPropertyValue('font-style') || 'normal');
      const rangeText = rule.style.getPropertyValue('unicode-range');
      const unicodeRange = rangeText ? parseUnicodeRange(rangeText) : null;
      const candidates = parseFontFaceSrc(rule.style.getPropertyValue('src'))
        .map((c) => ({ url: c.url, format: formatOf(c.url, c.format) }))
        .filter((c): c is { url: string; format: PageFontFace['format'] } => c.format !== null)
        .sort((a, b) => FORMAT_RANK[a.format] - FORMAT_RANK[b.format]);
      const pick = candidates[0];
      if (!pick) {
        skipped.add(family);
        continue;
      }
      let url = pick.url;
      try {
        url = new URL(pick.url, sheet.href ?? d.baseURI ?? undefined).href;
      } catch {
        // 상대 경로를 풀 base가 없으면 그대로 둔다
      }
      faces.push({ family, style, url, format: pick.format, unicodeRange: unicodeRange && unicodeRange.length > 0 ? unicodeRange : null });
    }
  };
  for (let i = 0; i < d.styleSheets.length; i++) visit(d.styleSheets[i] as StyleSheetLike);
  const skippedFamilies = [...skipped].filter((f) => !faces.some((x) => x.family === f));
  return { faces, blockedSheets, skippedFamilies };
}

/**
 * Text 자식 문자열이 아닌 곳에서 그려지는 글자: 폼 값·placeholder·옵션, ProgressBar 라벨, 벡터 SVG의 <text>.
 * 이 글자들은 기본 패밀리(normal)로 시작해 글리프가 없으면 나머지 패밀리로 넘어간다 (form.ts fieldFont, text.ts splitByFont).
 */
export function looseTexts(node: PdfNode): string[] {
  const out: string[] = [];
  const push = (v: unknown) => {
    if (typeof v === 'string' && v) out.push(v);
  };
  const p = node.props as Record<string, unknown>;
  // bookmark 제목은 TableOfContents가 PDF 글꼴로 그린다
  push(p.bookmark);
  if (node.type === 'textfield') {
    push(p.value);
    push(p.placeholder);
  } else if (node.type === 'selectfield') {
    if (Array.isArray(p.options)) for (const o of p.options) push(o);
    push(p.value);
  } else if (node.type === 'progressbar') {
    if (p.showLabels && Array.isArray(p.segments)) for (const seg of p.segments as Array<{ label?: unknown }>) push(seg?.label);
  } else if (node.type === 'svg' && typeof p.src === 'string' && !svgNeedsRaster(p as unknown as SvgProps)) {
    // 래스터 SVG의 글자는 브라우저가 자기 글꼴로 그리므로 PDF 글꼴이 필요 없다
    for (const m of p.src.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) push((m[1] as string).replace(/<[^>]*>/g, ''));
  }
  return out;
}

const TEXT_PROPS = ['header', 'label', 'placeholder', 'value', 'title', 'sectionTitle', 'text', 'bookmark'];

/**
 * 트리에 실제 등장한 코드포인트 (문자열 자식 · 텍스트 성격 props · 표 데이터 · 폼 옵션) + ASCII.
 * extraRoots는 트리 밖에서 만들어지는 노드(표 cell·format 결과, Flow 머리글·바닥글)다.
 */
export function collectCodePoints(tree: PdfNode, extraRoots: readonly PdfNode[] = []): Set<number> {
  const set = new Set<number>();
  for (let c = 0x20; c <= 0x7e; c++) set.add(c);
  const addText = (s: string) => {
    for (const ch of s) set.add(ch.codePointAt(0) as number);
  };
  const addValue = (v: unknown, depth: number) => {
    if (depth > 3 || v === null || v === undefined) return;
    if (typeof v === 'string') addText(v);
    else if (typeof v === 'number') addText(String(v));
    else if (Array.isArray(v)) for (const x of v) addValue(x, depth + 1);
    else if (typeof v === 'object') for (const x of Object.values(v as Record<string, unknown>)) addValue(x, depth + 1);
  };
  for (const root of [tree, ...extraRoots]) walkNodes(root, (node) => {
    for (const ch of node.children) if (typeof ch === 'string') addText(ch);
    const props = node.props as Record<string, unknown>;
    for (const k of TEXT_PROPS) if (typeof props[k] === 'string') addText(props[k] as string);
    // ProgressBar 라벨·벡터 SVG <text>처럼 자식 문자열이 아닌 곳에서 PDF 글꼴로 그리는 글자
    for (const s of looseTexts(node)) addText(s);
    if (Array.isArray(props['options'])) addValue(props['options'], 0);
    if (node.type === 'table') {
      addValue(props['data'], 0);
      if (Array.isArray(props['columns'])) for (const col of props['columns'] as Array<Record<string, unknown>>) addValue(col['header'], 0);
    }
  });
  return set;
}

function intersects(ranges: Array<[number, number]>, cps: Set<number>): boolean {
  for (const cp of cps) for (const [a, b] of ranges) if (cp >= a && cp <= b) return true;
  return false;
}

export const PAGE_FONT_CACHE = 'behavon-jspdfex-page-fonts-v1';

/**
 * 스캔 결과와 문서 트리에서 WebFontConfig를 만든다. 쓸 수 있는 @font-face가 없으면 null.
 * 패밀리 순서는 스타일시트 등장 순서(첫 패밀리가 기본 패밀리 후보가 된다).
 */
export function fromPageConfig(tree: PdfNode, scan: PageFontScan, extraRoots: readonly PdfNode[] = []): WebFontConfig | null {
  const cps = collectCodePoints(tree, extraRoots);
  const byFamily = new Map<string, PageFontFace[]>();
  for (const f of scan.faces) {
    if (f.unicodeRange && !intersects(f.unicodeRange, cps)) continue;
    (byFamily.get(f.family) ?? byFamily.set(f.family, []).get(f.family))?.push(f);
  }
  const families: WebFontConfig['families'] = {};
  const chunksOf: Record<string, string> = {};
  for (const [family, faces] of byFamily) {
    const statics = faces.filter((f) => f.style !== 'variable' && f.style !== 'variableitalic');
    // 정적 웨이트가 있으면 가변 소스는 쓰지 않는다. 가변만 있으면 정립(upright) 가변을 쓰고, 이탤릭 가변은 정립이 없을 때만 쓴다
    // (인스턴서에 ital 축이 없으면 이탤릭 가변 폰트를 글리프 폴백 청크로 등록해 정립 글꼴이 뒤바뀌는 것을 막는다).
    const uprightVars = faces.filter((f) => f.style === 'variable');
    const use = statics.length > 0 ? statics : uprightVars.length > 0 ? uprightVars : faces;
    const variable = statics.length === 0;
    const perStyle = new Map<PageFaceStyle, PageFontFace[]>();
    for (const f of use) (perStyle.get(f.style) ?? perStyle.set(f.style, []).get(f.style))?.push(f);
    const chunkName = (k: number) => (k === 0 ? family : `${family}#u${k}`);
    for (const [style, list] of perStyle) {
      list.forEach((face, k) => {
        const name = chunkName(k);
        if (k > 0) chunksOf[name] = family;
        if (variable) families[name] = face.url;
        else {
          const rec = (families[name] ?? {}) as Partial<Record<FontStyleKey, string>>;
          rec[style as FontStyleKey] = face.url;
          families[name] = rec;
        }
      });
    }
  }
  if (Object.keys(families).length === 0) return null;
  const config: WebFontConfig = { cacheStorageName: PAGE_FONT_CACHE, families };
  if (Object.keys(chunksOf).length > 0) config.chunksOf = chunksOf;
  return config;
}
