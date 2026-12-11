/**
 * WebFontManager (Phase 2 기본 코어)
 *  - Zero-Config 한글 CDN 프리셋(Pretendard .woff, jsDelivr npm 경로)
 *  - 필터링 생존 노드의 (패밀리, 스타일) 스캔 → 실제 쓰인 웨이트만 로드
 *  - .woff → .ttf 무의존성 복원, Raw Binary String VFS 직주입(atob 생략)
 *  - CacheStorage 영속 캐싱(브라우저) + 메모리 캐시
 *  - 측정 전용 jsPDF 인스턴스 유지(8절 결정 3): measurePdf는 폰트를 다시 파싱하지 않는다
 */

import { jsPDF } from 'jspdf';
import { requestedStyle, resolveStyle, type TextProps } from '../nodes/text.js';
import { walkNodes, type PdfNode } from '../core/vnode.js';
import { bytesToBinaryString, detectFontFormat, fontCoversCodePoint, instanceViaAddon, isVariableFont, locationForStyle, toTrueType } from './font-validator.js';
import { fromPageConfig, looseTexts, scanPageFontFaces } from './page-font-extractor.js';
export { looseTexts };

export type FontStyleKey =
  | 'normal' | 'bold' | 'italic' | 'bolditalic'
  | 'light' | 'medium' | 'semibold'
  | 'lightitalic' | 'mediumitalic' | 'semibolditalic';

/** URL 문자열 또는 폰트 바이트(.ttf/.woff, 애드온이 있으면 .woff2·가변 폰트) */
export type FontSource = string | Uint8Array;
/**
 * 단일 소스(문자열/바이트)는 normal 하나로 쓰이되, 가변 폰트(fvar)면 사용된 웨이트(bold=700 등)가
 * `behavon-jspdfex/variable-font` 애드온으로 자동 인스턴싱된다. 객체면 스타일별 정적 파일.
 */
export type FamilySources = FontSource | Partial<Record<FontStyleKey, FontSource>>;

export interface WebFontConfig {
  /** 브라우저 Cache API 이름. 생략 시 메모리 캐시만 */
  cacheStorageName?: string;
  families: Record<string, FamilySources>;
  /**
   * unicode-range 서브셋 청크 패밀리 → 본체 패밀리. 본체가 쓰이면 같은 스타일로 함께 로드되어
   * 폴백 패밀리 목록에 들어가고, cmap Run Splitter가 글리프 유무로 이어 붙인다 ('from-page'가 만든다).
   */
  chunksOf?: Record<string, string>;
}

/**
 *  - 생략: 트리에 Latin 외 문자가 있으면 한글 프리셋 자동 적용, 없으면 로드 없음
 *  - 'preset-ko': 항상 프리셋
 *  - false: 웹 폰트 사용 안 함
 *  - 'from-page': 현재 페이지의 @font-face(unicode-range 청크 · 가변 폰트 포함)를 자동 추출. 쓸 수 있는 TrueType 계열
 *    @font-face가 없으면 생략과 같은 동작. DOM이 없는 Worker/Node에서는 오류 (page-font-extractor.ts)
 */
export type WebFontsOption = WebFontConfig | 'preset-ko' | 'from-page' | false;

export const PRESET_KO_FAMILY = 'Pretendard';
export const PRESET_KO_CDN = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/woff/';

export const presetKo: WebFontConfig = {
  cacheStorageName: 'behavon-jspdfex-fonts-v1',
  families: {
    [PRESET_KO_FAMILY]: {
      normal: `${PRESET_KO_CDN}Pretendard-Regular.woff`,
      medium: `${PRESET_KO_CDN}Pretendard-Medium.woff`,
      semibold: `${PRESET_KO_CDN}Pretendard-SemiBold.woff`,
      bold: `${PRESET_KO_CDN}Pretendard-Bold.woff`,
    },
  },
};

export interface LoadedFont {
  family: string;
  style: string;
  fileName: string;
  bytes: Uint8Array;
  binary: string;
}

/**
 * 로드한 글꼴. binary(jsPDF VFS에 넣는 이진 문자열)는 처음 읽을 때 만든다. 2.7 MB 글꼴 하나에 약 40 ms가 들어,
 * 로드 때 만들면 TextField 글꼴 압축(src/nodes/form.ts startFieldFontDeflate)이 시작되기 전에 끝나 버린다.
 * 문서에 넣을 때(install) 만들면 그동안 워커 압축이 진행된다.
 */
function loadedFont(family: string, style: string, bytes: Uint8Array): LoadedFont {
  let binary: string | undefined;
  return {
    family,
    style,
    fileName: `${family}-${style}.ttf`,
    bytes,
    get binary() {
      return (binary ??= bytesToBinaryString(bytes));
    },
  };
}

export interface FontUsage {
  family: string;
  style: string;
}

/** jsPDF에 내장된 표준 폰트 패밀리 (소문자) */
const JSPDF_STANDARD_FAMILIES = new Set(['helvetica', 'times', 'courier', 'symbol', 'zapfdingbats']);
const NON_LATIN = /[^\u0000-\u024F\u2000-\u206F\u20A0-\u20CF\u2100-\u214F\u2190-\u21FF\u2200-\u22FF\u2500-\u25FF]/;


/** 트리(와 트리 밖에서 만들어지는 노드)의 글자에 Latin/기호 범위를 벗어난 문자(한글·CJK 등)가 있는지 */
export function needsNonLatinFont(tree: PdfNode, extraRoots: readonly PdfNode[] = []): boolean {
  let found = false;
  for (const root of [tree, ...extraRoots]) {
    walkNodes(root, (node) => {
      if (found) return;
      for (const c of node.children) {
        if (typeof c === 'string' && NON_LATIN.test(c)) {
          found = true;
          return;
        }
      }
      if (looseTexts(node).some((t) => NON_LATIN.test(t))) found = true;
    });
    if (found) break;
  }
  return found;
}

/**
 * Text 노드가 요구하는 (패밀리, 스타일) 집합. 키는 `family::style`.
 *  - 중첩 스팬은 부모 패밀리·스타일을 상속한다 (text.ts styleFrom과 같은 규칙)
 *  - Latin 외 문자가 있으면 폴백용으로 (기본 패밀리, style)과 `fallbackFamilies`(설정의 나머지 패밀리)의 같은 스타일도 넣는다:
 *    어느 패밀리에 그 글자가 있는지는 내려받기 전에 알 수 없다 (text.ts splitByGlyphSupport가 그 순서로 찾는다)
 *  - 폼 필드·목차·각주·표 머리글은 기본 패밀리(normal/bold)를 쓴다
 *  - looseTexts의 글자는 기본 패밀리(normal)를 넣고, Latin 외 문자가 있으면 `fallbackFamilies`의 normal도 넣는다
 *  - 트리 밖에서 만들어지는 노드(표 칸, Flow 머리말·꼬리말·워터마크)는 `extraRoots`로 넘긴다
 */
export function scanFontUsage(tree: PdfNode, defaultFamily: string, fallbackFamilies: readonly string[] = [], extraRoots: readonly PdfNode[] = []): Map<string, FontUsage> {
  const out = new Map<string, FontUsage>();
  const add = (family: string, style: string) => {
    const key = `${family}::${style}`;
    if (!out.has(key)) out.set(key, { family, style });
  };
  const visitText = (node: PdfNode, family: string, style: string) => {
    const p = node.props as TextProps;
    const hasWeight = p.bold !== undefined || p.semibold !== undefined || p.weight !== undefined || p.italic !== undefined;
    const fam = p.font ?? family;
    const sty = hasWeight ? requestedStyle({ ...p, italic: p.italic ?? style.endsWith('italic') }) : style;
    add(fam, sty);
    for (const c of node.children) {
      if (typeof c === 'string') {
        if (NON_LATIN.test(c)) {
          if (fam !== defaultFamily) add(defaultFamily, sty);
          for (const f of fallbackFamilies) add(f, sty);
        }
      } else if (c.type === 'text') {
        visitText(c, fam, sty);
      } else if (c.type === 'footnote') {
        for (const f of c.children) if (typeof f !== 'string' && f.type === 'text') visitText(f, defaultFamily, 'normal');
        add(defaultFamily, 'normal');
      }
    }
  };
  const visit = (node: PdfNode, parent: PdfNode | null) => {
    if (node.type === 'text') {
      if (parent && (parent.type === 'text' || parent.type === 'footnote')) return; // 부모 Text가 처리
      const p = node.props as TextProps;
      visitText(node, p.font ?? defaultFamily, requestedStyle(p));
      return;
    }
    if (node.type === 'textfield' || node.type === 'selectfield' || node.type === 'toc') add(defaultFamily, 'normal');
    else if (node.type === 'table') {
      add(defaultFamily, 'normal');
      add(defaultFamily, 'bold');
    }
    const loose = looseTexts(node);
    if (loose.length > 0) {
      const fam = node.type === 'svg' ? ((node.props as { fontFamily?: string }).fontFamily ?? defaultFamily) : defaultFamily;
      add(fam, 'normal');
      if (node.type === 'svg' && /font-weight\s*[:=]\s*["']?(bold|[6-9]00)/.test((node.props as { src: string }).src)) add(fam, 'bold');
      if (loose.some((t) => NON_LATIN.test(t))) for (const f of fallbackFamilies) add(f, 'normal');
    }
    for (const c of node.children) if (typeof c !== 'string') visit(c, node);
  };
  visit(tree, null);
  for (const root of extraRoots) visit(root, null);
  // 플래그 배지는 helvetica를 쓰므로 스캔 대상이 아니다
  return out;
}

/**
 * 폴백 글꼴이 필요할 수 있는 글자: Latin 외 코드 포인트를 요청 스타일별로 모은다.
 * Text 글자는 그 Text의 스타일, looseTexts의 글자는 normal. SVG <text>는 폴백 없이 그리므로 넣지 않는다.
 */
export function scanGlyphNeeds(tree: PdfNode, extraRoots: readonly PdfNode[] = []): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  const addText = (style: string, text: string) => {
    if (!NON_LATIN.test(text)) return;
    let set = out.get(style);
    if (!set) out.set(style, (set = new Set()));
    for (const ch of text) {
      const cp = ch.codePointAt(0) as number;
      if (!/\s/.test(ch) && NON_LATIN.test(ch)) set.add(cp);
    }
  };
  const visitText = (node: PdfNode, style: string) => {
    const p = node.props as TextProps;
    const hasWeight = p.bold !== undefined || p.semibold !== undefined || p.weight !== undefined || p.italic !== undefined;
    const sty = hasWeight ? requestedStyle({ ...p, italic: p.italic ?? style.endsWith('italic') }) : style;
    for (const c of node.children) {
      if (typeof c === 'string') addText(sty, c);
      else if (c.type === 'text') visitText(c, sty);
      else if (c.type === 'footnote') for (const f of c.children) if (typeof f !== 'string' && f.type === 'text') visitText(f, 'normal');
    }
  };
  const visit = (node: PdfNode, parent: PdfNode | null) => {
    if (node.type === 'text') {
      if (parent && (parent.type === 'text' || parent.type === 'footnote')) return;
      visitText(node, requestedStyle(node.props as TextProps));
      return;
    }
    if (node.type !== 'svg') for (const t of looseTexts(node)) addText('normal', t);
    for (const c of node.children) if (typeof c !== 'string') visit(c, node);
  };
  visit(tree, null);
  for (const r of extraRoots) visit(r, null);
  return out;
}

export interface ResolvedWebFonts {
  config: WebFontConfig | null;
  presetApplied: boolean;
}

export function resolveWebFonts(option: WebFontsOption | undefined, tree: PdfNode, extraRoots: readonly PdfNode[] = []): ResolvedWebFonts {
  if (option === false) return { config: null, presetApplied: false };
  if (option === 'from-page') {
    const scan = scanPageFontFaces();
    if (scan.blockedSheets.length > 0) {
      console.warn(`behavon-jspdfex: webFonts 'from-page' skipped ${scan.blockedSheets.length} cross-origin stylesheet(s) without CORS access: ${scan.blockedSheets.join(', ')}`);
    }
    const config = fromPageConfig(tree, scan, extraRoots);
    if (config) return { config, presetApplied: false };
    return needsNonLatinFont(tree, extraRoots) ? { config: presetKo, presetApplied: true } : { config: null, presetApplied: false };
  }
  if (option === 'preset-ko') return { config: presetKo, presetApplied: true };
  if (option === undefined) {
    return needsNonLatinFont(tree, extraRoots) ? { config: presetKo, presetApplied: true } : { config: null, presetApplied: false };
  }
  return { config: option, presetApplied: false };
}

function familyStyles(src: FamilySources): Partial<Record<FontStyleKey, FontSource>> {
  if (typeof src === 'string' || src instanceof Uint8Array) return { normal: src };
  return src;
}

async function fetchBytes(url: string, cacheName: string | undefined): Promise<Uint8Array> {
  let cache: Cache | null = null;
  if (cacheName && typeof caches !== 'undefined') {
    try {
      cache = await caches.open(cacheName);
      const hit = await cache.match(url);
      if (hit) return new Uint8Array(await hit.arrayBuffer());
    } catch {
      cache = null;
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`behavon-jspdfex: font download failed (${res.status}) ${url}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  // 폰트 형식이 아닌 200 응답(오류 HTML 등)은 캐시에 넣지 않는다. 넣으면 서버를 고쳐도 이 브라우저에서는 계속 실패한다
  const format = detectFontFormat(bytes);
  if (cache && (format === 'ttf' || format === 'woff' || format === 'woff2')) {
    try {
      await cache.put(url, new Response(bytes as BodyInit));
    } catch {
      // 캐시 실패는 무시 (용량 초과 등)
    }
  }
  return bytes;
}

/** 유지하는 측정 인스턴스 수. 글꼴 설정을 몇 가지 번갈아 쓰는 앱도 다시 파싱하지 않게 */
const MEASURE_DOCS = 4;

export class WebFontManager {
  private readonly byUrl = new Map<string, Promise<Uint8Array>>();
  private byBytes = new WeakMap<Uint8Array, Promise<Uint8Array>>();
  /** URL 소스의 글꼴. 키: family::style::소스. 같은 패밀리 이름이라도 소스가 다르면 다른 글꼴이다 */
  private readonly loaded = new Map<string, LoadedFont>();
  /**
   * Uint8Array 소스의 글꼴은 그 바이트 객체에 묶어 둔다 (키: family::style). 호출자가 바이트 객체를 놓으면 글꼴도 회수된다.
   * 강하게 잡으면 요청마다 새 Uint8Array를 만드는 서버에서 글꼴이 dispose 때까지 쌓인다.
   */
  private loadedByBytes = new WeakMap<Uint8Array, Map<string, LoadedFont>>();
  /** loadedKeys용: 바이트 소스 글꼴의 약한 참조 */
  private byteFontRefs: Array<WeakRef<LoadedFont>> = [];
  /**
   * 측정 전용 인스턴스. 키는 그 인스턴스에 넣은 글꼴 묶음이고, 최근 것이 끝에 온다 (최대 MEASURE_DOCS개).
   * jsPDF는 넣은 글꼴을 뺄 수 없으므로 한 인스턴스에 글꼴을 계속 더하면 앞 호출의 글꼴이 남아,
   * 지금 호출에 없는 패밀리를 참조하는 Text가 측정에서만 그 글꼴로 재진다 (REV-004). 묶음이 정확히 같은 인스턴스만 다시 쓴다
   */
  private readonly measureDocs = new Map<string, jsPDF>();
  private readonly fontIds = new WeakMap<LoadedFont, number>();
  private fontSeq = 0;

  /** 로드된 (family::style) 키 목록 (테스트·디버깅용) */
  get loadedKeys(): string[] {
    const alive = this.byteFontRefs.map((r) => r.deref()).filter((f): f is LoadedFont => f !== undefined);
    return [...new Set([...this.loaded.values(), ...alive].map((f) => `${f.family}::${f.style}`))];
  }

  private getLoaded(src: FontSource, key: string): LoadedFont | undefined {
    return typeof src === 'string' ? this.loaded.get(`${key}::url:${src}`) : this.loadedByBytes.get(src)?.get(key);
  }

  private setLoaded(src: FontSource, key: string, font: LoadedFont): void {
    if (typeof src === 'string') {
      this.loaded.set(`${key}::url:${src}`, font);
      return;
    }
    let m = this.loadedByBytes.get(src);
    if (!m) {
      m = new Map();
      this.loadedByBytes.set(src, m);
    }
    m.set(key, font);
    this.byteFontRefs = this.byteFontRefs.filter((r) => r.deref() !== undefined);
    this.byteFontRefs.push(new WeakRef(font));
  }

  private sourceBytes(src: FontSource, cacheName: string | undefined): Promise<Uint8Array> {
    if (typeof src === 'string') {
      let p = this.byUrl.get(src);
      if (!p) {
        p = fetchBytes(src, cacheName).then(toTrueType);
        this.byUrl.set(src, p);
        p.catch(() => this.byUrl.delete(src));
      }
      return p;
    }
    let p = this.byBytes.get(src);
    if (!p) {
      p = toTrueType(src);
      this.byBytes.set(src, p);
      // 실패는 캐시하지 않는다: 애드온을 설치한 뒤 같은 바이트로 다시 시도할 수 있어야 한다
      p.catch(() => this.byBytes.delete(src));
    }
    return p;
  }

  private readonly instances = new Map<string, Promise<Uint8Array>>();
  private instancesByBytes = new WeakMap<Uint8Array, Map<string, Promise<Uint8Array>>>();

  /** 가변 폰트 바이트를 스타일(웨이트)별로 한 번만 인스턴싱한다. */
  private instanceFor(src: FontSource, bytes: Uint8Array, style: string): Promise<Uint8Array> {
    const make = () => Promise.resolve(instanceViaAddon(bytes, locationForStyle(style)));
    if (typeof src === 'string') {
      const key = `${src}::${style}`;
      let p = this.instances.get(key);
      if (!p) {
        p = make();
        this.instances.set(key, p);
        p.catch(() => this.instances.delete(key));
      }
      return p;
    }
    let m = this.instancesByBytes.get(src);
    if (!m) {
      m = new Map();
      this.instancesByBytes.set(src, m);
    }
    let p = m.get(style);
    if (!p) {
      p = make();
      m.set(style, p);
      const byStyle = m;
      p.catch(() => byStyle.delete(style));
    }
    return p;
  }

  /**
   * 사용된 (패밀리, 스타일) 중 설정에 있는 것만 로드한다.
   *  - 스타일별 객체: 없는 스타일은 가까운 웨이트로 폴백
   *  - 단일 소스: 가변 폰트면 사용된 스타일마다 인스턴싱, 정적이면 normal만 등록(다른 스타일은 그리기 단계에서 normal로 폴백)
   *  - chunksOf 청크 패밀리는 본체 패밀리의 사용 스타일로 동반 로드
   */
  async load(config: WebFontConfig, usage: Iterable<FontUsage>): Promise<LoadedFont[]> {
    const chunkParents = config.chunksOf ?? {};
    const base = [...usage];
    const all: FontUsage[] = [...base];
    for (const u of base) for (const [chunk, parent] of Object.entries(chunkParents)) if (parent === u.family) all.push({ family: chunk, style: u.style });

    const wanted = new Map<string, { family: string; style: string; src: FontSource; single: boolean }>();
    const unknown = new Set<string>();
    for (const u of all) {
      const fam = config.families[u.family];
      if (!fam) {
        // 조용히 버리면 jsPDF가 그리기 시점에 times로 바꿔 그린다. 패밀리마다 한 번 경고한다.
        // jsPDF 내장 표준 폰트(helvetica·times·courier·symbol·zapfdingbats)는 내려받지 않고 그대로 그리므로 경고하지 않는다 (문서 25).
        if (!unknown.has(u.family) && !JSPDF_STANDARD_FAMILIES.has(u.family.toLowerCase())) {
          unknown.add(u.family);
          console.warn(`behavon-jspdfex: font="${u.family}" is not in the font config (families: ${Object.keys(config.families).join(', ') || 'none'}); jsPDF will substitute its default font`);
        }
        continue;
      }
      const single = typeof fam === 'string' || fam instanceof Uint8Array;
      let style: string;
      let src: FontSource | undefined;
      if (single) {
        style = u.style;
        src = fam;
      } else {
        const styles = familyStyles(fam);
        style = resolveStyle(u.style, Object.keys(styles));
        src = styles[style as FontStyleKey];
      }
      if (!src) continue;
      const key = `${u.family}::${style}`;
      if (!wanted.has(key)) wanted.set(key, { family: u.family, style, src, single });
    }
    const out = new Map<string, LoadedFont>();
    await Promise.all(
      [...wanted.values()].map(async (w) => {
        let key = `${w.family}::${w.style}`;
        let font = this.getLoaded(w.src, key);
        if (!font) {
          let bytes = await this.sourceBytes(w.src, config.cacheStorageName);
          let style = w.style;
          if (w.single) {
            if (isVariableFont(bytes)) bytes = await this.instanceFor(w.src, bytes, style);
            else style = 'normal';
          }
          key = `${w.family}::${style}`;
          font = this.getLoaded(w.src, key);
          if (!font) {
            font = loadedFont(w.family, style, bytes);
            this.setLoaded(w.src, key, font);
          }
        }
        out.set(key, font);
      }),
    );
    return [...out.values()];
  }

  /**
   * 로드한 글꼴에 없는 글자(needs)가 있으면 `order`의 패밀리를 차례로 같은 스타일로 로드해, 그 글자를 가진 글꼴만 더한다.
   * 쓰이지 않을 패밀리까지 미리 내려받지 않도록 남은 글자가 없어지면 멈춘다 (BUG-026).
   */
  async loadFallbacks(config: WebFontConfig, fonts: readonly LoadedFont[], needs: ReadonlyMap<string, ReadonlySet<number>>, order: readonly string[]): Promise<LoadedFont[]> {
    const out = new Map<string, LoadedFont>();
    for (const f of fonts) out.set(`${f.family}::${f.style}`, f);
    for (const [style, cps] of needs) {
      const covers = (f: LoadedFont, cp: number) => fontCoversCodePoint(f.bytes, cp);
      const sameStyle = (f: LoadedFont) => f.style === style;
      let remaining = [...cps].filter((cp) => ![...out.values()].some((f) => sameStyle(f) && covers(f, cp)));
      for (const family of order) {
        if (remaining.length === 0) break;
        if (!config.families[family]) continue;
        const got = await this.load(config, [{ family, style }]);
        const useful = got.filter((f) => remaining.some((cp) => covers(f, cp)));
        if (useful.length === 0) continue;
        // 같은 패밀리의 청크(chunksOf)는 본체와 함께 쓰므로 함께 넣는다
        for (const f of got) out.set(`${f.family}::${f.style}`, f);
        remaining = remaining.filter((cp) => !useful.some((f) => covers(f, cp)));
      }
    }
    return [...out.values()];
  }

  /** 렌더 문서에 VFS 직주입 + addFont. 이미 등록된 스타일은 건너뛴다. */
  install(doc: jsPDF, fonts: readonly LoadedFont[]): void {
    const list = doc.getFontList();
    for (const f of fonts) {
      if (list[f.family]?.includes(f.style)) continue;
      doc.addFileToVFS(f.fileName, f.binary);
      doc.addFont(f.fileName, f.family, f.style);
      (list[f.family] ??= []).push(f.style);
    }
  }

  /**
   * 측정 전용 인스턴스(unit 'pt'). 같은 글꼴 묶음이면 호출 간 유지되어 폰트를 다시 파싱하지 않는다.
   * 묶음이 다르면 그 묶음만 넣은 인스턴스를 쓴다: 렌더 문서(새 jsPDF + 이번 글꼴)와 같은 글꼴만 보인다.
   */
  getMeasureDoc(fonts: readonly LoadedFont[]): jsPDF {
    const idOf = (f: LoadedFont) => {
      let id = this.fontIds.get(f);
      if (id === undefined) this.fontIds.set(f, (id = ++this.fontSeq));
      return id;
    };
    const key = [...new Set(fonts.map(idOf))].sort((a, b) => a - b).join(',');
    let doc = this.measureDocs.get(key);
    if (doc) {
      this.measureDocs.delete(key);
    } else {
      doc = new jsPDF({ unit: 'pt', format: 'a4' });
      this.install(doc, fonts);
      while (this.measureDocs.size >= MEASURE_DOCS) {
        const oldest = this.measureDocs.keys().next();
        if (oldest.done) break;
        this.measureDocs.delete(oldest.value);
      }
    }
    this.measureDocs.set(key, doc);
    return doc;
  }

  /** 폰트 바이트·측정 인스턴스를 모두 해제한다. */
  dispose(): void {
    this.byUrl.clear();
    this.instances.clear();
    this.loaded.clear();
    this.byBytes = new WeakMap();
    this.instancesByBytes = new WeakMap();
    this.loadedByBytes = new WeakMap();
    this.byteFontRefs = [];
    this.measureDocs.clear();
  }
}

export const fontManager = new WebFontManager();

/** 8절 결정 3: 문서별 dispose는 폰트 캐시를 남기므로, 폰트 메모리는 이 함수로 명시 해제한다. */
export function disposeFontCache(): void {
  fontManager.dispose();
}
