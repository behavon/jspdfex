/**
 * guide — one small example per manual page (docs/en/NN-<slug>.md ↔ examples/guide/NN-<slug>.tsx).
 * Each example renders in English and Korean and is listed in the playground and in `npm run examples:render`.
 * 36 (Web Worker) and 37 (Node SSR) are standalone scripts in this folder and are not registered here.
 */
import g01 from './01-getting-started';
import g02 from './02-document-and-page';
import g03 from './03-flow';
import g04 from './04-section-and-bookmarks';
import g05 from './05-page-break';
import g06 from './06-table-of-contents';
import g07 from './07-multi-column';
import g08 from './08-col-and-row';
import g09 from './09-sizes-and-spacing';
import g10 from './10-background-border-radius';
import g11 from './11-grid';
import g12 from './12-zbox-and-anchor';
import g13 from './13-text';
import g14 from './14-rich-text';
import g15 from './15-footnote';
import g16 from './16-table';
import g17 from './17-sparkline';
import g18 from './18-progress-bar';
import g19 from './19-image';
import g20 from './20-svg';
import g21 from './21-custom';
import g22 from './22-text-field';
import g23 from './23-check-box';
import g24 from './24-select-field';
import g25 from './25-korean-font-preset';
import g26 from './26-font-manifest';
import g27 from './27-woff2-addon';
import g28 from './28-variable-font-addon';
import g29 from './29-fonts-from-page';
import g30 from './30-theme-and-colors';
import g31 from './31-overflow-diagnostics';
import g32 from './32-debug-flags';
import g33 from './33-output-filters';
import g34 from './34-output-options-and-security';
import g35 from './35-rendering-api';
import g38 from './38-json-templates';
import g39 from './39-dsl-without-jsx';
import g42 from './42-chartjs';
import type { FeatureExample } from '../features/types';

export const guideExamples: FeatureExample[] = [g01, g02, g03, g04, g05, g06, g07, g08, g09, g10, g11, g12, g13, g14, g15, g16, g17, g18, g19, g20, g21, g22, g23, g24, g25, g26, g27, g28, g29, g30, g31, g32, g33, g34, g35, g38, g39, g42];
