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
  | 'HORIZONTAL_OVERFLOW'
  /** <Flow> 페이지가 제목(breakPolicy="avoidBreakAfter")으로 끝나고 그 뒤 내용은 다음 페이지에서 시작 */
  | 'HEADING_SEPARATED'
  /** `<Table rotate>`가 단일 단 <Flow>의 직속 자식이 아니어서(다단 배치 등) 돌리지 않고 그림 */
  | 'TABLE_ROTATE_IN_COLUMNS';

/** error: 내용이 상자·페이지 밖으로 그려지는 넘침. warning: 내용은 온전하고 배치만 알리는 것 (strictLayout·hasOverflow에 세지 않는다) */
export type LayoutDiagnosticSeverity = 'error' | 'warning';

export function severityOf(code: LayoutDiagnosticCode): LayoutDiagnosticSeverity {
  return code === 'HEADING_SEPARATED' || code === 'TABLE_ROTATE_IN_COLUMNS' ? 'warning' : 'error';
}

export interface LayoutDiagnostic {
  code: LayoutDiagnosticCode;
  severity: LayoutDiagnosticSeverity;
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
  /** 진단 → 그 진단을 낸 노드와 반올림 전 크기 (쪽을 고쳐 메시지를 다시 쓸 때 쓴다) */
  private readonly origin = new WeakMap<LayoutDiagnostic, { node: PdfNode; measured: number; limit: number }>();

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
    const diag: LayoutDiagnostic = {
      code,
      severity: severityOf(code),
      page: this.page,
      overflowPx,
      measuredSize: Math.round(measuredSize * 100) / 100,
      limitSize: Math.round(limitSize * 100) / 100,
      nodePath,
      message: '',
    };
    if (node.source) diag.source = node.source;
    this.origin.set(diag, { node, measured: measuredSize, limit: limitSize });
    diag.message = this.messageOf(diag);
    this.items.push(diag);
    // 넘침 표시(flags 'overflow')는 넘친 노드에만 그린다
    if (severityOf(code) === 'error') this.overflowed.add(node);
    return diag;
  }

  private messageOf(d: LayoutDiagnostic): string {
    const o = this.origin.get(d) as { node: PdfNode; measured: number; limit: number };
    const { code, nodePath, page } = d;
    const src = o.node.source;
    const where = src ? ` (${src.fileName}:${src.lineNumber}:${src.columnNumber})` : '';
    const axis = code === 'HORIZONTAL_OVERFLOW' ? 'width' : 'height';
    // HEADING_SEPARATED: measuredSize = 제목 뒤 내용의 첫 조각이 필요한 높이(간격 포함), limitSize = 제목 아래 남은 높이
    return code === 'HEADING_SEPARATED'
      ? `${code}: ${nodePath} ends page ${page}; the content after it needs ${Math.round(o.measured)}px but ${Math.round(o.limit)}px is left, so it starts on page ${page + 1}${where}`
      : code === 'TABLE_ROTATE_IN_COLUMNS'
        ? `${code}: ${nodePath} has rotate but is not a direct child of a single-column <Flow>, so it is drawn without rotation on page ${page}${where}`
        : `${code}: ${nodePath} ${axis} ${Math.round(o.measured)}px exceeds ${Math.round(o.limit)}px by +${d.overflowPx}px on page ${page}${where}`;
  }

  /** 진단을 낸 노드 (이 수집기가 만든 진단만) */
  nodeOf(diag: LayoutDiagnostic): PdfNode | undefined {
    return this.origin.get(diag)?.node;
  }

  /** 이미 기록한 진단의 쪽을 고친다. <Flow>는 블록을 먼저 재고 나중에 쪽에 놓으므로, 잴 때는 놓일 쪽을 모른다 */
  movePage(diag: LayoutDiagnostic, page: number): void {
    if (diag.page === page || !this.origin.has(diag)) return;
    diag.page = page;
    diag.message = this.messageOf(diag);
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
