import type { FontSource, WebFontConfig } from 'behavon-jspdfex';

export const EXAM_ID = 'sample-12-csat-english';
export const KOREAN_FONT = 'ExamNanumMyeongjo';
export const ENGLISH_FONT = 'ExamLiberationSerif';

// Static URL expressions let Vite emit assets for both main-thread and Worker bundles.
// Constructing this manifest performs no font reads, fetches or decoding.
export const examFontUrls = {
  koreanRegular: new URL('../../assets/fonts/nanum-myeongjo/NanumMyeongjo-Regular.ttf', import.meta.url).href,
  koreanBold: new URL('../../assets/fonts/nanum-myeongjo/NanumMyeongjo-Bold.ttf', import.meta.url).href,
  koreanExtraBold: new URL('../../assets/fonts/nanum-myeongjo/NanumMyeongjo-ExtraBold.ttf', import.meta.url).href,
  englishRegular: new URL('../../assets/fonts/liberation-serif/LiberationSerif-Regular.ttf', import.meta.url).href,
  englishBold: new URL('../../assets/fonts/liberation-serif/LiberationSerif-Bold.ttf', import.meta.url).href,
  englishItalic: new URL('../../assets/fonts/liberation-serif/LiberationSerif-Italic.ttf', import.meta.url).href,
  englishBoldItalic: new URL('../../assets/fonts/liberation-serif/LiberationSerif-BoldItalic.ttf', import.meta.url).href,
};

export type ExamFontSources = Record<keyof typeof examFontUrls, FontSource>;

/** Node callers pass local bytes; browser callers use the bundled asset URLs. */
export function examFonts(sources: ExamFontSources = examFontUrls): WebFontConfig {
  return {
    families: {
      [KOREAN_FONT]: { normal: sources.koreanRegular, bold: sources.koreanBold },
      ExamNanumTitle: { normal: sources.koreanExtraBold, bold: sources.koreanExtraBold },
      [ENGLISH_FONT]: {
        normal: sources.englishRegular, bold: sources.englishBold,
        italic: sources.englishItalic, bolditalic: sources.englishBoldItalic,
      },
    },
  };
}
