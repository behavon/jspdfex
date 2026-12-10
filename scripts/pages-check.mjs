/**
 * 배포된 GitHub Pages 검사 — https://behavon.github.io/jspdfex/ (pages.yml이 마지막으로 올린 커밋 기준).
 *
 *   node scripts/pages-check.mjs [chromium]
 *
 * 단언(하나라도 어긋나면 종료 코드 1):
 *  - 첫 화면(index.html)이 200이고, 표의 PDF 링크마다 200 + %PDF로 시작한다.
 *  - /playground/와 /react/playground/가 브라우저에서 열리고 첫 예제 렌더가 성공한다(console.error·pageerror 0건).
 */
import { readFileSync } from 'node:fs';
import * as pw from 'playwright';

const BASE = 'https://behavon.github.io/jspdfex/';
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

const index = await fetch(BASE);
const html = await index.text();
check(index.status === 200, `index ${BASE} → ${index.status}`);
const pdfs = [...new Set([...html.matchAll(/href="\.\/([^"]+\.pdf)"/g)].map((m) => m[1]))];
check(pdfs.length > 0, `index lists ${pdfs.length} PDF links`);
const bad = [];
await Promise.all(pdfs.map(async (p) => {
  const r = await fetch(new URL(p, BASE));
  const head = new TextDecoder('latin1').decode(new Uint8Array(await r.arrayBuffer()).subarray(0, 5));
  if (r.status !== 200 || head !== '%PDF-') bad.push(`${p} → ${r.status} ${JSON.stringify(head)}`);
}));
check(bad.length === 0, `every PDF link is 200 and starts with %PDF (${pdfs.length - bad.length}/${pdfs.length})${bad.length ? `: ${bad.slice(0, 5).join('; ')}` : ''}`);
// 표의 diagnostics 칸: examples/expected-diagnostics.json의 예제만 진단을 낸다 (넘치는 예제가 올라가 있지 않은지)
const EXPECTED = JSON.parse(readFileSync(new URL('../examples/expected-diagnostics.json', import.meta.url), 'utf8'));
const rows = [...html.matchAll(/<tr><td><a href="\.\/(\w+)\/([^"]+)\.pdf">[\s\S]*?<\/td><td>([^<]*)<\/td><\/tr>/g)];
const wrong = rows.filter(([, , id, diag]) => {
  const want = EXPECTED[id];
  return want ? diag !== `${want.length} (${want.join(', ')})` : diag !== '0';
}).map(([, lang, id, diag]) => `${id} ${lang}: ${diag}`);
check(rows.length === pdfs.length && wrong.length === 0, `diagnostics column: only examples/expected-diagnostics.json examples report diagnostics (${rows.length} rows${wrong.length ? `; unexpected: ${wrong.join('; ')}` : ''})`);

const browser = await pw[process.argv[2] ?? 'chromium'].launch();
try {
  for (const [url, ready, done, status] of [
    [`${BASE}playground/`, '#example', () => document.getElementById('elapsed')?.textContent !== '' || document.getElementById('error')?.textContent !== '', async (page) => ((await page.locator('#error').textContent()) ?? '').trim() === '' ? 'fulfilled' : 'rejected'],
    [`${BASE}react/playground/`, 'aside label:has-text("Example") select', () => { const b = document.querySelector('aside dl .badge'); return !!b && b.textContent !== 'pending' && b.textContent !== 'idle'; }, async (page) => ((await page.locator('aside dl .badge').first().textContent()) ?? '').trim()],
  ]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
    const res = await page.goto(url);
    await page.locator(ready).first().waitFor({ timeout: 60_000 });
    await page.waitForFunction(done, null, { timeout: 120_000 });
    const s = await status(page);
    check(res?.status() === 200 && s === 'fulfilled' && errors.length === 0, `${url} → ${res?.status()}, first example ${s}, console errors ${errors.length}${errors.length ? `: ${errors[0]}` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`\n${failures.length ? `${failures.length} failure(s)` : 'all checks passed'}`);
process.exit(failures.length ? 1 : 0);
