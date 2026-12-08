/**
 * Grid 컨테이너 (Phase 2): 트랙 명세(px · fr · auto)를 resolveTracks로 1회 산출·캐싱하고
 * 자식을 행 우선으로 채운다. colDivider/rowDivider는 gap 중앙에 자동 작도.
 * MultiCol(부분 다단, balance)은 Phase 3.
 */

import { childNodes, measureNode, paintNode, registerNode, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import { alignCrossAxis, resolveTracks, trackOffset, type Align, type Rect, type Size } from '../core/layout-math.js';
import { parseTracks, type GridTrackSpec, type Spacing } from '../core/shorthand.js';
import { defineContainer, type PdfNode } from '../core/vnode.js';
import { finishSize, frameOf, innerRect, paintBoxChrome, type BoxProps, hasFixed } from './box.js';

export interface GridProps extends Omit<BoxProps, 'justify' | 'wrap' | 'reverse' | 'divider' | 'flex'> {
  /** 예: 4 → 1fr×4, "repeat(7, 1fr) 80", "2fr 1fr", "auto 1fr auto", [120, '1fr', 'auto'] */
  cols: GridTrackSpec;
  /** 열 간격 (기본 gap) */
  colGap?: number;
  /** 행 간격 (기본 gap) */
  rowGap?: number;
  /** 열 사이 세로 구분선 (예: '1 dashed #D8D8D8') */
  colDivider?: string;
  /** 행 사이 가로 구분선 (예: '1 solid #EAEAEA') */
  rowDivider?: string;
  /** 자식의 flex는 Grid에서 무시된다 */
  flex?: number;
}

interface GridLayoutData {
  pad: Spacing;
  widths: number[];
  rowHeights: number[];
  rows: PdfNode[][];
  cellSizes: Size[][];
  colGap: number;
  rowGap: number;
}

function chunk<T>(items: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

const gridImpl: NodeImpl<GridProps> = {
  measure(node, ctx, c): Size {
    const props = node.props;
    const frame = frameOf(props, c);
    const tracks = parseTracks(props.cols);
    const n = tracks.length;
    const gap = props.gap ?? 0;
    const colGap = props.colGap ?? gap;
    const rowGap = props.rowGap ?? gap;
    const children = childNodes(node);
    const rows = chunk(children, n);
    const align: Align = props.align ?? 'stretch';

    // 'auto' 트랙의 고유 폭: 해당 열 자식들의 자연 폭 최대값 (Pass 1, 1회)
    const intrinsic: number[] = new Array<number>(n).fill(0);
    tracks.forEach((t, col) => {
      if (t.kind !== 'auto') return;
      for (const row of rows) {
        const cell = row[col];
        if (!cell) continue;
        const s = measureNode(cell, ctx, { maxW: frame.innerW, maxH: frame.innerH, stretchW: false });
        intrinsic[col] = Math.max(intrinsic[col] as number, s.w);
      }
    });
    const widths = resolveTracks(tracks, frame.innerW, colGap, intrinsic);

    const cellSizes: Size[][] = rows.map((row) =>
      row.map((cell, col) => measureNode(cell, ctx, { maxW: widths[col] as number, maxH: frame.innerH, stretchW: align === 'stretch' })),
    );
    const rowHeights = cellSizes.map((sizes) => sizes.reduce((m, s) => Math.max(m, s.h), 0));
    const content: Size = {
      w: widths.reduce((s, w) => s + w, 0) + colGap * (n - 1),
      h: rowHeights.reduce((s, h) => s + h, 0) + rowGap * Math.max(0, rows.length - 1),
    };
    const size = finishSize(node, props, ctx, c, content, frame.pad);
    const data: GridLayoutData = { pad: frame.pad, widths, rowHeights, rows, cellSizes, colGap, rowGap };
    ctx.layoutCache.set(node, { size, data });
    return size;
  },

  paint(node, ctx: PdfRenderContext, rect: Rect): void {
    const cached = ctx.layoutCache.get(node);
    if (!cached) throw new Error('behavon-jspdfex: paint before measure (grid)');
    const data = cached.data as GridLayoutData;
    const props = node.props;
    const align: Align = props.align ?? 'stretch';
    paintBoxChrome(props, ctx, rect, () => {
      const inner = innerRect(rect, data.pad);
      const contentH = data.rowHeights.reduce((s, h) => s + h, 0) + data.rowGap * Math.max(0, data.rows.length - 1);
      const contentW = data.widths.reduce((s, w) => s + w, 0) + data.colGap * (data.widths.length - 1);
      let y = inner.y;
      data.rows.forEach((row, ri) => {
        const rowH = data.rowHeights[ri] as number;
        row.forEach((cell, col) => {
          const size = (data.cellSizes[ri] as Size[])[col] as Size;
          const x = inner.x + trackOffset(data.widths, data.colGap, col);
          const h = align === 'stretch' && !hasFixed(cell, 'h') ? rowH : size.h;
          paintNode(cell, ctx, { x, y: y + alignCrossAxis(rowH, h, align), w: data.widths[col] as number, h });
        });
        if (props.rowDivider && ri < data.rows.length - 1) {
          const ly = y + rowH + data.rowGap / 2;
          ctx.drawLine(inner.x, ly, inner.x + contentW, ly, props.rowDivider);
        }
        y += rowH + data.rowGap;
      });
      if (props.colDivider) {
        for (let col = 1; col < data.widths.length; col++) {
          const lx = inner.x + trackOffset(data.widths, data.colGap, col) - data.colGap / 2;
          ctx.drawLine(lx, inner.y, lx, inner.y + contentH, props.colDivider);
        }
      }
    });
  },
};

registerNode<GridProps>('grid', gridImpl);

/** 트랙 그리드. `<Grid cols="repeat(7, 1fr) 80" colDivider="1 dashed #D8D8D8">…</Grid>` */
export const Grid = defineContainer<GridProps>('grid');
