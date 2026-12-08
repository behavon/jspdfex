/**
 * 개발 모드 JSX 런타임. 번들러(TS `react-jsxdev`, esbuild/Vite dev)가 넘기는 소스 위치를
 * 노드에 `source`로 주입해 오버플로우 진단(Phase 2)에서 파일명·줄 번호를 보고할 수 있게 한다.
 */

import type { PdfNode, SourceLocation } from './core/vnode.js';
import { jsx, type ComponentType, type JsxProps } from './jsx-runtime.js';

export { Fragment } from './jsx-runtime.js';
export type { JSX } from './jsx-runtime.js';

export function jsxDEV(
  type: ComponentType | string,
  props: JsxProps,
  key?: unknown,
  _isStaticChildren?: boolean,
  source?: SourceLocation,
  _self?: unknown,
): PdfNode {
  const node = jsx(type, props, key);
  if (source && node.source === undefined) {
    node.source = { fileName: source.fileName, lineNumber: source.lineNumber, columnNumber: source.columnNumber };
  }
  return node;
}
