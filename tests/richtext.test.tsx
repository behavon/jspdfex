/**
 * Phase 3 — 인라인 리치 텍스트: 중첩 스팬 · justify · underline · link · t 태그 · Footnote · 한·영 폴백
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { Document, Page, Col, Text, TextField, ProgressBar, Footnote, t, createTheme, renderPdfToBytes, renderPdf, measurePdf, isPdfNode, scanFontUsage } from 'behavon-jspdfex';
import { latin1, RAW } from './helpers';

/** 한글 글리프가 든 저장소 안 TTF (examples/assets/fonts, OFL). 저장소 밖 경로를 읽으면 다른 PC·CI에서 이 테스트들이 건너뛰어진다 */
const KO_TTF = new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url);

function captureText() {
  const calls: Array<{ text: string; x: number; y: number; font: string; style: string }> = [];
  const factory = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const orig = doc.text.bind(doc);
    (doc as unknown as { text: unknown }).text = (text: string, x: number, y: number, opts: Record<string, unknown>) => {
      const f = doc.getFont();
      calls.push({ text, x, y, font: f.fontName, style: f.fontStyle });
      return orig(text, x, y, opts);
    };
    return doc;
  };
  return { calls, factory };
}

describe('중첩 <Text> 스팬', () => {
  it('bold 스팬은 부모 크기를 상속하고 폰트만 bold로 바뀐 별도 text() 호출이 된다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(
      <Document><Page p={0}><Text size={14}>Hello <Text bold>World</Text> again</Text></Page></Document>,
      { paper: factory },
    );
    expect(calls.map((c) => c.text)).toEqual(['Hello', 'World', 'again']);
    expect(calls.map((c) => c.style)).toEqual(['normal', 'bold', 'normal']);
    expect(calls[1]!.y).toBeCloseTo(calls[0]!.y, 4);
    expect(calls[1]!.x).toBeGreaterThan(calls[0]!.x);
    expect(calls[2]!.x).toBeGreaterThan(calls[1]!.x);
  });

  it('스팬 경계를 넘는 줄바꿈: 폭이 좁으면 스팬 단어가 다음 줄로 내려간다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={80}><Text size={14}>Hello <Text bold>World wide</Text></Text></Col></Page></Document>,
      { paper: factory },
    );
    const ys = Array.from(new Set(calls.map((c) => Math.round(c.y * 100) / 100)));
    expect(ys.length).toBeGreaterThanOrEqual(2);
    expect(calls.find((c) => c.text === 'wide')!.style).toBe('bold');
  });

  it('color/underline/link가 스팬에 적용된다: underline은 선, link는 /URI 주석', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={0}><Text>see <Text underline link="https://example.com" color="#FF0000">docs</Text></Text></Page></Document>,
        RAW,
      ),
    );
    expect(text).toContain('/Subtype /Link');
    expect(text).toContain('/URI (https://example.com)');
    expect(text).toMatch(/1\. 0\. 0\. rg/);
    expect(text).toMatch(/1\. 0\. 0\. RG/);
    expect(text).toMatch(/ l\nS/);
  });
});

describe('align="justify"', () => {
  it('마지막 줄을 제외한 줄은 어간을 늘려 오른쪽 끝을 맞춘다 (토큰별 text 호출)', async () => {
    const { calls, factory } = captureText();
    const words = Array.from({ length: 30 }, (_, i) => `w${i}`).join(' ');
    await renderPdfToBytes(<Document><Page p={0}><Col w={300}><Text size={14} align="justify">{words}</Text></Col></Page></Document>, { paper: factory });
    const ratio = 595.28 / 1200;
    const byLine = new Map<number, typeof calls>();
    for (const c of calls) {
      const k = Math.round(c.y * 100);
      byLine.set(k, [...(byLine.get(k) ?? []), c]);
    }
    const lines = Array.from(byLine.values());
    expect(lines.length).toBeGreaterThan(2);
    const probe = new jsPDF({ unit: 'pt', format: 'a4' });
    probe.setFontSize(14 * ratio);
    const first = lines[0]!;
    const last = first[first.length - 1]!;
    expect(first.length).toBeGreaterThan(1);
    expect(last.x + probe.getTextWidth(last.text)).toBeCloseTo(300 * ratio, 1);
    const tail = lines[lines.length - 1]!;
    expect(tail[0]!.x).toBeCloseTo(0, 4);
  });

  it('어간이 없는 CJK 줄은 글자 단위로 꺾이고 Tc(charSpace)로 맞춘다', async () => {
    const text = latin1(
      await renderPdfToBytes(
        <Document><Page p={0}><Col w={200}><Text size={14} align="justify" font="helvetica">{'가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나다라마바사'}</Text></Col></Page></Document>,
        { ...RAW, webFonts: false, onOverflow: () => {} },
      ),
    );
    expect(text).toMatch(/[0-9.]+ Tc/);
  });
});

describe('t 태그드 템플릿', () => {
  it('문자열과 스팬 노드를 섞은 text 노드를 만든다', () => {
    const node = t`Total ${t.bold()('42')} items ${t.link('https://x.y')('link')}`;
    expect(node.type).toBe('text');
    expect(node.children[0]).toBe('Total ');
    const bold = node.children[1];
    expect(isPdfNode(bold) && bold.type === 'text' && (bold.props as { bold?: boolean }).bold).toBe(true);
    const link = node.children[3];
    expect(isPdfNode(link) && (link.props as { link?: string }).link).toBe('https://x.y');
  });

  it('t.muted / t.color / t.semibold / t.italic / t.span', () => {
    expect((t.muted()('x').props as { color?: string }).color).toBe('muted');
    expect(t.color('#123456', 9)('x').props as { color?: string; size?: number }).toMatchObject({ color: '#123456', size: 9 });
    expect((t.semibold()('x').props as { semibold?: boolean }).semibold).toBe(true);
    expect((t.italic()('x').props as { italic?: boolean }).italic).toBe(true);
    expect((t.span({ size: 20 })('x').props as { size?: number }).size).toBe(20);
  });
});

describe('<Footnote>', () => {
  it('본문에 위첨자 번호가 붙고, 각주 내용은 페이지 하단에 "n." 접두로 그려진다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(
      <Document>
        <Page p={40}>
          <Text size={14}>Claim A<Footnote>Source one</Footnote> and claim B<Footnote>Source two</Footnote>.</Text>
        </Page>
      </Document>,
      { paper: factory },
    );
    const texts = calls.map((c) => c.text);
    expect(texts.some((s) => s.includes('¹'))).toBe(true);
    expect(texts.some((s) => s.includes('²'))).toBe(true);
    const n1 = calls.find((c) => c.text.startsWith('1.'));
    const n2 = calls.find((c) => c.text.startsWith('2.'));
    expect(n1).toBeDefined();
    expect(n2).toBeDefined();
    expect(n1!.y).toBeGreaterThan(calls[0]!.y);
    expect(n2!.y).toBeGreaterThan(n1!.y);
    expect(n2!.y).toBeGreaterThan(841.89 - 80);
  });

  it('렌더를 반복해도 각주 번호가 1부터 다시 매겨진다', async () => {
    const tree = (
      <Document>
        <Page p={40}>
          <Text>a<Footnote>n1</Footnote></Text>
          <Text>b<Footnote>n2</Footnote></Text>
        </Page>
      </Document>
    );
    for (let i = 0; i < 2; i++) {
      const { calls, factory } = captureText();
      await renderPdfToBytes(tree, { paper: factory });
      const nums = calls.filter((c) => /^\d\./.test(c.text)).map((c) => c.text.slice(0, 2));
      expect(nums).toEqual(['1.', '2.']);
    }
    const m = await measurePdf(tree);
    expect(m.pageCount).toBe(1);
  });
});

describe('Mixed-Script 폴백 (저장소 안 나눔명조 TTF)', () => {
  it('helvetica Text 안의 한글은 cmap에 없어 등록된 TTF 패밀리 런으로 쪼개진다', async () => {
    const { calls, factory } = captureText();
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    await renderPdfToBytes(
      <Document><Page p={0}><Text font="helvetica" size={14}>Total 합계 end</Text></Page></Document>,
      { paper: factory, webFonts: { families: { NanumMyeongjo: bytes } } },
    );
    const ko = calls.find((c) => c.text.includes('합계'));
    expect(ko).toBeDefined();
    expect(ko!.font).toBe('NanumMyeongjo');
    expect(calls.find((c) => c.text === 'Total')!.font).toBe('helvetica');
    expect(calls.find((c) => c.text === 'end')!.font).toBe('helvetica');
  });

  it('회귀(BUG-009): TextField placeholder와 ProgressBar 라벨도 기본 패밀리에 없는 글자를 폴백 패밀리로 그린다', async () => {
    const { calls, factory } = captureText();
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    await renderPdfToBytes(
      <Document><Page p={0}>
        <Text font="NanumMyeongjo">가</Text>
        <TextField name="n" h={40} placeholder="Name 이름" />
        <ProgressBar h={30} showLabels labelSize={10} segments={[{ value: 1, color: '#2563EB', label: '완료 ok' }]} />
      </Page></Document>,
      { paper: factory, theme: createTheme({ font: { family: 'helvetica' } }), webFonts: { families: { NanumMyeongjo: bytes } } },
    );
    expect(calls.find((c) => c.text === '이름')!.font).toBe('NanumMyeongjo');
    expect(calls.find((c) => c.text === 'Name ')!.font).toBe('helvetica');
    expect(calls.find((c) => c.text === '완료')!.font).toBe('NanumMyeongjo');
    expect(calls.find((c) => c.text === ' ok')!.font).toBe('helvetica');
    // 조각은 이어서 놓인다: 둘째 조각의 x가 첫 조각보다 오른쪽
    expect(calls.find((c) => c.text === '이름')!.x).toBeGreaterThan(calls.find((c) => c.text === 'Name ')!.x);
    expect(calls.find((c) => c.text === ' ok')!.x).toBeGreaterThan(calls.find((c) => c.text === '완료')!.x);
  });

  it('회귀(BUG-009): placeholder·라벨만 폴백 패밀리를 쓰는 문서도 그 패밀리를 싣는다 (같은 패밀리를 쓰는 Text가 없어도)', async () => {
    const { calls, factory } = captureText();
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    const cfg = { paper: factory, theme: createTheme({ font: { family: 'helvetica' } }), webFonts: { families: { NanumMyeongjo: bytes } } };
    await renderPdfToBytes(<Document><Page p={0}><TextField name="n" h={40} placeholder="Name 이름" /></Page></Document>, cfg);
    expect(calls.find((c) => c.text === '이름')!.font).toBe('NanumMyeongjo');
    calls.length = 0;
    await renderPdfToBytes(
      <Document><Page p={0}><ProgressBar h={30} showLabels labelSize={10} segments={[{ value: 1, color: '#2563EB', label: '완료 ok' }]} /></Page></Document>,
      cfg,
    );
    expect(calls.find((c) => c.text === '완료')!.font).toBe('NanumMyeongjo');
  });

  it('scanFontUsage: placeholder·라벨이 Latin뿐이면 기본 패밀리만, Latin 외 문자가 있으면 나머지 패밀리의 normal도 요구한다', () => {
    const keys = (tree: Parameters<typeof scanFontUsage>[0]) => [...scanFontUsage(tree, 'helvetica', ['KoFont']).keys()].sort();
    expect(keys(<Document><Page><ProgressBar h={30} showLabels segments={[{ value: 1, color: '#000', label: 'ok' }]} /></Page></Document>)).toEqual(['helvetica::normal']);
    expect(keys(<Document><Page><ProgressBar h={30} showLabels segments={[{ value: 1, color: '#000', label: '완료' }]} /></Page></Document>)).toEqual(['KoFont::normal', 'helvetica::normal']);
    // showLabels가 없으면 라벨을 그리지 않으므로 아무 글꼴도 요구하지 않는다
    expect(keys(<Document><Page><ProgressBar h={30} segments={[{ value: 1, color: '#000', label: '완료' }]} /></Page></Document>)).toEqual([]);
    expect(keys(<Document><Page><TextField name="a" h={40} placeholder="이름" /></Page></Document>)).toEqual(['KoFont::normal', 'helvetica::normal']);
    expect(keys(<Document><Page><TextField name="a" h={40} placeholder="Name" /></Page></Document>)).toEqual(['helvetica::normal']);
  });

  it('renderPdf 결과에 폴백 폰트가 임베드된다', async () => {
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    const r = await renderPdf(
      <Document><Page p={0}><Text font="helvetica">A 가 B</Text></Page></Document>,
      { webFonts: { families: { NanumMyeongjo: bytes } } },
    );
    expect(r.pageCount).toBe(1);
    const text = latin1(new Uint8Array(await r.blob.arrayBuffer()));
    expect(text).toContain('/FontFile2');
  });
});
