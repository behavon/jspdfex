/**
 * 정식 결과물 생성 스크립트 — 등록된 모든 예제를 Node에서 영문판·한국어판으로 렌더해 examples/output/<lang>/<id>.pdf 로 저장한다.
 *
 *   npm run examples:render      (= vite-node --config vitest.config.ts examples/render-all.ts)
 *
 *  - 폰트: 기본 'preset-ko'(jsDelivr Pretendard .woff), sample 12는 로컬 나눔명조·Liberation Serif.
 *    Node에는 DOM이 없으므로 'from-page' 예제는 프리셋으로 치환한다.
 *  - Node에는 canvas가 없어 래스터 SVG 폴백은 1×1 투명 PNG로 대체한다(벡터 SVG·PNG 이미지는 그대로).
 *  - 용지는 플레이그라운드 기본값(A4 · pt · 세로). Page가 paper를 직접 지정한 예제는 그 값을 따른다.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderPdfToBytes, measurePdf, disposeFontCache, type RenderPdfConfig, type SvgAdapter } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2';
import 'behavon-jspdfex/variable-font';
import { examples, paperConfig, type PaperVariant, type Lang } from './features/index';
import { EXAM_ID } from './samples/csat-english/fonts';
import { loadExamFonts } from './samples/csat-english/node-fonts';

const OUT = fileURLToPath(new URL('./output/', import.meta.url));
const LANGS: Lang[] = ['en', 'ko'];
const VARIANT: PaperVariant = { format: 'a4', unit: 'pt', orientation: 'portrait' };

/** 1×1 투명 PNG (래스터 SVG 폴백 대체) */
const PNG_1x1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);
const noRaster: SvgAdapter = { async rasterize() { return PNG_1x1; }, reset() {} };

/** 진단이 의도된 예제와 그 진단 코드. 여기 없는 예제가 진단을 내거나 코드가 다르면 종료 코드 1 (넘치는 예제가 Pages에 올라가지 않게) */
const EXPECTED_DIAG: Record<string, string[]> = JSON.parse(
  readFileSync(fileURLToPath(new URL('./expected-diagnostics.json', import.meta.url)), 'utf8'),
);

async function main() {
  const rows: string[] = ['| id | lang | title | pages | size | diagnostics |', '| --- | --- | --- | ---: | ---: | --- |'];
  const entries: Array<{ id: string; lang: Lang; title: string; pages: number; kb: string; diag: string }> = [];
  const manifest: Array<{ id: string; lang: Lang; pages: number; diagnostics: number; codes: string[]; warningCodes: string[] }> = [];
  const unexpected: string[] = [];
  for (const lang of LANGS) mkdirSync(`${OUT}${lang}/`, { recursive: true });
  for (const ex of examples) {
    // Reuse these byte sources for both languages; no fonts are read for other examples.
    const webFonts = ex.id === EXAM_ID ? loadExamFonts() : 'preset-ko';
    for (const lang of LANGS) {
      const cfg: RenderPdfConfig = {
        ...ex.config,
        paper: paperConfig(VARIANT),
        webFonts,
        svgAdapter: noRaster,
        onOverflow: () => {},
      };
      const tree = await ex.build(VARIANT, lang);
      const m = await measurePdf(tree, cfg);
      const bytes = await renderPdfToBytes(tree, cfg);
      writeFileSync(`${OUT}${lang}/${ex.id}.pdf`, bytes);
      const codeList = [...new Set(m.diagnostics.map((d) => d.code))].sort();
      const codes = codeList.join(', ');
      const want = (EXPECTED_DIAG[ex.id] ?? []).join(', ');
      // 예상 목록과는 error(넘침) 코드만 대조한다. warning(예: HEADING_SEPARATED)은 표에만 보이고 실패시키지 않는다
      const errorCodes = [...new Set(m.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code))].sort().join(', ');
      if (errorCodes !== want) unexpected.push(`${ex.id} [${lang}]: error diagnostics "${errorCodes}" (expected "${want}")`);
      const warningCodes = [...new Set(m.diagnostics.filter((d) => d.severity === 'warning').map((d) => d.code))].sort();
      manifest.push({ id: ex.id, lang, pages: m.pageCount, diagnostics: m.diagnostics.length, codes: codeList, warningCodes });
      const diag = `${m.diagnostics.length}${codes ? ` (${codes})` : ''}`;
      rows.push(`| [${ex.id}](./${lang}/${ex.id}.pdf) | ${lang} | ${ex.title[lang]} | ${m.pageCount} | ${(bytes.length / 1024).toFixed(0)} KB | ${diag} |`);
      entries.push({ id: ex.id, lang, title: ex.title[lang], pages: m.pageCount, kb: `${(bytes.length / 1024).toFixed(0)} KB`, diag });
      console.log(`${ex.id} [${lang}]: ${m.pageCount}p ${(bytes.length / 1024).toFixed(0)}KB diag=${m.diagnostics.length}`);
    }
  }
  disposeFontCache();
  // 브라우저 검사(scripts/browser-app-check.mjs)가 화면의 페이지 수·진단을 이 Node 결과와 대조한다
  writeFileSync(`${OUT}manifest.json`, JSON.stringify(manifest, null, 2));
  writeFileSync(
    `${OUT}README.md`,
    [
      '# examples/output — rendered examples',
      '',
      '`npm run examples:render` renders every example registered in `examples/features/index.ts` in Node, in English (`en/`) and Korean (`ko/`).',
      'Fonts: the jsDelivr Pretendard (.woff) preset; sample 12 uses bundled Nanum Myeongjo / Liberation Serif. Paper: A4 · pt · portrait unless the example sets its own paper on a Page.',
      'Node has no canvas, so only the raster-SVG fallback is replaced by a 1×1 transparent PNG; the browser playground (`npm run playground`) rasterizes as usual.',
      '',
      '한국어: 이 폴더의 PDF는 `npm run examples:render`가 Node에서 생성한 것으로, `en/`은 영문판, `ko/`는 한국어판이다. 저장소에는 포함되지 않으므로(.gitignore) 필요하면 다시 생성한다.',
      '',
      ...rows,
      '',
    ].join('\n'),
  );
  // 같은 표를 GitHub Pages(https://behavon.github.io/jspdfex/)의 첫 화면으로. 플레이그라운드 두 개는 Pages 워크플로가 옆 폴더에 올린다.
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const htmlRows = entries.map(
    (e) => `<tr><td><a href="./${e.lang}/${e.id}.pdf">${e.id}</a></td><td>${e.lang}</td><td>${esc(e.title)}</td><td class="n">${e.pages}</td><td class="n">${e.kb}</td><td>${esc(e.diag)}</td></tr>`,
  );
  writeFileSync(
    `${OUT}index.html`,
    [
      '<!doctype html>',
      '<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />',
      '<title>behavon-jspdfex · rendered examples</title>',
      '<style>body{font:14px/1.5 system-ui,sans-serif;max-width:1100px;margin:32px auto;padding:0 16px;color:#1f2937}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:4px 8px;border-bottom:1px solid #e5e7eb}td.n{text-align:right;white-space:nowrap}code{background:#f3f4f6;padding:0 4px;border-radius:3px}</style>',
      '</head><body>',
      '<h1>behavon-jspdfex · rendered examples</h1>',
      '<p>Every example of <a href="https://github.com/behavon/jspdfex">behavon-jspdfex</a>, rendered in Node by <code>npm run examples:render</code> in English (<code>en/</code>) and Korean (<code>ko/</code>). Fonts: the jsDelivr Pretendard preset; sample 12 uses bundled Nanum Myeongjo / Liberation Serif. Paper: A4 · pt · portrait unless the example sets its own paper. Node has no canvas, so the raster-SVG fallback is a 1×1 transparent PNG here; the playgrounds below rasterize as usual.</p>',
      '<p>Try the examples in the browser: <a href="./playground/">playground</a> (example list, paper, theme, flags, heap bench, Worker render) · <a href="./react/">Behavon + React</a> (React playground, Worker render and 50× bench).</p>',
      '<p lang="ko">모든 예제를 Node에서 영문판(<code>en/</code>)과 한국어판(<code>ko/</code>)으로 렌더한 PDF입니다. 브라우저에서 직접 렌더해 보려면 위의 playground 또는 Behavon + React 링크를 여세요.</p>',
      '<table><thead><tr><th>id</th><th>lang</th><th>title</th><th>pages</th><th>size</th><th>diagnostics</th></tr></thead><tbody>',
      ...htmlRows,
      '</tbody></table>',
      '</body></html>',
      '',
    ].join('\n'),
  );
  if (unexpected.length > 0) {
    console.error(`\n${unexpected.length} example render(s) with unexpected diagnostics (see examples/expected-diagnostics.json):`);
    for (const u of unexpected) console.error(`  ${u}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
