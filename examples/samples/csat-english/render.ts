/** Render only sample 12 in Node. No other examples, CDN requests or raster adapters. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { disposeFontCache, measurePdf, renderPdfToBytes } from 'behavon-jspdfex';
import example from '../s12-csat-english';
import { loadExamFonts } from './node-fonts';
import type { Lang, PaperVariant } from '../../features/types';

const variant: PaperVariant = { format: 'a4', unit: 'pt', orientation: 'portrait' };
const out = new URL('../../output/', import.meta.url);
const webFonts = loadExamFonts();
try {
  for (const lang of ['en', 'ko'] as Lang[]) {
    const tree = await example.build(variant, lang);
    const config = { ...example.config, paper: { unit: 'pt' as const }, webFonts, onOverflow: () => {} };
    const measured = await measurePdf(tree, config);
    if (measured.pageCount !== 3 || measured.diagnostics.length !== 0) {
      throw new Error(`${lang}: expected 3 pages without diagnostics: ${JSON.stringify(measured)}`);
    }
    const bytes = await renderPdfToBytes(tree, config);
    const directory = new URL(`${lang}/`, out);
    mkdirSync(directory, { recursive: true });
    const path = fileURLToPath(new URL(`${example.id}.pdf`, directory));
    writeFileSync(path, bytes);
    console.log(`${path}: ${measured.pageCount} pages, ${bytes.length} bytes, no diagnostics`);
  }
} finally {
  disposeFontCache();
}
