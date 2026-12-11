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

  it('회귀(BUG-030): fill·stroke·끝점이 색의 알파를 각각 격리된 그래픽 상태로 쓴다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={0}><Sparkline data={[1, 4, 2, 8, 5]} w={200} h={40} stroke="#2563EB/40" fill="#DBEAFE/10" endDot /></Page></Document>,
        RAW,
      ),
    );
    expect(text).toMatch(/\/ca 0\.10?\b/); // 채우기 10%
    expect(text).toMatch(/\/CA 0\.40?\b/); // 선 40%
    expect(text).toMatch(/\/ca 0\.40?\b/); // 끝점 40%
    // 각 gs는 q … Q 안에 있다: 페이지 내용에서 gs 수만큼 q가 그 앞에 열려 있다
    const content = text.slice(text.indexOf('stream'));
    let depth = 0;
    for (const m of content.matchAll(/(^|\n)(q|Q|\/\S+ gs)(?=\n)/g)) {
      if (m[2] === 'q') depth++;
      else if (m[2] === 'Q') depth--;
      else expect(depth).toBeGreaterThan(0);
    }
  });

  it('flex로 폭을 받는다', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document><Page p={0}><Row gap={0}>{p.box('a', { w: 200 })}<Sparkline data={[1, 2]} h={20} flex={1} />{p.box('b', { w: 100 })}</Row></Page></Document>,
      RAW,
    );
    expect(p.rects.get('a')!.x).toBe(0);
    // Sparkline이 남은 폭(1200 − 200 − 100)을 받아야 뒤 상자가 오른쪽 끝에 온다
    expect(p.rects.get('b')!.x).toBe(1100);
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

  it('회귀: 세그먼트 값이 NaN·Infinity여도 렌더가 예외로 끝나지 않고 그 세그먼트만 건너뛴다 (남은 값이 전체 폭)', async () => {
    const tree = <Document><Page p={0}><ProgressBar w={400} h={12} radius={0} bg="#FFFFFF" segments={[{ value: NaN, color: '#00FF00' }, { value: Infinity, color: '#0000FF' }, { value: 10, color: '#FF0000' }]} /></Page></Document>;
    const a = latin1(await renderPdfToBytes(tree, RAW));
    expect(a).not.toMatch(/NaN|Infinity/);
    expect(a).not.toMatch(/0\. 1\. 0\. rg|0\. 0\. 1\. rg/);
    // 빨강 세그먼트 하나가 400px 전체 폭: 400 × 595.28/1200 = 198.43pt
    const red = /1\. 0\. 0\. rg\n(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re/.exec(a);
    expect(red).not.toBeNull();
    expect(Number(red![3])).toBeCloseTo(198.43, 1);
  });

  it('회귀: 모든 값이 NaN이면 트랙만 그린다', async () => {
    const tree = <Document><Page p={0}><ProgressBar w={400} segments={[{ value: NaN, color: '#FF0000' }]} /></Page></Document>;
    const a = latin1(await renderPdfToBytes(tree, RAW));
    expect(a).not.toMatch(/NaN|1\. 0\. 0\. rg/);
  });
});
