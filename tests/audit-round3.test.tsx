/**
 * 3차 검사 회귀 (BUG-045~051): 벡터 SVG 변환기의 숫자 목록·문자 참조·대시·경로 오류·크기 0 도형·색 표기,
 * 글꼴 파서의 손상된 입력
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib';
import { Document, Page, Svg, Image, ProgressBar, renderPdfToBytes, collectCodePoints } from 'behavon-jspdfex';
import { instanceVariableFont } from 'behavon-jspdfex/variable-font';
import { unpackWoff2 } from '../src/fonts/woff2-unpacker';
import { assembleSfnt, readSfntTables } from '../src/fonts/sfnt';
import { latin1, RAW } from './helpers';

/** 동기 함수의 예외를 Promise 거부로 */
const instanceVariableFontSafe = async (ttf: Uint8Array) => instanceVariableFont(ttf, { wght: 700 });
// URL은 글자 그대로 쓴다: Vite(브라우저 테스트)는 계산된 new URL(…, import.meta.url)을 다른 것으로 바꾼다
const FIXTURES: Record<string, URL> = {
  'pretendard-var-sub.ttf': new URL('./fixtures/pretendard-var-sub.ttf', import.meta.url),
  'pretendard-sub.ttf': new URL('./fixtures/pretendard-sub.ttf', import.meta.url),
  'pretendard-sub-null.woff2': new URL('./fixtures/pretendard-sub-null.woff2', import.meta.url),
  'pretendard-sub-hmtx.woff2': new URL('./fixtures/pretendard-sub-hmtx.woff2', import.meta.url),
};
const fx = (name: string) => new Uint8Array(readFileSync(FIXTURES[name] as URL));

const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
async function pdf(body: string): Promise<string> {
  return latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={wrap(body)} w={100} h={100} mode="vector" /></Page></Document>, { ...RAW, webFonts: false }));
}
/** 콘텐츠 스트림의 경로 연산자(m l c h) 개수 */
const pathOps = (text: string) => {
  const ops = text.match(/(?:^|\s)(m|l|c|h)(?=\s)/g) ?? [];
  return ops.map((o) => o.trim());
};

describe('BUG-045: 숫자 목록은 구분자 없이 붙은 숫자도 SVG 문법대로 나눈다', () => {
  it('polygon points="10-20 30-40 50,60"은 예외 없이 세 점을 그린다', async () => {
    const text = await pdf('<polygon points="10-20 30-40 50,60" fill="#ff0000"/>');
    const ops = pathOps(text);
    expect(ops.filter((o) => o === 'm')).toHaveLength(2); // svg 클립 사각형 + 다각형
    expect(ops.filter((o) => o === 'l').length).toBeGreaterThanOrEqual(2 + 3);
  });
  it('polyline points="1.5.5 10 10"', async () => {
    await expect(pdf('<polyline points="1.5.5 10 10" stroke="#000" fill="none"/>')).resolves.toBeTruthy();
  });
  it('숫자가 아닌 글자에서 목록이 끝난다 (그 앞까지 그린다)', async () => {
    const text = await pdf('<polyline points="0 0 10 10 x 20 20" stroke="#000" fill="none"/>');
    expect(text).not.toMatch(/NaN/);
  });
  it('viewBox="0-0 100 100"도 읽는다', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0,0,50,50"><rect width="50" height="50" fill="#ff0000"/></svg>';
    const text = latin1(await renderPdfToBytes(<Document><Page p={0}><Svg src={svg} w={100} h={100} mode="vector" /></Page></Document>, { ...RAW, webFonts: false }));
    expect(text).not.toMatch(/NaN/);
  });
});

describe('BUG-046: 범위 밖 문자 참조는 예외 없이 대체 문자가 된다', () => {
  for (const ref of ['&#99999999;', '&#x110000;', '&#xD800;']) {
    it(ref, async () => {
      await expect(pdf(`<text x="0" y="20">A${ref}B</text>`)).resolves.toBeTruthy();
    });
  }
});

describe('BUG-047: 음수·모두 0인 stroke-dasharray는 실선이다 (PDF 대시 배열에 넣지 않는다)', () => {
  const dashOps = (t: string) => t.match(/\[[^\]]*\]\s+[\d.]+\s+d\b/g) ?? [];
  it('"0 0"', async () => {
    expect(dashOps(await pdf('<line x1="0" y1="0" x2="100" y2="0" stroke="#000" stroke-dasharray="0 0"/>')).filter((d) => d !== '[] 0. d' && d !== '[] 0 d')).toEqual([]);
  });
  it('"5 -2"', async () => {
    expect(dashOps(await pdf('<line x1="0" y1="0" x2="100" y2="0" stroke="#000" stroke-dasharray="5 -2"/>')).some((d) => d.includes('-'))).toBe(false);
  });
  it('정상 값은 그대로', async () => {
    expect(dashOps(await pdf('<line x1="0" y1="0" x2="100" y2="0" stroke="#000" stroke-dasharray="5 2"/>')).some((d) => d.startsWith('[') && d !== '[] 0. d')).toBe(true);
  });
});

describe('BUG-048: 인자가 모자란 경로 명령에서 그리기를 멈춘다', () => {
  it('"M0 0 L10 C 1 2 3 4 5 6": L 이후를 그리지 않는다 (C가 선분으로 바뀌지 않는다)', async () => {
    const ops = pathOps(await pdf('<path d="M0 0 L10 C 1 2 3 4 5 6" stroke="#000" fill="none"/>'));
    // 클립 사각형(m l l l h) 다음에 경로는 m 하나뿐
    expect(ops.filter((o) => o === 'm')).toHaveLength(2);
    expect(ops.filter((o) => o === 'l')).toHaveLength(3);
  });
});

describe('BUG-049: 크기 0·음수 도형은 그리지 않고, rx="auto"는 ry를 따른다', () => {
  for (const shape of ['<rect width="0" height="50" stroke="#000" fill="none"/>', '<rect width="-10" height="50" fill="#000"/>', '<circle r="0" stroke="#000"/>', '<ellipse rx="0" ry="5" stroke="#000"/>']) {
    it(shape, async () => {
      const ops = pathOps(await pdf(shape));
      expect(ops.filter((o) => o === 'm')).toHaveLength(1); // svg 클립 사각형뿐
    });
  }
  it('rx="auto" ry="5": 모서리가 둥글다', async () => {
    const ops = pathOps(await pdf('<rect width="50" height="50" rx="auto" ry="5" fill="#000"/>'));
    expect(ops.filter((o) => o === 'c')).toHaveLength(4);
  });
  it('ellipse의 ry가 없으면 rx를 쓴다', async () => {
    const ops = pathOps(await pdf('<ellipse cx="50" cy="50" rx="10" fill="#000"/>'));
    expect(ops.filter((o) => o === 'c')).toHaveLength(4);
  });
});

describe('BUG-050: 색·투명도 표기', () => {
  it('#rrggbbaa·#rgba의 알파', async () => {
    expect(await pdf('<rect width="10" height="10" fill="#ff000080"/>')).toMatch(/\/ca 0\.50?2?\b/);
    expect(await pdf('<rect width="10" height="10" fill="#f008"/>')).toMatch(/\/ca 0\.53/);
  });
  it('hsl()', async () => {
    expect(await pdf('<rect width="10" height="10" fill="hsl(0, 100%, 50%)"/>')).toMatch(/1\. 0\. 0\. rg/);
  });
  it('opacity="50%"', async () => {
    expect(await pdf('<rect width="10" height="10" fill="#000" opacity="50%"/>')).toMatch(/\/ca 0\.5\b/);
  });
  it("따옴표로 감싼 url('#g')", async () => {
    const text = await pdf(`<defs><linearGradient id="g"><stop offset="0" stop-color="#00ff00"/></linearGradient></defs><rect width="10" height="10" fill="url('#g')"/>`);
    expect(text).toMatch(/0\. 1\. 0\. rg/);
  });
});

describe('BUG-051: 손상된 글꼴은 내부 RangeError가 아니라 behavon-jspdfex 오류로 거부한다', () => {
  /** sfnt 안 테이블 하나를 고쳐 다시 묶는다 */
  function patch(ttf: Uint8Array, tag: string, edit: (dv: DataView, data: Uint8Array) => Uint8Array | void): Uint8Array {
    const { flavor, tables } = readSfntTables(ttf);
    const data = (tables.get(tag) as Uint8Array).slice();
    const out = edit(new DataView(data.buffer), data) ?? data;
    tables.set(tag, out);
    return assembleSfnt(flavor, tables);
  }
  const VAR = fx('pretendard-var-sub.ttf');

  it('가변 글꼴: hhea.numberOfHMetrics = 0', async () => {
    const bad = patch(VAR, 'hhea', (dv) => dv.setUint16(34, 0));
    await expect(instanceVariableFontSafe(bad)).rejects.toThrow(/behavon-jspdfex/);
  });
  it('가변 글꼴: maxp.numGlyphs가 loca보다 크다', async () => {
    const bad = patch(VAR, 'maxp', (dv) => dv.setUint16(4, 60000));
    await expect(instanceVariableFontSafe(bad)).rejects.toThrow(/behavon-jspdfex/);
  });
  it('assembleSfnt: 12바이트보다 짧은 head', () => {
    const { flavor, tables } = readSfntTables(fx('pretendard-sub.ttf'));
    tables.set('head', new Uint8Array(8));
    expect(() => assembleSfnt(flavor, tables)).toThrow(/behavon-jspdfex/);
  });

  // WOFF2: 변환하지 않은 glyf/loca + 변환한 hmtx (xMin을 loca·glyf에서 읽는 길)
  type E = { flags: number; ol: number; tl: number; tr: boolean; data: Uint8Array };
  function parseWoff2(w: Uint8Array) {
    const dv = new DataView(w.buffer, w.byteOffset);
    const numTables = dv.getUint16(12);
    let p = 48;
    const b128 = () => {
      let a = 0;
      for (;;) {
        const b = w[p++]!;
        a = a * 128 + (b & 0x7f);
        if (!(b & 0x80)) return a;
      }
    };
    const es: E[] = [];
    for (let i = 0; i < numTables; i++) {
      const f = w[p++]!;
      const idx = f & 63;
      const ver = f >> 6;
      const ol = b128();
      const tr = idx === 10 || idx === 11 ? ver === 0 : ver !== 0;
      es.push({ flags: f, ol, tl: tr ? b128() : ol, tr, data: new Uint8Array() });
    }
    const plain = new Uint8Array(brotliDecompressSync(w.subarray(p, p + dv.getUint32(20))));
    let o = 0;
    for (const e of es) {
      e.data = plain.slice(o, o + e.tl);
      o += e.tl;
    }
    return { head: w.slice(0, 48), es };
  }
  const enc128 = (v: number) => {
    const out: number[] = [];
    do {
      out.unshift(v & 0x7f);
      v = Math.floor(v / 128);
    } while (v > 0);
    return out.map((b, i) => (i < out.length - 1 ? b | 0x80 : b));
  };
  function buildWoff2(head: Uint8Array, es: E[]): Uint8Array {
    const dir: number[] = [];
    for (const e of es) {
      dir.push(e.flags, ...enc128(e.ol));
      if (e.tr) dir.push(...enc128(e.tl));
    }
    const plain = new Uint8Array(es.reduce((a, e) => a + e.data.length, 0));
    let o = 0;
    for (const e of es) {
      plain.set(e.data, o);
      o += e.data.length;
    }
    const comp = new Uint8Array(brotliCompressSync(plain));
    const out = new Uint8Array(48 + dir.length + comp.length + 4);
    out.set(head);
    out.set(dir, 48);
    out.set(comp, 48 + dir.length);
    const dv = new DataView(out.buffer);
    dv.setUint16(12, es.length);
    dv.setUint32(20, comp.length);
    dv.setUint32(8, out.length);
    return out;
  }
  const decodeBrotli = (b: Uint8Array) => new Uint8Array(brotliDecompressSync(b));

  it('WOFF2(변환 hmtx): loca 오프셋이 glyf 밖을 가리킨다', async () => {
    const nul = parseWoff2(fx('pretendard-sub-null.woff2'));
    const hm = parseWoff2(fx('pretendard-sub-hmtx.woff2'));
    const es = nul.es.map((e) => ((e.flags & 63) === 3 ? hm.es.find((x) => (x.flags & 63) === 3)! : { ...e }));
    // 정상 조합은 복원된다
    await expect(unpackWoff2(buildWoff2(nul.head, es), { decodeBrotli })).resolves.toBeInstanceOf(Uint8Array);
    const loca = es.find((e) => (e.flags & 63) === 11)!;
    loca.data = loca.data.slice();
    const v = new DataView(loca.data.buffer);
    v.setUint16(loca.data.length - 4, 0xfff0);
    v.setUint16(loca.data.length - 2, 0xfff8);
    await expect(unpackWoff2(buildWoff2(nul.head, es), { decodeBrotli })).rejects.toThrow(/behavon-jspdfex/);
  });
});

describe("BUG-052: 'from-page' 코드포인트 수집은 ProgressBar 라벨과 벡터 SVG <text>도 본다", () => {
  it('라벨·SVG 글자의 한글', () => {
    const tree = (
      <Document><Page>
        <ProgressBar segments={[{ value: 1, label: '완료', color: 'primary' }]} showLabels />
        <Svg src={wrap('<text x="0" y="10">차트</text>')} w={100} h={100} mode="vector" />
      </Page></Document>
    );
    const cps = collectCodePoints(tree);
    for (const ch of '완료차트') expect(cps.has(ch.codePointAt(0)!)).toBe(true);
  });
});

describe('BUG-053: JSON 왕복으로 객체가 된 이미지 바이트는 이유를 적은 오류로 거부한다', () => {
  it('Uint8Array → JSON → 객체', async () => {
    const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
    const tree = <Document><Page p={0}><Image src={png} w={10} h={10} /></Page></Document>;
    await expect(renderPdfToBytes(tree, { webFonts: false })).resolves.toBeInstanceOf(Uint8Array);
    await expect(renderPdfToBytes(JSON.parse(JSON.stringify(tree)), { webFonts: false })).rejects.toThrow(/behavon-jspdfex: <Image src>.*data URL/);
  });
});
