/**
 * `behavon-jspdfex/variable-font` — 온디맨드 가변 폰트(fvar/gvar/HVAR) 정적 인스턴서 애드온.
 * 이 모듈을 import하면 WebFontManager가 가변 폰트 소스의 사용된 웨이트(bold=700 등)를 자동 인스턴싱한다.
 *
 *   import 'behavon-jspdfex/variable-font';
 *   await downloadPdf(tree, 'a.pdf', { webFonts: { families: { Pretendard: '/fonts/PretendardVariable.ttf' } } });
 *
 * 코어 번들에는 포함되지 않는다 (DEVELOPMENT_PLAN.md 8절 결정 1 · Phase 4 선택 항목).
 */
import { registerVariableInstancer } from './fonts/font-validator.js';
import { instanceVariableFont } from './fonts/variable-instancer.js';

export { instanceVariableFont, readVariationAxes, normalizeLocation, locationForStyle, WEIGHT_OF_STYLE } from './fonts/variable-instancer.js';
export type { VariationAxis } from './fonts/variable-instancer.js';

/** 인스턴서를 (다시) 등록한다. import 시 자동 호출된다. */
export function installVariableFont(): void {
  registerVariableInstancer((ttf, location) => instanceVariableFont(ttf, location));
}

installVariableFont();
