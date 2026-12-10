/**
 * 레이아웃 오버플로우 진단 수집기.
 * 노드 경로('Document > Page[2] > Col#sla-card'), 페이지 번호, 초과 px, jsx-dev-runtime source를 기록한다.
 */

import type { PdfNode, SourceLocation } from './vnode.js';

export type LayoutDiagnosticCode =
  /** 고정 <Page> 콘텐츠 하단이 페이지 바닥을 초과 */
  | 'PAGE_VERTICAL_OVERFLOW'
  /** 명시적 h 또는 maxH가 있는 컨테이너의 콘텐츠가 그 높이를 초과 */
  | 'BOX_VERTICAL_OVERFLOW'
  /** <Flow> 내 분할 불가 단일 노드가 1페이지를 초과 (Phase 3) */
  | 'UNBREAKABLE_OVERFLOW'
  /** wrap 없는 컨테이너의 자식 폭 합계가 가용 폭을 초과 */
  | 'HORIZONTAL_OVERFLOW';

export interface LayoutDiagnostic {
  code: LayoutDiagnosticCode;
  /** 1-based */
  page: number;
  /** 초과 px (양수) */
  overflowPx: number;
  measuredSize: number;
  limitSize: number;
  nodePath: string;
  source?: SourceLocation;
  message: string;
}

function labelOf(node: PdfNode, indexInParent: number | null): string {
  const props = node.props as { id?: unknown; label?: unknown };
  const base = node.type.charAt(0).toUpperCase() + node.type.slice(1);
  if (node.type === 'page' && indexInParent !== null) return `${base}[${indexInParent + 1}]`;
  if (typeof props.id === 'string') return `${base}#${props.id}`;
  if (typeof props.label === 'string') return `${base}(${props.label})`;
  return base;
}

export class DiagnosticsCollector {
  readonly items: LayoutDiagnostic[] = [];
  /** 현재 측정 중인 페이지 (1-based). 세션이 갱신한다. */
  page = 0;
  /** true면 report를 무시한다 (Paint 중 머리글·바닥글 재측정처럼 레이아웃 패스에서 이미 보고된 것을 다시 세지 않게). */
  muted = false;
  private readonly paths = new WeakMap<PdfNode, string>();
  private readonly overflowed = new WeakSet<PdfNode>();
  private readonly reported = new WeakMap<PdfNode, Set<LayoutDiagnosticCode>>();

  /** 트리 전체의 노드 경로를 미리 계산한다 (O(N)). */
  indexTree(root: PdfNode): void {
    const visit = (node: PdfNode, path: string, index: number | null) => {
      const here = path ? `${path} > ${labelOf(node, index)}` : labelOf(node, index);
      this.paths.set(node, here);
      let pageIdx = 0;
      for (const child of node.children) {
        if (typeof child === 'string') continue;
        visit(child, here, child.type === 'page' ? pageIdx++ : null);
      }
    };
    visit(root, '', null);
  }

  pathOf(node: PdfNode): string {
    return this.paths.get(node) ?? node.type;
  }

  report(code: LayoutDiagnosticCode, node: PdfNode, measuredSize: number, limitSize: number): LayoutDiagnostic | null {
    if (this.muted) return null;
    // 같은 노드가 다른 폭으로 재측정돼도 (노드, 코드) 1건만 남긴다
    const seen = this.reported.get(node) ?? new Set<LayoutDiagnosticCode>();
    if (seen.has(code)) return null;
    seen.add(code);
    this.reported.set(node, seen);
    const overflowPx = Math.round((measuredSize - limitSize) * 100) / 100;
    const nodePath = this.pathOf(node);
    const where = node.source ? ` (${node.source.fileName}:${node.source.lineNumber}:${node.source.columnNumber})` : '';
    const axis = code === 'HORIZONTAL_OVERFLOW' ? 'width' : 'height';
    const diag: LayoutDiagnostic = {
      code,
      page: this.page,
      overflowPx,
      measuredSize: Math.round(measuredSize * 100) / 100,
      limitSize: Math.round(limitSize * 100) / 100,
      nodePath,
      message: `${code}: ${nodePath} ${axis} ${Math.round(measuredSize)}px exceeds ${Math.round(limitSize)}px by +${overflowPx}px on page ${this.page}${where}`,
    };
    if (node.source) diag.source = node.source;
    this.items.push(diag);
    this.overflowed.add(node);
    return diag;
  }

  hasOverflow(node: PdfNode): boolean {
    return this.overflowed.has(node);
  }
}

export class LayoutOverflowError extends Error {
  constructor(readonly diagnostics: LayoutDiagnostic[]) {
    super(`behavon-jspdfex: layout overflow (${diagnostics.length})\n${diagnostics.map((d) => ' - ' + d.message).join('\n')}`);
    this.name = 'LayoutOverflowError';
  }
}
