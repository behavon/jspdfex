/**
 * 브라우저 단위 테스트에서 테스트 파일의 node:fs를 대신한다. 픽스처·문서 파일을 하네스 서버(tests/browser/run.mjs)에서
 * 동기 XHR로 읽는다. 라이브러리(src/)는 이 모듈을 쓰지 않는다.
 */
declare const __REPO__: string;

/** 경로·file: URL·http(s): URL(하네스가 서빙하는 저장소 경로)을 디스크 절대 경로로 바꾼다 */
export function toDiskPath(p: unknown): string {
  const s = p instanceof URL ? p.href : String(p);
  if (/^https?:/i.test(s)) return __REPO__ + decodeURIComponent(new URL(s).pathname);
  if (/^file:/i.test(s)) return decodeURIComponent(new URL(s).pathname).replace(/^\/([A-Za-z]:)/, '$1');
  return s.replace(/\\/g, '/');
}

export function shimRequest(op: string, path: string, body?: Uint8Array): Uint8Array {
  const x = new XMLHttpRequest();
  x.open(body ? 'POST' : 'GET', `/__shim/${op}?p=${encodeURIComponent(path)}`, false);
  x.overrideMimeType('text/plain; charset=x-user-defined');
  x.send(body ? (body as unknown as XMLHttpRequestBodyInit) : null);
  const t = x.responseText;
  if (x.status !== 200) {
    const e = new Error(`ENOENT: ${op} ${path}: ${t}`) as Error & { code: string };
    e.code = 'ENOENT';
    throw e;
  }
  const u = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i) & 0xff;
  return u;
}

const text = (u: Uint8Array) => new TextDecoder().decode(u);

export function readFileSync(p: unknown, enc?: string | { encoding?: string }): Uint8Array | string {
  const u = shimRequest('read', toDiskPath(p));
  const e = typeof enc === 'string' ? enc : enc?.encoding;
  return e ? text(u) : u;
}

export function existsSync(p: unknown): boolean {
  return text(shimRequest('exists', toDiskPath(p))) === '1';
}

export function readdirSync(p: unknown): string[] {
  return JSON.parse(text(shimRequest('ls', toDiskPath(p)))) as string[];
}

const nodeOnly = (name: string) => () => {
  throw new Error(`fs.${name} is not available in the browser test run`);
};
export const writeFileSync = nodeOnly('writeFileSync');
export const mkdtempSync = nodeOnly('mkdtempSync');
export const mkdirSync = nodeOnly('mkdirSync');

export default { readFileSync, existsSync, readdirSync, writeFileSync, mkdtempSync, mkdirSync };
