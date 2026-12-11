/**
 * Phase 3 — <Flow>: 자동 페이지 분할 · breakPolicy · PageBreak/sectionTitle · header/footer 1/N · 북마크/TOC · 가로 혼합 · 다단 · boxBreak · pages 필터
 */
import { describe, it, expect } from 'vitest';
import { Document, Page, Flow, Section, Col, Text, PageBreak, TableOfContents, Custom, renderPdf, renderPdfToBytes, measurePdf, LayoutOverflowError, type PageStampInfo } from 'behavon-jspdfex';
import { latin1, RAW, makePageProbe } from './helpers';

const quiet = { ...RAW, onOverflow: () => {} };

describe('페이지 분할', () => {
  it('h=400 블록 5개(+gap)는 A4(콘텐츠 1617px)에서 2페이지가 되고 두 페이지의 번호가 맞다', async () => {
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={40} gap={10}>
          {['a', 'b', 'c', 'd', 'e'].map((n) => p.box(n, { h: 400 }))}
        </Flow>
      </Document>,
      RAW,
    );
    expect(r.pageCount).toBe(2);
    expect(r.totalPages).toBe(2);
    expect(['a', 'b', 'c', 'd', 'e'].map((n) => p.page(n))).toEqual([1, 1, 1, 2, 2]);
    expect(p.hits.get('d')![0]!.rect.y).toBe(40);
    expect(p.hits.get('a')![0]!.rect.w).toBe(1120);
  });

  it('keepTogether(기본 Col): 안 들어가면 통째로 다음 페이지', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40}>
          {p.box('fill', { h: 1200 })}
          <Col gap={0}>{p.box('k1', { h: 300 })}{p.box('k2', { h: 300 })}</Col>
        </Flow>
      </Document>,
      RAW,
    );
    expect(p.page('k1')).toBe(2);
    expect(p.page('k2')).toBe(2);
  });

  it('split(기본 Section): 자식 경계에서 쪼개져 두 페이지에 걸친다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40}>
          <Section gap={0}>{Array.from({ length: 10 }, (_, i) => p.box(`s${i}`, { h: 200 }))}</Section>
        </Flow>
      </Document>,
      RAW,
    );
    const pages = Array.from({ length: 10 }, (_, i) => p.page(`s${i}`));
    expect(pages.slice(0, 8)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(pages.slice(8)).toEqual([2, 2]);
  });

  it('avoidBreakAfter: 제목은 다음 블록이 같은 페이지에 못 오면 함께 넘어간다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40}>
          {p.box('fill', { h: 1500 })}
          <Col breakPolicy="avoidBreakAfter">{p.box('heading', { h: 50 })}</Col>
          {p.box('body', { h: 400 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(p.page('heading')).toBe(2);
    expect(p.page('body')).toBe(2);
    expect(p.hits.get('heading')![0]!.rect.y).toBe(40);
  });

  it('쪼갤 수 없는 블록이 빈 페이지보다 크면 UNBREAKABLE_OVERFLOW를 보고하고 강제 배치한다', async () => {
    const p = makePageProbe();
    const r = await renderPdf(<Document><Flow margin={40}>{p.box('huge', { h: 2000 })}{p.box('next', { h: 20 })}</Flow></Document>, quiet);
    expect(r.diagnostics.map((d) => d.code)).toContain('UNBREAKABLE_OVERFLOW');
    expect(p.page('huge')).toBe(1);
    expect(p.page('next')).toBe(2);
  });

  describe('HEADING_SEPARATED: 페이지가 제목(avoidBreakAfter)으로 끝나고 그 뒤 내용이 다음 페이지에서 시작하면 진단을 남긴다', () => {
    it('Section 안 제목: 제목만 1페이지에 남고 본문이 2페이지로 가면 measured = 본문 400, limit = 남은 1617.13 - 1550', async () => {
      const p = makePageProbe();
      const r = await measurePdf(
        <Document>
          <Flow margin={40}>
            {p.box('fill', { h: 1500 })}
            <Section gap={0}>
              <Col breakPolicy="avoidBreakAfter" label="annex-heading">{p.box('heading', { h: 50 })}</Col>
              {p.box('body', { h: 400 })}
            </Section>
          </Flow>
        </Document>,
        quiet,
      );
      expect(r.diagnostics.map((d) => d.code)).toEqual(['HEADING_SEPARATED']);
      const d = r.diagnostics[0]!;
      expect(d.page).toBe(1);
      expect(d.nodePath).toBe('Document > Flow > Section > Col(annex-heading)');
      expect(d.measuredSize).toBe(400);
      expect(d.limitSize).toBe(67.13);
      expect(d.message).toContain('starts on page 2');
      expect(d.severity).toBe('warning');
      // 경고는 실패가 아니다: hasOverflow에 세지 않는다
      expect(r.hasOverflow).toBe(false);
    });

    it('경고만 있으면 strictLayout에서도 예외 없이 렌더되고, 넘침(error)이 함께 있으면 error만 담아 던진다', async () => {
      const separated = (
        <Flow margin={40}>
          <Col h={1500} />
          <Section gap={0}>
            <Col breakPolicy="avoidBreakAfter"><Col h={50} /></Col>
            <Col h={400} />
          </Section>
        </Flow>
      );
      const ok = await renderPdf(<Document>{separated}</Document>, { ...RAW, strictLayout: true });
      expect(ok.diagnostics.map((d) => [d.code, d.severity])).toEqual([['HEADING_SEPARATED', 'warning']]);
      expect(ok.hasOverflow).toBe(false);

      const both = (
        <Document>
          {separated}
          <Flow margin={40}><Col h={2000} /></Flow>
        </Document>
      );
      const err = await renderPdf(both, { ...RAW, strictLayout: true }).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(LayoutOverflowError);
      expect((err as LayoutOverflowError).diagnostics.map((d) => [d.code, d.severity])).toEqual([['UNBREAKABLE_OVERFLOW', 'error']]);
    });

    it('기본 경고 출력은 넘침과 경고를 나눠 센다', async () => {
      const seen: string[] = [];
      const orig = console.warn;
      console.warn = (m: string) => { seen.push(m); };
      try {
        await measurePdf(<Document><Flow margin={40}><Col h={1500} /><Section gap={0}><Col breakPolicy="avoidBreakAfter"><Col h={50} /></Col><Col h={400} /></Section></Flow></Document>, RAW);
      } finally {
        console.warn = orig;
      }
      expect(seen).toHaveLength(1);
      expect(seen[0]).toMatch(/^behavon-jspdfex: 1 layout warning\(s\)\n - \[warning\] HEADING_SEPARATED: /);
    });

    it('Flow 직속 제목: 빈 페이지에도 다음 블록 첫머리가 함께 안 들어가 제목만 남으면 보고한다', async () => {
      const r = await measurePdf(
        <Document>
          <Flow margin={40}>
            <Col breakPolicy="avoidBreakAfter"><Col h={50} /></Col>
            <Col h={1600} />
          </Flow>
        </Document>,
        quiet,
      );
      expect(r.pageCount).toBe(2);
      expect(r.diagnostics.map((d) => [d.code, d.page, d.measuredSize, d.limitSize])).toEqual([['HEADING_SEPARATED', 1, 1600, 1567.13]]);
    });

    it('제목이 다음 블록과 함께 넘어갔으면(기존 avoidBreakAfter) 보고하지 않는다', async () => {
      const r = await measurePdf(
        <Document>
          <Flow margin={40}>
            <Col h={1500} />
            <Col breakPolicy="avoidBreakAfter"><Col h={50} /></Col>
            <Col h={400} />
          </Flow>
        </Document>,
        quiet,
      );
      expect(r.pageCount).toBe(2);
      expect(r.diagnostics).toEqual([]);
    });

    it('제목 뒤가 PageBreak면 의도한 나눔이므로 보고하지 않는다', async () => {
      const r = await measurePdf(
        <Document>
          <Flow margin={40}>
            <Col breakPolicy="avoidBreakAfter"><Col h={50} /></Col>
            <PageBreak />
            <Col h={400} />
          </Flow>
        </Document>,
        quiet,
      );
      expect(r.pageCount).toBe(2);
      expect(r.diagnostics).toEqual([]);
    });
  });

  it('breakPolicy="split" Text는 줄 단위로 나뉜다', async () => {
    const long = Array.from({ length: 400 }, (_, i) => `line${i}`).join('\n');
    const r = await renderPdf(<Document><Flow margin={40}><Text breakPolicy="split">{long}</Text></Flow></Document>, quiet);
    expect(r.pageCount).toBeGreaterThanOrEqual(5);
    expect(r.hasOverflow).toBe(false);
  });
});

describe('PageBreak · header/footer · sectionTitle', () => {
  it('PageBreak는 새 페이지를 열고 sectionTitle을 바꾼다; footer가 1/N을 받는다', async () => {
    const infos: PageStampInfo[] = [];
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={40} sectionTitle="Intro" footer={(info) => Custom({ h: 20, paint: () => { infos.push({ ...info }); } })}>
          {p.box('a', { h: 100 })}
          <PageBreak sectionTitle="Body" />
          {p.box('b', { h: 100 })}
          <PageBreak />
          {p.box('c', { h: 100 })}
        </Flow>
      </Document>,
      RAW,
    );
    expect(r.pageCount).toBe(3);
    expect([p.page('a'), p.page('b'), p.page('c')]).toEqual([1, 2, 3]);
    expect(infos.map((i) => [i.page, i.totalPages, i.flowPage, i.sectionTitle])).toEqual([
      [1, 3, 1, 'Intro'],
      [2, 3, 2, 'Body'],
      [3, 3, 3, 'Body'],
    ]);
  });

  it('header/footer 텍스트가 각 페이지 스트림에 들어가고 본문은 header 아래에서 시작한다', async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40} header={() => <Text size={20}>HEAD</Text>} footer={(i) => <Text size={14} align="right">{`${i.page}/${i.totalPages}`}</Text>}>
            {p.box('a', { h: 1500 })}
            {p.box('b', { h: 1500 })}
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect((text.match(/\(HEAD\) Tj/g) ?? []).length).toBe(2);
    expect(text).toContain('(1/2) Tj');
    expect(text).toContain('(2/2) Tj');
    expect(p.hits.get('a')![0]!.rect.y).toBeCloseTo(40 + 20 * 1.38, 1);
  });

  it('watermark는 매 페이지 콘텐츠 아래(먼저) 그려진다', async () => {
    const order: string[] = [];
    const wm = Custom({ w: 300, h: 300, paint: () => { order.push('wm'); } });
    const body = () => Custom({ h: 1500, paint: () => { order.push('body'); } });
    await renderPdf(<Document><Flow margin={40} watermark={wm}>{body()}{body()}</Flow></Document>, RAW);
    expect(order).toEqual(['wm', 'body', 'wm', 'body']);
  });
});

describe('북마크 · TOC · 링크', () => {
  it('bookmark prop은 /Outlines 트리와 확정 페이지 /Dest를 만든다', async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40}>
            <Section bookmark="Chapter 1">{p.box('c1', { h: 1550 })}</Section>
            <Section bookmark="Chapter 2">
              <Section bookmark="2.1 Detail">{p.box('c21', { h: 100 })}</Section>
            </Section>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect(text).toContain('/Outlines');
    expect(text).toContain('/Title (Chapter 1)');
    expect(text).toContain('/Title (Chapter 2)');
    expect(text).toContain('/Title (2.1 Detail)');
    expect((text.match(/\/Dest \[/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(p.page('c21')).toBe(2);
  });

  it('TableOfContents는 북마크 제목·확정 페이지 번호·클릭 링크를 낸다', async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={40}><Text size={24} bold>Contents</Text><TableOfContents /></Page>
          <Flow margin={40}>
            <Section bookmark="Alpha">{p.box('a', { h: 1550 })}</Section>
            <Section bookmark="Beta">{p.box('b', { h: 100 })}</Section>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect(text).toContain('(Alpha) Tj');
    expect(text).toContain('(Beta) Tj');
    expect(text).toContain('(2) Tj');
    expect(text).toContain('(3) Tj');
    expect((text.match(/\/Subtype \/Link/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(p.page('b')).toBe(3);
  });

  it("link='#id'는 그 id 노드가 놓인 페이지로 점프하고, URL은 /URI 주석이 된다", async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40}>
            <Col link="#target" h={30}><Text>go</Text></Col>
            <Col link="https://example.org" h={30}><Text>out</Text></Col>
            <Col h={900} />
            <Col h={900} />
            <Col id="target" h={30}><Text>here</Text></Col>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect(text).toContain('/URI (https://example.org)');
    expect((text.match(/\/Subtype \/Link/g) ?? []).length).toBe(2);
    // 대상은 id="target"이 놓인 둘째 쪽이다 (/Kids의 둘째 항목)
    const kids = /\/Kids \[([^\]]*)\]/.exec(text)![1]!.trim().split(/\s*R\s*/).filter(Boolean);
    expect(kids).toHaveLength(2);
    const dest = /\/Dest \[(\d+ 0) R \/XYZ/.exec(text)!;
    expect(dest[1]).toBe(kids[1]);
  });
});

describe('용지 혼합 · 다단 · boxBreak · pages 필터', () => {
  it('Page(세로)와 Flow(가로)가 섞이면 MediaBox가 페이지마다 다르다', async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Page p={0}>{p.box('portrait', { h: 10 })}</Page>
          <Flow orientation="landscape" margin={0}>{p.box('land', { h: 10 })}</Flow>
        </Document>,
        RAW,
      ),
    );
    // jsPDF는 595.28을 595.2799999…로 찍는다
    expect(text).toMatch(/\/MediaBox \[0 0 595\.2[78]\d* 841\.8[89]\d*\]/);
    expect(text).toMatch(/\/MediaBox \[0 0 841\.8[89]\d* 595\.2[78]\d*\]/);
    expect(p.hits.get('land')![0]!.rect.w).toBe(1200);
    expect(p.page('land')).toBe(2);
  });

  it('첫 페이지가 가로여도 빈 세로 페이지가 남지 않는다', async () => {
    const r = await renderPdf(<Document><Flow orientation="landscape"><Text>x</Text></Flow></Document>, RAW);
    expect(r.pageCount).toBe(1);
    const text = latin1(new Uint8Array(await r.blob.arrayBuffer()));
    expect(text).not.toMatch(/\/MediaBox \[0 0 595\.2[78]\d* 841\.8[89]\d*\]/);
  });

  it('cols=2 fill="balance": 블록이 두 단에 균등 배분되고 x가 단 폭만큼 떨어진다', async () => {
    const p = makePageProbe();
    await renderPdf(
      <Document>
        <Flow margin={40} cols={2} colGap={24} fill="balance">
          {Array.from({ length: 6 }, (_, i) => p.box(`b${i}`, { h: 100 }))}
        </Flow>
      </Document>,
      RAW,
    );
    const xs = Array.from({ length: 6 }, (_, i) => p.hits.get(`b${i}`)![0]!.rect.x);
    expect(xs.slice(0, 3)).toEqual([40, 40, 40]);
    expect(xs.slice(3)).toEqual([612, 612, 612]);
    expect(p.hits.get('b0')![0]!.rect.w).toBe(548);
  });

  it('cols=2 sequential: 첫 단을 끝까지 채운 뒤 둘째 단으로 간다', async () => {
    const p = makePageProbe();
    const r = await renderPdf(
      <Document>
        <Flow margin={40} cols={2}>
          {Array.from({ length: 20 }, (_, i) => p.box(`b${i}`, { h: 200 }))}
        </Flow>
      </Document>,
      RAW,
    );
    expect(r.pageCount).toBe(2);
    expect(p.hits.get('b7')![0]!.rect.x).toBe(40);
    expect(p.hits.get('b8')![0]!.rect.x).toBe(612);
    expect(p.page('b16')).toBe(2);
  });

  it("boxBreak='slice': 조각마다 chrome이 그려지고 둘째 조각은 상단 패딩이 없다", async () => {
    const p = makePageProbe();
    const text = latin1(
      await renderPdfToBytes(
        <Document>
          <Flow margin={40}>
            <Section bg="#DDEEFF" radius={12} border="1 solid #FF0000" p={10} gap={0} boxBreak="slice">
              {Array.from({ length: 10 }, (_, i) => p.box(`s${i}`, { h: 200 }))}
            </Section>
          </Flow>
        </Document>,
        RAW,
      ),
    );
    expect(p.page('s9')).toBe(2);
    expect((text.match(/0\.87 0\.93 1\. rg/g) ?? []).length).toBe(2);
    expect((text.match(/1\. 0\. 0\. RG/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(p.hits.get('s0')![0]!.rect.y).toBe(50);
    expect(p.hits.get('s8')![0]!.rect.y).toBe(40);
  });

  it("boxBreak='clone': 모든 조각이 패딩을 갖는다 (상·하 패딩 때문에 첫 조각은 7개만 들어간다)", async () => {
    const p = makePageProbe();
    await renderPdfToBytes(
      <Document>
        <Flow margin={40}>
          <Section bg="#EEEEEE" radius={12} p={10} gap={0} boxBreak="clone">
            {Array.from({ length: 10 }, (_, i) => p.box(`s${i}`, { h: 200 }))}
          </Section>
        </Flow>
      </Document>,
      RAW,
    );
    expect(p.hits.get('s0')![0]!.rect.y).toBe(50);
    expect(p.page('s7')).toBe(2);
    expect(p.hits.get('s7')![0]!.rect.y).toBe(50);
  });

  it('pages 필터는 출력 페이지 기준이고 스탬프 번호는 원본을 유지한다', async () => {
    const r = await renderPdf(
      <Document>
        <Flow margin={40} footer={(i) => <Text>{`p${i.page}of${i.totalPages}`}</Text>}>
          <Col h={1500} /><Col h={1500} /><Col h={1500} />
        </Flow>
      </Document>,
      { ...RAW, pages: [2] },
    );
    expect(r.pageCount).toBe(1);
    expect(r.totalPages).toBe(3);
    const text = latin1(new Uint8Array(await r.blob.arrayBuffer()));
    expect(text).toContain('(p2of3) Tj');
    expect(text).not.toContain('(p1of3) Tj');
  });

  it('measurePdf는 Paint 없이 같은 페이지 수를 돌려준다', async () => {
    const tree = <Document><Flow margin={40}>{Array.from({ length: 5 }, () => <Col h={400} />)}</Flow></Document>;
    const m = await measurePdf(tree);
    const r = await renderPdf(tree);
    expect(m.pageCount).toBe(r.pageCount);
    expect(m.pageCount).toBe(2);
  });
});
