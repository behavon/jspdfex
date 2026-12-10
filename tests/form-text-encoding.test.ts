/**
 * Form field text in the PDF. Runs in Node and in the browser (tests/browser/run.mjs).
 *  1) Value: TextField value and SelectField options/value must land in /V and /Opt as a PDF text string,
 *     i.e. PDFDocEncoding or UTF-16BE with a FE FF BOM (ISO 32000-1 §7.9.2.2).
 *  2) Display: the field's /AP must draw the value with a font that is in the file, /DA must point at that font,
 *     and the AcroForm /DR must reach that font.
 * Defect (2026-12-09, found by scripts/visual-compare.py). jsPDF kept only the low byte of each Korean character
 * (jspdf.es.js:6626, :1516). When that byte was "(" it went unescaped and broke the dict
 * (examples/output/ko/guide-24-select-field.pdf object 12). /AP drew the same broken string in Helvetica (:6292),
 * and because of putOnlyUsedFonts that Helvetica was not in the file (src/core/session.ts:105).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Document, Page, Col, Text, TextField, SelectField, renderPdfToBytes } from '../src/index';
import { readSfntTables, parseGlyph } from '../src/fonts/sfnt';

const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');
const TTF = new Uint8Array(readFileSync(new URL('./fixtures/pretendard-sub.ttf', import.meta.url)));
const RAW = { unit: 'pt', format: 'a4', compress: false } as const;

/** Reads the literal or hex string starting at s[i] and returns its bytes and end position */
function readString(s: string, i: number): [string, number] {
  if (s[i] === '<') {
    const end = s.indexOf('>', i);
    const hex = s.slice(i + 1, end).replace(/\s/g, '');
    let out = '';
    for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt(hex.slice(k, k + 2).padEnd(2, '0'), 16));
    return [out, end + 1];
  }
  let out = '';
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j]!;
    if (c === '\\') {
      const n = s[j + 1]!;
      const esc: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
      if (n in esc) { out += esc[n]; j++; continue; }
      const oct = /^[0-7]{1,3}/.exec(s.slice(j + 1, j + 4));
      if (oct) { out += String.fromCharCode(parseInt(oct[0], 8)); j += oct[0].length; continue; }
      continue;
    }
    if (c === '(') { if (depth++ > 0) out += c; continue; }
    if (c === ')') { if (--depth === 0) return [out, j + 1]; out += c; continue; }
    out += c;
  }
  throw new Error('unterminated string');
}
/** PDF text string bytes → JS string (UTF-16 if it starts with the UTF-16BE BOM, otherwise the Latin-1 part of PDFDocEncoding) */
function decodeText(bytes: string): string {
  if (bytes.startsWith('\xfe\xff')) {
    let out = '';
    for (let k = 2; k + 1 < bytes.length; k += 2) out += String.fromCharCode((bytes.charCodeAt(k) << 8) | bytes.charCodeAt(k + 1));
    return out;
  }
  return bytes;
}
/** Body of object n (from "n 0 obj" up to endobj) */
function obj(pdf: string, n: string): string {
  const at = pdf.search(new RegExp(`(^|\\n)${n} 0 obj\\b`));
  if (at < 0) throw new Error(`object ${n} not found`);
  return pdf.slice(at, pdf.indexOf('endobj', at));
}
const streamOf = (o: string) => o.slice(o.indexOf('stream\n') + 7, o.lastIndexOf('\nendstream'));

/** Finds the widget dict by field name (/T) and reads /V, /Opt, /DA and the /AP /N reference */
function field(pdf: string, name: string): { V?: string; Opt?: string[]; DA?: string; AP?: string } {
  const at = pdf.indexOf(`/T (${name})`);
  if (at < 0) throw new Error(`field ${name} not found`);
  const dict = pdf.slice(pdf.lastIndexOf(' obj', at), pdf.indexOf('endobj', at));
  const res: { V?: string; Opt?: string[]; DA?: string; AP?: string } = {};
  const v = dict.search(/\/V [(<]/);
  if (v >= 0) res.V = decodeText(readString(dict, v + 3)[0]);
  const da = dict.search(/\/DA [(<]/);
  if (da >= 0) res.DA = readString(dict, da + 4)[0];
  const ap = /\/AP <<\/N (\d+) 0 R>>/.exec(dict);
  if (ap) res.AP = ap[1];
  const o = dict.indexOf('/Opt [');
  if (o >= 0) {
    res.Opt = [];
    let j = o + 6;
    for (;;) {
      while (dict[j] === ' ' || dict[j] === '\n') j++;
      if (dict[j] !== '(' && dict[j] !== '<') break;
      const [str, next] = readString(dict, j);
      res.Opt.push(decodeText(str));
      j = next;
    }
  }
  return res;
}

/** Font key → font object number in the shared resource dict (2 0 obj) */
function resourceFonts(pdf: string): Map<string, string> {
  const res = obj(pdf, '2');
  const fontDict = /\/Font <<([^>]*)>>/.exec(res)?.[1] ?? '';
  return new Map([...fontDict.matchAll(/\/(F\d+) (\d+) 0 R/g)].map((m) => [m[1]!, m[2]!]));
}
/** Glyph ID → Unicode from the Type0 font's ToUnicode CMap */
function toUnicode(pdf: string, fontObj: string): Map<number, string> {
  const ref = /\/ToUnicode (\d+) 0 R/.exec(obj(pdf, fontObj))?.[1];
  if (!ref) throw new Error(`font ${fontObj} has no /ToUnicode`);
  const cmap = streamOf(obj(pdf, ref));
  const map = new Map<number, string>();
  for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      let u = '';
      for (let k = 0; k < m[2]!.length; k += 4) u += String.fromCharCode(parseInt(m[2]!.slice(k, k + 4), 16));
      map.set(parseInt(m[1]!, 16), u);
    }
  }
  return map;
}
/** Text the /AP stream draws: the Tf font key and the hex glyph strings decoded through ToUnicode */
function apText(pdf: string, apObj: string): { font: string; text: string } {
  const content = streamOf(obj(pdf, apObj));
  const font = /\/(F\d+) [\d.]+ Tf/.exec(content)?.[1];
  if (!font) throw new Error('no Tf in /AP');
  const fonts = resourceFonts(pdf);
  const fontObj = fonts.get(font);
  if (!fontObj) throw new Error(`/AP font ${font} not in the shared resources`);
  const map = toUnicode(pdf, fontObj);
  const text = [...content.matchAll(/<([0-9a-fA-F]+)> Tj/g)].map((m) => {
    let s = '';
    for (let k = 0; k < m[1]!.length; k += 4) s += map.get(parseInt(m[1]!.slice(k, k + 4), 16)) ?? '�';
    return s;
  }).join('\n');
  return { font, text };
}

/** Unicode → glyph ID from the (3,1) format 4 cmap subtable of a TrueType font */
function cmapCodes(ttf: Uint8Array): Map<number, number> {
  const cmap = readSfntTables(ttf).tables.get('cmap')!;
  const dv = new DataView(cmap.buffer, cmap.byteOffset, cmap.byteLength);
  let sub = -1;
  for (let i = 0; i < dv.getUint16(2); i++) {
    const rec = 4 + i * 8;
    const off = dv.getUint32(rec + 4);
    if (dv.getUint16(rec) === 3 && dv.getUint16(rec + 2) === 1 && dv.getUint16(off) === 4) sub = off;
  }
  if (sub < 0) throw new Error('no (3,1) format 4 cmap');
  const segs = dv.getUint16(sub + 6) / 2;
  const ends = sub + 14;
  const starts = ends + segs * 2 + 2;
  const deltas = starts + segs * 2;
  const ranges = deltas + segs * 2;
  const out = new Map<number, number>();
  for (let s = 0; s < segs; s++) {
    const end = dv.getUint16(ends + s * 2);
    const start = dv.getUint16(starts + s * 2);
    const delta = dv.getUint16(deltas + s * 2);
    const ro = dv.getUint16(ranges + s * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let gid = ro === 0 ? c : dv.getUint16(ranges + s * 2 + ro + (c - start) * 2);
      if (gid !== 0) gid = (gid + delta) & 0xffff;
      if (gid !== 0) out.set(c, gid);
    }
  }
  return out;
}
/** FontFile2 bytes and the /W array text of a Type0 font object */
function embeddedFont(pdf: string, type0Obj: string): { ttf: Uint8Array; w: string } {
  const cid = /\/DescendantFonts \[(\d+) 0 R\]/.exec(obj(pdf, type0Obj))![1]!;
  const cidObj = obj(pdf, cid);
  const desc = /\/FontDescriptor (\d+) 0 R/.exec(cidObj)![1]!;
  const file = /\/FontFile2 (\d+) 0 R/.exec(obj(pdf, desc))![1]!;
  const at = pdf.search(new RegExp(`(^|\\n)${file} 0 obj\\b`));
  const start = pdf.indexOf('stream\n', at) + 7;
  const end = pdf.indexOf('\nendstream', start);
  return { ttf: Uint8Array.from(pdf.slice(start, end), (c) => c.charCodeAt(0)), w: /\/W (\[[\s\S]*?\]\s*\])/.exec(cidObj)?.[1] ?? '' };
}

async function renderPlain() {
  const tree = Document(
    {},
    Page(
      { p: 40 },
      Col(
        { gap: 12 },
        TextField({ name: 'asciiText', h: 28, value: 'Busan branch' }),
        TextField({ name: 'koText', h: 28, value: '부산 지점 (본점)' }),
        SelectField({ name: 'asciiSelect', h: 28, options: ['Seoul', 'Busan'], value: 'Busan' }),
        SelectField({ name: 'koSelect', h: 28, options: ['서울', '부산', '대구', '인천'], value: '부산' }),
      ),
    ),
  );
  return latin1(await renderPdfToBytes(tree, { onOverflow: () => {} }));
}

/** With a Hangul font loaded (fixture subset: 한라산차고서파도 and others). 차 is U+CC28, whose low byte is "(" */
async function renderWithFont(compress = false) {
  const tree = Document(
    {},
    Page(
      { p: 40 },
      Col(
        { gap: 12 },
        TextField({ name: 'koText', h: 28, value: '한라산 (차고)' }),
        TextField({ name: 'koMulti', h: 60, multiline: true, value: '한라산\n차고' }),
        TextField({ name: 'empty', h: 28 }),
        SelectField({ name: 'koSelect', h: 28, options: ['서산', '한라', '차고', '파도'], value: '차고' }),
        SelectField({ name: 'noValue', h: 28, options: ['파도', '서산'] }),
      ),
    ),
  );
  return latin1(await renderPdfToBytes(tree, { onOverflow: () => {}, webFonts: { families: { Pretendard: TTF } }, paper: { ...RAW, compress } }));
}

describe('form field text encoding (/V, /Opt)', () => {
  it('Latin-1 text: TextField /V and SelectField /Opt and /V hold the original characters (baseline)', async () => {
    const pdf = await renderPlain();
    expect(field(pdf, 'asciiText').V).toBe('Busan branch');
    expect(field(pdf, 'asciiSelect')).toMatchObject({ V: 'Busan', Opt: ['Seoul', 'Busan'] });
  });

  it('Korean: TextField value lands in /V as the original characters', async () => {
    expect(field(await renderPlain(), 'koText').V).toBe('부산 지점 (본점)');
  });

  it('Korean: SelectField options and value land in /Opt and /V as the original characters', async () => {
    expect(field(await renderPlain(), 'koSelect')).toMatchObject({ V: '부산', Opt: ['서울', '부산', '대구', '인천'] });
  });

  it('a character whose low byte is "(" (차 U+CC28) does not break the dict', async () => {
    const pdf = await renderWithFont();
    expect(field(pdf, 'koSelect')).toMatchObject({ V: '차고', Opt: ['서산', '한라', '차고', '파도'] });
    expect(field(pdf, 'koText').V).toBe('한라산 (차고)');
  });
});

describe('form field display (/AP, /DA, /DR)', () => {
  it('/AP draws the value with a Hangul font that is in the file (TextField, multi-line TextField, SelectField)', async () => {
    const pdf = await renderWithFont();
    for (const [name, want] of [['koText', '한라산 (차고)'], ['koMulti', '한라산\n차고'], ['koSelect', '차고']] as const) {
      const f = field(pdf, name);
      expect(f.AP, name).toBeDefined();
      const { font, text } = apText(pdf, f.AP!);
      expect(text, name).toBe(want);
      const fontObj = resourceFonts(pdf).get(font)!;
      expect(obj(pdf, fontObj)).toMatch(/\/Subtype \/Type0/);
    }
  });

  it('/DA points at a font in the file, with the field size (TextField also has /DA)', async () => {
    const pdf = await renderWithFont();
    const fonts = resourceFonts(pdf);
    for (const name of ['koText', 'koMulti', 'empty', 'koSelect', 'noValue']) {
      const da = field(pdf, name).DA;
      expect(da, name).toMatch(/^\/F\d+ [\d.]+ Tf /);
      expect(fonts.has(/^\/(F\d+)/.exec(da!)![1]!), `${name}: ${da}`).toBe(true);
    }
    // The /DA font of a field with no value is in the file too; the glyphs of every option are in the subset
    const map = toUnicode(pdf, fonts.get(/^\/(F\d+)/.exec(field(pdf, 'noValue').DA!)![1]!)!);
    const glyphs = new Set(map.values());
    for (const ch of '서산한라차고파도') expect(glyphs.has(ch), ch).toBe(true);
  });

  it('AcroForm /DR is the shared resource dict, and the dict holds the /DA font', async () => {
    const pdf = await renderWithFont();
    const acro = /\/AcroForm (\d+) 0 R/.exec(pdf)![1]!;
    expect(obj(pdf, acro)).toMatch(/\/DR 2 0 R/);
  });

  it('no /AP without a value (an empty TextField and a SelectField with no value)', async () => {
    const pdf = await renderWithFont();
    expect(field(pdf, 'empty').AP).toBeUndefined();
    expect(field(pdf, 'noValue').AP).toBeUndefined();
    expect(field(pdf, 'noValue').V).toBeUndefined();
  });

  it('the same objects are written under the default compression too (the /AP stream is compressed)', async () => {
    const pdf = await renderWithFont(true);
    const f = field(pdf, 'koText');
    expect(f.V).toBe('한라산 (차고)');
    expect(f.AP).toBeDefined();
    expect(obj(pdf, f.AP!)).toMatch(/\/Subtype \/Form[\s\S]*\/Filter \/FlateDecode/);
  });

  // Defect (2026-12-10, found by opening the PDF in Firefox pdf.js 6.5.10, which listed no fields): with compress on,
  // jsPDF wrote each field dict and the AcroForm dict as a stream holding Flate-encoded empty data
  // (jspdf.es.js:6510, :6674, :13303-13314, :2408-2412). pdf.js does not read such objects as a form.
  it('under the default compression the field dicts and the AcroForm dict are plain dicts, not streams', async () => {
    const pdf = await renderWithFont(true);
    const acro = /\/AcroForm (\d+) 0 R/.exec(pdf)![1]!;
    const fields = /\/Fields \[([^\]]*)\]/.exec(obj(pdf, acro))![1]!.match(/\d+(?= 0 R)/g)!;
    expect(fields).toHaveLength(5);
    for (const n of [acro, ...fields]) expect(obj(pdf, n), `object ${n}`).not.toMatch(/\bstream\b|\/Length /);
  });

  it('rendering the same tree twice gives the same output (/AP is built at write time). The file ID and creation time are masked, as in determinism.test.ts', async () => {
    const mask = (s: string) => s.replace(/\/CreationDate \([^)]*\)/, '').replace(/\/ID \[[^\]]*\]/, '');
    expect(mask(await renderWithFont())).toBe(mask(await renderWithFont()));
  });
});

/**
 * Typing in a viewer. The viewer draws new characters with the /DA font, so that font must hold every glyph,
 * not only the glyphs of the value and options. Defect (2026-12-09): jsPDF embeds only the glyphs it drew
 * (jspdf.es.js:21896), so a character typed into a field that no page or field had drawn had no glyph.
 */
describe('form field font is embedded whole', () => {
  const WOL = 0xc6d4; // 월: in the fixture font, drawn by no field or page below

  it("the /DA font's ToUnicode covers every glyph in the font's cmap", async () => {
    const pdf = await renderWithFont();
    const fonts = resourceFonts(pdf);
    const map = toUnicode(pdf, fonts.get(/^\/(F\d+)/.exec(field(pdf, 'empty').DA!)![1]!)!);
    const chars = new Set(map.values());
    const byGlyph = new Map<number, string[]>();
    for (const [code, gid] of cmapCodes(TTF)) byGlyph.set(gid, [...(byGlyph.get(gid) ?? []), String.fromCharCode(code)]);
    expect(byGlyph.size).toBeGreaterThan(40);
    const missing = [...byGlyph.values()].filter((cs) => !cs.some((c) => chars.has(c)));
    expect(missing).toEqual([]);
  });

  it('a character no field drew (월) has its outline in the embedded font and its width in /W', async () => {
    const pdf = await renderWithFont();
    expect(cmapCodes(TTF).has(WOL)).toBe(true);
    const fontObj = resourceFonts(pdf).get(/^\/(F\d+)/.exec(field(pdf, 'koText').DA!)![1]!)!;
    const cid = [...toUnicode(pdf, fontObj)].find(([, u]) => u === String.fromCharCode(WOL))?.[0];
    expect(cid).toBeDefined();
    const { ttf, w } = embeddedFont(pdf, fontObj);
    const t = readSfntTables(ttf).tables;
    const head = t.get('head')!;
    const longLoca = new DataView(head.buffer, head.byteOffset, head.byteLength).getInt16(50) === 1;
    expect(parseGlyph(t.get('glyf')!, t.get('loca')!, longLoca, cid!).kind).not.toBe('empty');
    expect(w).toMatch(new RegExp(`(\\[|\\s)${cid} \\[[1-9]\\d*\\]`));
    // Glyph IDs are the original ones (CIDToGIDMap /Identity), so the file is the font itself
    expect(cid).toBe(cmapCodes(TTF).get(WOL));
    expect(ttf.length).toBe(TTF.length);
  });

  // The whole font is deflated once per font with CompressionStream and reused across renders (src/nodes/form.ts),
  // instead of jsPDF's FlateEncode on every render (jspdf.es.js:13303-13314).
  it('under the default compression the font file inflates to the original font, with /Length1, on every render', async () => {
    for (let round = 0; round < 2; round++) {
      const pdf = await renderWithFont(true);
      const fontObj = resourceFonts(pdf).get(/^\/(F\d+)/.exec(field(pdf, 'koText').DA!)![1]!)!;
      const cid = /\/DescendantFonts \[(\d+) 0 R\]/.exec(obj(pdf, fontObj))![1]!;
      const desc = /\/FontDescriptor (\d+) 0 R/.exec(obj(pdf, cid))![1]!;
      const file = obj(pdf, /\/FontFile2 (\d+) 0 R/.exec(obj(pdf, desc))![1]!);
      expect(file).toMatch(/\/Filter \/FlateDecode/);
      expect(file).toMatch(new RegExp(`/Length1 ${TTF.length}\\b`));
      const packed = Uint8Array.from(streamOf(file), (c) => c.charCodeAt(0));
      const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));
      const inflated = new Uint8Array(await new Response(stream).arrayBuffer());
      expect(inflated).toEqual(TTF);
    }
  });

  it('control: a font used only by page text stays a subset (월 is not embedded)', async () => {
    const tree = Document({}, Page({ p: 40 }, Text({}, '한라산 차고')));
    const pdf = latin1(await renderPdfToBytes(tree, { onOverflow: () => {}, webFonts: { families: { Pretendard: TTF } }, paper: RAW }));
    const type0 = [...resourceFonts(pdf).values()].find((n) => /\/Subtype \/Type0/.test(obj(pdf, n)))!;
    const chars = new Set(toUnicode(pdf, type0).values());
    expect(chars.has('한')).toBe(true);
    expect(chars.has(String.fromCharCode(WOL))).toBe(false);
  });
});
