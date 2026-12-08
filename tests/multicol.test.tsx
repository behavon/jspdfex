/**
 * Phase 3 — <MultiCol>: balance/sequential · span='all' · colDivider · 고정 높이 초과 진단
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, MultiCol, Col, renderPdf } from 'behavon-jspdfex';
import { latin1, RAW, makePageProbe } from './helpers';

describe('MultiCol', () => {
  it('balance: 4개 h=50 블록이 2단에 2개씩 놓이고 전체 높이는 100', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols={2} colGap={0} fill="balance">
            {p.box('a', { h: 50 })}{p.box('b', { h: 50 })}{p.box('c', { h: 50 })}{p.box('d', { h: 50 })}
          </MultiCol>
          {p.box('after', { h: 10 })}
        </Page>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect(r('a')).toMatchObject({ x: 0, y: 0, w: 600 });
    expect(r('b')).toMatchObject({ x: 0, y: 50 });
    expect(r('c')).toMatchObject({ x: 600, y: 0 });
    expect(r('d')).toMatchObject({ x: 600, y: 50 });
    expect(r('after').y).toBe(100);
  });

  it('sequential + h 고정: 첫 단을 채우고 넘치는 블록은 다음 단으로, 모두 넘치면 BOX_VERTICAL_OVERFLOW', async () => {
    const p = makePageProbe();
    const { diagnostics } = await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols={2} colGap={0} h={100} fill="sequential">
            {p.box('a', { h: 50 })}{p.box('b', { h: 50 })}{p.box('c', { h: 50 })}{p.box('d', { h: 50 })}{p.box('e', { h: 50 })}
          </MultiCol>
        </Page>
      </Document>,
      { ...RAW, onOverflow: () => {} },
    );
    expect(p.hits.get('c')![0]!.rect.x).toBe(600);
    expect(diagnostics.some((d) => d.code === 'BOX_VERTICAL_OVERFLOW')).toBe(true);
  });

  it("span='all' 블록은 전체 폭 띠가 되고 뒤 블록은 새 띠에서 다시 2단", async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols={2} colGap={20} fill="balance">
            {p.box('a', { h: 30 })}{p.box('b', { h: 30 })}
            <Col span="all">{p.box('wide', { h: 40 })}</Col>
            {p.box('c', { h: 30 })}{p.box('d', { h: 30 })}
          </MultiCol>
        </Page>
      </Document>,
      RAW,
    );
    const r = (n: string) => p.hits.get(n)![0]!.rect;
    expect(r('a').x).toBe(0);
    expect(r('b').x).toBe(610);
    expect(r('wide')).toMatchObject({ x: 0, y: 30, w: 1200 });
    expect(r('c')).toMatchObject({ x: 0, y: 70 });
    expect(r('d')).toMatchObject({ x: 610, y: 70 });
  });

  it("'auto' 트랙은 1fr로 취급되고 colDivider 선이 단 사이에 그어진다", async () => {
    const p = makePageProbe();
    const { blob } = await renderPdf(
      <Document>
        <Page p={0}>
          <MultiCol cols="auto 1fr 1fr" colGap={30} colDivider="1 solid #FF0000">
            {p.box('a', { h: 30 })}{p.box('b', { h: 30 })}{p.box('c', { h: 30 })}
          </MultiCol>
        </Page>
      </Document>,
      RAW,
    );
    expect(p.hits.get('b')![0]!.rect.x).toBe(410);
    const text = latin1(new Uint8Array(await blob.arrayBuffer()));
    expect((text.match(/1\. 0\. 0\. RG/g) ?? []).length).toBeGreaterThanOrEqual(1);
  });
});
