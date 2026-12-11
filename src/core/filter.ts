/**
 * Pre-Pass AST 필터. 순수 데이터 트리를 측정 전에 정돈한다.
 *  - pages: Document 직계 <Page>를 1-based 번호/범위로 선택
 *  - includeTags / excludeTags / excludeTypes / filterNode / hidden 속성
 *  - collapse: 노드 제거(아래 단락이 당겨짐) · placeholder: 노드를 남기고 `hidden: 'placeholder'`로 표시해
 *    측정은 그대로, Paint만 생략(빈칸 유지)
 * 원본 트리는 바꾸지 않고 바뀐 가지만 새 객체로 만든다.
 */

import type { PdfNode, PdfNodeChild } from './vnode.js';

export type PageRangeSpec = number | `${number}-${number}` | `${number}+`;
export type HideMode = 'collapse' | 'placeholder';

export interface FilterConfig {
  pages?: PageRangeSpec[];
  includeTags?: string[];
  excludeTags?: string[];
  excludeTypes?: string[];
  hideMode?: HideMode;
  filterNode?: (node: PdfNode) => boolean | HideMode;
}

export function hasActiveFilters(cfg: FilterConfig): boolean {
  return Boolean(cfg.pages || cfg.includeTags || cfg.excludeTags || cfg.excludeTypes || cfg.filterNode);
}

function tagsOf(node: PdfNode): string[] {
  const t = (node.props as { tag?: unknown }).tag;
  if (typeof t === 'string') return [t];
  if (Array.isArray(t)) return t.filter((x): x is string => typeof x === 'string');
  return [];
}

/** 1-based 페이지 번호가 spec에 포함되는지 */
export function pageMatches(spec: PageRangeSpec[], pageNo: number): boolean {
  for (const s of spec) {
    if (typeof s === 'number') {
      if (s === pageNo) return true;
      continue;
    }
    const plus = /^(\d+)\+$/.exec(s);
    if (plus) {
      if (pageNo >= Number(plus[1])) return true;
      continue;
    }
    const range = /^(\d+)-(\d+)$/.exec(s);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (pageNo >= Math.min(a, b) && pageNo <= Math.max(a, b)) return true;
      continue;
    }
    throw new Error(`behavon-jspdfex: invalid page spec "${s}" (use 7, '3-5' or '10+')`);
  }
  return false;
}

function decide(node: PdfNode, cfg: FilterConfig, defaultMode: HideMode): HideMode | null {
  const hidden = (node.props as { hidden?: unknown }).hidden;
  if (hidden === true || hidden === 'collapse') return 'collapse';
  if (hidden === 'placeholder') return 'placeholder';

  const tags = tagsOf(node);
  if (cfg.excludeTags && tags.some((t) => cfg.excludeTags!.includes(t))) return defaultMode;
  if (cfg.includeTags && tags.length > 0 && !tags.some((t) => cfg.includeTags!.includes(t))) return defaultMode;
  if (cfg.excludeTypes && cfg.excludeTypes.includes(node.type)) return defaultMode;
  if (cfg.filterNode) {
    const r = cfg.filterNode(node);
    if (r === false) return defaultMode;
    if (r === 'collapse' || r === 'placeholder') return r;
  }
  return null;
}

/**
 * 트리에 필터를 적용한 새 트리를 돌려준다.
 * 여기서 `pages`는 Document 직계 `<Page>`의 순서 번호만 센다(`<Flow>`는 세지 않고 남긴다).
 * renderPdf·measurePdf의 `pages`는 다르다: 레이아웃 뒤 실제 출력 쪽 번호로 고른다(세션은 이 함수에 `pages`를 넘기지 않는다).
 */
export function applyFilters(tree: PdfNode, cfg: FilterConfig): PdfNode {
  const defaultMode: HideMode = cfg.hideMode ?? 'collapse';
  const needs = hasActiveFilters(cfg);

  const visit = (node: PdfNode, isRoot: boolean): PdfNode | null => {
    if (!isRoot) {
      const mode = decide(node, cfg, defaultMode);
      if (mode === 'collapse') return null;
      if (mode === 'placeholder') {
        return { ...node, props: { ...node.props, hidden: 'placeholder' } };
      }
    }
    let changed = false;
    const out: PdfNodeChild[] = [];
    let pageNo = 0;
    for (const child of node.children) {
      if (typeof child === 'string') {
        out.push(child);
        continue;
      }
      if (isRoot && cfg.pages && child.type === 'page') {
        pageNo++;
        if (!pageMatches(cfg.pages, pageNo)) {
          changed = true;
          continue;
        }
      }
      const next = visit(child, false);
      if (next === null) {
        changed = true;
        continue;
      }
      if (next !== child) changed = true;
      out.push(next);
    }
    return changed ? { ...node, children: out } : node;
  };

  if (!needs) {
    // hidden 속성만 처리
    return visit(tree, true) ?? tree;
  }
  return visit(tree, true) ?? tree;
}
