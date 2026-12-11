/**
 * renderPdf / renderPdfToBlob / renderPdfToBytes / downloadPdf / measurePdf 실행기 (Phase 3).
 *
 *  0. Pre-Pass 필터 (tags · types · hidden) — `pages`는 출력 페이지 기준이라 Paint 단계에서 고른다
 *  1. 생존 노드 + 트리 밖에서 만들어지는 노드(표 칸, 머리말·꼬리말 시험 호출) 폰트 스캔 → WebFontManager 로드
 *     (레이아웃 뒤 실제 머리말·꼬리말이 다른 글꼴을 쓰면 그 글꼴을 넣고 다시 배치한다)
 *  2. Pre-Pass: 래스터가 필요한 SVG만 OffscreenCanvas 래스터화 (mode='auto'면 filter/image 등이 있을 때만)
 *  3. jsPDF 인스턴스 생성 (용지·방향·암호화·XMP) + 폰트 VFS 직주입
 *  4. 레이아웃 패스: <Page>/<Flow> → 출력 페이지 목록 확정 (totalPages·북마크 페이지·각주·진단)
 *  5. [strictLayout] → Paint 패스 (watermark → 본문 조각 → 단 구분선 → 각주 → header/footer) → outline → 링크 주석
 *  6. 바이트 추출 → 즉시 dispose
 *
 * measurePdf는 2·3·5를 생략하고 측정 전용 인스턴스(폰트 캐시)로 레이아웃 패스만 돌려 페이지 수·진단을 돌려준다.
 * 8절 결정 4: 암호화는 jsPDF 내장 RC4 40bit이며 permissions는 뷰어 권한 플래그다.
 */

import { jsPDF, type ImageCompression, type jsPDFOptions } from 'jspdf';
import { ByteLruCache, svgCacheKey, type SvgAdapter } from '../adapters/svg-adapter.js';
import { BrowserSvgAdapter } from '../adapters/svg-browser.js';
import { fontManager, resolveWebFonts, scanFontUsage, scanGlyphNeeds, PRESET_KO_FAMILY, type LoadedFont, type WebFontsOption } from '../fonts/web-font-manager.js';
import { DEFAULT_SVG_PIXEL_RATIO, isSvgNode, svgNeedsRaster, type SvgProps } from '../nodes/media.js';
import type { DocumentProps, FlowProps, PageStampInfo } from '../nodes/document.js';
import { fieldFontsReady, startFieldFontDeflate, warmFieldFontWorker } from '../nodes/form.js';
import '../nodes/index.js';
import { makeTableCells, tableCellRoots, tableGroupNodes } from '../nodes/table.js';
import {
  createDocumentState, measureNode, paintNode, paintNodeSlice,
  type DocumentState, type FontMetrics, type LayoutResult, type PdfRenderContext, type ResolvedFont,
} from './compiler.js';
import { coordsFromDoc, makeCoords, type CoordSystem } from './coords.js';
import { DiagnosticsCollector, LayoutOverflowError, type LayoutDiagnostic } from './diagnostics.js';
import { applyFilters, pageMatches, type FilterConfig } from './filter.js';
import { FLAG_PRESETS, normalizeFlags, type FlagLayerStyle } from './flags.js';
import { drawLine } from './paint.js';
import { layoutDocument, type LaidPage, type LayoutEnv, type PageSpec } from './paginate.js';
import { cleanTheme, type PdfTheme } from './theme.js';
import { walkNodes, type PdfNode } from './vnode.js';

export interface PdfSecurityOptions {
  /** 열람 비밀번호 */
  userPassword?: string;
  /** 소유자 비밀번호 */
  ownerPassword?: string;
  /** 뷰어에 전달할 권한 플래그. jsPDF 내장 RC4 40bit라 암호학적 잠금은 아니다. */
  permissions?: Array<'print' | 'modify' | 'copy' | 'annot-forms'>;
}

export type PaperSpec = 'a4' | 'letter' | [number, number] | jsPDFOptions | (() => jsPDF);

export interface RenderPdfConfig extends FilterConfig {
  /** 용지 또는 jsPDF 옵션/팩토리 (기본 A4, unit 'pt', putOnlyUsedFonts) */
  paper?: PaperSpec;
  orientation?: 'portrait' | 'landscape';
  /** Figma 논리 폭 (기본 1200) */
  designWidth?: number;
  security?: PdfSecurityOptions;
  /** XMP 메타데이터 XML */
  xmpMetadata?: string;
  /** 이미지 압축 (기본 'FAST') */
  imageCompression?: ImageCompression;
  /** SVG 래스터 어댑터 (기본 BrowserSvgAdapter) */
  svgAdapter?: SvgAdapter;
  /** 프리셋 테마 또는 createTheme 결과 (기본 cleanTheme) */
  theme?: PdfTheme;
  /** 웹 폰트: 생략 시 Latin 외 문자가 있을 때만 한글 프리셋 자동 적용 */
  webFonts?: WebFontsOption;
  /** 켤 플래그 목록. true 또는 ['*']면 전부. 기본 [] (0바이트) */
  flags?: string[] | boolean;
  /** 플래그 이름별 스타일 (내장 프리셋 section/slot/leaf/print-guide/overflow에 덧씌움) */
  flagStyles?: Record<string, FlagLayerStyle>;
  /** 오버플로우 진단 콜백 (기본: console.warn) */
  onOverflow?: (diagnostics: LayoutDiagnostic[]) => void;
  /** true면 error 진단(넘침)이 1건이라도 있으면 LayoutOverflowError (CI용). warning 진단은 세지 않는다 */
  strictLayout?: boolean;
}

export interface MeasurePdfResult {
  /** 출력된 페이지 수 (`pages` 필터 적용 후) */
  pageCount: number;
  /** 레이아웃 패스가 확정한 전체 페이지 수 (`pages` 필터 전) */
  totalPages: number;
  diagnostics: LayoutDiagnostic[];
  /** severity 'error'(넘침) 진단이 있으면 true. warning(HEADING_SEPARATED 등)은 세지 않는다 */
  hasOverflow: boolean;
}

export interface RenderPdfResult extends MeasurePdfResult {
  blob: Blob;
}

export const DEFAULT_DESIGN_WIDTH = 1200;

/** 세션 간 공유되는 SVG 래스터 캐시 (바이트 상한 16MB) */
const sharedRasterCache = new ByteLruCache();

/**
 * 공유 캐시의 어댑터 구역. 같은 SVG라도 어댑터가 다르면 PNG가 다를 수 있으므로(BUG-028) 사용자 어댑터는 인스턴스마다 구역을 나눈다.
 * 내장 BrowserSvgAdapter는 세션마다 새로 만들지만 결과가 같으므로 한 구역을 쓴다.
 */
const adapterScopes = new WeakMap<SvgAdapter, number>();
let adapterScopeSeq = 0;

function rasterScope(config: RenderPdfConfig): string {
  const a = config.svgAdapter;
  if (!a) return 'default';
  let id = adapterScopes.get(a);
  if (id === undefined) {
    id = ++adapterScopeSeq;
    adapterScopes.set(a, id);
  }
  return `adapter${id}`;
}

export function clearSvgRasterCache(): void {
  sharedRasterCache.clear();
}

// ---------------------------------------------------------------------------
// jsPDF 인스턴스 · 용지
// ---------------------------------------------------------------------------

function baseOptions(config: RenderPdfConfig): jsPDFOptions {
  const { paper = 'a4', orientation = 'portrait', security } = config;
  if (typeof paper === 'function') throw new Error('behavon-jspdfex: paper factory has no jsPDFOptions');
  const base: jsPDFOptions =
    typeof paper === 'string' || Array.isArray(paper)
      ? { unit: 'pt', format: paper, orientation, putOnlyUsedFonts: true, compress: true }
      : { unit: 'pt', orientation, putOnlyUsedFonts: true, compress: true, ...paper }; // paper.orientation이 있으면 그것이 이긴다
  if (security) {
    base.encryption = {
      userPassword: security.userPassword ?? '',
      ownerPassword: security.ownerPassword ?? '',
      userPermissions: security.permissions ?? [],
    };
  }
  return base;
}

function createDoc(config: RenderPdfConfig): jsPDF {
  const { paper = 'a4', security } = config;
  if (typeof paper === 'function') {
    if (security) {
      throw new Error('behavon-jspdfex: pass encryption to your own jsPDF factory instead of config.security');
    }
    return paper();
  }
  return new jsPDF(baseOptions(config));
}

/** 팩토리가 만드는 문서의 용지 (팩토리마다 한 번 읽는다). 크기는 그 문서의 단위이고, addPage도 같은 단위로 읽는다 */
const factoryPaper = new WeakMap<() => jsPDF, { format: number[]; orientation: 'portrait' | 'landscape' }>();

function paperOfFactory(factory: () => jsPDF): { format: number[]; orientation: 'portrait' | 'landscape' } {
  let p = factoryPaper.get(factory);
  if (!p) {
    const size = factory().internal.pageSize;
    const w = size.getWidth();
    const h = size.getHeight();
    p = { format: [Math.min(w, h), Math.max(w, h)], orientation: w > h ? 'landscape' : 'portrait' };
    factoryPaper.set(factory, p);
  }
  return p;
}

/** Page/Flow가 자기 용지·방향을 지정했을 때 addPage에 넘길 (format, orientation) */
function pageFormat(config: RenderPdfConfig, spec: PageSpec): { format: string | number[]; orientation: 'portrait' | 'landscape' } {
  const paper = config.paper ?? 'a4';
  let format: string | number[] = 'a4';
  let orientation: 'portrait' | 'landscape' = config.orientation ?? 'portrait';
  if (typeof paper === 'string' || Array.isArray(paper)) format = paper;
  else if (typeof paper === 'function') {
    // 팩토리 문서의 용지를 잇는다. 'a4'로 두면 Letter 문서의 가로 Flow가 A4 가로가 된다
    const p = paperOfFactory(paper);
    format = p.format;
    orientation = p.orientation;
  } else {
    if (paper.format !== undefined) format = paper.format as string | number[];
    if (paper.orientation === 'landscape' || paper.orientation === 'l') orientation = 'landscape';
    else if (paper.orientation === 'portrait' || paper.orientation === 'p') orientation = 'portrait';
  }
  if (spec.paper !== undefined) format = spec.paper as string | number[];
  if (spec.orientation !== undefined) orientation = spec.orientation;
  return { format, orientation };
}

function specKey(spec: PageSpec): string {
  return JSON.stringify([spec.paper ?? null, spec.orientation ?? null, spec.designWidth ?? null]);
}

function isDefaultSpec(spec: PageSpec): boolean {
  return spec.paper === undefined && spec.orientation === undefined && spec.designWidth === undefined;
}

/** spec의 용지로 임시 인스턴스를 만들어 좌표계를 읽는다 (사용자 unit 보존). */
function probeCoords(config: RenderPdfConfig, spec: PageSpec, designWidth: number): CoordSystem {
  const paper = config.paper;
  let probe: jsPDF;
  if (typeof paper === 'function') {
    probe = paper();
    if (!isDefaultSpec(spec)) {
      const f = pageFormat(config, spec);
      probe.addPage(f.format, f.orientation);
    }
  } else {
    const opts = baseOptions({ ...config, security: undefined });
    if (spec.paper !== undefined) opts.format = spec.paper as string | number[];
    if (spec.orientation !== undefined) opts.orientation = spec.orientation;
    probe = new jsPDF(opts);
  }
  return coordsFromDoc(probe, designWidth);
}

function applyDocumentProps(doc: jsPDF, props: DocumentProps): void {
  const meta: Record<string, string> = {};
  if (props.title) meta.title = props.title;
  if (props.author) meta.author = props.author;
  if (props.subject) meta.subject = props.subject;
  if (props.keywords) meta.keywords = props.keywords;
  if (props.creator) meta.creator = props.creator;
  if (Object.keys(meta).length > 0) doc.setProperties(meta);
}

// ---------------------------------------------------------------------------
// Pre-Pass: SVG 래스터
// ---------------------------------------------------------------------------

/** roots 안의 래스터가 필요한 Svg를 cache에 채운다. 어댑터를 썼으면(또는 받은 것이 있으면) 그것을 돌려준다 */
async function rasterizeSvgsIn(roots: readonly PdfNode[], config: RenderPdfConfig, cache: Map<string, Uint8Array>, current: SvgAdapter | null): Promise<SvgAdapter | null> {
  const jobs: Array<{ key: string; svg: string; w: number; h: number; pr: number }> = [];
  const scope = rasterScope(config);
  // hidden="placeholder"는 자리만 남기고 그 아래를 그리지 않으므로, 그 아래 Svg는 래스터화하지 않는다
  const visit = (node: PdfNode) => {
    if ((node.props as { hidden?: unknown }).hidden === 'placeholder') return;
    if (isSvgNode(node) && svgNeedsRaster(node.props)) addJob(node);
    for (const c of node.children) if (typeof c !== 'string') visit(c);
  };
  const addJob = (node: PdfNode<SvgProps>) => {
    const { src, w, h } = node.props;
    const pr = node.props.pixelRatio ?? DEFAULT_SVG_PIXEL_RATIO;
    const key = svgCacheKey(src, w, h, pr);
    if (cache.has(key) || jobs.some((j) => j.key === key)) return;
    const hit = sharedRasterCache.get(`${scope}|${key}`);
    if (hit) cache.set(key, hit);
    else jobs.push({ key, svg: src, w, h, pr });
  };
  for (const root of roots) visit(root);
  if (jobs.length === 0) return current;
  const adapter = current ?? config.svgAdapter ?? new BrowserSvgAdapter();
  try {
    for (const job of jobs) {
      const png = await adapter.rasterize({ svg: job.svg, widthPx: job.w, heightPx: job.h, pixelRatio: job.pr });
      sharedRasterCache.set(`${scope}|${job.key}`, png);
      cache.set(job.key, png);
    }
  } catch (err) {
    // 래스터화 도중 실패해도 캔버스는 반환한다 (dispose 보장). 받은 어댑터는 호출자가 세션 끝에 한 번 반환한다
    if (!current) adapter.reset();
    throw err;
  }
  return adapter;
}

/**
 * 트리 밖에서 만들어지는 노드: Table이 레이아웃 중에 만든 셀·푸터 노드와, 쪽마다 빌더가 돌려주는 header·footer·watermark.
 * 처음 Pre-Pass는 받은 트리만 훑으므로 이 안의 Svg는 그리기 전에 따로 래스터화해야 한다.
 */
function detachedRoots(pages: readonly LaidPage[], state: DocumentState): PdfNode[] {
  return [...state.detachedNodes, ...stampRoots(pages)];
}

/** 쪽마다 빌더가 만든 header·footer·watermark 노드 */
function stampRoots(pages: readonly LaidPage[]): PdfNode[] {
  const roots: PdfNode[] = [];
  for (const page of pages) {
    if (!page.flow) continue;
    const props = page.flow.props as FlowProps;
    const built = [
      page.headerRect ? props.header?.(page.info) : null,
      page.footerRect ? props.footer?.(page.info) : null,
      typeof props.watermark === 'function' ? props.watermark(page.info) : props.watermark,
    ];
    for (const n of built) if (n) roots.push(n);
  }
  return roots;
}

// ---------------------------------------------------------------------------
// 렌더 컨텍스트
// ---------------------------------------------------------------------------

const STANDARD_METRICS: FontMetrics = { ascent: 0.718, descent: -0.207 };

interface Shared {
  config: RenderPdfConfig;
  theme: PdfTheme;
  defaultFontFamily: string;
  fallbackFamilies: readonly string[];
  rasterCache: Map<string, Uint8Array>;
  diagnostics: DiagnosticsCollector;
  layoutCache: WeakMap<PdfNode, LayoutResult>;
  docState: DocumentState;
  dryRun: boolean;
  /** 그라디언트 패턴 키 번호. 쪽 사양별 컨텍스트가 같은 doc에 그리므로 문서 하나에 하나만 둔다 (jsPDF는 같은 키의 두 번째 패턴을 버린다) */
  patternSeq: number;
}

interface CmapFont {
  metadata?: { ascender?: unknown; decender?: unknown; cmap?: { unicode?: { codeMap?: Record<string, unknown> } } };
}

function createContext(doc: jsPDF, coords: CoordSystem, shared: Shared): PdfRenderContext {
  const { config, theme, diagnostics } = shared;
  const metricsCache = new Map<string, FontMetrics>();
  const cmapCache = new Map<string, Record<string, unknown> | null>();
  const getFont = (font: ResolvedFont): CmapFont | undefined => {
    try {
      // jsPDF 타입은 인자 없는 getFont만 선언하지만 구현은 (fontName, fontStyle)을 받는다 (jspdf.es.js getFont)
      return (doc as unknown as { getFont(family: string, style: string): CmapFont }).getFont(font.family, font.style);
    } catch {
      return undefined;
    }
  };
  const ctx: PdfRenderContext = {
    doc,
    coords,
    imageCompression: config.imageCompression ?? 'FAST',
    theme,
    tokens: theme.colors,
    defaultFontFamily: shared.defaultFontFamily,
    fallbackFamilies: shared.fallbackFamilies,
    rasterCache: shared.rasterCache,
    layoutCache: shared.layoutCache,
    diagnostics,
    flags: normalizeFlags(config.flags),
    flagStyles: { ...FLAG_PRESETS, ...(config.flagStyles ?? {}) },
    dryRun: shared.dryRun,
    docState: shared.docState,
    tx: (px) => coords.tx(px),
    ty: (px) => coords.tx(px),
    applyFont(font) {
      // jsPDF는 saveGraphicsState/restoreGraphicsState(q/Q)에서 activeFontKey·activeFontSize도 함께 되돌린다
      // (jspdf.es.js:5515-5539). 자체 캐시만 믿으면 Q 뒤에 어긋나므로 jsPDF의 현재 상태와 비교한다.
      const size = coords.fontPt(font.sizePx);
      const cur = doc.getFont() as { fontName?: string; fontStyle?: string };
      if (cur.fontName !== font.family || cur.fontStyle !== font.style) doc.setFont(font.family, font.style);
      if (Math.abs(doc.getFontSize() - size) > 1e-9) doc.setFontSize(size);
    },
    measureText: (text) => coords.fromUnit(doc.getTextWidth(text)),
    fontMetrics(font) {
      const key = `${font.family}::${font.style}`;
      const hit = metricsCache.get(key);
      if (hit) return hit;
      ctx.applyFont(font);
      const meta = (doc.getFont() as CmapFont).metadata;
      const m: FontMetrics =
        meta && typeof meta.ascender === 'number' && typeof meta.decender === 'number'
          ? { ascent: meta.ascender / 1000, descent: meta.decender / 1000 }
          : STANDARD_METRICS;
      metricsCache.set(key, m);
      return m;
    },
    fontSupports(font, codePoint) {
      const key = `${font.family}::${font.style}`;
      let cmap = cmapCache.get(key);
      if (cmap === undefined) {
        cmap = getFont(font)?.metadata?.cmap?.unicode?.codeMap ?? null;
        cmapCache.set(key, cmap);
      }
      // 표준 14 폰트(cmap 없음)는 Latin-1 범위만 가진다
      if (cmap === null) return codePoint < 0x100;
      return cmap[codePoint] !== undefined;
    },
    drawLine: (x1, y1, x2, y2, border) => drawLine(ctx, x1, y1, x2, y2, border),
    nextPatternKey: () => `behavon-jspdfex-sh${++shared.patternSeq}`,
  };
  return ctx;
}

/** 같은 용지를 pt 단위로 본 좌표계. px 값(비율·글자 크기)은 그대로다. */
function inPoints(c: CoordSystem): CoordSystem {
  const k = c.scaleFactor;
  return makeCoords({ pageWidthUnit: c.pageWidthUnit * k, pageHeightUnit: c.pageHeightUnit * k, scaleFactor: 1, designWidth: c.designWidth });
}

function makeEnv(doc: jsPDF, shared: Shared): LayoutEnv {
  const designWidth = shared.config.designWidth ?? DEFAULT_DESIGN_WIDTH;
  const cache = new Map<string, PdfRenderContext>();
  return {
    defaultDesignWidth: designWidth,
    ctxFor(spec) {
      const key = specKey(spec);
      let ctx = cache.get(key);
      if (!ctx) {
        const dw = spec.designWidth ?? designWidth;
        // Dry-Run은 측정 전용 인스턴스(pt)로 글자 폭을 재므로 용지 단위가 무엇이든 좌표계를 pt로 옮긴다
        let coords = isDefaultSpec(spec) && !shared.dryRun ? coordsFromDoc(doc, dw) : probeCoords(shared.config, spec, dw);
        if (shared.dryRun && coords.scaleFactor !== 1) coords = inPoints(coords);
        ctx = createContext(doc, coords, shared);
        cache.set(key, ctx);
      }
      return ctx;
    },
  };
}

// ---------------------------------------------------------------------------
// 준비 · 레이아웃 · 진단
// ---------------------------------------------------------------------------

interface PreparedFonts {
  defaultFontFamily: string;
  fallbackFamilies: string[];
  fonts: LoadedFont[];
}

interface Prepared extends PreparedFonts {
  tree: PdfNode;
  theme: PdfTheme;
  /** 트리 안 표의 칸 노드 (폰트 준비 전에 만든다. 레이아웃은 이것을 다시 쓴다) */
  tableCells: WeakMap<PdfNode, unknown>;
  /** tableCells의 노드 (SVG 래스터 대상) */
  detachedNodes: PdfNode[];
  /** 폰트 준비가 함께 훑는 트리 밖 노드: 칸 노드, 묶음 머리글, 시험 호출한 머리말·꼬리말·워터마크 */
  scanRoots: PdfNode[];
}

/** roots 안의 표(칸 안의 표 포함)의 칸 노드를 만든다. cells를 주면 거기에 넣는다 */
function pregenerateTables(roots: readonly PdfNode[], theme: PdfTheme, cells: WeakMap<PdfNode, unknown> | null): { detached: PdfNode[]; scan: PdfNode[] } {
  const detached: PdfNode[] = [];
  const scan: PdfNode[] = [];
  const seen = new WeakSet<PdfNode>();
  const visit = (root: PdfNode) =>
    walkNodes(root, (n) => {
      if (n.type !== 'table' || seen.has(n)) return;
      seen.add(n);
      const made = makeTableCells(n, { theme });
      cells?.set(n, made);
      const produced = tableCellRoots(made);
      detached.push(...produced);
      scan.push(...produced, ...tableGroupNodes(n, { theme }));
      for (const x of produced) visit(x);
    });
  for (const r of roots) visit(r);
  return { detached, scan };
}

/** Flow 머리말·꼬리말·워터마크를 첫 쪽 정보로 한 번 불러 본다 (폰트 고르기용. 쪽마다 다른 글자는 레이아웃 뒤에 다시 본다) */
function probeStamps(tree: PdfNode): PdfNode[] {
  const out: PdfNode[] = [];
  const info: PageStampInfo = { page: 1, totalPages: 1, flowPage: 1 };
  for (const k of tree.children) {
    if (typeof k === 'string' || k.type !== 'flow') continue;
    const props = k.props as FlowProps;
    const built = [props.header?.(info), props.footer?.(info), typeof props.watermark === 'function' ? props.watermark(info) : props.watermark];
    for (const n of built) if (n) out.push(n);
  }
  return out;
}

async function prepare(input: PdfNode, config: RenderPdfConfig): Promise<Prepared> {
  if (input.type !== 'document') {
    throw new Error(`behavon-jspdfex: root node must be <Document>, got "${input.type}"`);
  }
  // pages는 출력 페이지(Flow 분할 뒤) 기준이므로 여기서는 적용하지 않는다
  const tree = applyFilters(input, { ...config, pages: undefined });
  const kids = tree.children.filter((c): c is PdfNode => typeof c !== 'string');
  for (const k of kids) {
    if (k.type !== 'page' && k.type !== 'flow') throw new Error(`behavon-jspdfex: <Document> children must be <Page> or <Flow>, got "${k.type}"`);
  }
  if (kids.length === 0) throw new Error('behavon-jspdfex: <Document> needs at least one <Page> or <Flow> (after filtering)');

  const theme = config.theme ?? cleanTheme;
  // 트리 밖에서 만들어지는 노드의 글자도 폰트 고르기에 넣는다 (BUG-025·026)
  const tableCells = new WeakMap<PdfNode, unknown>();
  const inTree = pregenerateTables([tree], theme, tableCells);
  const stamps = probeStamps(tree);
  const scanRoots = [...inTree.scan, ...stamps, ...pregenerateTables(stamps, theme, null).scan];
  const fonts = await prepareFonts(tree, theme, config, scanRoots);
  return { tree, theme, tableCells, detachedNodes: inTree.detached, scanRoots, ...fonts };
}

async function prepareFonts(tree: PdfNode, theme: PdfTheme, config: RenderPdfConfig, extraRoots: readonly PdfNode[]): Promise<PreparedFonts> {
  const webFonts = resolveWebFonts(config.webFonts, tree, extraRoots);
  // 기본 패밀리: 테마 > 프리셋(Pretendard) > 사용자 WebFontConfig의 첫 패밀리 > helvetica
  const families = webFonts.config ? Object.keys(webFonts.config.families) : [];
  const defaultFontFamily = theme.font.family ?? (webFonts.presetApplied ? PRESET_KO_FAMILY : families[0] ?? 'helvetica');
  const fallbackFamilies = [defaultFontFamily, ...families.filter((f) => f !== defaultFontFamily)];
  let fonts: LoadedFont[] = [];
  if (webFonts.config) {
    fonts = await fontManager.load(webFonts.config, scanFontUsage(tree, defaultFontFamily, [], extraRoots).values());
    // 쓰인 글꼴에 없는 글자는 폴백 순서(기본 → 나머지)대로, 그 글자가 나올 때까지만 더 로드한다.
    // 청크 패밀리는 본체와 함께 로드되므로(chunksOf) 순서에서 뺀다
    const chunks = new Set(Object.keys(webFonts.config.chunksOf ?? {}));
    const needs = scanGlyphNeeds(tree, extraRoots);
    if (needs.size > 0) fonts = await fontManager.loadFallbacks(webFonts.config, fonts, needs, fallbackFamilies.filter((f) => !chunks.has(f)));
  }
  return { defaultFontFamily, fallbackFamilies, fonts };
}

/**
 * 레이아웃이 끝난 뒤 실제 쪽 정보로 만든 머리말·꼬리말·워터마크를 훑어, 처음 고른 폰트에 없는 글꼴이 필요하면 다시 고른다.
 * 바뀌지 않았으면 null.
 */
async function lateFonts(prepared: Prepared, config: RenderPdfConfig, pages: readonly LaidPage[]): Promise<PreparedFonts | null> {
  const stamps = stampRoots(pages);
  if (stamps.length === 0) return null;
  const extra = [...prepared.scanRoots, ...stamps, ...pregenerateTables(stamps, prepared.theme, null).scan];
  const next = await prepareFonts(prepared.tree, prepared.theme, config, extra);
  const keys = (fs: readonly LoadedFont[]) => new Set(fs);
  const before = keys(prepared.fonts);
  const same =
    next.defaultFontFamily === prepared.defaultFontFamily &&
    next.fallbackFamilies.join('\u0000') === prepared.fallbackFamilies.join('\u0000') &&
    next.fonts.every((f) => before.has(f));
  return same ? null : next;
}

function finishDiagnostics(config: RenderPdfConfig, diagnostics: DiagnosticsCollector): LayoutDiagnostic[] {
  const items = diagnostics.items;
  if (items.length > 0) {
    const errors = items.filter((d) => d.severity === 'error');
    if (config.strictLayout && errors.length > 0) throw new LayoutOverflowError(errors);
    if (config.onOverflow) config.onOverflow(items);
    else if (typeof console !== 'undefined') {
      const warnings = items.length - errors.length;
      const head = [errors.length > 0 ? `${errors.length} layout overflow(s)` : '', warnings > 0 ? `${warnings} layout warning(s)` : ''].filter(Boolean).join(', ');
      console.warn(`behavon-jspdfex: ${head}\n` + items.map((d) => ` - [${d.severity}] ` + d.message).join('\n'));
    }
  }
  return items;
}

function selectPages(pages: LaidPage[], config: RenderPdfConfig): LaidPage[] {
  if (!config.pages) return pages;
  return pages.filter((p) => pageMatches(config.pages as NonNullable<FilterConfig['pages']>, p.number));
}

/** 출력할 페이지를 고른다. 0장이면 render·measurePdf 모두 같은 메시지로 throw한다. */
function selectOutputPages(laid: LaidPage[], config: RenderPdfConfig): LaidPage[] {
  if (laid.length === 0) throw new Error('behavon-jspdfex: the document produced no page');
  const selected = selectPages(laid, config);
  if (selected.length === 0) throw new Error('behavon-jspdfex: `pages` filter selected no page');
  return selected;
}

// ---------------------------------------------------------------------------
// Paint 패스
// ---------------------------------------------------------------------------

function paintStamp(builder: ((info: PageStampInfo) => PdfNode | null) | undefined, info: PageStampInfo, rect: { x: number; y: number; w: number; h: number } | null, ctx: PdfRenderContext): void {
  if (!builder || !rect) return;
  const node = builder(info);
  if (!node) return;
  // 빌더가 호출마다 새 노드를 만들므로 (노드, 코드) 중복 제거가 안 된다. 레이아웃 패스에서 이미 보고했으니 여기선 세지 않는다.
  ctx.diagnostics.muted = true;
  try {
    measureNode(node, ctx, { maxW: rect.w, maxH: rect.h, stretchW: true });
  } finally {
    ctx.diagnostics.muted = false;
  }
  paintNode(node, ctx, rect);
}

function paintWatermark(page: LaidPage): void {
  const flow = page.flow;
  if (!flow) return;
  const wm = (flow.props as FlowProps).watermark;
  if (!wm) return;
  const node = typeof wm === 'function' ? wm(page.info) : wm;
  if (!node) return;
  const ctx = page.ctx;
  const pageW = ctx.coords.designWidth;
  const pageH = ctx.coords.pageHeightPx;
  const size = measureNode(node, ctx, { maxW: pageW, maxH: pageH, stretchW: false });
  paintNode(node, ctx, { x: (pageW - size.w) / 2, y: (pageH - size.h) / 2, w: size.w, h: size.h });
}

function paintPage(page: LaidPage): void {
  const ctx = page.ctx;
  ctx.docState.currentPage = page.number;
  ctx.diagnostics.page = page.number;
  paintWatermark(page);
  for (const it of page.items) {
    if (it.slice) paintNodeSlice(it.node, ctx, it.rect, it.slice);
    else {
      // 비균등 단(cols="2fr 1fr"): 블록은 첫 단 폭으로 측정됐으므로 다른 폭의 단에 놓였으면 그 폭으로 재측정한다 (MultiCol과 같은 규칙, 문서 07)
      const cached = ctx.layoutCache.get(it.node);
      if (cached && Math.abs(cached.size.w - it.rect.w) > 0.01) measureNode(it.node, ctx, { maxW: it.rect.w, maxH: Number.POSITIVE_INFINITY, stretchW: true });
      paintNode(it.node, ctx, it.rect);
    }
  }
  for (const d of page.colDividers) ctx.drawLine(d.x, d.y1, d.x, d.y2, d.spec);
  if (page.footnotes && page.footnoteRect) {
    measureNode(page.footnotes, ctx, { maxW: page.footnoteRect.w, maxH: page.footnoteRect.h + 1, stretchW: true });
    paintNode(page.footnotes, ctx, page.footnoteRect);
  }
  if (page.flow) {
    const props = page.flow.props as FlowProps;
    paintStamp(props.header, page.info, page.headerRect, ctx);
    paintStamp(props.footer, page.info, page.footerRect, ctx);
  }
}

/** 북마크 트리 → PDF outline. 레이아웃에서 페이지를 받지 못한(필터로 빠진) 항목은 건너뛴다. */
function emitOutline(doc: jsPDF, state: DocumentState, pageNo: Map<number, number>): void {
  const outline = (doc as unknown as { outline?: { root: unknown; add(parent: unknown, title: string, options: { pageNumber: number }): unknown } }).outline;
  if (!outline) return;
  const stack: Array<{ depth: number; node: unknown }> = [];
  for (const bm of state.bookmarks) {
    const target = pageNo.get(bm.page);
    if (target === undefined) continue;
    while (stack.length > 0 && (stack[stack.length - 1] as { depth: number }).depth >= bm.depth) stack.pop();
    const parent = stack.length > 0 ? (stack[stack.length - 1] as { node: unknown }).node : outline.root;
    const item = outline.add(parent, bm.title, { pageNumber: target });
    stack.push({ depth: bm.depth, node: item });
  }
}

const PAGE_LINK = /^#page:(\d+)$/;

function emitLinks(doc: jsPDF, state: DocumentState, ctxOf: (page: number) => PdfRenderContext | undefined, pageNo: Map<number, number>): void {
  for (const l of state.pendingLinks) {
    const onPage = pageNo.get(l.page);
    const ctx = ctxOf(l.page);
    if (onPage === undefined || !ctx) continue;
    const { tx } = ctx.coords;
    const x = tx(l.rect.x);
    const y = tx(l.rect.y);
    const w = tx(l.rect.w);
    const h = tx(l.rect.h);
    doc.setPage(onPage);
    const m = PAGE_LINK.exec(l.target);
    if (m) {
      const target = pageNo.get(Number(m[1]));
      if (target !== undefined) doc.link(x, y, w, h, { pageNumber: target });
      continue;
    }
    if (l.target.startsWith('#')) {
      const logical = state.idPages.get(l.target.slice(1));
      const target = logical === undefined ? undefined : pageNo.get(logical);
      if (target !== undefined) doc.link(x, y, w, h, { pageNumber: target });
      continue;
    }
    doc.link(x, y, w, h, { url: l.target });
  }
}

// ---------------------------------------------------------------------------
// compile / measure
// ---------------------------------------------------------------------------

interface Compiled extends MeasurePdfResult {
  bytes: Uint8Array;
}

function makeShared(prepared: Prepared, config: RenderPdfConfig, rasterCache: Map<string, Uint8Array>, dryRun: boolean): Shared {
  const diagnostics = new DiagnosticsCollector();
  diagnostics.indexTree(prepared.tree);
  return {
    config,
    theme: prepared.theme,
    defaultFontFamily: prepared.defaultFontFamily,
    fallbackFamilies: prepared.fallbackFamilies,
    rasterCache,
    diagnostics,
    layoutCache: new WeakMap(),
    docState: createDocumentState(),
    dryRun,
    patternSeq: 0,
  };
}

/**
 * 레이아웃 패스. maxLines로 잘린 각주가 번호만 차지해 빈 번호가 생기면(docState.droppedFootnotes), 그 각주를 빼고 다시 배치한다.
 * 다시 배치하면 번호 글자 폭이 달라져 다른 각주가 잘릴 수 있으므로 3회까지 돈다. 표의 셀 노드는 이어 써서 같은 각주 노드를 가리킨다.
 */
function layoutSettled(prepared: Prepared, config: RenderPdfConfig, rasterCache: Map<string, Uint8Array>, dryRun: boolean, doc: jsPDF): { laid: LaidPage[]; shared: Shared } {
  const skipped = new Set<PdfNode>();
  let prev: Shared | null = null;
  for (let pass = 0; ; pass++) {
    const shared = makeShared(prepared, config, rasterCache, dryRun);
    const state = shared.docState;
    for (const n of skipped) state.skippedFootnotes.add(n);
    // 칸 노드는 prepare가 만든 것을 다시 쓴다 (cell·푸터 함수는 문서당 행마다 한 번)
    state.tableCells = prev ? prev.docState.tableCells : prepared.tableCells;
    state.detachedNodes = prev ? prev.docState.detachedNodes : [...prepared.detachedNodes];
    const laid = layoutDocument(prepared.tree, makeEnv(doc, shared));
    let shownMax = 0;
    for (const list of state.footnotes.values()) for (const e of list) shownMax = Math.max(shownMax, e.n);
    const gaps = [...state.droppedFootnotes].filter((n) => (state.footnoteNumbers.get(n) ?? Infinity) < shownMax);
    if (gaps.length === 0 || pass === 2) return { laid, shared };
    for (const n of state.droppedFootnotes) skipped.add(n);
    prev = shared;
  }
}

async function compile(input: PdfNode, config: RenderPdfConfig): Promise<Compiled> {
  warmFieldFontWorker(input);
  let prepared = await prepare(input, config);
  const { tree, fonts } = prepared;
  const cache = new Map<string, Uint8Array>();
  let adapter = await rasterizeSvgsIn([tree], config, cache, null);
  try {
    // 문서 생성(팩토리 오류, 팩토리+security 거부)도 어댑터 정리 경계 안에서 한다 (BUG-032)
    const doc = createDoc(config);
    await startFieldFontDeflate(doc, tree, fonts, prepared.fallbackFamilies, prepared.defaultFontFamily);
    fontManager.install(doc, fonts);
    applyDocumentProps(doc, tree.props as DocumentProps);
    if (config.xmpMetadata) doc.addMetadata(config.xmpMetadata);
    // Pass 1: 레이아웃 (전 페이지 측정 · 분할 · 번호 확정)
    let { laid, shared } = layoutSettled(prepared, config, cache, false, doc);
    // 쪽마다 다른 머리말·꼬리말이 처음 고르지 않은 글꼴을 쓰면 그 글꼴을 넣고 다시 배치한다
    const late = await lateFonts(prepared, config, laid);
    if (late) {
      prepared = { ...prepared, ...late };
      fontManager.install(doc, late.fonts);
      ({ laid, shared } = layoutSettled(prepared, config, cache, false, doc));
    }
    const diagnostics = finishDiagnostics(config, shared.diagnostics);
    const selected = selectOutputPages(laid, config);
    adapter = await rasterizeSvgsIn(detachedRoots(selected, shared.docState), config, cache, adapter);

    // Pass 2: Layered Paint. 출력 페이지 번호(1..n) ↔ 논리 페이지 번호 대응표
    const pageNo = new Map<number, number>();
    selected.forEach((p, i) => {
      const f = pageFormat(config, p.spec);
      if (i === 0) {
        if (!isDefaultSpec(p.spec)) {
          doc.addPage(f.format, f.orientation);
          doc.deletePage(1);
        }
      } else {
        doc.addPage(f.format, f.orientation);
      }
      pageNo.set(p.number, i + 1);
      paintPage(p);
    });
    const ctxByPage = new Map<number, PdfRenderContext>();
    for (const p of laid) ctxByPage.set(p.number, p.ctx);
    emitOutline(doc, shared.docState, pageNo);
    emitLinks(doc, shared.docState, (n) => ctxByPage.get(n), pageNo);

    await fieldFontsReady(doc);
    const bytes = new Uint8Array(doc.output('arraybuffer'));
    return { pageCount: selected.length, totalPages: laid.length, diagnostics, hasOverflow: diagnostics.some((d) => d.severity === 'error'), bytes };
  } finally {
    // 즉시 dispose: 어댑터 캔버스 0×0. jsPDF 인스턴스는 이 함수 스코프를 벗어나며 참조가 끊긴다.
    adapter?.reset();
    cache.clear();
  }
}

/**
 * Paint 없는 Dry-Run. 폰트 캐시 워밍 후에는 수 ms 안에 레이아웃 진단과 페이지 수만 돌려준다.
 * 용지 크기는 config로 만든 임시 인스턴스에서 읽고, 텍스트 폭은 측정 전용 인스턴스로 잰다.
 */
export async function measurePdf(input: PdfNode, config: RenderPdfConfig = {}): Promise<MeasurePdfResult> {
  let prepared = await prepare(input, config);
  let doc = fontManager.getMeasureDoc(prepared.fonts);
  let { laid, shared } = layoutSettled(prepared, config, new Map(), true, doc);
  const late = await lateFonts(prepared, config, laid);
  if (late) {
    prepared = { ...prepared, ...late };
    doc = fontManager.getMeasureDoc(prepared.fonts);
    ({ laid, shared } = layoutSettled(prepared, config, new Map(), true, doc));
  }
  const diagnostics = finishDiagnostics(config, shared.diagnostics);
  return { pageCount: selectOutputPages(laid, config).length, totalPages: laid.length, diagnostics, hasOverflow: diagnostics.some((d) => d.severity === 'error') };
}

export async function renderPdfToBytes(tree: PdfNode, config: RenderPdfConfig = {}): Promise<Uint8Array> {
  return (await compile(tree, config)).bytes;
}

export async function renderPdfToBlob(tree: PdfNode, config: RenderPdfConfig = {}): Promise<Blob> {
  const { bytes } = await compile(tree, config);
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

export async function renderPdf(tree: PdfNode, config: RenderPdfConfig = {}): Promise<RenderPdfResult> {
  const { bytes, pageCount, totalPages, diagnostics, hasOverflow } = await compile(tree, config);
  return { blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), pageCount, totalPages, diagnostics, hasOverflow };
}

/** 지연 후 Blob URL을 회수한다. jsPDF 내장 save()의 40초 보유 대신 1초. */
export const DOWNLOAD_REVOKE_DELAY_MS = 1000;

/** 브라우저 즉시 다운로드. 완료 후 Blob URL을 짧은 지연 뒤 회수한다. */
export async function downloadPdf(tree: PdfNode, filename: string, config: RenderPdfConfig = {}): Promise<MeasurePdfResult> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('behavon-jspdfex: downloadPdf needs a browser; use renderPdfToBytes elsewhere');
  }
  const { blob, pageCount, totalPages, diagnostics, hasOverflow } = await renderPdf(tree, config);
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_REVOKE_DELAY_MS);
  }
  return { pageCount, totalPages, diagnostics, hasOverflow };
}
