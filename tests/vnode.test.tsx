/**
 * VNode 정규화기 · DSL/JSX 동일성 (DEVELOPMENT_PLAN.md Phase 1 "PdfNode 정규화기")
 */
import { describe, expect, it } from 'vitest';
import { Col, Row, Text, Image, Fragment, isPdfNode, normalizeChildren, walkNodes, type PdfNode } from 'behavon-jspdfex';
import { jsxDEV } from 'behavon-jspdfex/jsx-dev-runtime';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

describe('normalizeChildren', () => {
  it('null/undefined/boolean을 버리고 중첩 배열을 평탄화한다', () => {
    expect(normalizeChildren([null, undefined, false, true, ['a', ['b']]], { promoteStrings: false })).toEqual(['a', 'b']);
  });

  it('숫자는 문자열로 바꾸고 빈 문자열은 버린다', () => {
    expect(normalizeChildren([0, 42, ''], { promoteStrings: false })).toEqual(['0', '42']);
  });

  it('promoteStrings=true면 문자열을 text 노드로 승격한다', () => {
    expect(normalizeChildren('hi', { promoteStrings: true })).toEqual([{ type: 'text', props: {}, children: ['hi'] }]);
  });

  it('fragment 노드는 자식을 부모 수준으로 펼친다', () => {
    const frag = Fragment({ children: ['a', Fragment({ children: ['b'] })] });
    expect(normalizeChildren([frag, 'c'], { promoteStrings: false })).toEqual(['a', 'b', 'c']);
  });
});

describe('DSL과 JSX는 같은 VNode를 만든다', () => {
  it('Col/Row/Text 트리가 deep-equal이며 JSON 직렬화 가능하다', () => {
    const dsl = Col(
      { p: 20, gap: 8 },
      Row({ gap: 4 }, Text('Hello', { size: 13 }), Text({ bold: true }, 'World')),
      'plain',
    );
    const jsx = (
      <Col p={20} gap={8}>
        <Row gap={4}>
          <Text size={13}>Hello</Text>
          <Text bold>World</Text>
        </Row>
        plain
      </Col>
    );
    // Vitest는 개발 런타임(jsxDEV)을 쓰므로 노드에 source(파일·줄)가 붙는다. 그 메타만 떼고 비교한다.
    const stripSource = (n: unknown): unknown => JSON.parse(JSON.stringify(n, (k, v) => (k === 'source' ? undefined : v)));
    expect(stripSource(jsx)).toEqual(dsl);
    expect(stripSource(jsx)).toEqual(JSON.parse(JSON.stringify(dsl)));
    expect(isPdfNode(jsx)).toBe(true);
  });

  it('조건부 자식(false/null)은 건너뛰고 Fragment는 펼친다', () => {
    const show = false;
    const tree = (
      <Col>
        <>
          {'a'}
          <Text>b</Text>
        </>
        {show && <Text>hidden</Text>}
        {null}
      </Col>
    );
    expect(tree.children.map((c) => (typeof c === 'string' ? c : c.type))).toEqual(['text', 'text']);
    expect((tree.children[0] as PdfNode).children).toEqual(['a']);
  });

  it('Text 자식은 승격하지 않고 문자열 런으로 보존한다', () => {
    const t = <Text>Total {42} items</Text>;
    expect(t.children).toEqual(['Total ', '42', ' items']);
  });
});

describe('Text DSL 오버로드', () => {
  it("Text('a'), Text('a', props), Text(props, 'a', 'b')", () => {
    expect(Text('a')).toEqual({ type: 'text', props: {}, children: ['a'] });
    expect(Text('a', { size: 12 })).toEqual({ type: 'text', props: { size: 12 }, children: ['a'] });
    expect(Text({ size: 12 }, 'a', 'b')).toEqual({ type: 'text', props: { size: 12 }, children: ['a', 'b'] });
  });
});

describe('리프 노드', () => {
  it('Image는 자식이 없고 props를 그대로 보존한다', () => {
    const img = Image({ src: png, w: 100 });
    expect(img.type).toBe('image');
    expect(img.children).toEqual([]);
    expect(img.props.src).toBe(png);
  });
});

describe('walkNodes', () => {
  it('깊이 우선 순서로 모든 노드를 방문하고 문자열 런은 건너뛴다', () => {
    const tree = Col({}, Row({}, Text('a'), Text('b')), Text('c'));
    const seen: string[] = [];
    walkNodes(tree, (n, parent) => seen.push(`${parent?.type ?? '-'}>${n.type}`));
    expect(seen).toEqual(['->col', 'col>row', 'row>text', 'row>text', 'col>text']);
  });
});

describe('jsxDEV', () => {
  it('source 위치를 노드에 주입한다', () => {
    const node = jsxDEV(Text, { children: 'x' }, undefined, false, { fileName: 'a.tsx', lineNumber: 3, columnNumber: 5 });
    expect(node.source).toEqual({ fileName: 'a.tsx', lineNumber: 3, columnNumber: 5 });
  });
});
