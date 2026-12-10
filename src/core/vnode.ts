/**
 * 순수 데이터 VNode(PdfNode) AST 타입과 정규화기.
 * jsPDF를 전혀 모르며 JSON 직렬화가 가능하다.
 */

export interface SourceLocation {
  fileName: string;
  lineNumber: number;
  columnNumber: number;
}

/** 텍스트 노드의 자식은 문자열 런(run) 또는 중첩 노드일 수 있다. */
export type PdfNodeChild = PdfNode | string;

export interface PdfNode<P extends object = object> {
  type: string;
  props: P;
  children: PdfNodeChild[];
  /** jsx-dev-runtime가 주입하는 소스 위치 (오버플로우 진단용) */
  source?: SourceLocation;
}

/** DSL·JSX 양쪽에서 자식으로 받을 수 있는 모든 값. false/null/undefined는 자동 스킵. */
export type PdfChild = PdfNode | string | number | boolean | null | undefined | PdfChild[];

export function isPdfNode(value: unknown): value is PdfNode {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === 'string' &&
    typeof (value as { props?: unknown }).props === 'object' &&
    (value as { props?: unknown }).props !== null &&
    Array.isArray((value as { children?: unknown }).children)
  );
}

/** 첫 인자가 속성 객체인지(자식이 아닌지) 판별한다. */
export function isPropsObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !isPdfNode(value)
  );
}

export interface NormalizeOptions {
  /**
   * true: 문자열·숫자 자식을 `{ type: 'text' }` 노드로 승격 (컨테이너용)
   * false: 문자열 그대로 유지 (텍스트 노드 내부 런)
   */
  promoteStrings: boolean;
}

/**
 * 자식 배열을 평탄화하고 null/false/undefined/true를 제거한다.
 * 숫자는 문자열로 바꾼다.
 */
export function normalizeChildren(input: PdfChild, options: NormalizeOptions): PdfNodeChild[] {
  const out: PdfNodeChild[] = [];
  const visit = (child: PdfChild): void => {
    if (child === null || child === undefined || typeof child === 'boolean') return;
    if (Array.isArray(child)) {
      for (const c of child) visit(c);
      return;
    }
    if (typeof child === 'number') {
      visit(String(child));
      return;
    }
    if (typeof child === 'string') {
      if (child.length === 0) return;
      out.push(options.promoteStrings ? { type: 'text', props: {}, children: [child] } : child);
      return;
    }
    if (child.type === 'fragment') {
      // <>…</> 는 투명 노드: 자식을 부모 수준으로 펼친다.
      for (const c of child.children) visit(c);
      return;
    }
    out.push(child);
  };
  visit(input);
  return out;
}

/**
 * 노드 생성 공통 경로. DSL `Col(props, ...children)`과 JSX `jsx(Col, { ...props, children })`이
 * 모두 이 함수로 모여 100% 동일한 VNode를 만든다.
 */
export function createNode<P extends object>(
  type: string,
  props: (P & { children?: PdfChild }) | undefined,
  restChildren: PdfChild[],
  options: NormalizeOptions,
  source?: SourceLocation,
): PdfNode<P> {
  const { children: propChildren, ...rest } = (props ?? {}) as P & { children?: PdfChild };
  const merged: PdfChild[] = [];
  if (propChildren !== undefined) merged.push(propChildren);
  merged.push(...restChildren);
  const node: PdfNode<P> = {
    type,
    props: rest as P,
    children: normalizeChildren(merged, options),
  };
  if (source) node.source = source;
  return node;
}

/**
 * 컨테이너형 컴포넌트 팩토리.
 * 반환 함수는 `(props?, ...children)` 또는 `(child, ...children)` 두 호출 모두 받는다.
 */
export function defineContainer<P extends object>(type: string) {
  return (propsOrChild?: (P & { children?: PdfChild }) | PdfChild, ...children: PdfChild[]): PdfNode<P> => {
    if (isPropsObject(propsOrChild)) {
      return createNode<P>(type, propsOrChild as P & { children?: PdfChild }, children, { promoteStrings: true });
    }
    return createNode<P>(type, undefined, [propsOrChild as PdfChild, ...children], { promoteStrings: true });
  };
}

/** 자식을 갖지 않는 리프 컴포넌트 팩토리 (Image, Svg, Custom 등). */
export function defineLeaf<P extends object>(type: string) {
  return (props: P): PdfNode<P> => createNode<P>(type, props as P & { children?: PdfChild }, [], { promoteStrings: false });
}

/** 트리를 깊이 우선으로 순회한다. 문자열 런은 건너뛴다. */
export function walkNodes(root: PdfNode, visit: (node: PdfNode, parent: PdfNode | null) => void): void {
  const stack: Array<[PdfNode, PdfNode | null]> = [[root, null]];
  while (stack.length > 0) {
    const [node, parent] = stack.pop() as [PdfNode, PdfNode | null];
    visit(node, parent);
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (child !== undefined && typeof child !== 'string') stack.push([child, node]);
    }
  }
}
