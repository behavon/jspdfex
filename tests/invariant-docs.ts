/**
 * 불변식 I4(적재 반복문 종료)용 무작위 문서 생성기. 자식 프로세스(vite-node)에서도 불러야 하므로
 * 'behavon-jspdfex' 별칭 대신 상대 경로로 src를 가져온다.
 */
import { Col, Document, Flow, MultiCol, Page, PageBreak, Section, Table } from '../src/index.js';
import type { PdfNode } from '../src/index.js';

/** 고정 시드 LCG: 같은 시드는 같은 수열을 낸다. 시드를 murmur3 finalizer로 먼저 섞는다(연속된 작은 시드의 첫 값이 0.24~0.31에 몰려 첫 pick이 늘 같아진다). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  s = Math.imul(s ^ (s >>> 16), 0x85ebca6b) >>> 0;
  s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0;
  s = (s ^ (s >>> 16)) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function picker(r: () => number) {
  return {
    int: (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)),
    pick: <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)] as T,
    chance: (p: number) => r() < p,
  };
}

/** MultiCol/Flow 안에 들어갈 블록: 높이 고정 Col, span='all', PageBreak, 분할되는 Section·Table */
function block(r: () => number): PdfNode {
  const { int, chance } = picker(r);
  const t = r();
  if (t < 0.35) return Col({ h: int(0, 300) });
  if (t < 0.5) return Col({ span: 'all', h: int(0, 200) });
  if (t < 0.65) return PageBreak({});
  if (t < 0.85) return Section({ gap: int(0, 10) }, ...Array.from({ length: int(1, 8) }, () => Col({ h: int(0, 150) })));
  const rows = Array.from({ length: int(1, 30) }, (_, i) => ({ i, v: int(0, 999) }));
  return Table({
    data: rows,
    repeatHeader: chance(0.5),
    headerH: int(10, 60),
    minRowH: int(10, 40),
    columns: [
      { header: 'A', field: 'i', p: int(0, 14) },
      { header: 'B', field: 'v', ...(chance(0.5) ? { footer: 'sum' } : {}) },
    ],
  });
}

/** seed마다 MultiCol(Page 안·Flow 안) 또는 다단 Flow 문서 하나 */
export function loopDoc(seed: number): PdfNode {
  const r = rng(seed);
  const { int, pick, chance } = picker(r);
  const cols = int(1, 3);
  const fill = pick(['balance', 'sequential'] as const);
  const kids = Array.from({ length: int(1, 10) }, () => block(r));
  // PageBreak만 남으면 페이지가 0장이 되어 렌더가 예외로 끝난다(session.ts의 'produced no page'). 종료 검사 대상이 아니므로 내용 블록을 하나 끼운다.
  kids.splice(int(0, kids.length), 0, Col({ h: int(1, 300) }));
  const kind = pick(['page-multicol', 'flow-multicol', 'flow-cols'] as const);
  if (kind === 'page-multicol') {
    return Document({}, Page({ p: 0 }, MultiCol({ cols, fill, gap: int(0, 12), ...(chance(0.5) ? { h: int(0, 800) } : {}) }, ...kids)));
  }
  if (kind === 'flow-multicol') {
    return Document({}, Flow({ gap: int(0, 12) }, Col({ h: int(0, 400) }), MultiCol({ cols, fill, gap: int(0, 12) }, ...kids), Col({ h: int(0, 400) })));
  }
  return Document({}, Flow({ cols, fill, gap: int(0, 12) }, ...kids));
}
