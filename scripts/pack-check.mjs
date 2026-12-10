/**
 * npm 패키지 검사 — `npm pack`으로 만든 tarball을 빈 폴더의 node_modules에 풀고, 사용자가 설치했을 때와 같은 경로로 불러 쓴다.
 *
 *   npm run build && node scripts/pack-check.mjs
 *
 * 단언(하나라도 어긋나면 종료 코드 1):
 *  - tarball에는 package.json·LICENSE·README.md·README.ko.md·llms.txt·dist/만 있다.
 *  - 내보낸 5개 진입점(., ./jsx-runtime, ./jsx-dev-runtime, ./woff2, ./variable-font)이 이 Node에서 import된다.
 *  - DSL·JSX 트리 모두 %PDF 바이트로 렌더된다.
 *  - 페이지 0장 문서는 render와 measurePdf 모두 "the document produced no page",
 *    pages 필터가 아무 페이지도 고르지 않으면 둘 다 "`pages` filter selected no page"로 거부한다.
 * jspdf(peer)는 저장소 node_modules의 것을 junction으로 연결한다(내려받기 없음).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)));
const OUT = join(REPO, '.check', 'pack');
mkdirSync(OUT, { recursive: true });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

// 1) tarball
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const packed = JSON.parse(execFileSync(npm, ['pack', '--json', '--pack-destination', OUT], { cwd: REPO, encoding: 'utf8', shell: process.platform === 'win32' }));
const { filename, files } = packed[0];
const paths = files.map((f) => f.path).sort();
const outside = paths.filter((p) => !/^(package\.json|LICENSE|README\.md|README\.ko\.md|llms\.txt|dist\/.+)$/.test(p));
check(outside.length === 0, `tarball holds only package.json, LICENSE, README.md, README.ko.md, llms.txt, dist/ (${paths.length} files${outside.length ? `; extra: ${outside.join(', ')}` : ''})`);
for (const p of ['package.json', 'LICENSE', 'README.md', 'README.ko.md', 'llms.txt', 'dist/index.js', 'dist/index.d.ts', 'dist/jsx-runtime.js', 'dist/jsx-dev-runtime.js', 'dist/woff2.js', 'dist/variable-font.js']) {
  check(paths.includes(p), `tarball contains ${p}`);
}

// 2) 빈 앱 폴더에 풀기
const app = mkdtempSync(join(OUT, 'app-'));
const pkgDir = join(app, 'node_modules', 'behavon-jspdfex');
mkdirSync(pkgDir, { recursive: true });
// 상대 경로로 넘긴다: Git Bash의 GNU tar는 "C:..."를 원격 호스트로 읽는다
execFileSync('tar', ['-xzf', filename, '-C', relative(OUT, pkgDir).replaceAll(sep, '/'), '--strip-components=1'], { cwd: OUT });
symlinkSync(join(REPO, 'node_modules', 'jspdf'), join(app, 'node_modules', 'jspdf'), 'junction');
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'pack-check-app', private: true, type: 'module' }));

// 3) 설치된 패키지로 스모크
writeFileSync(
  join(app, 'smoke.mjs'),
  `
import * as lib from 'behavon-jspdfex';
import { jsx } from 'behavon-jspdfex/jsx-runtime';
import { jsxDEV } from 'behavon-jspdfex/jsx-dev-runtime';
import 'behavon-jspdfex/woff2';
import 'behavon-jspdfex/variable-font';
const { Document, Page, Flow, Text, PageBreak, renderPdfToBytes, measurePdf } = lib;
const quiet = { onOverflow() {} };
const out = [];
const ok = (cond, what) => out.push([!!cond, what]);
const head = (b) => String.fromCharCode(...b.subarray(0, 5));
ok(head(await renderPdfToBytes(Document({}, Page({}, Text('dsl'))), quiet)) === '%PDF-', 'DSL tree renders to %PDF');
const jsxTree = jsx(Document, { children: jsx(Page, { children: jsx(Text, { children: 'jsx' }) }) });
ok(head(await renderPdfToBytes(jsxTree, quiet)) === '%PDF-', 'jsx-runtime tree renders to %PDF');
const devTree = jsxDEV(Document, { children: jsxDEV(Page, { children: jsxDEV(Text, { children: 'dev' }, undefined, false, { fileName: 'smoke.mjs', lineNumber: 1, columnNumber: 1 }) }) }, undefined, false, undefined);
ok(head(await renderPdfToBytes(devTree, quiet)) === '%PDF-', 'jsx-dev-runtime tree renders to %PDF');
const msg = async (p) => p.then(() => 'resolved', (e) => e.message);
const noPage = 'behavon-jspdfex: the document produced no page';
const noMatch = 'behavon-jspdfex: \`pages\` filter selected no page';
for (const [name, tree] of [['empty Flow', Document({}, Flow({}))], ['Flow with only PageBreak', Document({}, Flow({}, PageBreak({})))]]) {
  ok((await msg(renderPdfToBytes(tree, quiet))) === noPage, 'render rejects ' + name + ' with "the document produced no page"');
  ok((await msg(measurePdf(tree, quiet))) === noPage, 'measurePdf rejects ' + name + ' with "the document produced no page"');
}
const one = Document({}, Page({}, Text('x')));
ok((await msg(renderPdfToBytes(one, { ...quiet, pages: [2] }))) === noMatch, 'render rejects pages=[2] on a 1-page document');
ok((await msg(measurePdf(one, { ...quiet, pages: [2] }))) === noMatch, 'measurePdf rejects pages=[2] on a 1-page document');
console.log(JSON.stringify(out));
`,
);
const run = spawnSync(process.execPath, ['smoke.mjs'], { cwd: app, encoding: 'utf8' });
const last = run.stdout.trim().split('\n').pop() ?? '';
let rows = [];
try { rows = JSON.parse(last); } catch { /* 아래에서 실패로 기록 */ }
check(run.status === 0 && rows.length > 0, `smoke script runs on Node ${process.version} (exit ${run.status}${run.stderr ? `; ${run.stderr.trim().split('\n')[0]}` : ''})`);
for (const [ok, what] of rows) check(ok, `Node ${process.version}: ${what}`);

rmSync(app, { recursive: true, force: true });
console.log(`\n${failures.length ? `${failures.length} failure(s)` : 'all checks passed'} — tarball ${join(OUT, filename)}`);
process.exit(failures.length ? 1 : 0);
