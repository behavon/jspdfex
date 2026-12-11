/**
 * 플래그 조건부 스타일 레이어. 노드의 `flag`가 config.flags에 켜져 있을 때만 검수용 박스를 덧그린다.
 * 운영 시 flags: [] 이면 0바이트. 'overflow' 플래그는 자기 flag 선언과 무관하게 넘친 노드 전체를 점등한다.
 */

import type { PdfNode } from './vnode.js';

export interface FlagLayerStyle {
  /** 예: '1.5 solid #2563EB/80' */
  border?: string;
  /** 예: '#16A34A/6' */
  bg?: string;
  /** 좌상단에 label 배지 */
  showLabel?: boolean;
  /** 배지에 측정 치수('400×200') 표시 */
  showSize?: boolean;
  /** overlay(기본): 자식을 그린 뒤 최상단에 | underlay: 배경 아래 */
  placement?: 'overlay' | 'underlay';
  /** true면 이 노드에 오버플로우 진단이 있을 때만 그림 */
  onlyOnOverflow?: boolean;
}

export const FLAG_PRESETS: Readonly<Record<string, FlagLayerStyle>> = {
  section: { border: '1.5 solid #2563EB/80', showLabel: true, showSize: true, placement: 'overlay' },
  slot: { border: '1 dashed #16A34A/85', bg: '#16A34A/6', showLabel: true, showSize: true, placement: 'overlay' },
  leaf: { border: '0.75 dashed #7C3AED/80', placement: 'overlay' },
  'print-guide': { border: '0.75 dashed #94A3B8', showLabel: true, placement: 'underlay' },
  overflow: { border: '2 solid #DC2626', bg: '#DC2626/10', showLabel: true, showSize: true, onlyOnOverflow: true, placement: 'overlay' },
};

export type FlagSet = ReadonlySet<string> | 'all';

export function normalizeFlags(flags: string[] | boolean | undefined): FlagSet {
  if (flags === true) return 'all';
  if (!flags) return new Set<string>();
  if (flags.includes('*')) return 'all';
  return new Set(flags);
}

const STYLE_KEYS = new Set(['border', 'bg', 'showLabel', 'showSize', 'placement', 'onlyOnOverflow']);

function isSingleStyle(v: Record<string, unknown>): boolean {
  return Object.keys(v).every((k) => STYLE_KEYS.has(k));
}

export interface ActiveFlag {
  flag: string;
  style: FlagLayerStyle;
}

/** 노드에 선언된 flag 중 켜진 것들과 적용할 스타일을 돌려준다. */
export function activeFlagStyles(node: PdfNode, flags: FlagSet, styles: Readonly<Record<string, FlagLayerStyle>>): ActiveFlag[] {
  const props = node.props as { flag?: unknown; flagStyle?: unknown };
  const declared: string[] = typeof props.flag === 'string' ? [props.flag] : Array.isArray(props.flag) ? props.flag.filter((f): f is string => typeof f === 'string') : [];
  const inline = props.flagStyle as Record<string, unknown> | undefined;
  const inlineSingle = inline && isSingleStyle(inline) ? (inline as FlagLayerStyle) : null;
  const inlineMap = inline && !inlineSingle ? (inline as Record<string, FlagLayerStyle>) : null;
  const out: ActiveFlag[] = [];
  const isOn = (f: string) => flags === 'all' || flags.has(f);

  for (const flag of declared) {
    if (!isOn(flag)) continue;
    const style = inlineMap?.[flag] ?? inlineSingle ?? styles[flag] ?? FLAG_PRESETS[flag];
    if (style) out.push({ flag, style });
  }
  // 인라인 맵에만 선언된 플래그(예: flagStyle={{ 'focus-sla': {...} }})도 켜져 있으면 적용
  if (inlineMap) {
    for (const [flag, style] of Object.entries(inlineMap)) {
      if (declared.includes(flag) || !isOn(flag)) continue;
      out.push({ flag, style });
    }
  }
  // 전역 'overflow' 모드: 선언과 무관. flag를 달지 않은 모든 노드에 걸리므로 진단이 있는 노드에만 그린다
  // (flagStyles.overflow가 프리셋을 통째로 바꿔 onlyOnOverflow가 빠져도 모든 노드에 상자가 생기지 않게)
  if (isOn('overflow') && !declared.includes('overflow')) {
    out.push({ flag: 'overflow', style: { ...(styles.overflow ?? (FLAG_PRESETS.overflow as FlagLayerStyle)), onlyOnOverflow: true } });
  }
  return out;
}
