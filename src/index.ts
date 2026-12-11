/**
 * behavon-jspdfex Public 엔트리 (Phase 3).
 */

// 노드 (DSL 함수 = JSX 컴포넌트)
export {
  Col, Row, ZBox, Anchor, Section, Grid, Text, Footnote, t, Image, Svg, Custom,
  Document, Page, Flow, PageBreak, TableOfContents,
  TextField, CheckBox, SelectField,
  Table, Column, Sparkline, ProgressBar, MultiCol,
  collectText, detectImageFormat, svgNeedsRaster, isFlowNode, isColumnNode,
} from './nodes/index.js';
export type {
  BoxProps, BoxChromeProps, NodeMetaProps, ZBoxProps, AnchorProps, GridProps,
  TextProps, TextAlign, TextVAlign, FontWeight, FootnoteProps,
  ImageProps, SvgProps, SvgMode, ImageSource, CustomProps,
  DocumentProps, PageProps, PaperFormat, FlowProps, FlowMargin, PageStampInfo, PageBreakProps, TableOfContentsProps,
  TextFieldProps, CheckBoxProps, SelectFieldProps, FormFieldBaseProps,
  TableProps, TableColumnSpec, TableSliceGeometry, TrackWidth, TableGroupLabel, TableFooterValue,
  SparklineProps, ProgressBarProps, ProgressSegment, MultiColProps,
} from './nodes/index.js';

// 세션
export { renderPdf, renderPdfToBlob, renderPdfToBytes, downloadPdf, measurePdf, clearSvgRasterCache, DEFAULT_DESIGN_WIDTH, DOWNLOAD_REVOKE_DELAY_MS } from './core/session.js';
export type { RenderPdfConfig, RenderPdfResult, MeasurePdfResult, PdfSecurityOptions, PaperSpec } from './core/session.js';

// 테마 · 필터 · 진단 · 플래그
export { createTheme, cleanTheme, reportTheme, compactTheme } from './core/theme.js';
export type { PdfTheme, PdfThemeFont, PdfThemeSpacing, PdfThemeOverrides } from './core/theme.js';
export { applyFilters, pageMatches } from './core/filter.js';
export type { FilterConfig, PageRangeSpec, HideMode } from './core/filter.js';
export { DiagnosticsCollector, LayoutOverflowError } from './core/diagnostics.js';
export type { LayoutDiagnostic, LayoutDiagnosticCode, LayoutDiagnosticSeverity } from './core/diagnostics.js';
export { FLAG_PRESETS, normalizeFlags, activeFlagStyles } from './core/flags.js';
export type { FlagLayerStyle, FlagSet } from './core/flags.js';

// 웹 폰트
export { presetKo, PRESET_KO_FAMILY, PRESET_KO_CDN, fontManager, disposeFontCache, WebFontManager, scanFontUsage, needsNonLatinFont, resolveWebFonts } from './fonts/web-font-manager.js';
export type { WebFontConfig, WebFontsOption, FontSource, FamilySources, FontStyleKey, LoadedFont, FontUsage } from './fonts/web-font-manager.js';
export { detectFontFormat, unpackWoff, toTrueType, bytesToBinaryString, registerWoff2Unpacker, registerVariableInstancer, instanceViaAddon, hasSfntTable, isVariableFont, locationForStyle, WEIGHT_OF_STYLE } from './fonts/font-validator.js';
export type { FontFormat, Woff2Unpacker, VariableInstancer } from './fonts/font-validator.js';
export { scanPageFontFaces, fromPageConfig, collectCodePoints, parseUnicodeRange, parseFontFaceSrc, styleKeyOf, PAGE_FONT_CACHE } from './fonts/page-font-extractor.js';
export type { PageFontFace, PageFontScan, PageFaceStyle, DocumentLike, StyleSheetLike, CssRuleLike } from './fonts/page-font-extractor.js';

// VNode AST
export { isPdfNode, normalizeChildren, createNode, defineContainer, defineLeaf, walkNodes } from './core/vnode.js';
export type { PdfNode, PdfChild, PdfNodeChild, SourceLocation } from './core/vnode.js';

// 코어 유틸 (고급 사용·Custom 노드용)
export { normalizeSpacing, parseColor, parseBorder, parseTracks, parseGradient, isGradient, hexToRgb, dashPatternFor, DEFAULT_COLOR_TOKENS } from './core/shorthand.js';
export type { Spacing, SpacingProps, ResolvedColor, Border, BorderStyle, Track, GridTrackSpec, Gradient, GradientStop } from './core/shorthand.js';
export * as layoutMath from './core/layout-math.js';
export type { Rect, Size, Justify, Align, Axis, AnchorAlign } from './core/layout-math.js';
export { normalizeRadii, roundedRectPath, roundedRectSidesPath, emitPath, KAPPA, ALL_SIDES } from './core/bezier-box.js';
export type { RadiusSpec, Radii, Sides, PathSeg } from './core/bezier-box.js';
export { fillShape, fillGradientShape, strokeShape, clipShape, drawLine, withGraphicsState, applyTextColor, linearGradientLine } from './core/paint.js';
export { makeCoords, coordsFromDoc } from './core/coords.js';
export type { CoordSystem, CoordInput } from './core/coords.js';
export type { PdfRenderContext, NodeImpl, LayoutConstraints, LayoutResult, ResolvedFont, FontMetrics, BreakParts, NodeSlice, DocumentState, BookmarkEntry, PendingLink, FootnoteEntry } from './core/compiler.js';
export { registerNode, hasNode, measureNode, paintNode, paintNodeSlice, sliceOf, breakPartsOf, childNodes, createDocumentState } from './core/compiler.js';
export { fillColumn, fillBand, balanceBand, sliceHeight, policyOf, isSpanAll, makeBlock } from './core/flow-engine.js';
export type { FlowBlock, PlacedBlock, Cursor, FillResult, FillOptions, BandResult } from './core/flow-engine.js';
export { layoutDocument, indexBookmarks, specOf, marginOf } from './core/paginate.js';
export type { PageSpec, PlacedItem, LaidPage, LayoutEnv } from './core/paginate.js';

// SVG 어댑터 · 벡터 직변환 · 차트 캡처
export { BrowserSvgAdapter, sizeSvgMarkup } from './adapters/svg-browser.js';
export { parseXml, parsePathData, parseTransform, needsRaster, paintSvgVector, IDENTITY, mul, apply } from './adapters/svg-vector.js';
export type { XmlNode, Matrix, Seg, SvgVectorOptions } from './adapters/svg-vector.js';
export { captureChartsSequentially } from './adapters/capture.js';
export type { CaptureItem, CaptureOptions } from './adapters/capture.js';
export type { BrowserSvgAdapterOptions, CanvgLike } from './adapters/svg-browser.js';
export { ByteLruCache, hashString, svgCacheKey } from './adapters/svg-adapter.js';
export type { SvgAdapter, SvgRasterRequest } from './adapters/svg-adapter.js';

// JSX
export { Fragment } from './jsx-runtime.js';
export type { ComponentType } from './jsx-runtime.js';
