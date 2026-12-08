/**
 * 테마: 색 토큰·폰트 크기 단계·행간·간격 토큰. Text/Box가 기본값을 여기서 읽는다.
 * 프리셋 3종(cleanTheme, reportTheme, compactTheme)과 createTheme 제공.
 */

import { DEFAULT_COLOR_TOKENS } from './shorthand.js';

export interface PdfThemeFont {
  /** 기본 폰트 패밀리. 생략 시 세션이 결정(웹 폰트 프리셋이 로드되면 그 패밀리, 아니면 helvetica) */
  family?: string;
  body: number;
  small: number;
  caption: number;
  heading: number;
  title: number;
  lineHeight: number;
}

export interface PdfThemeSpacing {
  gap: number;
  pad: number;
  radius: number;
}

export interface PdfTheme {
  name: string;
  colors: Readonly<Record<string, string>>;
  font: PdfThemeFont;
  spacing: PdfThemeSpacing;
}

export interface PdfThemeOverrides {
  name?: string;
  colors?: Record<string, string>;
  font?: Partial<PdfThemeFont>;
  spacing?: Partial<PdfThemeSpacing>;
}

export const cleanTheme: PdfTheme = {
  name: 'clean',
  colors: { ...DEFAULT_COLOR_TOKENS, surface: '#F6F7FB', border: '#D8D8D8', inverse: '#FFFFFF' },
  font: { body: 14, small: 12, caption: 11, heading: 18, title: 28, lineHeight: 1.38 },
  spacing: { gap: 12, pad: 16, radius: 8 },
};

/** 베이스 테마에 일부만 덧씌운다. 색 토큰은 병합, 나머지는 필드 단위 덮어쓰기. */
export function createTheme(overrides: PdfThemeOverrides, base: PdfTheme = cleanTheme): PdfTheme {
  const theme: PdfTheme = {
    name: overrides.name ?? base.name,
    colors: { ...base.colors, ...(overrides.colors ?? {}) },
    font: { ...base.font, ...(overrides.font ?? {}) },
    spacing: { ...base.spacing, ...(overrides.spacing ?? {}) },
  };
  return theme;
}

export const reportTheme: PdfTheme = createTheme({
  name: 'report',
  colors: { primary: '#1E3A8A', text: '#1F2937', muted: '#6B7280', surface: '#F8FAFC', border: '#CBD5E1' },
  font: { body: 13, small: 11, caption: 10, heading: 16, title: 24, lineHeight: 1.45 },
  spacing: { gap: 14, pad: 20, radius: 10 },
});

export const compactTheme: PdfTheme = createTheme({
  name: 'compact',
  font: { body: 11.5, small: 10, caption: 9, heading: 14, title: 20, lineHeight: 1.3 },
  spacing: { gap: 8, pad: 10, radius: 6 },
});
