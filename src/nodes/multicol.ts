/**
 * <MultiCol> (Phase 3): 부분 다단. 트랙 폭을 1회 확정·캐싱하고 flow-engine으로 단을 채운다.
 *  - fill='balance'(h 미지정 기본): 이진 탐색으로 단 높이 균등화
 *  - fill='sequential'(h 지정 기본): 1단을 h까지 채우고 다음 단으로. 마지막 단 초과 시 BOX_VERTICAL_OVERFLOW
 *  - span='all' 자식은 띠를 끊고 전체 폭에 배치
 * 가정: 'auto' 트랙은 1fr로 취급한다 (문서에 다단 auto 폭 규칙이 없음).
 */

import { breakPartsOf, childNodes, measureNode, paintNode, paintNodeSlice, registerNode, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import { balanceBand, fillBand, fillColumn, makeBlock, type FlowBlock, type PlacedBlock, type Cursor } from '../core/flow-engine.js';
import { resolveTracks, trackOffset, type Rect, type Size } from '../core/layout-math.js';
import { parseTracks, type GridTrackSpec, type Spacing } from '../core/shorthand.js';
import { defineContainer, type PdfNode } from '../core/vnode.js';
import { finishSize, frameOf, innerRect, paintBoxChrome, type BoxProps } from './box.js';

export interface MultiColProps extends Omit<BoxProps, 'justify' | 'align' | 'wrap' | 'reverse' | 'divider'> {
  cols: GridTrackSpec;
  /** 단 사이 가로 간격 (기본 24) */
  colGap?: number;
  /** 같은 단 안 아이템 세로 간격 */
  gap?: number;
  colDivider?: string;
  fill?: 'balance' | 'sequential';
}

interface Band {
  /** 띠 상단 y (inner 기준) */
  y: number;
  height: number;
  /** span='all' 단독 블록이면 columns 길이 1, 폭 전체 */
  full: boolean;
  columns: PlacedBlock[][];
}

interface MultiColLayoutData {
  pad: Spacing;
  widths: number[];
  colGap: number;
  bands: Band[];
}

const DEFAULT_COL_GAP = 24;

const multiColImpl: NodeImpl<MultiColProps> = {
  measure(node, ctx, c): Size {
    const props = node.props;
    const frame = frameOf(props as BoxProps, c);
    const tracks = parseTracks(props.cols).map((t) => (t.kind === 'auto' ? { kind: 'fr' as const, value: 1 } : t));
    const colGap = props.colGap ?? DEFAULT_COL_GAP;
    const gap = props.gap ?? 0;
    const widths = resolveTracks(tracks, frame.innerW, colGap);
    const children = childNodes(node);
    const fill = props.fill ?? (frame.hFixed ? 'sequential' : 'balance');
    const uniform = widths.every((w) => Math.abs(w - (widths[0] as number)) < 0.01);

    // 블록 측정: span=all은 전체 폭, 나머지는 단 폭. 비균등이면 가장 좁은 단 폭으로 계획한다:
    // 더 넓은 단에서 paint 직전에 재측정하면 높이는 같거나 작아지므로 띠를 넘지 않는다 (첫 단 폭이면 좁은 단에서 넘쳐 겹친다).
    const planW = Math.min(...widths);
    const blocks: FlowBlock[] = children.map((ch) => {
      const spanAll = (ch.props as { span?: unknown }).span === 'all';
      const w = spanAll ? frame.innerW : planW;
      const s = measureNode(ch, ctx, { maxW: w, maxH: frame.innerH, stretchW: true });
      return makeBlock(ch, s.h, breakPartsOf(ch, ctx), 0, ctx);
    });
    void uniform;

    const avail = frame.hFixed ? frame.innerH : Number.POSITIVE_INFINITY;
    const bands: Band[] = [];
    let cursor: Cursor = { idx: 0, from: 0 };
    let y = 0;
    const colCount = widths.length;
    while (cursor.idx < blocks.length) {
      const b = blocks[cursor.idx] as FlowBlock;
      if (b.pageBreak) {
        // 상자 안에는 페이지가 없다. fillColumn이 PageBreak 앞에서 멈추므로(진전 0) 건너뛰지 않으면 balance 분기가 무한 루프에 빠진다.
        cursor = { idx: cursor.idx + 1, from: 0 };
        continue;
      }
      const gapBefore = bands.length > 0 ? gap : 0;
      if (b.spanAll) {
        const r = fillColumn(blocks, cursor, Number.POSITIVE_INFINITY, { gap, stopAtSpanAll: false, single: true });
        bands.push({ y: y + gapBefore, height: r.used, full: true, columns: [r.placed] });
        y += gapBefore + r.used;
        cursor = r.cursor;
        continue;
      }
      const remaining = frame.hFixed ? Math.max(0, avail - y - gapBefore) : Number.POSITIVE_INFINITY;
      let band;
      if (fill === 'balance') {
        // 균형: 이 띠에 들어갈 블록(다음 span=all 전까지)의 총 높이를 상한으로 이진 탐색
        let total = 0;
        for (let i = cursor.idx; i < blocks.length && !(blocks[i] as FlowBlock).spanAll; i++) total += (blocks[i] as FlowBlock).h + gap;
        band = balanceBand(blocks, cursor, colCount, Math.max(total, 1), { gap, stopAtSpanAll: true });
      } else {
        band = fillBand(blocks, cursor, colCount, remaining, {
          gap,
          stopAtSpanAll: true,
          onForced: (blk, measured, limit) => ctx.diagnostics.report('BOX_VERTICAL_OVERFLOW', blk.node, measured, limit),
        });
        if (!band.exhausted && band.cursor.idx === cursor.idx && band.cursor.from === cursor.from) {
          // 진전 없음 (고정 높이를 다 썼다): 남은 블록은 초과 진단 후 중단
          const rest = blocks.slice(cursor.idx).reduce((s, blk) => s + blk.h, 0);
          ctx.diagnostics.report('BOX_VERTICAL_OVERFLOW', node, y + rest, avail);
          break;
        }
      }
      bands.push({ y: y + gapBefore, height: band.height, full: false, columns: band.columns });
      y += gapBefore + band.height;
      cursor = band.cursor;
      if (fill === 'sequential' && frame.hFixed && cursor.idx < blocks.length && !(blocks[cursor.idx] as FlowBlock).spanAll) {
        const rest = blocks.slice(cursor.idx).reduce((s, blk) => s + blk.h, 0);
        ctx.diagnostics.report('BOX_VERTICAL_OVERFLOW', node, y + rest, avail);
        break;
      }
    }
    const content: Size = { w: frame.innerW, h: y };
    const size = finishSize(node, props as BoxProps, ctx, c, content, frame.pad);
    const data: MultiColLayoutData = { pad: frame.pad, widths, colGap, bands };
    ctx.layoutCache.set(node, { size, data });
    return size;
  },

  paint(node, ctx: PdfRenderContext, rect: Rect): void {
    const cached = ctx.layoutCache.get(node);
    if (!cached) throw new Error('behavon-jspdfex: paint before measure (multicol)');
    const d = cached.data as MultiColLayoutData;
    const props = node.props;
    paintBoxChrome(props as BoxProps, ctx, rect, () => {
      const inner = innerRect(rect, d.pad);
      for (const band of d.bands) {
        band.columns.forEach((col, ci) => {
          const x = band.full ? inner.x : inner.x + trackOffset(d.widths, d.colGap, ci);
          const w = band.full ? inner.w : (d.widths[ci] as number);
          const planW = Math.min(...d.widths);
          for (const p of col) {
            if (!band.full && !p.slice && Math.abs(w - planW) > 0.01) {
              // 비균등 단: 통째로 놓인 블록은 이 단 폭으로 재측정 (layoutCache 갱신). 나뉜 조각은 계획 폭의 줄 나눔을 그대로 써야
              // from/to 인덱스가 맞으므로 재측정하지 않는다 (좁은 폭 줄이 넓은 단 안에 그려질 뿐 넘치지 않는다).
              measureNode(p.block.node, ctx, { maxW: w, maxH: Number.POSITIVE_INFINITY, stretchW: true });
            }
            const r: Rect = { x, y: inner.y + band.y + p.y, w, h: p.h };
            if (p.slice) paintNodeSlice(p.block.node, ctx, r, p.slice);
            else paintNode(p.block.node, ctx, r);
          }
        });
        if (props.colDivider && !band.full) {
          for (let ci = 1; ci < d.widths.length; ci++) {
            const lx = inner.x + trackOffset(d.widths, d.colGap, ci) - d.colGap / 2;
            ctx.drawLine(lx, inner.y + band.y, lx, inner.y + band.y + band.height, props.colDivider);
          }
        }
      }
    });
  },
};

registerNode<MultiColProps>('multicol', multiColImpl);

/** 부분 다단. `<MultiCol cols="2fr 1fr" colGap={24} gap={12} fill="balance" colDivider="1 dashed #D8D8D8">…</MultiCol>` */
export const MultiCol = defineContainer<MultiColProps>('multicol');
