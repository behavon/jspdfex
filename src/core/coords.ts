/**
 * designWidth 기준 가상 좌표계 → jsPDF 단위 변환기 (src/pdfex.ts ratio/transform/pt 계승).
 *
 * 레거시 이슈 4 픽스: 폰트 크기 변환을 `* 4 / 3` 상수 대신 `doc.internal.scaleFactor`로 일반화해
 * unit이 'pt'/'mm'/'px' 어느 것이어도 동일 출력을 보장한다.
 *
 * 8절 결정 2(2026-12-08 수정): jsPDF advancedAPI 블록은 진입 시 `[k 0 0 -k 0 H·k] cm` 플립 행렬을 스스로
 * 삽입하므로, 블록 안의 패스·셰이딩 좌표도 compat과 같은 **상단 원점·doc 단위**다. 따라서 `toAdvanced`는
 * `tx`와 같은 값을 돌려주며, 하단 원점 pt 변환은 하지 않는다 (jspdf.es.js:1153-1165 확인).
 */

export interface CoordInput {
  /** 페이지 폭 (jsPDF unit) */
  pageWidthUnit: number;
  /** 페이지 높이 (jsPDF unit) */
  pageHeightUnit: number;
  /** 1 unit 당 pt 수 (`doc.internal.scaleFactor`) */
  scaleFactor: number;
  /** Figma 논리 폭 (기본 1200) */
  designWidth: number;
}

export interface CoordSystem extends CoordInput {
  /** 1 Virtual px 당 unit 수 (`pageWidthUnit / designWidth`) */
  ratio: number;
  /** 페이지 높이 (Virtual px) */
  pageHeightPx: number;
  /** Virtual px → unit */
  tx(px: number): number;
  /** unit → Virtual px (측정값 역변환) */
  fromUnit(unit: number): number;
  /** Virtual px 폰트 크기 → pt (`setFontSize` 입력) */
  fontPt(px: number): number;
  /** advancedAPI 블록용: compat과 같은 상단 원점 doc 단위 (jsPDF가 플립 행렬을 넣는다) */
  toAdvanced(xPx: number, yPx: number): { x: number; y: number };
  /** advancedAPI 블록용 길이 변환 (= tx) */
  toAdvancedLength(px: number): number;
}

export function makeCoords(input: CoordInput): CoordSystem {
  const { pageWidthUnit, pageHeightUnit, scaleFactor, designWidth } = input;
  if (designWidth <= 0) throw new Error(`behavon-jspdfex: designWidth must be > 0, got ${designWidth}`);
  const ratio = pageWidthUnit / designWidth;
  const tx = (px: number) => px * ratio;
  return {
    ...input,
    ratio,
    pageHeightPx: pageHeightUnit / ratio,
    tx,
    fromUnit: (unit) => unit / ratio,
    fontPt: (px) => px * ratio * scaleFactor,
    toAdvanced: (xPx, yPx) => ({ x: tx(xPx), y: tx(yPx) }),
    toAdvancedLength: tx,
  };
}

/** jsPDF 인스턴스에서 현재 페이지 기준 좌표계를 만든다. */
export function coordsFromDoc(
  doc: { internal: { scaleFactor: number; pageSize: { getWidth(): number; getHeight(): number } } },
  designWidth: number,
): CoordSystem {
  return makeCoords({
    pageWidthUnit: doc.internal.pageSize.getWidth(),
    pageHeightUnit: doc.internal.pageSize.getHeight(),
    scaleFactor: doc.internal.scaleFactor,
    designWidth,
  });
}
