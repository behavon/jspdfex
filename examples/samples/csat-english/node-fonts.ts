import { readFileSync } from 'node:fs';
import { examFonts, examFontUrls, type ExamFontSources } from './fonts';

/** Node-only adapter. Called only for this selected example, never by the browser catalog. */
export function loadExamFonts() {
  const sources = Object.fromEntries(
    Object.entries(examFontUrls).map(([key, url]) => [key, new Uint8Array(readFileSync(new URL(url)))]),
  ) as ExamFontSources;
  return examFonts(sources);
}
