import { describe, expect, it } from 'vitest';
import { Col, Row, Document, Page, Text, TextField, CheckBox, SelectField, renderPdfToBytes, measurePdf } from 'behavon-jspdfex';
import { latin1, RAW, makeProbe } from './helpers';

const form = () =>
  Document(
    {},
    Page({ p: 0 }, Col({ gap: 10 }, TextField({ name: 'fullName', h: 40, placeholder: '이름', value: '' }), Row({ gap: 8 }, CheckBox({ name: 'agree', checked: true }), Text('agree')), SelectField({ name: 'plan', h: 40, options: ['Basic', 'Pro'], value: 'Pro' }))),
  );

describe('AcroForm 노드', () => {
  it('/AcroForm과 Tx · Btn · Ch 필드가 들어가고 Rect는 상단 원점에서 변환된다', async () => {
    const text = latin1(await renderPdfToBytes(form(), RAW));
    expect(text).toContain('/AcroForm');
    expect(text).toContain('/FT /Tx');
    expect(text).toContain('/FT /Btn');
    expect(text).toContain('/FT /Ch');
    expect(text).toContain('/T (fullName)');
    expect(text).toMatch(/\/Opt \[\(Basic\) \(Pro\)\]/);
    // TextField: x=0,y=0,w=1200px → 595.28pt, h=40px → 19.84pt. jsPDF는 Rect를 하단 원점으로 바꿔 쓴다: y1 = 841.89-19.84
    expect(text).toMatch(/\/Rect \[0\.?0* 822\.0\d* 595\.2\d* 841\.8\d*\]/);
  });

  it('measurePdf(dryRun)는 필드를 추가하지 않고 크기만 잰다', async () => {
    const { diagnostics, pageCount } = await measurePdf(form());
    expect(pageCount).toBe(1);
    expect(diagnostics).toEqual([]);
    // 크기를 잰다: 높이 50 상자에 넣으면 필드 높이(40 + 40)와 간격이 넘침으로 보고된다
    const probe = makeProbe();
    const tight = Document({}, Page({ p: 0 }, Col({ h: 50, gap: 10 }, TextField({ name: 'a', h: 40 }), SelectField({ name: 'b', h: 40, options: ['x'] }), probe.box('painted'))));
    const m = await measurePdf(tight, { onOverflow: () => {} });
    expect(m.diagnostics[0]).toMatchObject({ code: 'BOX_VERTICAL_OVERFLOW', measuredSize: 120, limitSize: 50 });
    // 필드를 추가하지 않는다: Paint 단계가 돌지 않는다 (필드는 paint에서만 만들어진다)
    expect(probe.rects.size).toBe(0);
    await renderPdfToBytes(tight, { ...RAW, onOverflow: () => {} });
    expect(probe.rects.size).toBe(1);
  });
});
