/**
 * Guide example 15 — Footnote
 *
 * One page that walks through <Footnote>, in the same order as docs/en/15-footnote.md:
 *  1. one footnote in a sentence        2. several footnotes, numbered in order
 *  3. a footnote whose content has a bold span and a link
 * The note block at the bottom of the page is drawn automatically; nothing in this file places it.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Text, Footnote, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const KO = {
  docTitle: 'behavon-jspdfex guide 15 — Footnote',
  heading: '15 · Footnote',
  intro: '본문 Text 안에 Footnote를 두면 문장에는 위첨자 번호만 남고, 내용은 같은 페이지 하단에 모입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. 문장 안의 Footnote 하나 — 번호는 자동으로 1',
  cap2: '2. Footnote 여러 개 — 번호가 문서 순서대로 이어진다',
  cap3: '3. 각주 내용 안의 스팬 — <Text bold>와 link도 그대로 쓸 수 있다',
  p1a: '지난달 평균 p95 지연 시간은 142 ms였습니다',
  n1: '프로덕션 엣지 노드 기준, 상태 점검 요청은 제외. 2026년 11월.',
  p1b: '. 서울 리전이 가장 빨랐습니다.',
  p2a: '오류율은 0.4%',
  n2: '5xx 응답 수를 전체 요청 수로 나눈 값.',
  p2b: '로 목표치 0.5%',
  n3: '2026년 서비스 수준 목표(SLO) 문서 3절.',
  p2c: ' 안에 들어왔습니다.',
  p3a: '가동률은 99.98%였습니다',
  n3a: '출처: ',
  n3b: '운영 월간 보고서',
  n3c: ', 2026년 11월호. ',
  n3d: '원문 보기',
  p3b: '.',
  hint: '아래 선 밑의 "1. 2. 3. 4." 블록은 behavon-jspdfex가 자동으로 그립니다. 이 예제 코드에는 그 블록을 두는 줄이 없습니다.',
  exampleTitle: '15 · Footnote',
  exampleDescription: '본문 안의 Footnote가 위첨자 번호가 되고 페이지 하단에 모이는 것, 여러 각주의 번호 순서, 각주 내용 안의 스팬과 링크',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 15 — Footnote',
  heading: '15 · Footnote',
  intro: 'A Footnote inside a body Text leaves a superscript number in the sentence and collects its content at the bottom of the same page. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. One Footnote in a sentence — numbered 1 automatically',
  cap2: '2. Several Footnotes — numbers continue in document order',
  cap3: '3. Spans inside the note — <Text bold> and link work as usual',
  p1a: 'Average p95 latency last month was 142 ms',
  n1: 'Production edge nodes, health checks excluded, November 2026.',
  p1b: '. The Seoul region was the fastest.',
  p2a: 'The error rate was 0.4%',
  n2: 'Number of 5xx responses divided by all requests.',
  p2b: ', inside the 0.5% target',
  n3: 'Service level objectives 2026, section 3.',
  p2c: '.',
  p3a: 'Uptime was 99.98%',
  n3a: 'Source: ',
  n3b: 'Operations monthly report',
  n3c: ', November 2026. ',
  n3d: 'Read the original',
  p3b: '.',
  hint: 'The "1. 2. 3. 4." block under the rule at the bottom is drawn by behavon-jspdfex. No line in this example places it.',
  exampleTitle: '15 · Footnote',
  exampleDescription: 'a Footnote in body text becomes a superscript number and is collected at the page bottom; numbering across several notes; spans and links inside a note',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

function buildFootnoteGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Text size={13}>
            {s.p1a}<Footnote>{s.n1}</Footnote>{s.p1b}
          </Text>
        </Card>

        <Card caption={s.cap2}>
          <Text size={13}>
            {s.p2a}<Footnote>{s.n2}</Footnote>{s.p2b}<Footnote>{s.n3}</Footnote>{s.p2c}
          </Text>
        </Card>

        <Card caption={s.cap3}>
          <Text size={13}>
            {s.p3a}
            <Footnote>
              {s.n3a}<Text bold>{s.n3b}</Text>{s.n3c}<Text link="https://parall.ax/products/jspdf" underline color="primary">{s.n3d}</Text>
            </Footnote>
            {s.p3b}
          </Text>
        </Card>

        <Text size={10} color="muted">{s.hint}</Text>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-15-footnote',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildFootnoteGuide(lang),
};

export default example;
