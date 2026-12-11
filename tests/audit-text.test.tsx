/**
 * 감사 — src/nodes/text.ts (Text / RichText / Footnote 마커): 값 수준 검증.
 * 기대값은 문서(docs/ko/13-text.md, 14-rich-text.md, 15-footnote.md)와 손 계산으로 독립 도출한다.
 *  - 기본 테마: size 14, lineHeight 1.38 → 줄 높이 19.32px
 *  - Helvetica AFM Ascender 718 → ascent 0.718
 *  - 줄 상자 안 em 박스는 상하 균등 여백: 베이스라인 = (h − size)/2 + size × 0.718
 *  - A4: ratio = 595.28/1200, 페이지 높이 = 841.89/ratio = 1697.10px
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { Document, Page, Flow, Col, Row, Text, Footnote, Table, Custom, renderPdf, renderPdfToBytes } from 'behavon-jspdfex';
import { latin1, RAW, makeProbe, makePageProbe } from './helpers';

const RATIO = 595.28 / 1200;
const PAGE_H_PX = 841.89 / RATIO;
const ASCENT = 0.718;
const LH = 1.38;
const LINE14 = 14 * LH; // 19.32
const baselineOf = (size: number, lh = LH) => ((size * lh - size) / 2) + size * ASCENT;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** 한글 글리프가 든 저장소 안 TTF (examples/assets/fonts, OFL). 저장소 밖 경로를 읽으면 다른 PC·CI에서 이 테스트들이 건너뛰어진다 */
const KO_TTF = new URL('../examples/assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url);

interface TextCall { text: string; x: number; y: number; size: number; font: string; style: string; page: number }
interface LineCall { x1: number; y1: number; x2: number; y2: number }

/** 출력 jsPDF의 text()/line() 호출을 pt 단위(상단 원점)로 기록한다 */
function capture() {
  const calls: TextCall[] = [];
  const lines: LineCall[] = [];
  const factory = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: false });
    const origText = doc.text.bind(doc);
    (doc as unknown as { text: unknown }).text = (text: string, x: number, y: number, opts: Record<string, unknown>) => {
      const f = doc.getFont();
      calls.push({ text, x, y, size: doc.getFontSize(), font: f.fontName, style: f.fontStyle, page: doc.getCurrentPageInfo().pageNumber });
      return origText(text, x, y, opts);
    };
    const origLine = doc.line.bind(doc);
    (doc as unknown as { line: unknown }).line = (x1: number, y1: number, x2: number, y2: number, style?: string) => {
      lines.push({ x1, y1, x2, y2 });
      return origLine(x1, y1, x2, y2, style);
    };
    return doc;
  };
  return { calls, lines, factory };
}

/** 독립 측정: 라이브러리를 거치지 않은 jsPDF 표준 helvetica 폭 (Virtual px) */
function widthPx(text: string, sizePx = 14, style = 'normal'): number {
  const probe = new jsPDF({ unit: 'pt', format: 'a4' });
  probe.setFont('helvetica', style);
  probe.setFontSize(sizePx * RATIO);
  return probe.getTextWidth(text) / RATIO;
}

/** 독립 탐욕 줄바꿈 (문서: "부모가 주는 너비에 맞춰 자동으로 줄을 바꾸고") */
function greedyLines(words: string[], maxW: number, sizePx = 14): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (!cur || widthPx(cand, sizePx) <= maxW + 0.01) cur = cand;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}

const ys = (calls: TextCall[]) => Array.from(new Set(calls.map((c) => r2(c.y))));

describe('(a) 측정 높이 = 줄 수 × size × lineHeight', () => {
  it('한 줄: 14 × 1.38 = 19.32', async () => {
    const p = makeProbe();
    await renderPdfToBytes(<Document><Page p={0}><Col gap={0}><Text>one line</Text>{p.box('after')}</Col></Page></Document>, RAW);
    expect(p.rects.get('after')!.y).toBe(19.32);
  });

  it('\\n 3줄(빈 줄 포함): 3 × 19.32 = 57.96', async () => {
    const p = makeProbe();
    await renderPdfToBytes(<Document><Page p={0}><Col gap={0}><Text>{'a\n\nb'}</Text>{p.box('after')}</Col></Page></Document>, RAW);
    expect(p.rects.get('after')!.y).toBe(57.96);
  });

  it('명시 lineHeight: size 20 × 1.5 × 3줄 = 90', async () => {
    const p = makeProbe();
    await renderPdfToBytes(<Document><Page p={0}><Col gap={0}><Text size={20} lineHeight={1.5}>{'a\nb\nc'}</Text>{p.box('after')}</Col></Page></Document>, RAW);
    expect(p.rects.get('after')!.y).toBe(90);
  });

  it('자동 줄바꿈 9단어 → 한 줄 3단어 → 3줄 = 57.96, 각 줄 내용은 독립 탐욕 줄바꿈과 같다', async () => {
    const word = 'aaaa';
    const w3 = widthPx(`${word} ${word} ${word}`);
    const colW = w3 + 0.5;
    const words = Array.from({ length: 9 }, () => word);
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0} w={colW}><Text>{words.join(' ')}</Text>{p.box('after')}</Col></Page></Document>,
      { paper: factory },
    );
    expect(p.rects.get('after')!.y).toBe(57.96);
    expect(calls.map((c) => c.text)).toEqual(greedyLines(words, colW));
    expect(calls.map((c) => c.text)).toEqual([`${word} ${word} ${word}`, `${word} ${word} ${word}`, `${word} ${word} ${word}`]);
    expect(calls[0]!.y).toBeCloseTo(baselineOf(14) * RATIO, 3);
    expect(calls[1]!.y - calls[0]!.y).toBeCloseTo(LINE14 * RATIO, 3);
    expect(calls[2]!.y - calls[1]!.y).toBeCloseTo(LINE14 * RATIO, 3);
  });

  it('(h) 빈 문자열 / 공백만: 빈 줄 하나 높이(19.32)로 측정된다 (문서 미규정 — 동작 기록)', async () => {
    const p = makeProbe();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0}><Text>{''}</Text>{p.box('e')}<Text>{'   '}</Text>{p.box('s')}</Col></Page></Document>,
      RAW,
    );
    expect(p.rects.get('e')!.y).toBe(19.32);
    expect(p.rects.get('s')!.y).toBe(19.32 + 20 + 19.32);
  });
});

describe('(b) maxW보다 긴 단어', () => {
  const long = 'Supercalifragilisticexpialidocious';

  it('글자 단위로 끊지 않고 한 줄로 그대로 그린다(넘침): 1줄, x=0, 높이 19.32', async () => {
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0} w={60}><Text>{long}</Text>{p.box('after')}</Col></Page></Document>,
      { paper: factory, onOverflow: () => {} },
    );
    expect(widthPx(long)).toBeGreaterThan(60);
    expect(calls.map((c) => c.text)).toEqual([long]);
    expect(calls[0]!.x).toBeCloseTo(0, 4);
    expect(p.rects.get('after')!.y).toBe(19.32);
  });

  it('회귀: wrap=true에서 상자보다 넓은 단어가 넘쳐도 HORIZONTAL_OVERFLOW가 보고되지 않는다 (31-overflow-diagnostics.md: "넘침 … 진단을 기록합니다")', async () => {
    const r = await renderPdf(<Document><Page p={0}><Col w={60}><Text>{long}</Text></Col></Page></Document>, { ...RAW, onOverflow: () => {} });
    const h = r.diagnostics.filter((d) => d.code === 'HORIZONTAL_OVERFLOW');
    expect(h.length).toBe(1);
    expect(h[0]!.measuredSize).toBeCloseTo(widthPx(long), 1);
    expect(h[0]!.limitSize).toBe(60);
  });

  it('wrap=false: 넓은 줄은 HORIZONTAL_OVERFLOW를 보고하고 measuredSize = 줄 폭', async () => {
    const s = 'a long line of text here';
    const r = await renderPdf(<Document><Page p={0}><Col w={100}><Text wrap={false}>{s}</Text></Col></Page></Document>, { ...RAW, onOverflow: () => {} });
    const h = r.diagnostics.filter((d) => d.code === 'HORIZONTAL_OVERFLOW');
    expect(h.length).toBe(1);
    expect(h[0]!.measuredSize).toBeCloseTo(widthPx(s), 1);
    expect(h[0]!.limitSize).toBe(100);
  });

  it('한글은 글자 사이 어디서나 줄을 바꾼다: 3글자 폭 Col에 7글자 → 3줄(3·3·1), 높이 57.96', async () => {
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    const probe = new jsPDF({ unit: 'pt', format: 'a4' });
    probe.addFileToVFS('P.ttf', latin1(bytes));
    probe.addFont('P.ttf', 'NanumMyeongjo', 'normal');
    probe.setFont('NanumMyeongjo', 'normal');
    probe.setFontSize(14 * RATIO);
    const w3 = probe.getTextWidth('가나다') / RATIO;
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0} w={w3 + 0.5}><Text size={14}>가나다라마바사</Text>{p.box('after')}</Col></Page></Document>,
      { paper: factory, webFonts: { families: { NanumMyeongjo: bytes } } },
    );
    expect(calls.map((c) => c.text)).toEqual(['가나다', '라마바', '사']);
    expect(p.rects.get('after')!.y).toBe(57.96);
  });
});

describe('줄을 끊을 수 없는 자리 (BUG-007·BUG-008)', () => {
  /** 줄별로 그려진 글자를 이어 붙인다 */
  const linesOf = (calls: TextCall[]) => ys(calls).map((y) => calls.filter((c) => r2(c.y) === y).map((c) => c.text).join(''));
  const render = async (w: number, body: unknown, cfg: Record<string, unknown> = {}) => {
    const { calls, factory } = capture();
    await renderPdfToBytes(<Document><Page p={0}><Col w={w}>{body as never}</Col></Page></Document>, { paper: factory, onOverflow: () => {}, ...cfg });
    return linesOf(calls);
  };

  it('다른 런의 마침표는 앞 낱말과 함께 다음 줄로 간다 (마침표만 넘어가지 않는다)', async () => {
    const w = widthPx('aaaa bbbb') + 0.5;
    expect(widthPx('aaaa bbbb.')).toBeGreaterThan(w);
    expect(await render(w, <Text size={14}>aaaa bbbb<Text bold>.</Text></Text>)).toEqual(['aaaa', 'bbbb.']);
  });

  it('런이 섞인 한 낱말(H₂O 꼴)은 가운데에서 갈리지 않는다', async () => {
    const w = widthPx('aaaa H') + 0.5;
    expect(await render(w, <Text size={14}>aaaa H<Text bold>2</Text>O</Text>)).toEqual(['aaaa', 'H2O']);
  });

  it('공백이 사이에 있으면 런 경계에서 끊을 수 있다 (붙이는 규칙이 공백을 넘지 않는다)', async () => {
    const w = widthPx('aaaa bbbb') + 0.5;
    expect(await render(w, <Text size={14}>aaaa bbbb <Text bold>cc</Text></Text>)).toEqual(['aaaa bbbb', 'cc']);
  });

  it('줄바꿈 금지 공백(U+00A0)에서는 갈리지 않고, 공백 폭은 그대로 차지한다', async () => {
    const w = widthPx('aaaa 10') + 0.5;
    expect(await render(w, <Text size={14}>{'aaaa 10\u00a0km'}</Text>)).toEqual(['aaaa', '10 km']);
    // 보통 공백이면 같은 폭에서 갈린다
    expect(await render(w, <Text size={14}>{'aaaa 10 km'}</Text>)).toEqual(['aaaa 10', 'km']);
  });

  it('붙은 묶음이 줄 전체면 원래대로 그 앞에서 끊는다 (무한 반복·빈 줄 없음)', async () => {
    const w = widthPx('aaaa') + 0.5;
    expect(await render(w, <Text size={14}>aaaa<Text bold>bbbb</Text></Text>)).toEqual(['aaaa', 'bbbb']);
  });

  it('한글 뒤 마침표·닫는 괄호는 줄 첫머리에 오지 않고, 여는 괄호는 줄 끝에 남지 않는다', async () => {
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    const probe = new jsPDF({ unit: 'pt', format: 'a4' });
    probe.addFileToVFS('P.ttf', latin1(bytes));
    probe.addFont('P.ttf', 'NanumMyeongjo', 'normal');
    probe.setFont('NanumMyeongjo', 'normal');
    probe.setFontSize(14 * RATIO);
    const wOf = (t: string) => probe.getTextWidth(t) / RATIO;
    const cfg = { webFonts: { families: { NanumMyeongjo: bytes } } };
    // '가나다라'까지 들어가는 폭: 마침표가 넘치면 '라'를 데리고 내려간다
    expect(await render(wOf('가나다라') + 0.5, <Text size={14}>가나다라.</Text>, cfg)).toEqual(['가나다', '라.']);
    expect(await render(wOf('가나다(') + 0.5, <Text size={14}>가나다(라마)</Text>, cfg)).toEqual(['가나다', '(라마)']);
  });
});

describe('(c) align center / right x 좌표', () => {
  it('center: x = (400 − 폭)/2, right: x = 400 − 폭; 줄마다 독립', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={400} gap={0}>
        <Text align="center">{'Hello\nHi'}</Text>
        <Text align="right">{'Hello\nHi'}</Text>
      </Col></Page></Document>,
      { paper: factory },
    );
    expect(calls.map((c) => c.text)).toEqual(['Hello', 'Hi', 'Hello', 'Hi']);
    expect(calls[0]!.x).toBeCloseTo(((400 - widthPx('Hello')) / 2) * RATIO, 3);
    expect(calls[1]!.x).toBeCloseTo(((400 - widthPx('Hi')) / 2) * RATIO, 3);
    expect(calls[2]!.x).toBeCloseTo((400 - widthPx('Hello')) * RATIO, 3);
    expect(calls[3]!.x).toBeCloseTo((400 - widthPx('Hi')) * RATIO, 3);
  });

  it('(i) 혼합 굵기 측정 = 그리기: bold "Hello" 뒤 공백(normal) 뒤 "World"의 x', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Text size={14}><Text bold>Hello</Text>{' World'}</Text></Page></Document>,
      { paper: factory },
    );
    expect(calls.map((c) => c.text)).toEqual(['Hello', 'World']);
    expect(calls[0]!.style).toBe('bold');
    expect(calls[1]!.x).toBeCloseTo((widthPx('Hello', 14, 'bold') + widthPx(' ')) * RATIO, 3);
  });

  it('valign="middle" in Row h=64: 베이스라인 y = (64−19.32)/2 + 12.712', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(<Document><Page p={0}><Row h={64}><Text valign="middle">mid</Text></Row></Page></Document>, { paper: factory });
    expect(calls[0]!.y).toBeCloseTo(((64 - LINE14) / 2 + baselineOf(14)) * RATIO, 3);
  });
});

describe('(d) maxLines / ellipsis', () => {
  const words = Array.from({ length: 30 }, (_, i) => `w${i}`);

  it('maxLines=2: 줄 수 2, 첫 줄은 그대로, 마지막 줄은 "..."로 끝나고 폭 ≤ 300, 높이 38.64', async () => {
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={300} gap={0}><Text maxLines={2}>{words.join(' ')}</Text>{p.box('after')}</Col></Page></Document>,
      { paper: factory },
    );
    const expected = greedyLines(words, 300);
    expect(expected.length).toBeGreaterThan(2);
    expect(calls.length).toBe(2);
    expect(calls[0]!.text).toBe(expected[0]);
    expect(calls[1]!.text.endsWith('...')).toBe(true);
    expect(widthPx(calls[1]!.text)).toBeLessThanOrEqual(300.01);
    // 둘째 줄은 첫 줄 다음 단어부터 이어지는 원문 일부 + '...'
    expect(words.join(' ').includes(calls[1]!.text.slice(0, -3).trimEnd())).toBe(true);
    expect(calls[1]!.text.startsWith(words[expected[0]!.split(' ').length]!)).toBe(true);
    expect(p.rects.get('after')!.y).toBe(38.64);
  });

  it('회귀: 말줄임이 마지막 단어를 자를 때 그 앞 공백까지 폭에 넣는다 — 상자 폭 200~320 전부에서 그려진 줄 ≤ maxW, 진단 없음', async () => {
    const sentence = 'This sentence is much longer than the card and wraps onto several lines. With maxLines it stops early.';
    const { calls, factory } = capture();
    const overflows: number[] = [];
    for (let w = 200; w <= 320; w++) {
      calls.length = 0;
      const m = await renderPdf(
        <Document><Page p={0}><Col w={w}><Text maxLines={1}>{sentence}</Text></Col></Page></Document>,
        { paper: factory, onOverflow: () => {} },
      );
      expect(calls.length, `w=${w}`).toBe(1);
      if (widthPx(calls[0]!.text) > w + 0.01 || m.diagnostics.length > 0) overflows.push(w);
    }
    expect(overflows).toEqual([]);
  });

  it('ellipsis="…": 마지막 줄이 "…"로 끝난다', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={300}><Text maxLines={2} ellipsis="…">{words.join(' ')}</Text></Col></Page></Document>,
      { paper: factory },
    );
    expect(calls.length).toBe(2);
    expect(calls[1]!.text.endsWith('…')).toBe(true);
    expect(widthPx(calls[1]!.text)).toBeLessThanOrEqual(300.01);
  });

  it('들어맞으면 바뀌지 않는다 (13-text.md: "글이 이미 들어맞으면 아무것도 바뀌지 않습니다")', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(<Document><Page p={0}><Col w={300}><Text maxLines={2}>{'a\nb'}</Text></Col></Page></Document>, { paper: factory });
    expect(calls.map((c) => c.text)).toEqual(['a', 'b']);
  });

  it('회귀: maxLines가 \\n 줄들을 합칠 때 넣는 공백의 폭이 0이어서 align="right" 줄이 오른쪽 가장자리를 공백 폭만큼 넘는다', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={400}><Text align="right" maxLines={2}>{'a\nb\nc'}</Text></Col></Page></Document>,
      { paper: factory },
    );
    expect(calls.map((c) => c.text)).toEqual(['a', 'b c...']);
    const rightEdge = calls[1]!.x / RATIO + widthPx('b c...');
    expect(rightEdge).toBeCloseTo(400, 2);
  });

  it('회귀: ellipsis="" + maxLines=1: 합칠 때 넣는 공백이 0폭이면 다음 줄 첫 단어가 붙어 그려진 문자열이 maxW를 넘는다', async () => {
    // 상자 폭을 실측 폭으로 정한다: head+"i"는 들어가지만 head+" i"는 공백 폭만큼 넘는다 → "i"는 둘째 줄로 내려간다
    const head = 'aaaaaaaaaaaa';
    const maxW = Math.round((widthPx(`${head}i`) + 1) * 100) / 100;
    expect(widthPx(`${head} i`)).toBeGreaterThan(maxW + 0.01);
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={maxW}><Text maxLines={1} ellipsis="">{`${head} i i i i i i`}</Text></Col></Page></Document>,
      { paper: factory },
    );
    expect(calls.length).toBe(1);
    expect(widthPx(calls[0]!.text)).toBeLessThanOrEqual(maxW + 0.01);
  });
});

describe('(e) 혼합 크기 스팬 줄 높이·베이스라인', () => {
  it('14 + 28 스팬 한 줄: 높이 = 28 × 1.38 = 38.64, 두 런의 베이스라인 y 동일 = (38.64−28)/2 + 28×0.718', async () => {
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0}><Text size={14}>{'small '}<Text size={28}>BIG</Text>{' end'}</Text>{p.box('after')}</Col></Page></Document>,
      { paper: factory },
    );
    expect(p.rects.get('after')!.y).toBe(38.64);
    expect(calls.map((c) => c.text)).toEqual(['small', 'BIG', 'end']);
    expect(ys(calls).length).toBe(1);
    expect(calls[0]!.y).toBeCloseTo(baselineOf(28) * RATIO, 3);
    expect(calls[1]!.x).toBeCloseTo(widthPx('small ') * RATIO, 3);
    // ' end' 는 부모 런(14px)이므로 공백 폭도 14px 기준
    expect(calls[2]!.x).toBeCloseTo((widthPx('small ') + widthPx('BIG', 28) + widthPx(' ')) * RATIO, 3);
  });

  it('두 줄: 작은 줄 19.32 + 큰 줄 38.64 = 57.96, 둘째 줄 베이스라인 = 19.32 + 25.424', async () => {
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0}><Text size={14}>{'a\n'}<Text size={28}>B</Text></Text>{p.box('after')}</Col></Page></Document>,
      { paper: factory },
    );
    expect(p.rects.get('after')!.y).toBe(57.96);
    expect(calls[0]!.y).toBeCloseTo(baselineOf(14) * RATIO, 3);
    expect(calls[1]!.y).toBeCloseTo((LINE14 + baselineOf(28)) * RATIO, 3);
  });

  it("(j) Row align='baseline': Text 14와 28의 베이스라인 y가 같고 = 25.424px, Row 높이 38.64", async () => {
    const p = makeProbe();
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={0}><Col gap={0}>
        <Row align="baseline" gap={0}><Text size={14}>x</Text><Text size={28}>Y</Text></Row>
        {p.box('after')}
      </Col></Page></Document>,
      { paper: factory },
    );
    expect(ys(calls).length).toBe(1);
    expect(calls[0]!.y).toBeCloseTo(baselineOf(28) * RATIO, 3);
    expect(p.rects.get('after')!.y).toBe(38.64);
  });
});

describe('(f) Text breakPolicy="split"이 Flow 페이지를 넘는다', () => {
  it('200줄 → 83 + 83 + 34, 줄 중복·누락 없음, 2페이지 첫 줄 y = 40 + 12.712, 뒤 블록은 3페이지 y = 40 + 34×19.32', async () => {
    const lines = Array.from({ length: 200 }, (_, i) => `L${i + 1}`);
    const perPage = Math.floor((PAGE_H_PX - 80) / LINE14);
    expect(perPage).toBe(83);
    const p = makePageProbe();
    const { calls, factory } = capture();
    const r = await renderPdf(
      <Document><Flow margin={40} gap={0}><Text breakPolicy="split">{lines.join('\n')}</Text>{p.box('after')}</Flow></Document>,
      { paper: factory },
    );
    expect(r.pageCount).toBe(3);
    const byPage = [1, 2, 3].map((pg) => calls.filter((c) => c.page === pg).map((c) => c.text));
    expect(byPage.map((l) => l.length)).toEqual([83, 83, 34]);
    expect(byPage.flat()).toEqual(lines);
    const p2first = calls.find((c) => c.page === 2)!;
    expect(p2first.text).toBe('L84');
    expect(p2first.y).toBeCloseTo((40 + baselineOf(14)) * RATIO, 3);
    expect(p.page('after')).toBe(3);
    expect(p.hits.get('after')![0]!.rect.y).toBe(r2(40 + 34 * LINE14));
  });
});

describe('(g) Footnote 번호·마커·하단 배치', () => {
  it('두 Text의 각주는 문서 순서로 1·2·3, 마커는 단어 바로 뒤(x = 단어 폭), 블록은 Page 하단 패딩 안', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={40}>
        <Text size={14}>a<Footnote>A</Footnote>{' '}b<Footnote>B</Footnote></Text>
        <Text size={14}>c<Footnote>C</Footnote></Text>
      </Page></Document>,
      { paper: factory },
    );
    const texts = calls.map((c) => c.text);
    expect(texts.slice(0, 6)).toEqual(['a', '¹', 'b', '²', 'c', '³']);
    expect(calls[1]!.x).toBeCloseTo((40 + widthPx('a')) * RATIO, 3);
    expect(calls[1]!.size).toBeCloseTo(14 * RATIO, 6);
    expect(calls[1]!.y).toBeCloseTo(calls[0]!.y, 6);
    const notes = calls.filter((c) => /^\d\.$/.test(c.text));
    expect(notes.map((c) => c.text)).toEqual(['1.', '2.', '3.']);
    // 각주 블록: pt 6 + 3줄 × (11 × 1.3) + gap 3 × 2 = 54.9px, y = 1697.10 − 40 − 54.9
    const fh = 6 + 3 * 11 * 1.3 + 2 * 3;
    const firstBase = PAGE_H_PX - 40 - fh + 6 + baselineOf(11, 1.3);
    expect(notes[0]!.y).toBeCloseTo(firstBase * RATIO, 2);
    expect(notes[1]!.y - notes[0]!.y).toBeCloseTo((11 * 1.3 + 3) * RATIO, 3);
    expect(notes[0]!.size).toBeCloseTo(11 * RATIO, 6);
    expect(notes[0]!.x).toBeCloseTo(40 * RATIO, 3);
    const a = calls.find((c) => c.text === 'A')!;
    expect(a.x).toBeCloseTo((40 + widthPx('1. ', 11)) * RATIO, 3);
  });

  it('회귀(BUG-013): Table의 cell 함수 안 각주도 본문이 쪽 아래에 나오고, 번호는 재측정에도 문서 순서 그대로다', async () => {
    const { calls, factory } = capture();
    const cell = vi.fn((r: { v: string; note: string }) => <Text>{r.v}<Footnote>{r.note}</Footnote></Text>);
    await renderPdfToBytes(
      <Document><Flow margin={40}>
        <Text>before<Footnote>F0</Footnote></Text>
        <Table data={[{ v: 'r1', note: 'N1' }, { v: 'r2', note: 'N2' }]} columns={[{ header: 'h', cell }]} />
        <Text>after<Footnote>F3</Footnote></Text>
      </Flow></Document>,
      { paper: factory },
    );
    const texts = calls.map((c) => c.text);
    // 본문의 마커: before¹ r1² r2³ after + (helvetica에 ⁴가 없어 작은 숫자 4)
    expect(texts.filter((t) => ['¹', '²', '³', '4'].includes(t))).toEqual(['¹', '²', '³', '4']);
    // 쪽 아래 각주 블록에 네 본문이 번호 순서대로 있다
    expect(calls.filter((c) => /^\d\.$/.test(c.text)).map((c) => c.text)).toEqual(['1.', '2.', '3.', '4.']);
    const order = ['F0', 'N1', 'N2', 'F3'].map((t) => texts.indexOf(t));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    // cell 함수는 행마다 한 번만 불린다 (측정이 여러 번 돌아도 같은 노드를 쓴다)
    expect(cell).toHaveBeenCalledTimes(2);
  });

  it('회귀(BUG-020): maxLines로 잘려 표시가 안 보이는 각주는 쪽 아래에 나오지 않고, 번호도 다음 각주가 이어 받는다', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={40}>
        <Text size={14}>a<Footnote>FA</Footnote></Text>
        <Col w={120}><Text size={14} maxLines={1}>bbbb<Footnote>FB</Footnote> cccc dddd eeee ffff<Footnote>CUT</Footnote></Text></Col>
        <Text size={14}>z<Footnote>FZ</Footnote></Text>
      </Page></Document>,
      { paper: factory },
    );
    const texts = calls.map((c) => c.text);
    expect(texts).not.toContain('CUT');
    // 본문 표시: a¹ bbbb² … z³ (잘린 각주가 3을 차지하지 않는다)
    expect(texts.filter((t) => ['¹', '²', '³'].includes(t))).toEqual(['¹', '²', '³']);
    expect(calls.filter((c) => /^\d\.$/.test(c.text)).map((c) => c.text)).toEqual(['1.', '2.', '3.']);
    expect(['FA', 'FB', 'FZ'].every((t) => texts.includes(t))).toBe(true);
  });

  it('회귀(BUG-020): 넓은 폭으로 먼저 재어 번호가 굳은 뒤 좁은 폭에서 잘린 각주도 번호를 차지하지 않는다 (Table 셀)', async () => {
    // Table은 셀을 표 폭으로 한 번 잰 뒤(이때 CUT=1, FZ=2, FY=3) 열 폭 120으로 다시 잰다. 120에서는 maxLines=1에 CUT의 표시가 잘린다
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={40}>
        <Table data={[{ a: 1 }]} columns={[
          { header: 'A', w: 120, cell: () => <Text size={14} maxLines={1}>bbbb cccc dddd eeee ffff<Footnote>CUT</Footnote></Text> },
          { header: 'B', w: 200, cell: () => <Text size={14}>z<Footnote>FZ</Footnote></Text> },
        ]} />
        <Text size={14}>y<Footnote>FY</Footnote></Text>
      </Page></Document>,
      { paper: factory },
    );
    const texts = calls.map((c) => c.text);
    expect(texts).not.toContain('CUT');
    expect(texts.filter((t) => ['¹', '²', '³'].includes(t))).toEqual(['¹', '²']);
    expect(calls.filter((c) => /^\d\.$/.test(c.text)).map((c) => c.text)).toEqual(['1.', '2.']);
    expect(texts.indexOf('FZ')).toBeGreaterThan(-1);
    expect(texts.indexOf('FY')).toBeGreaterThan(texts.indexOf('FZ'));
  });

  it('4번째 마커(helvetica에 ⁴ 없음)는 0.62배 숫자를 0.38×size 올려 그린다', async () => {
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={40}>
        <Text size={14}>a<Footnote>A</Footnote>b<Footnote>B</Footnote>c<Footnote>C</Footnote>d<Footnote>D</Footnote></Text>
      </Page></Document>,
      { paper: factory },
    );
    const d = calls.find((c) => c.text === 'd')!;
    const m4 = calls[calls.indexOf(d) + 1]!;
    expect(m4.text).toBe('4');
    expect(m4.size).toBeCloseTo(14 * 0.62 * RATIO, 6);
    expect(d.y - m4.y).toBeCloseTo(14 * 0.38 * RATIO, 3);
  });

  it('Flow에서 분할된 Text의 각주: 각주 높이(20.3)가 1페이지에 확보되어 82줄만 들어가고, 마커는 2페이지·각주 블록은 1페이지(15-footnote.md 문서화된 제한)', async () => {
    const lines = Array.from({ length: 100 }, (_, i) => `L${i + 1}`);
    const NL = String.fromCharCode(10);
    const { calls, factory } = capture();
    await renderPdf(
      <Document><Flow margin={40} gap={0}>
        <Text breakPolicy="split">{lines.slice(0, 90).join(NL)}<Footnote>F</Footnote>{NL + lines.slice(90).join(NL)}</Text>
      </Flow></Document>,
      { paper: factory },
    );
    // 15-footnote.md "그 외에 나뉜 노드는 모든 각주가 그 노드의 첫 페이지로 갑니다": 각주는 첫 조각(1페이지)에 예약된다
    const footH = 6 + 11 * 1.3; // 20.3
    const perPage1 = Math.floor((PAGE_H_PX - 80 - footH) / LINE14);
    expect(perPage1).toBe(82);
    const body = calls.filter((c) => /^L\d+$/.test(c.text));
    expect(body.filter((c) => c.page === 1).length).toBe(82);
    expect(body.map((c) => c.text)).toEqual(lines);
    const marker = calls.find((c) => c.text === '¹')!;
    expect(marker.page).toBe(2);
    const note = calls.find((c) => c.text === '1.')!;
    expect(note.page).toBe(1);
  });

  it('회귀: 각주 수렴 루프에서 예약보다 실제 각주가 작아지면 각주 상자를 실제 높이로 줄여 바닥글 바로 위에 붙인다 (1페이지 각주 1개 = 2페이지 각주 1개 위치)', async () => {
    const { calls, factory } = capture();
    const contentH = PAGE_H_PX - 80;
    const foot2 = 6 + 2 * 11 * 1.3; // 각주 2개 블록 34.6 (Col pt 6 + caption 11×1.3 두 줄)
    // a+필러 = 콘텐츠 − foot2 − 9: 각주 2개를 예약해도 a·필러는 남고, c(19.32)는 들어가지 못한다. 예약 0이면 셋 다 들어간다.
    const filler = contentH - foot2 - 9 - LINE14;
    await renderPdf(
      <Document><Flow margin={40} gap={0}>
        <Text>a<Footnote>FA</Footnote></Text>
        <Custom h={filler} paint={() => {}} />
        <Text>c<Footnote>FC</Footnote></Text>
      </Flow></Document>,
      { paper: factory },
    );
    // 1회차: 세 블록이 다 들어가 각주 2개를 예약 → 2회차: c가 밀려 1페이지 각주는 1개 → 상자는 1개 높이여야 한다
    expect(calls.find((c) => c.text === 'a')!.page).toBe(1);
    expect(calls.find((c) => c.text === 'c')!.page).toBe(2);
    const n1 = calls.find((c) => c.text === '1.')!;
    const n2 = calls.find((c) => c.text === '2.')!;
    expect([n1.page, n2.page]).toEqual([1, 2]);
    expect(n1.y).toBeCloseTo(n2.y, 2);
  });

  it('회귀: 각주 번호가 노드 WeakMap에 영구 캐시돼, 같은 Footnote 노드를 다른 문서에서 다른 순서로 다시 렌더하면 번호가 중복된다 (15-footnote.md: "번호는 문서에 나타나는 순서대로 1부터")', async () => {
    const shared = <Footnote>X</Footnote>;
    await renderPdfToBytes(<Document><Page p={40}><Text>x{shared}</Text></Page></Document>, RAW);
    const { calls, factory } = capture();
    await renderPdfToBytes(
      <Document><Page p={40}><Text>y<Footnote>Y</Footnote></Text><Text>x{shared}</Text></Page></Document>,
      { paper: factory },
    );
    const markers = calls.filter((c) => /^[¹²³]$/.test(c.text)).map((c) => c.text);
    expect(markers).toEqual(['¹', '²']);
    expect(calls.filter((c) => /^\d\.$/.test(c.text)).map((c) => c.text)).toEqual(['1.', '2.']);
  });
});

describe('underline / link 기하', () => {
  it('밑줄은 스팬 x에서 스팬 폭만큼, y = 베이스라인 + 0.1×size; 링크 /Rect 폭 = 단어 폭', async () => {
    const { calls, lines, factory } = capture();
    const bytes = await renderPdfToBytes(
      <Document><Page p={0}><Text size={14}>{'see '}<Text underline link="https://example.com">docs</Text></Text></Page></Document>,
      { paper: factory },
    );
    const x0 = widthPx('see ');
    expect(calls.map((c) => c.text)).toEqual(['see', 'docs']);
    expect(calls[1]!.x).toBeCloseTo(x0 * RATIO, 3);
    expect(lines.length).toBe(1);
    expect(lines[0]!.x1).toBeCloseTo(x0 * RATIO, 3);
    expect(lines[0]!.x2 - lines[0]!.x1).toBeCloseTo(widthPx('docs') * RATIO, 3);
    expect(lines[0]!.y1).toBeCloseTo((baselineOf(14) + 1.4) * RATIO, 3);
    const pdf = latin1(bytes);
    const m = /\/Rect \[([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)\]/.exec(pdf);
    expect(m).not.toBeNull();
    const rx1 = Number(m![1]);
    const rx2 = Number(m![3]);
    expect(rx1).toBeCloseTo(x0 * RATIO, 2);
    expect(rx2 - rx1).toBeCloseTo(widthPx('docs') * RATIO, 2);
  });
});

describe('(i) justify CJK: Tc 배분 뒤 줄 오른쪽 끝 = maxW', () => {
  it('공백 없는 한글 줄의 마지막 글자 오른쪽 끝이 200px', async () => {
    const bytes = new Uint8Array(readFileSync(KO_TTF));
    const probe = new jsPDF({ unit: 'pt', format: 'a4' });
    probe.addFileToVFS('P.ttf', latin1(bytes));
    probe.addFont('P.ttf', 'NanumMyeongjo', 'normal');
    probe.setFont('NanumMyeongjo', 'normal');
    probe.setFontSize(14 * RATIO);
    const { calls, factory } = capture();
    const s = '가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나다라마바사';
    await renderPdfToBytes(
      <Document><Page p={0}><Col w={200}><Text size={14} align="justify">{s}</Text></Col></Page></Document>,
      { paper: factory, webFonts: { families: { NanumMyeongjo: bytes } } },
    );
    const firstY = r2(calls[0]!.y);
    const line1 = calls.filter((c) => r2(c.y) === firstY);
    expect(line1.length).toBeGreaterThan(1);
    const right = Math.max(...line1.map((c) => c.x + probe.getTextWidth(c.text)));
    expect(right).toBeCloseTo(200 * RATIO, 2);
    expect(line1[0]!.x).toBeCloseTo(0, 4);
  });
});
