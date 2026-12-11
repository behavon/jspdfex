/**
 * renderPdf 세션 통합 테스트 (Node 환경, jspdf.node). 레거시 이슈 2·5 픽스, security/XMP, dispose, Box 배치 검증.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import {
  Col, Row, Text, Image, Svg, Custom, Document, Page, Flow, Table,
  renderPdf, renderPdfToBytes, clearSvgRasterCache,
  type SvgAdapter, type SvgRasterRequest, type Rect, type PdfRenderContext,
} from 'behavon-jspdfex';

const latin1 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return s;
};

/** 1×1 투명 PNG */
const PNG_1x1 = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));

const simpleDoc = (title?: string) =>
  Document({ title }, Page({ p: 40, gap: 8 }, Text('Hello behavon-jspdfex', { size: 20, bold: true }), Row({ gap: 8 }, Text('left'), Text('right'))));

afterEach(() => clearSvgRasterCache());

describe('renderPdfToBytes', () => {
  it('%PDF- 로 시작하는 바이트를 돌려준다', async () => {
    const bytes = await renderPdfToBytes(simpleDoc());
    expect(latin1(bytes.subarray(0, 5))).toBe('%PDF-');
    expect(latin1(bytes)).toContain('%%EOF');
  });

  it('Document props가 Info 사전에 들어간다', async () => {
    const text = latin1(await renderPdfToBytes(Document({ title: 'Quarterly', author: 'Ops' }, Page({}, Text('x')))));
    expect(text).toContain('/Title (Quarterly)');
    expect(text).toContain('/Author (Ops)');
  });

  it('루트가 Document가 아니거나 Page 외 자식이면 throw', async () => {
    await expect(renderPdfToBytes(Col({}, Text('x')))).rejects.toThrow(/root node must be <Document>/);
    await expect(renderPdfToBytes(Document({}, Col({}, Text('x'))))).rejects.toThrow(/must be <Page>/);
    await expect(renderPdfToBytes(Document({}))).rejects.toThrow(/at least one <Page>/);
  });
});

describe('renderPdf', () => {
  it('페이지 수와 PDF Blob을 돌려준다', async () => {
    const { blob, pageCount } = await renderPdf(Document({}, Page({}, Text('1')), Page({}, Text('2')), Page({}, Text('3'))));
    expect(pageCount).toBe(3);
    expect(blob.type).toBe('application/pdf');
    const text = latin1(new Uint8Array(await blob.arrayBuffer()));
    expect(text).toContain('/Count 3');
  });

  it('letter·landscape·[w,h] 용지와 jsPDFOptions 용지를 받는다', async () => {
    const a = latin1(await renderPdfToBytes(simpleDoc(), { paper: 'letter' }));
    // jsPDF는 정수를 '612.'처럼, 소수는 긴 부동소수로 쓴다
    expect(a).toMatch(/MediaBox \[0 0 612\.?0* 792\.?0*\]/);
    const b = latin1(await renderPdfToBytes(simpleDoc(), { paper: 'a4', orientation: 'landscape' }));
    expect(b).toMatch(/MediaBox \[0 0 841\.8[89]\d* 595\.2[78]\d*\]/);
    const c = latin1(await renderPdfToBytes(simpleDoc(), { paper: [300, 500] }));
    expect(c).toMatch(/MediaBox \[0 0 300\.?0* 500\.?0*\]/);
    const d = latin1(await renderPdfToBytes(simpleDoc(), { paper: { unit: 'mm', format: 'a5' } }));
    expect(d).toMatch(/MediaBox \[0 0 419\.5\d* 595\.2\d*\]/);
  });
});

describe('security / XMP (Phase 1 연결)', () => {
  it('security가 있으면 /Encrypt 사전이 생기고 본문이 평문으로 남지 않는다', async () => {
    const plain = latin1(await renderPdfToBytes(simpleDoc('Secret Title')));
    expect(plain).toContain('(Secret Title)');
    const enc = latin1(await renderPdfToBytes(simpleDoc('Secret Title'), { security: { userPassword: 'u', ownerPassword: 'o', permissions: ['print'] } }));
    expect(enc).toContain('/Encrypt');
    expect(enc).toContain('/Filter /Standard');
    expect(enc).not.toContain('(Secret Title)');
  });

  it('security와 paper 팩토리를 함께 쓰면 throw', async () => {
    await expect(renderPdfToBytes(simpleDoc(), { paper: () => new jsPDF(), security: { userPassword: 'x' } })).rejects.toThrow(/factory/);
  });

  it('xmpMetadata가 /Metadata 스트림으로 들어간다', async () => {
    const text = latin1(await renderPdfToBytes(simpleDoc(), { xmpMetadata: 'behavon-jspdfex-xmp-marker-2026' }));
    expect(text).toContain('/Type /Metadata /Subtype /XML');
    expect(text).toContain('behavon-jspdfex-xmp-marker-2026');
  });
});

describe('레이아웃 배치 (Custom rect로 관찰)', () => {
  function probe(): { rects: Rect[]; node: (w: number, h: number) => ReturnType<typeof Custom> } {
    const rects: Rect[] = [];
    return {
      rects,
      node: (w, h) => Custom({ w, h, paint: (_doc, rect) => { rects.push(rect); } }),
    };
  }

  it('Row justify="between": 첫 자식 x=0, 둘째 x=1200-100 (Virtual px)', async () => {
    const p = probe();
    await renderPdfToBytes(Document({}, Page({}, Row({ justify: 'between' }, p.node(100, 20), p.node(100, 20)))));
    expect(p.rects.map((r) => r.x)).toEqual([0, 1100]);
  });

  it('Col align="center" + padding: 자식이 가운데에 온다', async () => {
    const p = probe();
    await renderPdfToBytes(Document({}, Page({ p: 100 }, Col({ align: 'center' }, p.node(200, 20)))));
    // 내부 폭 1000, 자식 200 → x = 100 + (1000-200)/2 = 500
    expect(p.rects[0]).toEqual({ x: 500, y: 100, w: 200, h: 20 });
  });

  it('Col gap으로 y가 누적된다 (vbox 계승)', async () => {
    const p = probe();
    await renderPdfToBytes(Document({}, Page({ p: 0, gap: 10 }, p.node(50, 30), p.node(50, 30), p.node(50, 30))));
    expect(p.rects.map((r) => r.y)).toEqual([0, 40, 80]);
  });

  it('Custom paint의 doc은 jsPDF이고 tx로 unit 변환한다 (레거시 이슈 5: 입력은 모두 px)', async () => {
    let seen: { doc: unknown; ctx: PdfRenderContext | null } = { doc: null, ctx: null };
    await renderPdfToBytes(Document({}, Page({}, Custom({ h: 10, paint: (doc, _r, ctx) => { seen = { doc, ctx }; } }))));
    const doc = seen.doc as jsPDF;
    expect(typeof doc.addPage).toBe('function');
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(595.28, 2);
    expect(seen.ctx?.tx(1200)).toBeCloseTo(595.28, 2);
  });
});

describe('Text (레거시 이슈 2: 정렬 x는 엔진이 계산, jsPDF align은 항상 left)', () => {
  function captureText() {
    const calls: Array<{ text: string; x: number; y: number; opts: Record<string, unknown> }> = [];
    const factory = () => {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const orig = doc.text.bind(doc);
      (doc as unknown as { text: unknown }).text = (text: string, x: number, y: number, opts: Record<string, unknown>) => {
        calls.push({ text, x, y, opts });
        return orig(text, x, y, opts);
      };
      return doc;
    };
    return { calls, factory };
  }

  it('align="center"면 x가 (폭 - 텍스트폭)/2 이고 jsPDF에는 left로 넘긴다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Text('Hi', { align: 'center' }))), { paper: factory });
    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    expect(call.opts.align).toBe('left');
    const ratio = 595.28 / 1200;
    const probe = new jsPDF({ unit: 'pt', format: 'a4' });
    probe.setFont('helvetica', 'normal');
    probe.setFontSize(14 * ratio);
    const lw = probe.getTextWidth('Hi');
    expect(call.x).toBeCloseTo((595.28 - lw) / 2, 4);
  });

  it('align="right"면 x = 폭 - 텍스트폭', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Text('Hi', { align: 'right' }))), { paper: factory });
    const probe = new jsPDF({ unit: 'pt', format: 'a4' });
    probe.setFontSize(14 * (595.28 / 1200));
    expect(calls[0]!.x).toBeCloseTo(595.28 - probe.getTextWidth('Hi'), 4);
  });

  it('자동 줄바꿈과 maxLines 말줄임', async () => {
    const { calls, factory } = captureText();
    const long = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ');
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Col({ w: 300 }, Text(long, { maxLines: 2 })))), { paper: factory });
    expect(calls).toHaveLength(2);
    expect(calls[1]!.text.endsWith('...')).toBe(true);
    expect(calls[1]!.y).toBeGreaterThan(calls[0]!.y);
  });

  it('wrap=false는 \\n만 줄을 나눈다', async () => {
    const { calls, factory } = captureText();
    await renderPdfToBytes(Document({}, Page({ p: 0 }, Text('a b c\nd', { wrap: false }))), { paper: factory });
    expect(calls.map((c) => c.text)).toEqual(['a b c', 'd']);
  });
});

describe('Image / Svg (레거시 이슈 1·5, FAST 압축, Pre-Pass 캐시)', () => {
  it('Uint8Array PNG를 삽입하고 비율로 높이를 계산한다', async () => {
    const rects: Rect[] = [];
    const tree = Document({}, Page({ p: 0 }, Image({ src: PNG_1x1, w: 300 }), Custom({ h: 1, paint: (_d, r) => { rects.push(r); } })));
    const text = latin1(await renderPdfToBytes(tree));
    expect(text).toContain('/Subtype /Image');
    // 1×1 → 300×300 아래에 Custom이 온다
    expect(rects[0]!.y).toBe(300);
  });

  it('같은 alias 이미지는 1회만 저장된다 (이미지 객체 수가 1장일 때와 같다)', async () => {
    // 알파 PNG는 본체 + SMask 두 개의 /Subtype /Image 객체를 만들므로 절대값 대신 1장 문서와 비교한다
    const count = (s: string) => s.match(/\/Subtype \/Image/g)?.length ?? 0;
    const one = Document({}, Page({ p: 0 }, Image({ src: PNG_1x1, w: 10, h: 10, alias: 'dot' })));
    const two = Document({}, Page({ p: 0 }, Image({ src: PNG_1x1, w: 10, h: 10, alias: 'dot' }), Image({ src: PNG_1x1, w: 10, h: 10, alias: 'dot' })));
    const n1 = count(latin1(await renderPdfToBytes(one)));
    expect(n1).toBeGreaterThan(0);
    expect(count(latin1(await renderPdfToBytes(two)))).toBe(n1);
  });

  it('Svg mode="raster"는 Pre-Pass에서 어댑터로 1회 래스터화되고 세션 끝에 reset된다', async () => {
    const rasterize = vi.fn(async (_req: SvgRasterRequest) => PNG_1x1);
    const reset = vi.fn();
    const adapter: SvgAdapter = { rasterize, reset };
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/></svg>';
    const tree = Document({}, Page({ p: 0 }, Svg({ src: svg, w: 100, h: 50, mode: 'raster' }), Svg({ src: svg, w: 100, h: 50, mode: 'raster' })));
    const text = latin1(await renderPdfToBytes(tree, { svgAdapter: adapter }));
    expect(rasterize).toHaveBeenCalledTimes(1);
    expect(rasterize.mock.calls[0]![0]).toEqual({ svg, widthPx: 100, heightPx: 50, pixelRatio: 2 });
    expect(reset).toHaveBeenCalledTimes(1);
    expect(text).toContain('/Subtype /Image');

    // 공유 LRU 캐시 히트: 두 번째 세션은 어댑터를 호출하지 않는다
    await renderPdfToBytes(tree, { svgAdapter: adapter });
    expect(rasterize).toHaveBeenCalledTimes(1);
  });

  it('회귀(BUG-027): 해시가 같은 두 SVG(Aa/BB)를 같은 세션과 다음 세션에서 서로 다른 그림으로 래스터화한다', async () => {
    const mk = (t: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text>${t}</text></svg>`;
    const a = mk('Aa');
    const b = mk('BB');
    const PNG_A = Uint8Array.from([...PNG_1x1]);
    const PNG_B = Uint8Array.from([...PNG_1x1]);
    const rasterize = vi.fn(async (req: SvgRasterRequest) => (req.svg === a ? PNG_A : PNG_B));
    const adapter: SvgAdapter = { rasterize, reset: vi.fn() };
    const svg = (src: string) => Svg({ src, w: 37, h: 23, mode: 'raster' });
    // 같은 세션: 두 원문 모두 어댑터에 간다. 같은 원문 두 번은 한 번만 간다
    await renderPdfToBytes(Document({}, Page({ p: 0 }, svg(a), svg(b), svg(a))), { svgAdapter: adapter });
    expect(rasterize.mock.calls.map((c) => c[0].svg)).toEqual([a, b]);
    // 다음 세션: b만 있는 문서도 b의 PNG를 쓴다 (공유 캐시에서 a의 PNG를 꺼내지 않는다)
    const added: Uint8Array[] = [];
    const factory = () => {
      const d = new jsPDF({ unit: 'pt', format: 'a4' });
      const orig = d.addImage.bind(d) as (...args: unknown[]) => jsPDF;
      (d as unknown as { addImage: (...args: unknown[]) => jsPDF }).addImage = (...args: unknown[]) => {
        added.push(args[0] as Uint8Array);
        return orig(...args);
      };
      return d;
    };
    await renderPdfToBytes(Document({}, Page({ p: 0 }, svg(b))), { svgAdapter: adapter, paper: factory });
    expect(rasterize).toHaveBeenCalledTimes(2);
    expect(added).toEqual([PNG_B]);
    expect(added[0]).toBe(PNG_B);
  });

  it('회귀(BUG-028): 어댑터를 바꾸면 공유 캐시의 이전 어댑터 PNG를 쓰지 않는다. 같은 어댑터는 재사용한다', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><!-- bug-028 --><rect width="10" height="10"/></svg>';
    const tree = Document({}, Page({ p: 0 }, Svg({ src: svg, w: 41, h: 19, mode: 'raster' })));
    const A: SvgAdapter = { rasterize: vi.fn(async () => PNG_1x1), reset: vi.fn() };
    const B: SvgAdapter = { rasterize: vi.fn(async () => PNG_1x1), reset: vi.fn() };
    await renderPdfToBytes(tree, { svgAdapter: A });
    await renderPdfToBytes(tree, { svgAdapter: B });
    expect(A.rasterize).toHaveBeenCalledTimes(1);
    expect(B.rasterize).toHaveBeenCalledTimes(1);
    await renderPdfToBytes(tree, { svgAdapter: A });
    await renderPdfToBytes(tree, { svgAdapter: B });
    expect(A.rasterize).toHaveBeenCalledTimes(1);
    expect(B.rasterize).toHaveBeenCalledTimes(1);
  });

  it('회귀(BUG-012): paper 팩토리가 Letter 문서를 만들 때 orientation만 준 Page는 Letter 가로다 (A4 가로가 아니다)', async () => {
    const factory = () => new jsPDF({ unit: 'pt', format: 'letter', compress: false });
    const text = latin1(await renderPdfToBytes(Document({}, Page({ p: 0 }, Text('a')), Page({ p: 0, orientation: 'landscape' }, Text('b'))), { paper: factory }));
    const boxes = [...text.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Math.round(Number(m[1])), Math.round(Number(m[2]))]);
    expect(boxes).toEqual([[612, 792], [792, 612]]);
  });

  it('회귀(BUG-011): 트리 밖에서 만들어지는 Svg(Flow header·footer·watermark 빌더, Table cell)도 그리기 전에 래스터화된다', async () => {
    const rasterize = vi.fn(async (_req: SvgRasterRequest) => PNG_1x1);
    const reset = vi.fn();
    const mk = (id: string, w: number) => Svg({ src: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><!-- late-${id} --><rect width="10" height="10"/></svg>`, w, h: 10, mode: 'raster' });
    const tree = Document(
      {},
      Flow(
        { margin: 40, header: () => mk('header', 11), footer: () => mk('footer', 12), watermark: () => mk('watermark', 13) },
        Table({ data: [{ k: 1 }, { k: 2 }], columns: [{ header: 'h', cell: () => mk('cell', 14), footer: () => mk('foot', 15) }] }),
      ),
    );
    const text = latin1(await renderPdfToBytes(tree, { svgAdapter: { rasterize, reset } }));
    expect(rasterize.mock.calls.map((c) => c[0].widthPx).sort()).toEqual([11, 12, 13, 14, 15]);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(text).toContain('/Subtype /Image');
  });

  it('회귀(BUG-032): SVG 래스터 뒤 문서 생성이 실패해도 reset을 한 번 부르고 원래 오류를 던진다', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><!-- bug-032 --><rect width="1" height="1"/></svg>';
    const tree = Document({}, Page({}, Svg({ src: svg, w: 3, h: 3, mode: 'raster' })));
    const a: SvgAdapter = { rasterize: vi.fn(async () => PNG_1x1), reset: vi.fn() };
    await expect(renderPdfToBytes(tree, { svgAdapter: a, paper: () => { throw new Error('factory boom'); } })).rejects.toThrow('factory boom');
    expect(a.reset).toHaveBeenCalledTimes(1);
    const b: SvgAdapter = { rasterize: vi.fn(async () => PNG_1x1), reset: vi.fn() };
    await expect(renderPdfToBytes(tree, { svgAdapter: b, paper: () => new jsPDF(), security: { userPassword: 'x' } })).rejects.toThrow(/encryption to your own jsPDF factory/);
    expect(b.reset).toHaveBeenCalledTimes(1);
  });

  it('어댑터가 던진 오류는 그대로 전파되고 reset은 한 번 불린다', async () => {
    const bad: SvgAdapter = { rasterize: vi.fn(async () => { throw new Error('boom'); }), reset: vi.fn() };
    await expect(renderPdfToBytes(Document({}, Page({}, Svg({ src: '<svg/>', w: 1, h: 1, mode: 'raster' }))), { svgAdapter: bad })).rejects.toThrow('boom');
    expect(bad.reset).toHaveBeenCalledTimes(1);
  });
});
