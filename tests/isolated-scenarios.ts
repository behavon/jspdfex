/**
 * 끝나지 않을 수 있는(무한루프 회귀) 렌더 시나리오. tests/isolated.ts가 Node에서는 자식 프로세스로,
 * 브라우저에서는 Web Worker로 돌려 제한 시간 안에 끝나는지 본다.
 */
import { Document, Page, MultiCol, Col, PageBreak, renderPdf } from '../src/index.js';
import { loopDoc } from './invariant-docs';

export type Scenario =
  | { kind: 'multicol-pagebreak'; mode: 'balance' | 'sequential' }
  | { kind: 'loop-docs'; count: number };

export async function runScenario(s: Scenario): Promise<unknown> {
  if (s.kind === 'multicol-pagebreak') {
    const tree = Document({}, Page({ p: 0 }, MultiCol({ cols: 2, fill: s.mode }, Col({ h: 30 }), PageBreak({}), Col({ h: 30 }))));
    const r = await renderPdf(tree, { onOverflow: () => {} });
    return { pages: r.pageCount, diags: r.diagnostics.map((d) => d.code) };
  }
  let done = 0;
  for (let seed = 1; seed <= s.count; seed++) {
    await renderPdf(loopDoc(seed), { onOverflow: () => {} });
    done++;
  }
  return { done };
}
