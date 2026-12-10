/**
 * 같은 문서를 두 번 렌더했을 때 바이트가 달라지는 이유를 고정한다.
 *  - jsPDF는 문서마다 /ID를 Math.random으로 만들고(node_modules/jspdf/dist/jspdf.es.js setFileId),
 *    /CreationDate는 렌더 시각이다. 암호화가 없으면 이 두 값만 다르다.
 *  - security(암호화)를 쓰면 키가 /ID에서 나오므로(PDFSecurity(…, fileId)) 암호화된 문자열(/Producer·/Title·/CreationDate)의
 *    바이트가 모두 달라진다. 암호문에 \ ( ) 바이트가 나오면 jsPDF가 앞에 \를 붙여 쓰므로, 파일 길이는 그 이스케이프 수만큼
 *    렌더마다 달라질 수 있다. 이스케이프를 뺀 길이는 같다.
 *  - Math.random과 Date를 고정하면 암호화 여부와 관계없이 바이트가 같다. Math.random을 상수로 고정하면 jsPDF PubSub의
 *    구독 토큰(Math.random().toString(35))이 겹쳐 플러그인 핸들러가 사라지므로, 렌더마다 같은 씨앗의 수열을 쓴다.
 * Node와 브라우저(tests/browser/run.mjs) 모두에서 돈다.
 */
import { describe, expect, it, vi } from 'vitest';
import { Document, Page, Text, renderPdfToBytes, type RenderPdfConfig } from '../src/index';

const doc = () => Document({ title: 'determinism' }, Page({ p: 40 }, Text({ size: 14 }, 'same input, same layout')));
const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');
const mask = (s: string) =>
  s.replace(/\/ID \[ <[0-9A-F]{32}> <[0-9A-F]{32}> \]/g, '/ID [ <ID> <ID> ]').replace(/\/CreationDate \(D:[^)]*\)/g, '/CreationDate (D:DATE)');
const SECURITY: RenderPdfConfig = { security: { userPassword: 'u', ownerPassword: 'o', permissions: ['print'] } };
/** 문자열 객체 안의 이스케이프(\\ \( \)) 수 */
const escapes = (s: string) =>
  [...s.matchAll(/\/(?:Producer|Title|CreationDate) \(((?:\\[\\()]|[^\\()])*)\)/g)].reduce((n, m) => n + (m[1]!.match(/\\[\\()]/g)?.length ?? 0), 0);
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

async function twice(config: RenderPdfConfig = {}) {
  const a = await renderPdfToBytes(doc(), config);
  // 날짜가 초 단위라 같은 초 안에서는 같다: 두 번째 렌더를 다른 초로 보내 날짜 차이도 드러나게 한다
  await new Promise((r) => setTimeout(r, 1100));
  const b = await renderPdfToBytes(doc(), config);
  return [a, b] as const;
}

/** 렌더마다 같은 씨앗의 Math.random 수열과 고정 Date로 렌더. vi.useFakeTimers는 vitest 워커 상태가 필요해 브라우저 하네스에서 쓸 수 없어 Date를 직접 바꾼다 */
async function renderFixed(config: RenderPdfConfig) {
  const RealDate = Date;
  const FIXED = RealDate.UTC(2026, 0, 2, 3, 4, 5);
  class FixedDate extends RealDate {
    constructor(...args: unknown[]) {
      super(...((args.length ? args : [FIXED]) as [number]));
    }
    static override now() {
      return FIXED;
    }
  }
  let seed = 42;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  });
  globalThis.Date = FixedDate as DateConstructor;
  try {
    return await renderPdfToBytes(doc(), config);
  } finally {
    globalThis.Date = RealDate;
    random.mockRestore();
  }
}

describe('렌더 결정성', () => {
  it('암호화 없음: 두 렌더는 /ID와 /CreationDate만 다르다', async () => {
    const [a, b] = await twice();
    expect(sameBytes(a, b)).toBe(false);
    expect(latin1(a).match(/\/ID \[ <([0-9A-F]{32})>/)?.[1]).not.toBe(latin1(b).match(/\/ID \[ <([0-9A-F]{32})>/)?.[1]);
    expect(latin1(a).match(/\/CreationDate \(D:[^)]*\)/)?.[0]).not.toBe(latin1(b).match(/\/CreationDate \(D:[^)]*\)/)?.[0]);
    expect(mask(latin1(a))).toBe(mask(latin1(b)));
  }, 10_000);

  it('암호화: 암호문 바이트가 다르고, 길이 차이는 암호화된 문자열의 이스케이프 수 차이와 같다', async () => {
    const lengths = new Set<number>();
    for (let i = 0; i < 6; i++) {
      const [a, b] = await twice(SECURITY);
      expect(mask(latin1(a))).not.toBe(mask(latin1(b)));
      expect(a.length - escapes(latin1(a))).toBe(b.length - escapes(latin1(b)));
      lengths.add(a.length - escapes(latin1(a)));
    }
    expect(lengths.size).toBe(1);
  }, 30_000);

  it('Math.random 수열·Date를 고정하면 암호화 없음·암호화 모두 바이트가 같다 (jsPDF 플러그인 오류 없음)', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const [a, b] = [await renderFixed({}), await renderFixed({})];
    expect(sameBytes(a, b)).toBe(true);
    const [c, d] = [await renderFixed(SECURITY), await renderFixed(SECURITY)];
    expect(sameBytes(c, d)).toBe(true);
    expect(latin1(c)).toContain('/Encrypt');
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
