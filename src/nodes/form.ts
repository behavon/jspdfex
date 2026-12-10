/**
 * 인터랙티브 AcroForm 입력 필드 (Phase 2): TextField · CheckBox · SelectField.
 * 레이아웃 엔진이 계산한 rect(Virtual px)를 jsPDF AcroForm Rect(상단 원점 doc 단위)로 바인딩한다.
 * 뷰어마다 외형 생성이 다르므로 테두리·플레이스홀더는 엔진이 벡터로 직접 그린다.
 */

import { AcroFormCheckBox, AcroFormComboBox, AcroFormTextField, jsPDF } from 'jspdf';
import { registerNode, type NodeImpl, type PdfRenderContext, type ResolvedFont } from '../core/compiler.js';
import type { Rect, Size } from '../core/layout-math.js';
import { applyTextColor, fillShape, strokeShape, withGraphicsState } from '../core/paint.js';
import { parseBorder, parseColor } from '../core/shorthand.js';
import { defineLeaf, walkNodes, type PdfNode } from '../core/vnode.js';
import type { NodeMetaProps } from './box.js';
import { normalizeRadii } from '../core/bezier-box.js';

export interface FormFieldBaseProps extends NodeMetaProps {
  /** PDF 필드 이름 (양식 데이터 키) */
  name: string;
  /** 폭 (Virtual px). 생략 시 가용 폭 */
  w?: number;
  /** 높이 (Virtual px) */
  h: number;
  /** 부모 Row 잔여 폭 비율 */
  flex?: number;
  readOnly?: boolean;
  required?: boolean;
  /** 글자 크기 (Virtual px, 기본 theme.font.body) */
  fontSize?: number;
  /** 엔진이 그리는 상자 테두리 (기본 '1 solid border'). '0'이면 없음 */
  border?: string;
  /** 엔진이 그리는 상자 배경 (기본 없음) */
  bg?: string;
  radius?: number;
}

export interface TextFieldProps extends FormFieldBaseProps {
  value?: string;
  /** 값이 비어 있을 때 회색으로 그려 주는 안내 문구 (PDF 필드 속성이 아니라 벡터 텍스트) */
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  align?: 'left' | 'center' | 'right';
}

export interface CheckBoxProps extends Omit<FormFieldBaseProps, 'h'> {
  /** 한 변 길이 (기본 18) */
  w?: number;
  h?: number;
  checked?: boolean;
}

export interface SelectFieldProps extends FormFieldBaseProps {
  options: string[];
  value?: string;
  /** 직접 입력 허용 (editable combo) */
  editable?: boolean;
}

const DEFAULT_CHECK = 18;
const FIELD_PAD_X = 8;

function measureField(w: number | undefined, h: number, maxW: number): Size {
  return { w: w ?? maxW, h };
}

function paintFieldBox(ctx: PdfRenderContext, rect: Rect, props: FormFieldBaseProps): void {
  const radii = normalizeRadii(props.radius ?? 4, rect.w, rect.h);
  if (props.bg) fillShape(ctx, rect, parseColor(props.bg, ctx.tokens), radii);
  const border = parseBorder(props.border ?? `1 solid ${ctx.tokens.border ?? '#CBD5E1'}`, ctx.tokens);
  if (border) strokeShape(ctx, rect, border, radii);
}

function applyCommon(field: { fieldName: string; Rect?: number[]; fontSize: number; readOnly: boolean; required: boolean }, ctx: PdfRenderContext, rect: Rect, props: FormFieldBaseProps): void {
  const { coords } = ctx;
  writeEmptyStreamsAsDicts(ctx.doc.internal as unknown as AcroInternal);
  field.fieldName = props.name;
  field.Rect = [coords.tx(rect.x), coords.tx(rect.y), coords.tx(rect.w), coords.tx(rect.h)];
  field.fontSize = coords.fontPt(props.fontSize ?? ctx.theme.font.body);
  field.readOnly = props.readOnly ?? false;
  field.required = props.required ?? false;
}

/*
 * 필드 글자를 jsPDF AcroForm에 맡기지 않고 직접 쓴다.
 * jsPDF는 /V·/Opt를 `(` + pdfEscape(글자) + `)`로만 감싸고(jspdf.es.js:6593, :6626) 파일에는 글자 코드의 아래 8비트만 쓴다(:1516).
 * 그래서 U+00FF를 넘는 글자는 깨지고, 아래 바이트가 0x28인 글자는 괄호 짝을 깨뜨린다.
 * /AP도 같은 글자를 Helvetica로 그리는데(:6133-6144, :6292), putOnlyUsedFonts(session.ts:105) 때문에 그 Helvetica는 파일에 없다.
 * 이 절은 네 가지를 직접 쓴다.
 *  - /V·/Opt: PDF 텍스트 문자열 (ISO 32000-1 §7.9.2.2)
 *  - /AP: 본문 글자와 같은 jsPDF text 경로로 그린 Form XObject
 *  - /DA와 AcroForm /DR: 그 글꼴을 가리키게 한다
 *  - 그 글꼴: 뷰어에서 새로 친 글자도 그려지도록 서브셋이 아닌 전체로 넣는다
 */

/** jsPDF AcroForm이 필드 사전을 쓸 때 쓰는 내부 API (jspdf.es.js:6427-6534, :6638-6721) */
interface KeyValue {
  key: string;
  value: string | number;
}
interface AcroInternal {
  newObjectDeferred(): number;
  putStream(options: { data?: string; additionalKeyValues?: KeyValue[]; objectId: number; filters?: string[] }): void;
  out(s: string): void;
  getEncryptor(objectId: number): (data: string) => string;
  getFont(fontName: string, fontStyle: string): { id: string };
  acroformPlugin: { xForms: unknown[]; acroFormDictionaryRoot: object | null };
}
interface AcroFieldObject {
  objId: number;
  scope: { internal: AcroInternal; __private__: { encodeColorString(color: string): string } };
  fontName: string;
  fontStyle: string;
  fontSize: number;
  color: string;
  getKeyValueListForStream(): KeyValue[];
}
/** jsPDF 출력 대상 전환 (jspdf.es.js:1489-1501). 되돌린 뒤 setPage로 현재 페이지에 다시 붙인다(:3649-3653) */
interface DocPrivate {
  setCustomOutputDestination(destination: string[]): void;
  resetCustomOutputDestination(): void;
}

const FIELD_PAD_Y = 4;

/**
 * PDF 텍스트 문자열. 인쇄 가능한 ASCII는 리터럴로 쓰고, 그 밖의 글자는 BOM(FE FF) + UTF-16BE로 쓴다.
 * 바이트가 ASCII가 아니거나 암호화되면 16진 문자열로 써서 이스케이프·줄바꿈 정규화가 끼어들지 않게 한다.
 */
function pdfTextString(text: string, encrypt: (bytes: string) => string): string {
  const ascii = /^[\x20-\x7e]*$/.test(text);
  let bytes = text;
  if (!ascii) {
    bytes = '\xfe\xff';
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      bytes += String.fromCharCode(c >> 8, c & 0xff);
    }
  }
  const data = encrypt(bytes);
  if (ascii && data === bytes) return `(${bytes.replace(/[\\()]/g, '\\$&')})`;
  let hex = '';
  for (let i = 0; i < data.length; i++) hex += data.charCodeAt(i).toString(16).padStart(2, '0');
  return `<${hex}>`;
}

/** 필드 글자를 모두 가진 첫 패밀리 (기본 패밀리 → 로드된 웹 폰트 순). 없으면 기본 패밀리 */
function fieldFamily(texts: readonly string[], families: readonly string[], fallback: string, supports: (family: string, cp: number) => boolean): string {
  const cps = new Set<number>();
  for (const t of texts) for (const ch of t) if ((ch.codePointAt(0) as number) > 0x20) cps.add(ch.codePointAt(0) as number);
  return families.find((f) => [...cps].every((cp) => supports(f, cp))) ?? fallback;
}

/** 필드 글자를 모두 가진 첫 글꼴 (기본 패밀리 → 로드된 웹 폰트 순). 칸 안 글자와 뷰어의 /DA가 같은 글꼴을 쓴다 */
function fieldFont(ctx: PdfRenderContext, texts: readonly string[], sizePx: number): ResolvedFont {
  const family = fieldFamily(texts, ctx.fallbackFamilies, ctx.defaultFontFamily, (f, cp) => ctx.fontSupports({ family: f, style: 'normal', sizePx }, cp));
  return { family, style: 'normal', sizePx };
}

/** TextField·SelectField 노드가 칸에 그리는 글자. fieldFont에 넘기는 글자와 같다(TextField·SelectField paint). 필드가 아니면 null */
function fieldTexts(n: PdfNode): string[] | null {
  if (n.type === 'textfield') return [(n.props as TextFieldProps).value ?? ''];
  if (n.type === 'selectfield') {
    const props = n.props as SelectFieldProps;
    return [...props.options, props.value ?? ''];
  }
  return null;
}

interface Appearance {
  stream: string;
  wPt: number;
  hPt: number;
}

/**
 * jsPDF 그리기를 페이지 대신 버퍼에 받는다. jsPDF text는 본문과 같은 방식으로 글리프를 고르고
 * 서브셋·ToUnicode에 넣으며, 그 글꼴을 사용됨으로 표시한다(jspdf.es.js:4265, :21841-21851).
 */
function captureOutput(ctx: PdfRenderContext, draw: () => void): string[] {
  const { doc } = ctx;
  const out: string[] = [];
  const priv = (doc as unknown as { __private__: DocPrivate }).__private__;
  const pageNo = doc.getCurrentPageInfo().pageNumber;
  const prevColor = doc.getTextColor();
  priv.setCustomOutputDestination(out);
  try {
    draw();
  } finally {
    priv.resetCustomOutputDestination();
    doc.setPage(pageNo);
    doc.setTextColor(prevColor);
  }
  return out;
}

/** jsPDF TTF 글꼴: 원본 바이트, 그린 글자의 장부, 글꼴 설명 값 (jspdf.es.js:21219-21232, :21841-21851, :21918-21928) */
interface TtfMetadata {
  rawData: Uint8Array;
  cmap: { unicode: { codeMap: Record<string, number> } };
  toUnicode: Record<number, number>;
  Unicode: { widths: Array<number | number[]> };
  widthOfGlyph(glyphId: number): number;
  bbox: number[];
  flags: number;
  stemV: number;
  italicAngle: number;
  ascender: number;
  decender: number;
  capHeight: number;
}
interface EmbeddedFont {
  /** jsPDF가 VFS에서 글꼴 파일을 찾는 이름 (addFont 첫 인자, src/fonts/web-font-manager.ts:340) */
  postScriptName: string;
  fontName: string;
  encoding?: string;
  metadata?: TtfMetadata;
  objectNumber?: number;
  isAlreadyPutted?: boolean;
}
/** putFont 이벤트 인자 (jspdf.es.js:2500-2505) */
interface PutFontArgs {
  font: EmbeddedFont;
  out(line: string): void;
  newObject(): number;
  putStream(options: {
    data: string;
    addLength1?: boolean;
    objectId: number;
    filters?: string[];
    alreadyAppliedFilters?: string[];
    additionalKeyValues?: KeyValue[];
  }): void;
}
interface FontEvents {
  getFont(fontName: string, fontStyle: string): EmbeddedFont;
  /** compress면 ['FlateEncode'] (jspdf.es.js:1079, :2334) */
  getFilters(): string[];
  events: { subscribe(topic: string, callback: (args: PutFontArgs) => void): unknown };
}
const wholeFonts = new WeakSet<TtfMetadata>();
/** putFont 동안만 쓰는 인코딩 표지. jsPDF의 Identity-H 출력기(jspdf.es.js:21893)가 이 글꼴을 건너뛰게 한다. */
const WHOLE_FONT_MARK = 'Identity-H-whole';
const pdfObjectConvert = (jsPDF.API as unknown as { PDFObject: { convert(value: unknown): string } }).PDFObject.convert;

/** 바이트 → jsPDF 스트림이 받는 이진 문자열. 4 KiB씩 apply로 변환한다(전개 연산자보다 2.7 MB에서 약 50 ms 빠르다). */
function binaryString(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 4096) {
    parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 4096) as unknown as number[]));
  }
  return parts.join('');
}

/**
 * 전체 글꼴의 Flate 압축 결과 (글꼴 바이트 → zlib 이진 문자열). 최근 4개 글꼴만 둔다.
 * 키는 웹 폰트 관리자가 렌더 사이에 다시 쓰는 글꼴 바이트 객체다(src/fonts/web-font-manager.ts LoadedFont.bytes).
 * 2.7 MB 문자열을 키로 쓰면 Firefox에서 찾을 때마다 약 2 ms가 들었다.
 * jsPDF FlateEncode는 렌더마다 2.7 MB를 문자열→배열로 옮기고 압축한 뒤 다시 문자열로 이어 붙인다(jspdf.es.js:13303-13314, 약 130 ms).
 * 여기서는 같은 zlib 형식을 워커에서 만들어(deflateInWorker, 없으면 CompressionStream) 렌더 사이에 다시 쓴다.
 */
const deflatedFonts = new Map<Uint8Array, Promise<string | null>>();
const DEFLATED_FONT_LIMIT = 4;
/** 문서별로 미리 시작한 필드 글꼴 압축 (jsPDF 글꼴 postScriptName = VFS 파일 이름 → 결과). startFieldFontDeflate가 채운다. */
const docDeflates = new WeakMap<object, Map<string, Promise<string | null>>>();
/** 문서별로 기다려야 할 압축 작업. 출력 전에 fieldFontsReady로 기다린다. */
const pendingDeflates = new WeakMap<object, Promise<void>[]>();

/** 같은 스레드에서 압축한다. 렌더가 동기로 도는 동안에는 진행하지 않아, 출력 직전에 압축 시간(약 55 ms)을 그대로 기다린다. */
async function deflateInThread(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * 워커 코드. Node는 zlib.deflateSync(기본 수준 6), 브라우저는 CompressionStream('deflate')로 같은 zlib 형식을 만든다.
 * Node 워커는 jsPDF 스트림이 받는 이진 문자열(latin1)로 바꿔 보낸다(메인 스레드에서 바꾸면 출력 직전 대기에 약 7 ms가 더해졌다).
 * 브라우저 워커는 바이트를 보낸다. 워커 안에서 문자열을 만들면 Firefox·WebKit에서 같은 때 메인 스레드의 글꼴 변환이 2~4배 느려졌다.
 * 브라우저 워커는 받자마자 0을 보내(수신 확인) 메인 스레드가 그때까지만 기다리게 한다. Blob·Response를 쓰지 않는다:
 * WebKit 워커의 Blob 스트림은 메인 스레드가 바쁜 동안 진행하지 않았다.
 */
const NODE_DEFLATE_WORKER = `const { parentPort } = require('worker_threads');
parentPort.once('message', (b) => { parentPort.postMessage(require('zlib').deflateSync(b).toString('latin1')); });`;
const WEB_DEFLATE_WORKER = `onmessage = async (e) => {
  postMessage(0);
  try {
    const cs = new CompressionStream('deflate');
    const w = cs.writable.getWriter();
    w.write(e.data).catch(() => {});
    w.close().catch(() => {});
    const r = cs.readable.getReader();
    const parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      parts.push(value);
      n += value.length;
    }
    const z = new Uint8Array(n);
    let o = 0;
    for (const p of parts) { z.set(p, o); o += p.length; }
    postMessage(z, [z.buffer]);
  } catch { postMessage(null); }
};`;
interface NodeWorker {
  once(event: 'message' | 'error', listener: (value: unknown) => void): void;
  postMessage(value: unknown, transfer: ArrayBuffer[]): void;
  terminate(): Promise<number>;
  ref(): void;
  unref(): void;
}
type DeflateWorker = { kind: 'node'; worker: NodeWorker } | { kind: 'web'; worker: Worker; url: string };

/** 워커를 만든다. 만들 수 없는 런타임이면 null (CSP가 blob: 워커를 막는 페이지 등) */
function createDeflateWorker(): DeflateWorker | null {
  try {
    const getBuiltin = (globalThis as { process?: { getBuiltinModule?(id: string): unknown } }).process?.getBuiltinModule;
    const threads = getBuiltin?.('node:worker_threads') as { Worker: new (code: string, options: { eval: true }) => NodeWorker } | undefined;
    if (threads) return { kind: 'node', worker: new threads.Worker(NODE_DEFLATE_WORKER, { eval: true }) };
    if (typeof Worker === 'function' && typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(new Blob([WEB_DEFLATE_WORKER], { type: 'text/javascript' }));
      return { kind: 'web', worker: new Worker(url), url };
    }
  } catch {
    // 워커를 만들 수 없으면 같은 스레드에서 압축한다
  }
  return null;
}

function closeDeflateWorker(w: DeflateWorker): void {
  if (w.kind === 'node') {
    void w.worker.terminate();
  } else {
    w.worker.terminate();
    URL.revokeObjectURL(w.url);
  }
}

/**
 * 첫 렌더를 위해 글꼴을 내려받기 전에 띄워 둔 워커(warmFieldFontWorker). 워커가 뜨는 시간(Node 약 25 ms,
 * 브라우저는 메인 스레드가 태스크를 내줄 때만 진행)이 글꼴 내려받기와 겹친다. 쓰지 않으면 startFieldFontDeflate가 닫는다.
 */
let spareWorker: DeflateWorker | null = null;

interface DeflateJob<T> {
  /** 압축 결과 */
  done: Promise<T>;
  /** 워커가 입력을 받았을 때 끝난다. 이 뒤로는 메인 스레드가 동기로 돌아도 워커 압축이 진행된다. */
  received: Promise<void>;
}

/**
 * 다른 스레드에서 압축해 이진 문자열로 받는다. 렌더가 레이아웃·페인트를 동기로 도는 동안 워커가 압축을 끝내, 출력 직전 대기가 거의 없다.
 * 브라우저는 메인 스레드가 태스크를 내주지 않으면 워커를 띄우지도, 메시지를 넘기지도 않으므로(Chromium) received를 기다린 뒤 레이아웃을 시작한다.
 * 워커를 만들 수 없는 런타임이면 null.
 */
function deflateInWorker(bytes: Uint8Array): DeflateJob<string> | null {
  const w = spareWorker ?? createDeflateWorker();
  spareWorker = null;
  if (!w) return null;
  const copy = bytes.slice();
  if (w.kind === 'node') {
    const worker = w.worker;
    worker.ref();
    const done = new Promise<string>((resolve, reject) => {
      worker.once('message', (z) => {
        void worker.terminate();
        resolve(z as string);
      });
      worker.once('error', (e) => {
        void worker.terminate();
        reject(e);
      });
      worker.postMessage(copy, [copy.buffer as ArrayBuffer]);
    });
    // Node 워커는 메인 스레드와 따로 뜨고 메시지를 받는다
    return { done, received: Promise.resolve() };
  }
  const worker = w.worker;
  let markReceived!: () => void;
  const received = new Promise<void>((resolve) => {
    markReceived = resolve;
  });
  const done = new Promise<string>((resolve, reject) => {
    const finish = () => {
      markReceived();
      closeDeflateWorker(w);
    };
    worker.onmessage = (e: MessageEvent<Uint8Array | 0 | null>) => {
      if (e.data === 0) return markReceived();
      finish();
      if (e.data) resolve(binaryString(e.data));
      else reject(new Error('deflate worker failed'));
    };
    worker.onerror = worker.onmessageerror = () => {
      finish();
      reject(new Error('deflate worker failed'));
    };
    worker.postMessage(copy, [copy.buffer as ArrayBuffer]);
  });
  return { done, received };
}

function deflateFont(bytes: Uint8Array): DeflateJob<string | null> {
  let job = deflatedFonts.get(bytes);
  let received = Promise.resolve();
  if (job) {
    deflatedFonts.delete(bytes);
  } else {
    const worker = deflateInWorker(bytes);
    if (worker) received = worker.received;
    const inThread = () => deflateInThread(bytes).then(binaryString);
    job = (worker?.done ?? inThread()).catch(inThread).then((z) => z, () => null);
  }
  deflatedFonts.set(bytes, job);
  if (deflatedFonts.size > DEFLATED_FONT_LIMIT) deflatedFonts.delete(deflatedFonts.keys().next().value as Uint8Array);
  return { done: job, received };
}

/**
 * 첫 렌더라면(압축 캐시가 비어 있으면) 문서에 TextField·SelectField가 있을 때 압축 워커를 미리 띄운다(src/core/session.ts compile 시작).
 * Node 워커는 unref해 둬 렌더가 실패해도 프로세스를 붙잡지 않는다. 쓸 때 ref한다(deflateInWorker).
 */
export function warmFieldFontWorker(tree: PdfNode): void {
  if (spareWorker || deflatedFonts.size || typeof CompressionStream !== 'function') return;
  let hasField = false;
  walkNodes(tree, (n) => {
    if (n.type === 'textfield' || n.type === 'selectfield') hasField = true;
  });
  if (!hasField) return;
  spareWorker = createDeflateWorker();
  if (spareWorker?.kind === 'node') spareWorker.worker.unref();
}

/** 이 문서의 필드 글꼴 압축이 끝날 때까지 기다린다. doc.output 전에 부른다(src/core/session.ts). */
export async function fieldFontsReady(doc: object): Promise<void> {
  await Promise.all(pendingDeflates.get(doc) ?? []);
}

/** compress가 켜져 있고(jsPDF 필터가 FlateEncode 하나) 런타임에 CompressionStream이 있으면 미리 압축한다. */
function canDeflate(doc: jsPDF): boolean {
  const filters = (doc.internal as unknown as FontEvents).getFilters();
  return typeof CompressionStream === 'function' && filters.length === 1 && filters[0] === 'FlateEncode';
}

/**
 * 글꼴이 가진 유니코드 구간 [시작, 끝]. jsPDF와 같이 첫 (3,1) 또는 (0,*) format 4 cmap을 쓰고(jspdf.es.js:23219, :23441-23455),
 * 구간 안의 코드는 모두 codeMap에 오른다(:23273-23286). 그래서 fontSupports(src/core/session.ts)와 같은 판정이 된다.
 * 유니코드 cmap이 없으면 null.
 */
function unicodeRanges(ttf: Uint8Array): Array<[number, number]> | null {
  const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  let cmap = -1;
  for (let i = 0; i < dv.getUint16(4); i++) {
    const rec = 12 + i * 16;
    if (dv.getUint32(rec) === 0x636d6170) cmap = dv.getUint32(rec + 8); // 'cmap'
  }
  if (cmap < 0) return null;
  for (let i = 0; i < dv.getUint16(cmap + 2); i++) {
    const rec = cmap + 4 + i * 8;
    const platform = dv.getUint16(rec);
    const sub = cmap + dv.getUint32(rec + 4);
    if (dv.getUint16(sub) !== 4 || !((platform === 3 && dv.getInt16(rec + 2) === 1) || platform === 0)) continue;
    const segs = dv.getUint16(sub + 6) / 2;
    const ranges: Array<[number, number]> = [];
    for (let k = 0; k < segs; k++) ranges.push([dv.getUint16(sub + 16 + segs * 2 + k * 2), dv.getUint16(sub + 14 + k * 2)]);
    return ranges;
  }
  return null;
}
/** 글꼴 바이트 → unicodeRanges 결과. 웹 폰트 관리자가 렌더 사이에 같은 바이트 객체를 다시 쓴다 */
const rangesByFont = new WeakMap<Uint8Array, Array<[number, number]> | null>();

/**
 * TextField·SelectField가 쓸 웹 폰트의 압축을 레이아웃 전에 시작한다(src/core/session.ts, 웹 폰트를 문서에 넣기 전).
 * 필드마다 fieldFont와 같은 규칙(fieldFamily, 'normal' 스타일)으로 글꼴을 골라, 필드가 쓰는 글꼴만 압축한다.
 * 글자 판정은 jsPDF가 글꼴을 읽기 전이라 글꼴 바이트의 cmap(unicodeRanges)으로 한다. 문서에 넣는 동안(첫 렌더 약 34 ms)에도 압축이 진행된다.
 * 워커 압축은 메인 스레드가 레이아웃·페인트를 도는 동안 진행되므로, 일찍 시작할수록 첫 렌더의 출력 직전 대기가 줄어든다.
 * 돌려준 Promise는 워커가 입력을 받았을 때 끝난다. 레이아웃 전에 기다린다.
 * 결과는 docDeflates에 글꼴 VFS 이름으로 남고, embedFieldFont가 그 이름으로 찾아 쓴다.
 */
export async function startFieldFontDeflate(
  doc: jsPDF,
  tree: PdfNode,
  fonts: readonly { family: string; style: string; fileName: string; bytes: Uint8Array }[],
  families: readonly string[],
  fallback: string,
): Promise<void> {
  try {
    await deflateFieldFonts(doc, tree, fonts, families, fallback);
  } finally {
    if (spareWorker) closeDeflateWorker(spareWorker);
    spareWorker = null;
  }
}

async function deflateFieldFonts(
  doc: jsPDF,
  tree: PdfNode,
  fonts: readonly { family: string; style: string; fileName: string; bytes: Uint8Array }[],
  families: readonly string[],
  fallback: string,
): Promise<void> {
  if (!fonts.length || !canDeflate(doc)) return;
  const normal = (family: string) => fonts.find((f) => f.family === family && f.style === 'normal');
  const supports = (family: string, cp: number): boolean => {
    const font = normal(family);
    let ranges = font ? rangesByFont.get(font.bytes) : null;
    if (font && ranges === undefined) {
      ranges = unicodeRanges(font.bytes);
      rangesByFont.set(font.bytes, ranges);
    }
    // src/core/session.ts fontSupports와 같다: cmap이 없는 글꼴(표준 14 폰트 등)은 Latin-1 범위만 가진다
    return ranges ? ranges.some(([a, b]) => cp >= a && cp <= b) : cp < 0x100;
  };
  const names = new Set<string>();
  walkNodes(tree, (n) => {
    const texts = fieldTexts(n);
    const name = texts && normal(fieldFamily(texts, families, fallback, supports))?.fileName;
    if (name) names.add(name);
  });
  const jobs = new Map<string, Promise<string | null>>();
  const received: Promise<void>[] = [];
  for (const f of fonts) {
    if (!names.has(f.fileName)) continue;
    const job = deflateFont(f.bytes);
    jobs.set(f.fileName, job.done);
    received.push(job.received);
  }
  if (!jobs.size) return;
  docDeflates.set(doc, jobs);
  await Promise.all(received);
}

/** PDF 이름 객체. jsPDF toPDFName(jspdf.es.js:850-870)과 같이 구분 문자·범위 밖 문자를 #xx로 쓴다. */
function pdfName(name: string): string {
  return '/' + name.replace(/[^\x21-\x7e]|[#%()/<>[\]{}]/g, (c) => '#' + c.charCodeAt(0).toString(16).padStart(2, '0'));
}

/** ToUnicode CMap. jsPDF toUnicodeCmap(jspdf.es.js:21863-21887)과 같은 형식이다. */
function toUnicodeCMap(map: Record<number, number>): string {
  const hex4 = (n: number) => ('0000' + n.toString(16)).slice(-4);
  const codes = Object.keys(map).map(Number).sort((a, b) => a - b);
  const blocks: string[] = [];
  for (let i = 0; i < codes.length; i += 100) {
    const chunk = codes.slice(i, i + 100).map((c) => `<${hex4(c)}><${hex4(map[c] as number)}>`);
    blocks.push(`${chunk.length} beginbfchar\n${chunk.join('\n')}\nendbfchar`);
  }
  return '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <<\n  /Registry (Adobe)\n  /Ordering (UCS)\n  /Supplement 0\n>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000><ffff>\nendcodespacerange\n'
    + blocks.join('\n') + '\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
}

/**
 * 필드 글꼴을 사용됨으로 표시하고(그래서 /DA가 가리키는 글꼴이 파일에 들어간다), 내장 TTF라면 서브셋이 아닌 전체로 넣는다.
 * jsPDF는 그린 글자의 글리프만 내장하므로(jspdf.es.js:21896) 뷰어에서 새로 친 글자는 글꼴에 없어 보이지 않는다.
 * - ToUnicode·/W: cmap의 모든 글리프를 jsPDF가 그린 글자와 같은 형식으로 장부에 올린다.
 *   출력이 시작될 때(buildDocument, :3338-3343 → putFonts :2869) 한 번만 한다. 렌더 중에 올리면 이후 본문 글자마다
 *   widths.indexOf(:21849)가 커진 배열을 훑는다.
 * - 글꼴 객체: jsPDF Identity-H 출력기(:21888-21960)와 같은 객체를 직접 쓰고, 글꼴 파일에는 원본 TTF를 넣는다.
 *   글리프 번호는 원본 그대로라(CIDToGIDMap /Identity) 본문·/AP의 글리프 코드와 맞는다. jsPDF 출력기에 맡기면 글꼴 바이트를
 *   한 글자씩 문자열에 이어 붙여(:21898-21901) 2.7 MB 글꼴에서 렌더마다 약 90 ms가 든다. 그래서 putFonts 직전
 *   (postPutAdditionalObjects, :3343 putAdditionalObjects 끝)에 인코딩을 표지로 바꿔 jsPDF 출력기가 건너뛰게 하고,
 *   이 글꼴의 putFont에서 인코딩을 되돌린 뒤 쓴다.
 */
function embedFieldFont(ctx: PdfRenderContext, font: ResolvedFont): void {
  captureOutput(ctx, () => {
    ctx.applyFont(font);
    ctx.doc.text(' ', 0, 0);
  });
  const internal = ctx.doc.internal as unknown as FontEvents;
  const f = internal.getFont(font.family, font.style);
  const meta = f.metadata;
  if (!meta || f.encoding !== 'Identity-H' || wholeFonts.has(meta)) return;
  wholeFonts.add(meta);
  // startFieldFontDeflate가 이 글꼴을 미리 압축했으면 그 결과를 쓴다. 아니면 jsPDF 필터에 맡긴다.
  let deflated: string | null = null;
  const pending = docDeflates.get(ctx.doc)?.get(f.postScriptName);
  if (pending) {
    const job = pending.then((s) => {
      deflated = s;
    });
    const jobs = pendingDeflates.get(ctx.doc) ?? [];
    jobs.push(job);
    pendingDeflates.set(ctx.doc, jobs);
  }
  internal.events.subscribe('postPutAdditionalObjects', () => {
    f.encoding = WHOLE_FONT_MARK;
  });
  internal.events.subscribe('putFont', ({ font: target, out, newObject, putStream }) => {
    if (target !== f) return;
    f.encoding = 'Identity-H';
    const fontFile = newObject();
    if (deflated !== null) {
      putStream({
        data: deflated,
        filters: [],
        alreadyAppliedFilters: ['/FlateDecode'],
        additionalKeyValues: [{ key: 'Length1', value: meta.rawData.length }],
        objectId: fontFile,
      });
    } else {
      putStream({ data: binaryString(meta.rawData), addLength1: true, objectId: fontFile });
    }
    out('endobj');
    const cmap = newObject();
    putStream({ data: toUnicodeCMap(meta.toUnicode), addLength1: true, objectId: cmap });
    out('endobj');
    const name = pdfName(f.fontName);
    const descriptor = newObject();
    out(`<<\n/Type /FontDescriptor\n/FontName ${name}\n/FontFile2 ${fontFile} 0 R\n/FontBBox ${pdfObjectConvert(meta.bbox)}`
      + `\n/Flags ${meta.flags}\n/StemV ${meta.stemV}\n/ItalicAngle ${meta.italicAngle}\n/Ascent ${meta.ascender}`
      + `\n/Descent ${meta.decender}\n/CapHeight ${meta.capHeight}\n>>\nendobj`);
    const descendant = newObject();
    out(`<<\n/Type /Font\n/BaseFont ${name}\n/FontDescriptor ${descriptor} 0 R\n/W ${pdfObjectConvert(meta.Unicode.widths)}`
      + '\n/CIDToGIDMap /Identity\n/DW 1000\n/Subtype /CIDFontType2\n/CIDSystemInfo\n<<\n/Supplement 0\n/Registry (Adobe)'
      + '\n/Ordering (Identity-H)\n>>\n>>\nendobj');
    f.objectNumber = newObject();
    out(`<<\n/Type /Font\n/Subtype /Type0\n/ToUnicode ${cmap} 0 R\n/BaseFont ${name}\n/Encoding /Identity-H`
      + `\n/DescendantFonts [${descendant} 0 R]\n>>\nendobj`);
    f.isAlreadyPutted = true;
  });
  internal.events.subscribe('postPutResources', () => {
    f.encoding = 'Identity-H';
  });
  let filled = false;
  internal.events.subscribe('buildDocument', () => {
    if (filled) return;
    filled = true;
    const widths = meta.Unicode.widths;
    const listed = new Set<number>();
    for (let i = 0; i < widths.length; i += 2) listed.add(widths[i] as number);
    for (const [code, gid] of Object.entries(meta.cmap.unicode.codeMap)) {
      if (!gid) continue;
      if (!(gid in meta.toUnicode)) meta.toUnicode[gid] = Number(code);
      if (!listed.has(gid)) {
        listed.add(gid);
        widths.push(gid, [parseInt(String(meta.widthOfGlyph(gid)), 10)]);
      }
    }
  });
}

/**
 * 칸 안 글자(/AP /N 내용)를 그린다.
 * y는 필드 상자 하단 원점 좌표가 되도록 넘긴다. jsPDF가 쓰는 좌표는 페이지높이 − y다(jspdf.es.js:5099-5106).
 */
function fieldAppearance(ctx: PdfRenderContext, rect: Rect, font: ResolvedFont, colorHex: string, text: string, opts: { multiline: boolean; align: 'left' | 'center' | 'right'; textW: number }): Appearance {
  const { doc, coords } = ctx;
  const hUnits = coords.tx(rect.h);
  const pageH = doc.internal.pageSize.getHeight();
  const m = ctx.fontMetrics(font);
  const size = font.sizePx;
  const glyphH = size * (m.ascent - m.descent);
  const lineH = size * ctx.theme.font.lineHeight;
  const out = captureOutput(ctx, () => {
    ctx.applyFont(font);
    doc.setTextColor(colorHex);
    const lines: string[] = opts.multiline ? (doc.splitTextToSize(text, coords.tx(opts.textW)) as string[]) : [text.replace(/\r?\n/g, ' ')];
    lines.forEach((line, i) => {
      const top = opts.multiline ? FIELD_PAD_Y + i * lineH + (lineH - glyphH) / 2 : (rect.h - glyphH) / 2;
      const w = ctx.measureText(line);
      const x = opts.align === 'right' ? FIELD_PAD_X + opts.textW - w : opts.align === 'center' ? FIELD_PAD_X + (opts.textW - w) / 2 : FIELD_PAD_X;
      doc.text(line, coords.tx(x), pageH - hUnits + coords.tx(top + size * m.ascent), { baseline: 'alphabetic', align: 'left' });
    });
  });
  const k = doc.internal.scaleFactor;
  const wPt = coords.tx(rect.w) * k;
  const hPt = hUnits * k;
  return { stream: ['/Tx BMC', 'q', `0 0 ${wPt.toFixed(2)} ${hPt.toFixed(2)} re W n`, ...out, 'Q', 'EMC'].join('\n'), wPt, hPt };
}

const dictOnlyDocs = new WeakSet<AcroInternal>();

/**
 * 내용이 빈 객체(필드 사전·AcroForm 사전)를 스트림 없이 사전으로 쓰게 한다. 문서마다 한 번 건다.
 * jsPDF AcroForm은 사전을 putStream으로 쓰는데(jspdf.es.js:6510, :6674), compress가 켜져 있으면 빈 데이터도
 * FlateEncode가 8바이트로 만들어(:13303-13314) 사전 뒤에 stream이 붙는다(:2408-2412). pdf.js는 스트림이 된 필드·AcroForm 사전을
 * 폼으로 읽지 않아 Firefox에서 필드가 하나도 없는 문서가 된다. 빈 데이터는 필터 없이 넘기면 stream 없이 사전만 쓴다.
 */
function writeEmptyStreamsAsDicts(internal: AcroInternal): void {
  if (dictOnlyDocs.has(internal)) return;
  dictOnlyDocs.add(internal);
  const put = internal.putStream;
  internal.putStream = (options) => put(options.data ? options : { ...options, filters: [] });
}

/**
 * addField 뒤에 부른다. /DA 글꼴·색을 정하고, 필드 사전을 쓸 때(getKeyValueListForStream) /DA(텍스트 필드)·/V·/Opt·/AP를 덧붙인다.
 * /AP XObject는 출력할 때마다 새 객체 번호를 받는다. 필드 objId도 출력마다 새로 받기 때문이다(jspdf.es.js:6356-6373).
 * AcroForm /DR은 jsPDF가 쓰지 않으므로(:6771-6812) 공유 리소스 사전(2 0 R, :6750과 같은 참조)으로 채운다.
 */
function bindFieldText(ctx: PdfRenderContext, field: object, font: ResolvedFont, colorHex: string, entries: { V?: string; Opt?: readonly string[]; ap?: Appearance }): void {
  const f = field as AcroFieldObject;
  f.fontName = font.family;
  f.fontStyle = font.style;
  f.color = colorHex;
  const base = f.getKeyValueListForStream;
  f.getKeyValueListForStream = function (this: AcroFieldObject): KeyValue[] {
    const internal = this.scope.internal;
    const encrypt = internal.getEncryptor(this.objId);
    const list = base.call(this).filter((kv) => kv.key !== 'Opt');
    // jsPDF는 텍스트 필드의 /DA를 쓰지 않는다(jspdf.es.js:7142). 가변 글자 필드에는 /DA가 있어야 하므로 선택 필드와 같은 식(:8612-8619)으로 쓴다
    if (!list.some((kv) => kv.key === 'DA')) {
      const da = `/${internal.getFont(this.fontName, this.fontStyle).id} ${this.fontSize} Tf ${this.scope.__private__.encodeColorString(this.color)}`;
      list.push({ key: 'DA', value: pdfTextString(da, encrypt) });
    }
    if (entries.V) list.push({ key: 'V', value: pdfTextString(entries.V, encrypt) });
    if (entries.Opt) list.push({ key: 'Opt', value: `[${entries.Opt.map((o) => pdfTextString(o, encrypt)).join(' ')}]` });
    const ap = entries.ap;
    if (ap) {
      const xobj = {
        objId: internal.newObjectDeferred(),
        putStream(): void {
          internal.putStream({
            data: ap.stream,
            additionalKeyValues: [
              { key: 'Type', value: '/XObject' },
              { key: 'Subtype', value: '/Form' },
              { key: 'BBox', value: `[0 0 ${ap.wPt.toFixed(2)} ${ap.hPt.toFixed(2)}]` },
              { key: 'Resources', value: '2 0 R' },
            ],
            objectId: this.objId,
          });
          internal.out('endobj');
        },
      };
      internal.acroformPlugin.xForms.push(xobj);
      list.push({ key: 'AP', value: `<</N ${xobj.objId} 0 R>>` });
    }
    return list;
  };
  const root = (ctx.doc.internal as unknown as AcroInternal).acroformPlugin.acroFormDictionaryRoot;
  if (root && !Object.prototype.hasOwnProperty.call(root, 'DR')) Object.defineProperty(root, 'DR', { value: '2 0 R', enumerable: true, configurable: false });
}

function paintPlaceholder(ctx: PdfRenderContext, rect: Rect, text: string, sizePx: number): void {
  withGraphicsState(ctx, () => {
    ctx.applyFont({ family: ctx.defaultFontFamily, style: 'normal', sizePx });
    applyTextColor(ctx, parseColor('muted', ctx.tokens));
    const y = rect.y + (rect.h - sizePx) / 2;
    ctx.doc.text(text, ctx.coords.tx(rect.x + FIELD_PAD_X), ctx.coords.tx(y), { baseline: 'top', align: 'left' });
  });
}

const textFieldImpl: NodeImpl<TextFieldProps> = {
  measure(node, ctx, c): Size {
    const size = measureField(node.props.w, node.props.h, c.maxW);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect): void {
    const props = node.props;
    paintFieldBox(ctx, rect, props);
    if (props.placeholder && !props.value) paintPlaceholder(ctx, rect, props.placeholder, props.fontSize ?? ctx.theme.font.small);
    if (ctx.dryRun) return;
    const field = new AcroFormTextField();
    applyCommon(field, ctx, rect, props);
    field.multiline = props.multiline ?? false;
    if (props.maxLength !== undefined) field.maxLength = props.maxLength;
    if (props.align) field.textAlign = props.align;
    const value = props.value ?? '';
    const font = fieldFont(ctx, [value], props.fontSize ?? ctx.theme.font.body);
    const color = parseColor('text', ctx.tokens).hex;
    embedFieldFont(ctx, font);
    const ap = value ? fieldAppearance(ctx, rect, font, color, value, { multiline: props.multiline ?? false, align: props.align ?? 'left', textW: rect.w - 2 * FIELD_PAD_X }) : undefined;
    ctx.doc.addField(field);
    bindFieldText(ctx, field, font, color, { V: value, ...(ap ? { ap } : {}) });
  },
};

const checkBoxImpl: NodeImpl<CheckBoxProps> = {
  measure(node, ctx): Size {
    const w = node.props.w ?? DEFAULT_CHECK;
    const size = { w, h: node.props.h ?? w };
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect): void {
    const props = node.props;
    paintFieldBox(ctx, rect, { ...props, h: rect.h, radius: props.radius ?? 3 });
    if (ctx.dryRun) return;
    const field = new AcroFormCheckBox();
    applyCommon(field, ctx, rect, { ...props, h: rect.h });
    field.appearanceState = props.checked ? 'On' : 'Off';
    ctx.doc.addField(field);
  },
};

const selectFieldImpl: NodeImpl<SelectFieldProps> = {
  measure(node, ctx, c): Size {
    const size = measureField(node.props.w, node.props.h, c.maxW);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect): void {
    const props = node.props;
    paintFieldBox(ctx, rect, props);
    // 우측 ▾ 표시
    const s = Math.min(rect.h * 0.3, 8);
    const cx = rect.x + rect.w - FIELD_PAD_X - s;
    const cy = rect.y + rect.h / 2;
    withGraphicsState(ctx, () => {
      ctx.doc.setFillColor(ctx.tokens.muted ?? '#666666');
      ctx.doc.triangle(ctx.tx(cx - s), ctx.tx(cy - s / 2), ctx.tx(cx + s), ctx.tx(cy - s / 2), ctx.tx(cx), ctx.tx(cy + s / 2), 'F');
    });
    if (ctx.dryRun) return;
    const field = new AcroFormComboBox();
    applyCommon(field, ctx, rect, props);
    field.edit = props.editable ?? false;
    const value = props.value ?? '';
    const font = fieldFont(ctx, [...props.options, value], props.fontSize ?? ctx.theme.font.body);
    const color = parseColor('text', ctx.tokens).hex;
    embedFieldFont(ctx, font);
    const ap = value ? fieldAppearance(ctx, rect, font, color, value, { multiline: false, align: 'left', textW: rect.w - 3 * FIELD_PAD_X - 2 * s }) : undefined;
    ctx.doc.addField(field);
    bindFieldText(ctx, field, font, color, { V: value, Opt: props.options, ...(ap ? { ap } : {}) });
  },
};

registerNode<TextFieldProps>('textfield', textFieldImpl);
registerNode<CheckBoxProps>('checkbox', checkBoxImpl);
registerNode<SelectFieldProps>('selectfield', selectFieldImpl);

/** 한 줄/여러 줄 텍스트 입력 필드 */
export const TextField = defineLeaf<TextFieldProps>('textfield');
/** 체크박스 */
export const CheckBox = defineLeaf<CheckBoxProps>('checkbox');
/** 드롭다운 선택 (editable이면 직접 입력 가능) */
export const SelectField = defineLeaf<SelectFieldProps>('selectfield');
