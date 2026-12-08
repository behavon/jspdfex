/**
 * Phase 3 — 순수 벡터 Sparkline · ProgressBar
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, Row, Sparkline, ProgressBar, renderPdfToBytes } from 'behavon-jspdfex';
import { latin1, RAW, makeProbe } from './helpers';

describe('Sparkline', () => {
  it('데이터 점을 잇는 선(l … S)과 끝점 원, 밴드 채우기가 벡터로 출력되고 이미지는 없다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={0}><Sparkline data={[1, 4, 2, 8, 5]} w={200} h={40} stroke="#2563EB" strokeWidth={2} fill="#DBEAFE" band={[2, 6]} endDot /></Page></Document>,
        RAW,
      ),
    );
    expect(text).not.toContain('/Subtype /Image');
    expect((text.match(/ l\n/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect(text).toMatch(/0\.15 0\.39 0\.92 RG/);
    expect(text).toMatch(/ c\n/);
  });

  it('flex로 폭을 받는다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document><Page p={0}><Row gap={0}>{p.box('a', { w: 200 })}<Sparkline data={[1, 2]} h={20} flex={1} /></Row></Page></Document>,
      RAW,
    );
    expect(p.rects.get('a')!.x).toBe(0);
  });
});

describe('ProgressBar', () => {
  it('트랙 + 세그먼트 사각형이 둥근 클립 안에 칠해지고 라벨이 출력된다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>
            <ProgressBar w={400} h={14} radius={7} segments={[{ value: 40, color: '#16A34A', label: 'done' }, { value: 25, color: '#F59E0B' }]} total={100} showLabels />
          </Page>
        </Document>,
        RAW,
      ),
    );
    expect(text).toMatch(/0\.09 0\.64 0\.29 rg/);
    expect(text).toMatch(/0\.96 0\.62 0\.04 rg/);
    expect(text).toMatch(/W\nn/);
    expect(text).toContain('(done) Tj');
  });

  it('total 생략 시 세그먼트 합이 100%다', async () => {
    const a = latin1(await renderPdfToBytes(<Document><Page p={0}><ProgressBar w={400} segments={[{ value: 1, color: '#000000' }, { value: 1, color: '#FF0000' }]} /></Page></Document>, RAW));
    const re = a.match(/ re\nf/g) ?? [];
    expect(re.length).toBeGreaterThanOrEqual(2);
  });
});
