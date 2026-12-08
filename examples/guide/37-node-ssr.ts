/**
 * Guide example 37 — Node (SSR)
 *
 * Renders a one-page report in Node, with no DOM, and writes examples/output/guide-37-node-ssr.pdf.
 *
 *   npx vite-node --config vitest.config.ts examples/guide/37-node-ssr.ts
 *   npx vite-node --config vitest.config.ts examples/guide/37-node-ssr.ts path/to/Regular.ttf path/to/Bold.ttf
 *
 * Without arguments the Korean preset font is downloaded with fetch (Node 18+).
 * With one or two .ttf paths the font bytes are read from disk and no network is used.
 *
 * This file is a .ts file, so it builds nodes with the function form (Col({ ... }, ...)).
 * In a .tsx file the same tree is written as JSX.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Document, Page, Col, Row, Grid, Text, Table, Svg, Sparkline, measurePdf, renderPdfToBytes, disposeFontCache, type RenderPdfConfig, type FamilySources } from 'behavon-jspdfex';
import 'behavon-jspdfex/woff2'; // lets .woff2 font files work; in Node it uses node:zlib for Brotli and needs no options

const OUT_DIR = fileURLToPath(new URL('../output/', import.meta.url));
const OUT_FILE = `${OUT_DIR}guide-37-node-ssr.pdf`;

const ROWS = [
  { region: 'ap-northeast-2', p95: 109, trend: [88, 92, 90, 97, 95, 101, 99, 104, 108, 106, 111, 109] },
  { region: 'us-east-1', p95: 263, trend: [240, 228, 251, 262, 247, 236, 255, 269, 258, 244, 251, 263] },
  { region: 'eu-central-1', p95: 164, trend: [120, 131, 128, 142, 139, 150, 147, 160, 158, 171, 169, 164] },
];

// A small vector SVG: converted to PDF paths, so it needs no canvas.
const DONUT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="38" fill="none" stroke="#E2E8F0" stroke-width="14"/>
  <circle cx="50" cy="50" r="38" fill="none" stroke="#2563EB" stroke-width="14" stroke-dasharray="167 72" transform="rotate(-90 50 50)"/>
</svg>`;

function buildReport() {
  return Document(
    { title: 'Node SSR report', author: 'behavon-jspdfex guide 37' },
    Page(
      { p: 48, gap: 14 },
      Text({ size: 24, bold: true }, '37 · Node (SSR)'),
      Text({ size: 12, color: 'muted' }, 'Rendered in Node with no DOM: fonts from bytes or the preset, vector SVG, table and sparklines. 한국어 텍스트도 그대로 나옵니다.'),
      Grid(
        { cols: 'repeat(2, 1fr)', gap: 14 },
        Col(
          { p: 14, gap: 8, border: '1 solid border', radius: 8 },
          Text({ size: 10, color: 'muted' }, '1. Vector <Svg>: converted to PDF paths, no canvas needed'),
          Row({ gap: 12, align: 'center' }, Svg({ src: DONUT_SVG, w: 64, h: 64, mode: 'vector' }), Col({ gap: 2 }, Text({ size: 10, color: 'muted' }, 'Budget used'), Text({ size: 22, bold: true }, '70%'))),
        ),
        Col(
          { p: 14, gap: 8, border: '1 solid border', radius: 8 },
          Text({ size: 10, color: 'muted' }, '2. Sparkline: pure vector lines'),
          Sparkline({ data: ROWS[2]!.trend, h: 36, fill: 'primary/10' }),
        ),
      ),
      Col(
        { p: 14, gap: 8, border: '1 solid border', radius: 8 },
        Text({ size: 10, color: 'muted' }, '3. Table with a cell renderer'),
        Table({
          data: ROWS,
          columns: [
            { header: 'Region', field: 'region', w: 'auto' },
            { header: 'p95 (ms)', field: 'p95', align: 'right', w: 90 },
            { header: '12-week trend', w: '1fr', py: 6, cell: (r) => Sparkline({ data: r.trend, h: 18, min: 0, max: 300 }) },
          ],
        }),
      ),
    ),
  );
}

/** Font choice: .ttf paths on the command line → bytes from disk; otherwise the Korean preset (downloaded). */
function fontConfig(args: string[]): RenderPdfConfig['webFonts'] {
  const [regular, bold] = args;
  if (!regular) return 'preset-ko';
  const family: FamilySources = bold
    ? { normal: new Uint8Array(readFileSync(regular)), bold: new Uint8Array(readFileSync(bold)) }
    : new Uint8Array(readFileSync(regular));
  return { families: { Pretendard: family } };
}

async function main() {
  const cfg: RenderPdfConfig = {
    webFonts: fontConfig(process.argv.slice(2)),
    paper: { unit: 'pt', format: 'a4' },
    onOverflow: () => {}, // diagnostics are read from measurePdf below instead of console.warn
  };
  const tree = buildReport();
  const m = await measurePdf(tree, cfg);
  const bytes = await renderPdfToBytes(tree, cfg);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT_FILE, bytes);
  console.log(`${OUT_FILE}: ${m.pageCount} page(s), ${(bytes.length / 1024).toFixed(0)} KB, ${m.diagnostics.length} diagnostic(s)`);
  disposeFontCache(); // frees the font bytes kept between renders
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
