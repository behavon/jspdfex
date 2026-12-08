/**
 * 인터랙티브 AcroForm 입력 필드 (Phase 2): TextField · CheckBox · SelectField.
 * 레이아웃 엔진이 계산한 rect(Virtual px)를 jsPDF AcroForm Rect(상단 원점 doc 단위)로 바인딩한다.
 * 뷰어마다 외형 생성이 다르므로 테두리·플레이스홀더는 엔진이 벡터로 직접 그린다.
 */

import { AcroFormCheckBox, AcroFormComboBox, AcroFormTextField } from 'jspdf';
import { registerNode, type NodeImpl, type PdfRenderContext } from '../core/compiler.js';
import type { Rect, Size } from '../core/layout-math.js';
import { applyTextColor, fillShape, strokeShape, withGraphicsState } from '../core/paint.js';
import { parseBorder, parseColor } from '../core/shorthand.js';
import { defineLeaf } from '../core/vnode.js';
import type { NodeMetaProps } from './box.js';
import { normalizeRadii } from '../core/bezier-box.js';

export interface FormFieldBaseProps extends NodeMetaProps {
  /** PDF 필드 이름 (양식 데이터 키) */
  name: string;
  /** 폭 (Virtual px). 생략 시 가용 폭 */
  w?: number;
  /** 높이 (Virtual px) */
  h: number;
  /** 부모 Row 잔여 폭 비율 */
  flex?: number;
  readOnly?: boolean;
  required?: boolean;
  /** 글자 크기 (Virtual px, 기본 theme.font.body) */
  fontSize?: number;
  /** 엔진이 그리는 상자 테두리 (기본 '1 solid border'). '0'이면 없음 */
  border?: string;
  /** 엔진이 그리는 상자 배경 (기본 없음) */
  bg?: string;
  radius?: number;
}

export interface TextFieldProps extends FormFieldBaseProps {
  value?: string;
  /** 값이 비어 있을 때 회색으로 그려 주는 안내 문구 (PDF 필드 속성이 아니라 벡터 텍스트) */
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  align?: 'left' | 'center' | 'right';
}

export interface CheckBoxProps extends Omit<FormFieldBaseProps, 'h'> {
  /** 한 변 길이 (기본 18) */
  w?: number;
  h?: number;
  checked?: boolean;
}

export interface SelectFieldProps extends FormFieldBaseProps {
  options: string[];
  value?: string;
  /** 직접 입력 허용 (editable combo) */
  editable?: boolean;
}

const DEFAULT_CHECK = 18;
const FIELD_PAD_X = 8;

function measureField(w: number | undefined, h: number, maxW: number): Size {
  return { w: w ?? maxW, h };
}

function paintFieldBox(ctx: PdfRenderContext, rect: Rect, props: FormFieldBaseProps): void {
  const radii = normalizeRadii(props.radius ?? 4, rect.w, rect.h);
  if (props.bg) fillShape(ctx, rect, parseColor(props.bg, ctx.tokens), radii);
  const border = parseBorder(props.border ?? `1 solid ${ctx.tokens.border ?? '#CBD5E1'}`, ctx.tokens);
  if (border) strokeShape(ctx, rect, border, radii);
}

function applyCommon(field: { fieldName: string; Rect?: number[]; fontSize: number; readOnly: boolean; required: boolean }, ctx: PdfRenderContext, rect: Rect, props: FormFieldBaseProps): void {
  const { coords } = ctx;
  field.fieldName = props.name;
  field.Rect = [coords.tx(rect.x), coords.tx(rect.y), coords.tx(rect.w), coords.tx(rect.h)];
  field.fontSize = coords.fontPt(props.fontSize ?? ctx.theme.font.body);
  field.readOnly = props.readOnly ?? false;
  field.required = props.required ?? false;
}

function paintPlaceholder(ctx: PdfRenderContext, rect: Rect, text: string, sizePx: number): void {
  withGraphicsState(ctx, () => {
    ctx.applyFont({ family: ctx.defaultFontFamily, style: 'normal', sizePx });
    applyTextColor(ctx, parseColor('muted', ctx.tokens));
    const y = rect.y + (rect.h - sizePx) / 2;
    ctx.doc.text(text, ctx.coords.tx(rect.x + FIELD_PAD_X), ctx.coords.tx(y), { baseline: 'top', align: 'left' });
  });
}

const textFieldImpl: NodeImpl<TextFieldProps> = {
  measure(node, ctx, c): Size {
    const size = measureField(node.props.w, node.props.h, c.maxW);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect): void {
    const props = node.props;
    paintFieldBox(ctx, rect, props);
    if (props.placeholder && !props.value) paintPlaceholder(ctx, rect, props.placeholder, props.fontSize ?? ctx.theme.font.small);
    if (ctx.dryRun) return;
    const field = new AcroFormTextField();
    applyCommon(field, ctx, rect, props);
    field.value = props.value ?? '';
    field.multiline = props.multiline ?? false;
    if (props.maxLength !== undefined) field.maxLength = props.maxLength;
    if (props.align) field.textAlign = props.align;
    ctx.doc.addField(field);
  },
};

const checkBoxImpl: NodeImpl<CheckBoxProps> = {
  measure(node, ctx): Size {
    const w = node.props.w ?? DEFAULT_CHECK;
    const size = { w, h: node.props.h ?? w };
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect): void {
    const props = node.props;
    paintFieldBox(ctx, rect, { ...props, h: rect.h, radius: props.radius ?? 3 });
    if (ctx.dryRun) return;
    const field = new AcroFormCheckBox();
    applyCommon(field, ctx, rect, { ...props, h: rect.h });
    field.appearanceState = props.checked ? 'On' : 'Off';
    ctx.doc.addField(field);
  },
};

const selectFieldImpl: NodeImpl<SelectFieldProps> = {
  measure(node, ctx, c): Size {
    const size = measureField(node.props.w, node.props.h, c.maxW);
    ctx.layoutCache.set(node, { size, data: undefined });
    return size;
  },
  paint(node, ctx, rect): void {
    const props = node.props;
    paintFieldBox(ctx, rect, props);
    // 우측 ▾ 표시
    const s = Math.min(rect.h * 0.3, 8);
    const cx = rect.x + rect.w - FIELD_PAD_X - s;
    const cy = rect.y + rect.h / 2;
    withGraphicsState(ctx, () => {
      ctx.doc.setFillColor(ctx.tokens.muted ?? '#666666');
      ctx.doc.triangle(ctx.tx(cx - s), ctx.tx(cy - s / 2), ctx.tx(cx + s), ctx.tx(cy - s / 2), ctx.tx(cx), ctx.tx(cy + s / 2), 'F');
    });
    if (ctx.dryRun) return;
    const field = new AcroFormComboBox();
    applyCommon(field, ctx, rect, props);
    field.setOptions([...props.options]);
    if (props.value !== undefined) field.value = props.value;
    field.edit = props.editable ?? false;
    ctx.doc.addField(field);
  },
};

registerNode<TextFieldProps>('textfield', textFieldImpl);
registerNode<CheckBoxProps>('checkbox', checkBoxImpl);
registerNode<SelectFieldProps>('selectfield', selectFieldImpl);

/** 한 줄/여러 줄 텍스트 입력 필드 */
export const TextField = defineLeaf<TextFieldProps>('textfield');
/** 체크박스 */
export const CheckBox = defineLeaf<CheckBoxProps>('checkbox');
/** 드롭다운 선택 (editable이면 직접 입력 가능) */
export const SelectField = defineLeaf<SelectFieldProps>('selectfield');
