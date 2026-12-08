/**
 * Phase 3 — 네이티브 벡터 SVG 직변환기
 */
import { describe, it, expect, vi } from 'vitest';
import { Document, Page, Svg, parseXml, parsePathData, parseTransform, needsRaster, renderPdfToBytes, type SvgAdapter } from 'behavon-jspdfex';
import { latin1, RAW } from './helpers';

describe('parseXml', () => {
  it('중첩 요소·속성·텍스트·엔티티·CDATA·주석을 처리한다', () => {
    const root = parseXml(`<?xml version="1.0"?><!-- c --><svg viewBox="0 0 10 10"><g id='a'><text x="1">A &amp; B</text><![CDATA[raw <x>]]></g><rect/></svg>`);
    expect(root.tag).toBe('svg');
    expect(root.attrs.viewbox).toBe('0 0 10 10'); // 태그·속성 이름은 소문자로 정규화된다
    expect(root.children).toHaveLength(2);
    const g = root.children[0]!;
    expect(g.attrs.id).toBe('a');
    expect(g.children[0]!.tag).toBe('text');
    expect(g.children[0]!.text).toBe('A & B');
  });
});

describe('parsePathData', () => {
  it('M/L/H/V/Z 절대·상대 좌표', () => {
    const segs = parsePathData('M10 10 l 5 0 H 20 V 30 z');
    expect(segs.map((s) => s.op)).toEqual(['m', 'l', 'l', 'l', 'z']);
    expect(segs[1]).toMatchObject({ x: 15, y: 10 });
    expect(segs[2]).toMatchObject({ x: 20, y: 10 });
    expect(segs[3]).toMatchObject({ x: 20, y: 30 });
  });

  it('C/S/Q/T는 3차 베지어로, A는 호→베지어로 변환된다', () => {
    const c = parsePathData('M0 0 C 1 1 2 1 3 0 S 5 -1 6 0 Q 7 1 8 0 T 10 0');
    expect(c.filter((s) => s.op === 'c')).toHaveLength(4);
    const a = parsePathData('M0 0 A 5 5 0 0 1 10 0');
    const cs = a.filter((s) => s.op === 'c');
    expect(cs.length).toBeGreaterThanOrEqual(1);
    const last = cs[cs.length - 1] as { x: number; y: number };
    expect(last.x).toBeCloseTo(10, 6);
    expect(last.y).toBeCloseTo(0, 6);
  });
});

describe('parseTransform', () => {
  it('translate·scale·rotate(cx,cy)·matrix를 곱한다', () => {
    expect(parseTransform('translate(10,20) scale(2)')).toEqual([2, 0, 0, 2, 10, 20]);
    const r = parseTransform('rotate(90 5 5)');
    expect(r[0]).toBeCloseTo(0, 9);
    expect(r[1]).toBeCloseTo(1, 9);
    expect(r[4]).toBeCloseTo(10, 9);
    expect(r[5]).toBeCloseTo(0, 9);
    expect(parseTransform('matrix(1 2 3 4 5 6)')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseTransform(undefined)).toEqual([1, 0, 0, 1, 0, 0]);
  });
});

describe('needsRaster', () => {
  it('filter/image/pattern/mask/foreignObject가 있으면 true', () => {
    expect(needsRaster('<svg><rect/></svg>')).toBe(false);
    expect(needsRaster('<svg><filter id="f"><feGaussianBlur/></filter></svg>')).toBe(true);
    expect(needsRaster('<svg><image href="x.png"/></svg>')).toBe(true);
    expect(needsRaster('<svg><foreignObject/></svg>')).toBe(true);
  });
});

describe('<Svg mode="vector">', () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50">' +
    '<rect x="0" y="0" width="100" height="50" fill="#FF0000"/>' +
    '<circle cx="25" cy="25" r="10" fill="none" stroke="#0000FF" stroke-width="2"/>' +
    '<path d="M50 10 L90 10 L70 40 Z" fill="#00FF00" fill-opacity="0.5"/>' +
    '<text x="50" y="45" text-anchor="middle" font-size="10" fill="#000">Hi</text>' +
    '</svg>';

  it('rect/circle/path/text가 PDF 벡터 연산으로 직접 출력되고 어댑터는 호출되지 않는다', async () => {
    const adapter: SvgAdapter = { rasterize: vi.fn(async () => new Uint8Array()), reset: vi.fn() };
    const text = latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={400} h={200} mode="vector" /></Page></Document>, { ...RAW, svgAdapter: adapter }));
    expect(adapter.rasterize).not.toHaveBeenCalled();
    expect(text).not.toContain('/Subtype /Image');
    expect(text).toMatch(/1\. 0\. 0\. rg/);
    expect(text).toMatch(/0\. 0\. 1\. RG/);
    expect(text).toMatch(/ c\n/);
    expect(text).toContain('(Hi) Tj');
    expect(text).toMatch(/\/GS\d+ gs/);
  });

  it("mode='auto'는 래스터 전용 요소가 없으면 벡터, 있으면 어댑터 래스터", async () => {
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
    const adapter: SvgAdapter = { rasterize: vi.fn(async () => png), reset: vi.fn() };
    await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={100} h={50} /></Page></Document>, { ...RAW, svgAdapter: adapter });
    expect(adapter.rasterize).not.toHaveBeenCalled();
    const withFilter = svg.replace('<rect', '<filter id="f"><feGaussianBlur stdDeviation="1"/></filter><rect');
    await renderPdfToBytes(<Document><Page p={0}><Svg src={withFilter} w={100} h={50} /></Page></Document>, { ...RAW, svgAdapter: adapter });
    expect(adapter.rasterize).toHaveBeenCalledTimes(1);
  });

  it('transform과 viewBox 스케일이 좌표에 반영된다 (translate된 rect의 x)', async () => {
    const s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(50 0)"><rect width="10" height="10" fill="#000"/></g></svg>';
    const text = latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={s} w={1200} h={1200} mode="vector" /></Page></Document>, RAW));
    expect(text).toMatch(/297\.6[34]\d* [0-9.]+ m/);
  });
});
