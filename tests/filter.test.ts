import { describe, expect, it } from 'vitest';
import { Col, Row, Text, Image, Document, Page, applyFilters, pageMatches, renderPdf, renderPdfToBytes } from 'behavon-jspdfex';
import { latin1, makeProbe } from './helpers';

const PNG_1x1 = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));

describe('pageMatches', () => {
  it('숫자 · a-b · n+ 표기', () => {
    expect(pageMatches([1, '3-4', '7+'], 1)).toBe(true);
    expect(pageMatches([1, '3-4', '7+'], 2)).toBe(false);
    expect(pageMatches([1, '3-4', '7+'], 4)).toBe(true);
    expect(pageMatches([1, '3-4', '7+'], 9)).toBe(true);
    expect(pageMatches([1, '3-4', '7+'], 6)).toBe(false);
  });
});

describe('applyFilters', () => {
  const tree = Document(
    {},
    Page({}, Text('p1')),
    Page({}, Col({ tag: 'confidential' }, Text('secret')), Col({ tag: ['public', 'summary'] }, Text('open')), Image({ src: PNG_1x1, w: 10, h: 10 })),
    Page({}, Text('p3')),
  );

  it('pages는 원본 1-based 순번으로 Page를 고른다', () => {
    const out = applyFilters(tree, { pages: ['2-3'] });
    expect(out.children.length).toBe(2);
    expect(out.children[0]).toBe(tree.children[1]);
  });

  it('excludeTags는 해당 노드를 제거하고, includeTags는 태그 있는 노드 중 포함된 것만 남긴다', () => {
    const ex = applyFilters(tree, { excludeTags: ['confidential'] });
    const page2 = ex.children[1] as ReturnType<typeof Page>;
    expect(page2.children.length).toBe(2);
    const inc = applyFilters(tree, { includeTags: ['public'] });
    const page2b = inc.children[1] as ReturnType<typeof Page>;
    // 태그가 없는 Image는 유지, confidential은 제외
    expect(page2b.children.map((c) => (typeof c === 'string' ? c : c.type))).toEqual(['col', 'image']);
  });

  it("excludeTypes · hideMode='placeholder'는 노드를 남기고 hidden='placeholder'로 표시한다", () => {
    const out = applyFilters(tree, { excludeTypes: ['image'], hideMode: 'placeholder' });
    const page2 = out.children[1] as ReturnType<typeof Page>;
    const img = page2.children[2] as { props: { hidden?: unknown } };
    expect(img.props.hidden).toBe('placeholder');
    // 원본은 변경되지 않는다 (구조 공유)
    expect(((tree.children[1] as ReturnType<typeof Page>).children[2] as { props: { hidden?: unknown } }).props.hidden).toBeUndefined();
  });

  it('필터가 없으면 같은 참조를 돌려준다', () => {
    expect(applyFilters(tree, {})).toBe(tree);
  });
});

describe('renderPdf + 필터', () => {
  it('pages 필터 뒤 페이지 수가 줄고, placeholder는 자리를 유지하되 그려지지 않는다', async () => {
    const p = makeProbe();
    const { pageCount } = await renderPdf(
      Document({}, Page({}, Text('1')), Page({ p: 0 }, Row({ gap: 0 }, p.box('hidden', { w: 100, hidden: 'placeholder' }), p.box('after', { w: 100 })))),
      { pages: [2] },
    );
    expect(pageCount).toBe(1);
    expect(p.rects.has('hidden')).toBe(false);
    expect(p.rects.get('after')?.x).toBe(100);
  });

  it("collapse(기본)는 제거 후 당긴다", async () => {
    const p = makeProbe();
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Row({ gap: 0 }, p.box('gone', { w: 100, tag: 'x' }), p.box('after', { w: 100 })))), { excludeTags: ['x'] });
    expect(p.rects.get('after')?.x).toBe(0);
  });

  it('excludeTypes로 image를 빼면 /Subtype /Image가 출력되지 않는다', async () => {
    const text = latin1(await renderPdfToBytes(Document({}, Page({}, Image({ src: PNG_1x1, w: 10, h: 10 }), Text('x'))), { excludeTypes: ['image'] }));
    expect(text).not.toContain('/Subtype /Image');
  });
});
