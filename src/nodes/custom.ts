/**
 * Custom 노드: 원본 jsPDF 인스턴스를 직접 다루는 Escape Hatch.
 * 그래픽 상태는 엔진이 save/restore로 격리한다. 좌표는 Virtual px rect로 전달되고
 * `ctx.tx()` / `ctx.ty()`로 jsPDF 단위로 바꿔 쓴다.
 */

import type { jsPDF } from 'jspdf';
import { registerNode, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import type { Rect, Size } from '../core/layout-math.js';
import { withGraphicsState } from '../core/paint.js';
import { defineLeaf } from '../core/vnode.js';
import type { NodeMetaProps } from './box.js';

export interface CustomProps extends NodeMetaProps {
  /** 부모 Row 잔여 폭 비율 */
  flex?: number;
  /** 폭 (Virtual px). 생략 시 가용 폭 */
  w?: number;
  /** 높이 (Virtual px). 필수 */
  h: number;
  paint(doc: jsPDF, rect: Rect, ctx: PdfRenderContext): void;
}

const customImpl: NodeImpl<CustomProps> = {
  measure(node, ctx, c): Size {
    const size: Size = { w: node.props.w ?? c.maxW, h: node.props.h };
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect: Rect): void {
    withGraphicsState(ctx, () => node.props.paint(ctx.doc, rect, ctx));
  },
};

registerNode<CustomProps>('custom', customImpl);

export const Custom = defineLeaf<CustomProps>('custom');
