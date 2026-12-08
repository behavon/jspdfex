import type { PdfNode, RenderPdfConfig } from 'behavon-jspdfex';

/** 플레이그라운드가 고르는 용지·단위 변형 */
export interface PaperVariant {
  format: 'a4' | 'letter';
  unit: 'pt' | 'mm' | 'px';
  orientation: 'portrait' | 'landscape';
}

/** 예제 콘텐츠 언어. 영문이 기본이다 */
export type Lang = 'en' | 'ko';
export const DEFAULT_LANG: Lang = 'en';

/** 언어별 문자열 한 쌍 (제목·설명 등) */
export interface Localized {
  en: string;
  ko: string;
}

export interface FeatureExample {
  id: string;
  title: Localized;
  description: Localized;
  /** VNode 트리를 만든다. 05처럼 캔버스 캡처가 필요하면 비동기여도 된다. lang에 따라 콘텐츠 문자열만 바뀌고 레이아웃은 같다. */
  build(variant: PaperVariant, lang: Lang): PdfNode | Promise<PdfNode>;
  /** 예제가 강제하는 추가 설정 (예: imageCompression) */
  config?: Omit<RenderPdfConfig, 'paper'>;
}

export function paperConfig(v: PaperVariant): RenderPdfConfig['paper'] {
  return { unit: v.unit, format: v.format, orientation: v.orientation };
}
