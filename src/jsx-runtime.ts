/**
 * Zero-React JSX 런타임. `jsxImportSource: "behavon-jspdfex"`로 사용한다.
 * 컴포넌트는 `(props) => PdfNode` 함수이며 문자열 태그(intrinsic element)는 없다.
 */

import { createNode, type PdfChild, type PdfNode } from './core/vnode.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ComponentType<P = any> = (props: P) => PdfNode;

export type JsxProps = Record<string, unknown> & { children?: PdfChild };

/** 자식들을 그대로 묶는 투명 노드. 정규화 단계에서 부모에 펼쳐진다. */
export function Fragment(props: { children?: PdfChild }): PdfNode {
  return createNode('fragment', props, [], { promoteStrings: false });
}

export function jsx(type: ComponentType | string, props: JsxProps, _key?: unknown): PdfNode {
  if (typeof type !== 'function') {
    throw new Error(`behavon-jspdfex: intrinsic element <${String(type)}> is not supported; use components like <Col>`);
  }
  return type(props);
}

export const jsxs = jsx;

// TypeScript JSX 타입 바인딩
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace JSX {
  export type Element = PdfNode;
  export type ElementType = ComponentType;
  export interface ElementChildrenAttribute {
    children: unknown;
  }
  export interface IntrinsicAttributes {
    key?: string | number;
  }
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface IntrinsicElements {}
}
