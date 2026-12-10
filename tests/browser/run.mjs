/**
 * 브라우저 단위 테스트: tests/*.test.ts(x)를 Chromium·Firefox·WebKit에서 그대로 실행한다.
 *
 *   npm run test:browser                      (세 브라우저 모두)
 *   node tests/browser/run.mjs chromium       (하나만)
 *   FILES=audit-core,flow-gap node tests/browser/run.mjs   (파일 일부만)
 *
 * - Vite 개발 서버가 저장소를 그대로 서빙하고, 하네스 페이지(tests/browser/index.html)가
 *   vitest 자체 실행기(vitest/browser의 startTests)로 테스트 파일을 수집·실행한다.
 * - 라이브러리(src/)는 브라우저 코드 그대로 돈다. 테스트 파일이 쓰는 node:fs·node:zlib 등만
 *   tests/browser/shims/*로 바꾸며, 이 대체 모듈은 픽스처 읽기·압축 같은 테스트 준비 작업을 서버에 맡긴다.
 * - Node에서만 의미가 있는 파일(BROWSER_EXCLUDE)은 브라우저 실행에서 뺀다.
 */
import { createServer } from 'vite';
import { chromium, firefox, webkit } from 'playwright';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import * as zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';

const REPO = realpathSync.native(fileURLToPath(new URL('../..', import.meta.url))).replace(/\\/g, '/');
const here = (p) => `${REPO}/${p}`;
/** 테스트가 읽는 저장소 밖 경로 (있으면 쓰고, 없으면 해당 테스트가 스스로 건너뛴다) */
const EXTRA_READ_ROOTS = ['C:/workspace2024/guardbraingop/GuardBrain/additionals/htdocs/assets/font'];

/** 브라우저에서 돌리지 않는 파일과 이유 */
export const BROWSER_EXCLUDE = {
  'ssr.test.ts': 'Node 서버 렌더(SSR)와 Node 힙 측정(process.memoryUsage)을 검사하는 파일',
  'requirements.test.ts': '저장소 파일·git 상태를 검사하는 파일(런타임 동작이 아님)',
};

const ENGINES = { chromium, firefox, webkit };
const want = process.argv.slice(2).filter((a) => a in ENGINES);
const browsers = want.length ? want : ['chromium', 'firefox', 'webkit'];
const onlyFiles = (process.env.FILES ?? '').split(',').map((s) => s.trim()).filter(Boolean);

const files = readdirSync(here('tests'))
  .filter((f) => /\.test\.tsx?$/.test(f) && !(f in BROWSER_EXCLUDE))
  .filter((f) => !onlyFiles.length || onlyFiles.some((o) => f.startsWith(o)))
  .sort();

const allowed = (p) => {
  const n = p.replace(/\\/g, '/').toLowerCase();
  return [REPO, ...EXTRA_READ_ROOTS].some((r) => n.startsWith(r.toLowerCase() + '/'));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** 테스트 파일의 node:fs·node:zlib 대체 모듈이 동기 XHR로 부르는 서버 쪽 처리 */
const shimServer = {
  name: 'behavon-jspdfex-test-shims',
  configureServer(server) {
    server.middlewares.use('/__shim', async (req, res) => {
      const u = new URL(req.url, 'http://local');
      const op = u.pathname.replace(/^\//, '');
      const p = u.searchParams.get('p') ?? '';
      try {
        if (op === 'read' || op === 'exists' || op === 'ls') {
          if (!allowed(p)) throw new Error(`path outside the allowed roots: ${p}`);
          if (op === 'exists') return res.end(existsSync(p) ? '1' : '0');
          if (op === 'ls') return res.end(JSON.stringify(readdirSync(p)));
          res.setHeader('content-type', 'application/octet-stream');
          return res.end(readFileSync(p));
        }
        const fn = op.startsWith('zlib/') ? op.slice(5) : '';
        if (!['brotliCompressSync', 'brotliDecompressSync', 'deflateSync', 'inflateSync'].includes(fn)) throw new Error(`unknown op ${op}`);
        res.setHeader('content-type', 'application/octet-stream');
        return res.end(zlib[fn](await readBody(req)));
      } catch (e) {
        res.statusCode = 404;
        res.end(String(e && e.message ? e.message : e));
      }
    });
  },
};

const shim = (name) => here(`tests/browser/shims/${name}.ts`);
const server = await createServer({
  configFile: false,
  root: REPO,
  logLevel: 'warn',
  define: { __REPO__: JSON.stringify(REPO) },
  resolve: {
    alias: [
      { find: /^behavon-jspdfex\/jsx-runtime$/, replacement: here('src/jsx-runtime.ts') },
      { find: /^behavon-jspdfex\/jsx-dev-runtime$/, replacement: here('src/jsx-dev-runtime.ts') },
      { find: /^behavon-jspdfex\/woff2$/, replacement: here('src/woff2.ts') },
      { find: /^behavon-jspdfex\/variable-font$/, replacement: here('src/variable-font.ts') },
      { find: /^behavon-jspdfex$/, replacement: here('src/index.ts') },
      { find: /^(node:)?fs$/, replacement: shim('fs') },
      { find: /^(node:)?zlib$/, replacement: shim('zlib') },
      { find: /^(node:)?path$/, replacement: shim('path') },
      { find: /^(node:)?url$/, replacement: shim('url') },
      { find: /^(node:)?os$/, replacement: shim('os') },
      { find: /^(node:)?child_process$/, replacement: shim('child_process') },
    ],
  },
  esbuild: { jsx: 'automatic', jsxImportSource: 'behavon-jspdfex' },
  plugins: [shimServer],
  server: { port: Number(process.env.PORT ?? 5179), strictPort: false, fs: { strict: false } },
  optimizeDeps: { include: ['jspdf', 'chai', 'vitest > expect-type', 'vitest > picomatch', 'pathe'], exclude: ['vitest'] },
});
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, '');

const out = { started: new Date().toISOString(), files, exclude: BROWSER_EXCLUDE, browsers: {} };
let failed = 0;
try {
  for (const name of browsers) {
    const browser = await ENGINES[name].launch();
    const page = await browser.newPage();
    const pageErrors = [];
    const note = (msg) => { pageErrors.push(msg); console.log(`  [${name}] ${msg}`); };
    page.on('pageerror', (e) => note(`pageerror: ${String(e.message).slice(0, 300)}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/synchronous XMLHttpRequest/i.test(m.text())) note(`console.error: ${m.text().slice(0, 300)}`); });
    const t0 = Date.now();
    await page.goto(`${base}/tests/browser/index.html?files=${encodeURIComponent(files.join(','))}`);
    // 하네스가 2분 안에 시작하지 않으면(모듈 로드 실패) 바로 실패로 끝낸다
    await page.waitForFunction(() => window.__started === true, null, { timeout: 120_000 }).catch(async () => {
      throw new Error(`[${name}] harness did not start: ${pageErrors.join(' | ') || (await page.locator('#log').textContent())}`);
    });
    let last = '';
    while (!(await page.evaluate(() => window.__done === true))) {
      if (Date.now() - t0 > 30 * 60_000) throw new Error(`[${name}] timeout after 30 min at ${last}`);
      const now = await page.locator('#log').textContent();
      if (now !== last) { last = now; console.log(`  [${name}] ${now}`); }
      await new Promise((r) => setTimeout(r, 1000));
    }
    const result = await page.evaluate(() => window.__results);
    await browser.close();
    const tests = result.tests;
    const count = (s) => tests.filter((t) => t.state === s).length;
    const bad = tests.filter((t) => t.state === 'fail');
    const fileErrors = result.fileErrors;
    failed += bad.length + fileErrors.length;
    out.browsers[name] = { ms: Date.now() - t0, pass: count('pass'), fail: bad.length, skip: count('skip'), fileErrors, failures: bad, skipped: tests.filter((t) => t.state === 'skip').map((t) => t.name), perFile: result.perFile, pageErrors };
    console.log(`\n[${name}] ${files.length} files: pass ${count('pass')}, fail ${bad.length}, skip ${count('skip')}, file errors ${fileErrors.length}, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    for (const f of fileErrors) console.log(`  FILE ERROR ${f.file}: ${f.error}`);
    for (const b of bad) console.log(`  FAIL ${b.name}\n       ${b.error}`);
  }
} finally {
  await server.close();
  mkdirSync(here('.check'), { recursive: true });
  writeFileSync(here('.check/browser-tests.json'), JSON.stringify(out, null, 2));
}
console.log(`\nexcluded (Node only): ${Object.entries(BROWSER_EXCLUDE).map(([f, why]) => `${f} — ${why}`).join('; ')}`);
console.log(`result file: .check/browser-tests.json`);
process.exit(failed ? 1 : 0);
