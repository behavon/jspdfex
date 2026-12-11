/**
 * 예제 앱 브라우저 검사 — 두 예제 앱을 실제 브라우저로 조작하고, 사용자가 화면에서 보는 값을 단언한다.
 *
 *   npm run examples:render                         (Node 기준값: examples/output/manifest.json)
 *   node scripts/browser-app-check.mjs [chromium] [firefox] [webkit]     (생략하면 셋 다)
 *
 * 서버는 스스로 띄운다: Behavon + React 앱(vite dev, 5174), 일반 playground(vite build → preview, 4173).
 * 단언(하나라도 어긋나면 종료 코드 1):
 *  - React playground · worker-bench · 일반 playground(메인 스레드·Worker): 모든 예제 × en/ko가 성공하고,
 *    페이지 수와 진단이 Node 기준값(manifest.json)과 같다. error 진단은 examples/expected-diagnostics.json의 예제만 낸다
 *    (경고 진단은 manifest.json의 warningCodes로 걸러 실패로 세지 않는다).
 *    예외: BROWSER_REJECTS의 예제는 문서에 적힌 오류로 거부되어야 한다 (guide-27: Brotli 디코더 없음).
 *  - 일반 playground: Render → 미리보기 iframe이 blob: URL, Measure only → Size "(measure only)",
 *    Download → 내려받은 파일이 %PDF이고 Size "-" (downloadPdf는 크기를 돌려주지 않는다).
 *  - pages 필터(예제 04, 10쪽): 1→1, 2-3→2, 4+→7, "1, 3-4, 9+"→5, 빈칸→10, 11→오류 + Pages·Size "-".
 *    Measure only + pages=11 → 오류 + Pages "-". 기본 예제(1쪽)에서 2-3·4+ → "`pages` filter selected no page".
 *  - 나머지 조작부(용지·단위·방향·테마·hideMode·excludeTypes·flags)는 값마다 성공.
 *  - worker-bench 50회 → "50 of 50", Stop → rejected "(stopped)"이고 오류 블록 없음. 일반 playground 50회 힙 벤치 → "50 runs".
 *  - 일반 playground 요청 순서(BUG-022): 느린 예제(04) 바로 뒤에 빠른 예제를 고르면 화면은 빠른 예제의 쪽수이고, 느린 쪽이 끝난 뒤에도 그대로다.
 *    Worker 스크립트를 못 읽으면 "Worker failed"가 나오고 버튼이 풀리며, 다음 시도는 새 Worker로 성공한다.
 *  - guide 36(BUG-023): 워커로 그리면 상태가 "… KB in … ms (worker)", 미리보기는 blob: URL.
 *    Worker 스크립트를 못 읽으면 "Worker failed"가 나오고, 그 뒤에 버튼을 눌러도 버튼이 잠기지 않는다.
 *  - 브라우저 console.error·pageerror·요청 실패 0건 (Worker 스크립트를 일부러 막은 화면은 세지 않는다).
 *  STEPS=plainRace,guide36 처럼 주면 그 단계만 돈다 (스크립트 자체 점검용).
 * 결과: .check/app-<browser>.json, 내려받은 PDF: .check/app-pdfs/<browser>/<lang>/<id>.pdf (scripts/visual-compare.py가 Node 출력과 비교).
 */
import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, createServer, preview } from 'vite';
import * as pw from 'playwright';

// 드라이브 문자를 디스크 표기(C:)로 맞춘다 (scripts/run-vitest.mjs와 같은 이유)
const REPO = realpathSync.native(fileURLToPath(new URL('..', import.meta.url))).replace(/\\/g, '/');
const CHECK = `${REPO}/.check`;
const BROWSERS = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'];
const LIMIT = Number(process.env.LIMIT ?? 0) || Infinity; // 예제 수 제한 (스크립트 자체 점검용)
const STEPS = (process.env.STEPS ?? '').split(',').filter(Boolean); // 돌릴 단계 이름 (비우면 전부)

const manifest = JSON.parse(readFileSync(`${REPO}/examples/output/manifest.json`, 'utf8'));
const REF = new Map(manifest.map((e) => [`${e.id}|${e.lang}`, e]));
const EXPECTED = JSON.parse(readFileSync(`${REPO}/examples/expected-diagnostics.json`, 'utf8'));
const expectedCodes = (id) => (EXPECTED[id] ?? []).join(', ');
const NO_PAGE = 'behavon-jspdfex: `pages` filter selected no page';
// 브라우저에서 거부되는 것이 문서에 정해진 예제 → 오류 첫 줄에 있어야 할 문구.
// guide-27: 브라우저는 Brotli 디코더를 설치해야 그린다(docs/en/27-woff2-addon.md:100). 예제 앱은 디코더를 설치하지 않는다.
const BROWSER_REJECTS = { 'guide-27-woff2-addon': 'no Brotli decoder in this runtime' };
/** 그런 예제면 거부와 문구를 단언하고 true를 돌려준다 */
function expectReject(id, label, status, error) {
  const want = BROWSER_REJECTS[id];
  if (!want) return false;
  check(status === 'rejected' && String(error ?? '').includes(want), label, `expected rejection "${want}", got ${status}: ${error}`);
  return true;
}

// ── 서버 ─────────────────────────────────────────────────────────────────────
// HMR·파일 감시를 끈다: 검사 중에 저장소 파일이 바뀌면 vite가 페이지를 다시 읽어 선택(언어 등)이 기본값으로 돌아가고,
// 그 뒤의 결과가 다른 언어 이름으로 기록된다 (BUG-002: ko 행에 en 쪽수 7이 기록됨).
const reactServer = await createServer({
  configFile: `${REPO}/examples/react-behavon/vite.config.ts`,
  logLevel: 'warn',
  server: { port: 5174, strictPort: true, open: false, hmr: false, watch: null },
});
await reactServer.listen();
await build({ configFile: `${REPO}/examples/playground/vite.config.ts`, logLevel: 'warn' });
const plainServer = await preview({
  configFile: `${REPO}/examples/playground/vite.config.ts`,
  logLevel: 'warn',
  preview: { port: 4173, strictPort: true, open: false },
});
const REACT = 'http://localhost:5174';
const PLAIN = 'http://localhost:4173';

// ── 공통 ─────────────────────────────────────────────────────────────────────
let results, failures, issues, browser, browserName;

function check(ok, label, detail) {
  if (!ok) failures.push(`${label}: ${detail}`);
  return ok;
}
function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error') issues.push(`${label} console.error: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => issues.push(`${label} pageerror: ${String(e.message).slice(0, 300)}`));
  page.on('requestfailed', (r) => { if (!r.url().startsWith('blob:')) issues.push(`${label} requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
}
const optionValues = (page, sel) => page.locator(sel).locator('option').evaluateAll((os) => os.map((o) => o.value));
const text = async (loc) => (await loc.first().textContent())?.trim() ?? '';
const dd = (page, dt, scope = '') => text(page.locator(`${scope} dt:text-is("${dt}") + dd`));
/** Node 기준값과 페이지 수·진단을 대조한다 */
function compareRef(label, id, lang, pages, diag) {
  const ref = REF.get(`${id}|${lang}`);
  if (!check(ref, label, `no Node reference for ${id} ${lang} (run npm run examples:render)`)) return;
  check(String(pages) === String(ref.pages), label, `pages ${pages} ≠ Node ${ref.pages}`);
  if (typeof diag === 'string') {
    // 경고(severity 'warning', 예: HEADING_SEPARATED)는 실패가 아니다: Node 기준값이 경고로 적은 코드를 빼고 expected와 대조한다
    const warnings = new Set(ref.warningCodes ?? []);
    const errors = diag.split(', ').filter((c) => c && !warnings.has(c)).join(', ');
    check(errors === expectedCodes(id), label, `error diagnostics "${errors}" ≠ expected "${expectedCodes(id)}"`);
  }
  else check(diag === ref.diagnostics, label, `diagnostics ${diag} ≠ Node ${ref.diagnostics}`);
}
/** 오류 블록이 있을 때만 첫 줄 (없는 요소를 textContent로 기다리면 30초 시간 초과) */
const errLine = async (page) => ((await page.locator('aside pre.err').count()) ? (await text(page.locator('aside pre.err'))).split('\n')[0] : '');
const codesIn = async (page, sel) => [...new Set(await page.locator(sel).evaluateAll((bs) => bs.map((b) => b.textContent)))].sort().join(', ');

async function waitBadge(page, sel, timeout = 120_000) {
  await page.locator(sel).filter({ hasText: 'pending' }).waitFor({ timeout: 2_000 }).catch(() => {});
  await page.waitForFunction((s) => { const el = document.querySelector(s); return el && el.textContent !== 'pending'; }, sel, { timeout });
  return text(page.locator(sel));
}

// ── Behavon + React: playground ──────────────────────────────────────────────
async function reactPlayground() {
  const page = await browser.newPage();
  watch(page, 'react-playground');
  await page.goto(`${REACT}/playground/`);
  const exampleSel = 'aside label:has-text("Example") select';
  await page.locator(exampleSel).waitFor({ timeout: 60_000 });
  const ids = (await optionValues(page, exampleSel)).slice(0, LIMIT);
  for (const lang of ['en', 'ko']) {
    await page.selectOption('aside label:has-text("Language") select', lang);
    for (const id of ids) {
      await page.selectOption(exampleSel, id);
      const status = await waitBadge(page, 'aside dl .badge');
      const label = `react-playground ${id} ${lang}`;
      const row = { screen: 'react-playground', id, lang, status };
      if (expectReject(id, label, status, await errLine(page))) { results.push(row); continue; }
      if (check(status === 'fulfilled', label, `status ${status}: ${await errLine(page)}`)) {
        row.pages = await dd(page, 'Pages');
        row.codes = await codesIn(page, 'ul.diag li:not(.ok) b');
        compareRef(label, id, lang, row.pages, row.codes);
      }
      results.push(row);
    }
  }
  await page.close();
}

// ── Behavon + React: worker-bench ────────────────────────────────────────────
async function workerBench() {
  const page = await browser.newPage();
  watch(page, 'worker-bench');
  await page.goto(`${REACT}/worker-bench/`);
  const exampleSel = 'aside label:has-text("Example") select';
  const langSel = 'aside label:has-text("Language") select';
  await page.locator(exampleSel).waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => document.querySelector('aside p.desc .badge')?.textContent === 'open', null, { timeout: 30_000 });
  const ids = (await optionValues(page, exampleSel)).slice(0, LIMIT);
  const renderBtn = page.getByRole('button', { name: 'Render in Worker' });
  const single = 'aside dl:nth-of-type(1)';
  for (const lang of ['en', 'ko']) {
    await page.selectOption(langSel, lang);
    for (const id of ids) {
      await page.selectOption(exampleSel, id);
      await renderBtn.click();
      const status = await waitBadge(page, `${single} .badge`);
      const label = `worker-bench ${id} ${lang}`;
      const row = { screen: 'worker-bench', id, lang, status };
      if (expectReject(id, label, status, await errLine(page))) { results.push(row); continue; }
      if (check(status === 'fulfilled', label, `status ${status}: ${await errLine(page)}`)) {
        row.pages = await dd(page, 'Pages', single);
        row.diag = Number(await dd(page, 'Diagnostics', single));
        compareRef(label, id, lang, row.pages, row.diag);
      }
      results.push(row);
    }
  }
  // 50회 벤치, 그다음 중간에 멈춘 벤치
  await page.selectOption(langSel, 'en');
  await page.selectOption(exampleSel, 'showcase-c-memory-stress');
  const benchBadge = 'aside dl:nth-of-type(2) .badge';
  const benchBtn = page.getByRole('button', { name: /worker bench/ });
  await benchBtn.click();
  const benchStatus = await waitBadge(page, benchBadge, 900_000);
  const runs = await dd(page, 'Runs');
  results.push({ screen: 'worker-bench', id: 'bench×50', status: benchStatus, runs });
  check(benchStatus === 'fulfilled' && runs === '50 of 50', 'worker-bench bench×50', `${benchStatus} runs="${runs}"`);
  await benchBtn.click();
  await page.waitForFunction((s) => document.querySelector(s)?.textContent === 'pending', benchBadge, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.waitForFunction((s) => document.querySelector(s)?.textContent !== 'pending', benchBadge, { timeout: 60_000 });
  const stopStatus = await text(page.locator(benchBadge));
  const stopRuns = await dd(page, 'Runs');
  const errBlocks = await page.locator('aside pre.err').count();
  results.push({ screen: 'worker-bench', id: 'bench-stop', status: stopStatus, runs: stopRuns, errBlocks });
  check(stopStatus === 'rejected' && /^\d+ of 50 \(stopped\)$/.test(stopRuns) && errBlocks === 0, 'worker-bench stop', `${stopStatus} runs="${stopRuns}" error blocks=${errBlocks}`);
  await page.close();
}

// ── 일반 playground ──────────────────────────────────────────────────────────
// run()은 시작에서 #error를 비우고 버튼을 끄며, 성공 시 #elapsed를 쓰고 finally에서 버튼을 켠다 (examples/playground/main.ts run)
async function settle(page, trigger) {
  await page.evaluate(() => { document.getElementById('elapsed').textContent = ''; document.getElementById('error').textContent = ''; });
  await trigger();
  await page.waitForFunction(() => {
    const done = document.getElementById('elapsed').textContent !== '' || document.getElementById('error').textContent !== '';
    return done && !document.getElementById('render').disabled;
  }, null, { timeout: 180_000 });
  const err = await text(page.locator('#error'));
  return {
    status: err ? 'rejected' : 'fulfilled',
    error: err ? err.split('\n')[0] : undefined,
    pages: await text(page.locator('#pages-out')),
    size: await text(page.locator('#bytes')),
    codes: await codesIn(page, '#diag li:not(.ok) b'),
  };
}
async function openPlain(label, opts) {
  const page = await browser.newPage(opts);
  watch(page, label);
  await page.goto(`${PLAIN}/`);
  await page.locator('#example').waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => !document.getElementById('render').disabled, null, { timeout: 180_000 });
  return page;
}

async function plainWorker() {
  const page = await openPlain('plain-worker');
  for (const lang of ['en', 'ko']) {
    await settle(page, () => page.selectOption('#lang', lang));
    const ids = (await optionValues(page, '#example')).slice(0, LIMIT);
    for (const id of ids) {
      await settle(page, () => page.selectOption('#example', id));
      await page.click('#worker');
      await page.waitForFunction(() => /^Worker (done|error)/.test(document.getElementById('benchOut')?.textContent ?? ''), null, { timeout: 180_000 });
      const out = await text(page.locator('#benchOut'));
      const label = `plain-worker ${id} ${lang}`;
      const m = /^Worker done · (\d+)p .* diagnostics (\d+)$/.exec(out);
      results.push({ screen: 'plain-worker', id, lang, status: m ? 'fulfilled' : 'rejected', out: out.slice(0, 160) });
      if (expectReject(id, label, m ? 'fulfilled' : 'rejected', out.split('\n')[0])) continue;
      if (check(m, label, out.split('\n')[0])) compareRef(label, id, lang, m[1], Number(m[2]));
    }
  }
  await page.close();
}

async function plainMain() {
  const page = await openPlain('plain-main', { acceptDownloads: true });
  for (const lang of ['en', 'ko']) {
    await settle(page, () => page.selectOption('#lang', lang));
    const ids = (await optionValues(page, '#example')).slice(0, LIMIT);
    for (const id of ids) {
      const label = (a) => `plain-main ${a} ${id} ${lang}`;
      const rendered = await settle(page, () => page.selectOption('#example', id));
      if (BROWSER_REJECTS[id]) {
        // 다운로드도 거부되므로 download 이벤트를 기다리지 않는다
        const measured = await settle(page, () => page.click('#measure'));
        const downloaded = await settle(page, () => page.click('#download'));
        for (const [action, row] of [['render', rendered], ['measure', measured], ['download', downloaded]]) {
          expectReject(id, label(action), row.status, row.error);
          results.push({ screen: 'plain-main', action, id, lang, ...row });
        }
        continue;
      }
      const blobSrc = await page.locator('#preview').evaluate((f) => f.src.startsWith('blob:'));
      if (check(rendered.status === 'fulfilled', label('render'), rendered.error)) {
        check(blobSrc, label('render'), 'preview iframe src is not a blob: URL');
        compareRef(label('render'), id, lang, rendered.pages, rendered.codes);
      }
      const measured = await settle(page, () => page.click('#measure'));
      if (check(measured.status === 'fulfilled', label('measure'), measured.error)) {
        check(measured.size === '(measure only)', label('measure'), `Size "${measured.size}"`);
        compareRef(label('measure'), id, lang, measured.pages, measured.codes);
      }
      let download;
      const downloaded = await settle(page, async () => {
        [download] = await Promise.all([page.waitForEvent('download', { timeout: 180_000 }), page.click('#download')]);
      });
      if (check(downloaded.status === 'fulfilled' && download, label('download'), downloaded.error ?? 'no download event')) {
        const dest = `${CHECK}/app-pdfs/${browserName}/${lang}/${id}.pdf`;
        mkdirSync(dest.replace(/\/[^/]+$/, ''), { recursive: true });
        await download.saveAs(dest);
        const head = readFileSync(dest).subarray(0, 5).toString('latin1');
        downloaded.file = download.suggestedFilename();
        check(head === '%PDF-', label('download'), `file starts with ${JSON.stringify(head)}`);
        check(downloaded.file === `${id}.${lang}.pdf`, label('download'), `file name ${downloaded.file}`);
        check(downloaded.size === '-', label('download'), `Size "${downloaded.size}" (downloadPdf returns no size)`);
        compareRef(label('download'), id, lang, downloaded.pages, downloaded.codes);
      }
      for (const [action, row] of [['render', rendered], ['measure', measured], ['download', downloaded]]) results.push({ screen: 'plain-main', action, id, lang, ...row });
    }
  }
  await page.close();
}

async function plainControls() {
  const page = await openPlain('plain-controls');
  const record = (id, row) => { results.push({ screen: 'plain-controls', id, ...row }); return row; };
  const setPages = (v) => settle(page, async () => { await page.fill('#pages', v); await page.locator('#pages').dispatchEvent('change'); });
  for (const sel of ['#format', '#unit', '#orientation', '#theme', '#hideMode']) {
    const values = await optionValues(page, sel);
    for (const v of [...values.slice(1), values[0]]) {
      const r = record(`${sel.slice(1)}=${v}`, await settle(page, () => page.selectOption(sel, v)));
      check(r.status === 'fulfilled', `plain-controls ${sel.slice(1)}=${v}`, r.error);
    }
  }
  const types = await optionValues(page, '#excludeTypes');
  for (const [name, value] of [...types.map((v) => [v, [v]]), ['all', types], ['none', []]]) {
    const r = record(`excludeTypes=${name}`, await settle(page, () => page.selectOption('#excludeTypes', value)));
    check(r.status === 'fulfilled', `plain-controls excludeTypes=${name}`, r.error);
  }
  const flags = await page.locator('#flags input[type=checkbox]').evaluateAll((xs) => xs.map((x) => x.value));
  for (const f of flags) {
    for (const on of [true, false]) {
      const r = record(`flag ${f}:${on ? 'on' : 'off'}`, await settle(page, () => (on ? page.check : page.uncheck).call(page, `#flags input[value="${f}"]`)));
      check(r.status === 'fulfilled', `plain-controls flag ${f}:${on ? 'on' : 'off'}`, r.error);
    }
  }
  // 기본 예제(1쪽): 고르는 페이지가 없으면 그 메시지로 거부
  for (const [v, want] of [['1', '1'], ['2-3', null], ['4+', null], ['', '1']]) {
    const r = record(`default pages=${v || '(all)'}`, await setPages(v));
    if (want) check(r.status === 'fulfilled' && r.pages === want, `plain-controls default pages=${v || '(all)'}`, `${r.status} ${r.pages} ${r.error ?? ''}`);
    else check(r.status === 'rejected' && r.error === NO_PAGE && r.pages === '-' && r.size === '-', `plain-controls default pages=${v}`, `${r.status} "${r.error}" Pages "${r.pages}" Size "${r.size}"`);
  }
  // 예제 04 (10쪽)
  await settle(page, () => page.selectOption('#example', '04-page-flow-bookmarks-stamping'));
  for (const [v, want] of [['1', '1'], ['2-3', '2'], ['4+', '7'], ['1, 3-4, 9+', '5'], ['', '10'], ['11', null]]) {
    const r = record(`04 pages=${v || '(all)'}`, await setPages(v));
    if (want) check(r.status === 'fulfilled' && r.pages === want, `plain-controls 04 pages=${v || '(all)'}`, `${r.status} Pages "${r.pages}" ${r.error ?? ''}`);
    else check(r.status === 'rejected' && r.error === NO_PAGE && r.pages === '-' && r.size === '-', `plain-controls 04 pages=${v}`, `${r.status} "${r.error}" Pages "${r.pages}" Size "${r.size}"`);
  }
  await page.fill('#pages', '11');
  const m = record('04 measure pages=11', await settle(page, () => page.click('#measure')));
  check(m.status === 'rejected' && m.error === NO_PAGE && m.pages === '-', 'plain-controls 04 measure pages=11', `${m.status} "${m.error}" Pages "${m.pages}"`);
  await setPages('');
  const first = (await optionValues(page, '#example'))[0];
  await settle(page, () => page.selectOption('#example', first));
  // 50회 힙 벤치 (메인 스레드)
  await page.click('#bench');
  await page.waitForFunction(() => { const t = document.getElementById('benchOut').textContent ?? ''; return !document.getElementById('bench').disabled && t !== 'Running bench…' && !/^\d+\/50/.test(t); }, null, { timeout: 900_000 });
  const out = await text(page.locator('#benchOut'));
  results.push({ screen: 'plain-controls', id: 'heap-bench×50', out });
  check(out.startsWith('50 runs'), 'plain-controls heap-bench×50', out);
  await page.close();
}

// ── 일반 playground: 겹친 요청의 순서 · Worker 오류 (BUG-022) ─────────────────
async function plainRace() {
  const SLOW = '04-page-flow-bookmarks-stamping';
  const page = await openPlain('plain-race');
  const fast = (await optionValues(page, '#example')).find((id) => id !== SLOW && REF.get(`${id}|en`)?.pages === 1);
  const want = String(REF.get(`${fast}|en`)?.pages);
  await settle(page, () => page.selectOption('#lang', 'en'));
  // 느린 예제의 렌더를 1.5초 늦춰, 먼저 시작한 run()이 반드시 나중에 끝나게 한다.
  // 이 훅이 없으면 두 run이 시작 순서대로 끝나 순서 검사(main.ts의 stale)를 꺼도 통과한다 (REV-006)
  await page.evaluate((slow) => {
    window.__playgroundBeforeRender = (id) => (id === slow ? new Promise((r) => setTimeout(r, 1500)) : Promise.resolve());
  }, SLOW);
  for (let round = 0; round < 3; round++) {
    // 느린 예제의 run()이 끝나기 전에 빠른 예제의 run()을 시작한다: 두 change 이벤트를 한 작업 안에서 낸다
    const r = await settle(page, () => page.evaluate(([slow, quick]) => {
      const sel = document.getElementById('example');
      for (const v of [slow, quick]) { sel.value = v; sel.dispatchEvent(new Event('change')); }
    }, [SLOW, fast]));
    check(r.status === 'fulfilled' && r.pages === want, `plain-race round ${round}`, `${r.status} Pages "${r.pages}" ≠ "${want}" (${fast})`);
    // 느린 쪽이 나중에 끝나도 화면을 덮지 않는다
    await page.waitForTimeout(3000);
    const after = await text(page.locator('#pages-out'));
    const disabled = await page.locator('#render').isDisabled();
    results.push({ screen: 'plain-race', id: `round ${round}`, status: r.status, pages: r.pages, after });
    check(after === want && !disabled, `plain-race round ${round} (after the slow run)`, `Pages "${after}" ≠ "${want}", render disabled=${disabled}`);
  }
  await page.close();

  // Worker 스크립트를 못 읽는 화면. 일부러 낸 실패라 watch()를 걸지 않는다
  const broken = await browser.newPage();
  await broken.route(/\/assets\/worker-[^/]*\.js/, (route) => route.abort());
  await broken.goto(`${PLAIN}/`);
  await broken.locator('#example').waitFor({ timeout: 60_000 });
  await broken.waitForFunction(() => !document.getElementById('render').disabled, null, { timeout: 180_000 });
  await broken.click('#worker');
  const failed = await broken.waitForFunction(() => /^Worker (failed|done|error)/.test(document.getElementById('benchOut')?.textContent ?? ''), null, { timeout: 60_000 }).then(() => true, () => false);
  const out = await text(broken.locator('#benchOut'));
  const locked = await broken.locator('#worker').isDisabled();
  results.push({ screen: 'plain-race', id: 'worker script blocked', out: out.slice(0, 160), locked });
  check(failed && out.startsWith('Worker failed') && !locked, 'plain-race worker script blocked', `"${out.slice(0, 120)}" worker button disabled=${locked}`);
  // 막은 것을 풀면 다음 시도는 새 Worker로 성공한다
  await broken.unroute(/\/assets\/worker-[^/]*\.js/);
  await broken.click('#worker');
  await broken.waitForFunction(() => /^Worker (done|error)/.test(document.getElementById('benchOut')?.textContent ?? ''), null, { timeout: 180_000 }).catch(() => {});
  const retry = await text(broken.locator('#benchOut'));
  results.push({ screen: 'plain-race', id: 'worker retry', out: retry.slice(0, 160) });
  check(retry.startsWith('Worker done'), 'plain-race worker retry', `"${retry.slice(0, 120)}"`);
  await broken.close();
}

// ── guide 36: Web Worker 예제 (BUG-023) ──────────────────────────────────────
// 이 예제는 화면 파일이 없다(main.ts 머리 주석의 "Expected HTML"). 그 HTML을 여기서 만들어 React 앱의 vite dev 서버로 main.ts를 읽는다
const GUIDE36_URL = `${REACT}/__guide36.html`;
const GUIDE36_HTML = `<!doctype html><meta charset="utf-8"><button id="render">Render in Worker</button> <span id="status"></span>
<iframe id="preview" style="width:100%;height:80vh"></iframe>
<script type="module" src="/@fs/${REPO}/examples/guide/36-web-worker/main.ts"></script>`;
async function openGuide36(blockWorker) {
  const page = await browser.newPage();
  if (!blockWorker) watch(page, 'guide36');
  await page.route(GUIDE36_URL, (route) => route.fulfill({ contentType: 'text/html', body: GUIDE36_HTML }));
  if (blockWorker) await page.route(/36-web-worker\/worker\.ts/, (route) => route.abort());
  await page.goto(GUIDE36_URL);
  await page.locator('#render').waitFor({ timeout: 60_000 });
  return page;
}
async function guide36() {
  const page = await openGuide36(false);
  for (let round = 0; round < 2; round++) {
    await page.evaluate(() => { document.getElementById('status').textContent = ''; });
    await page.click('#render');
    await page.waitForFunction(() => { const t = document.getElementById('status').textContent ?? ''; return t !== '' && !t.startsWith('Rendering'); }, null, { timeout: 180_000 }).catch(() => {});
    const status = await text(page.locator('#status'));
    const blob = await page.locator('#preview').evaluate((f) => f.src.startsWith('blob:'));
    const locked = await page.locator('#render').isDisabled();
    results.push({ screen: 'guide36', id: `render ${round}`, status, blob, locked });
    check(/^[\d.]+ KB in \d+ ms \(worker\)$/.test(status) && blob && !locked, `guide36 render ${round}`, `status "${status}" blob=${blob} button disabled=${locked}`);
  }
  await page.close();

  const broken = await openGuide36(true);
  await broken.waitForFunction(() => (document.getElementById('status').textContent ?? '').startsWith('Worker failed'), null, { timeout: 60_000 }).catch(() => {});
  const first = await text(broken.locator('#status'));
  await broken.click('#render');
  await broken.waitForTimeout(1000);
  const second = await text(broken.locator('#status'));
  const locked = await broken.locator('#render').isDisabled();
  results.push({ screen: 'guide36', id: 'worker script blocked', first, second, locked });
  check(first.startsWith('Worker failed') && second.startsWith('Worker failed') && !locked, 'guide36 worker script blocked', `"${first}" → after click "${second}", button disabled=${locked}`);
  await broken.close();
}

// ── 실행 ─────────────────────────────────────────────────────────────────────
let exit = 0;
try {
  mkdirSync(CHECK, { recursive: true });
  for (browserName of BROWSERS) {
    results = []; failures = []; issues = [];
    // 이번 실행에서 내려받지 못한 예제의 옛 PDF가 visual-compare에 남지 않게 비운다
    rmSync(`${CHECK}/app-pdfs/${browserName}`, { recursive: true, force: true });
    const t0 = Date.now();
    browser = await pw[browserName].launch();
    try {
      for (const step of [reactPlayground, workerBench, plainWorker, plainMain, plainControls, plainRace, guide36]) {
        if (STEPS.length && !STEPS.includes(step.name)) continue;
        try { await step(); } catch (e) { failures.push(`${step.name} aborted: ${String(e?.message ?? e).split('\n')[0]}`); }
      }
    } finally {
      await browser.close();
    }
    for (const i of issues) failures.push(i);
    writeFileSync(`${CHECK}/app-${browserName}.json`, JSON.stringify({ browser: browserName, results, failures }, null, 2));
    console.log(`${browserName}: ${results.length} checks, ${failures.length} failures, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const f of failures.slice(0, 40)) console.log(`  FAIL ${f}`);
    if (failures.length) exit = 1;
  }
} finally {
  await reactServer.close();
  await new Promise((r) => plainServer.httpServer.close(r));
}
process.exit(exit);
