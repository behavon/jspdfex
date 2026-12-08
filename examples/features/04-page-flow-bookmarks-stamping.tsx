/**
 * 기능 예제 04 — 페이지 흐름 · 북마크 · 스탬핑 (Phase 3 범위)
 *
 * 검증 항목
 *  - <Page> 표지 + <TableOfContents /> : 뒤따르는 Flow의 bookmark 페이지 번호가 레이아웃 패스에서 확정되어 표지에 찍힌다 (클릭 점프)
 *  - <Flow> header/footer(info) 1/N 스탬핑, sectionTitle 전환(<PageBreak sectionTitle>), 배경 watermark
 *  - breakPolicy: Section 기본 split · Col 기본 keepTogether · 제목 avoidBreakAfter
 *  - 150행 Table autoPageBreak(조각마다 헤더 복제) · Footnote(페이지 하단 각주) · link="#id" 내부 점프
 *  - 장식 카드 boxBreak="slice"(모서리를 열고 이어지는 카드) vs "clone"(조각마다 완결 카드)
 *  - 두 번째 Flow: cols=2 fill="balance" 다단 · 세 번째 Flow: landscape 혼합 용지
 */
import { Col, Row, Text, Section, Table, Document, Page, Flow, PageBreak, TableOfContents, Footnote, Sparkline, t, type PageStampInfo } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from './types';

// ---------------------------------------------------------------------------
// 사용자에게 보이는 문자열 (언어별). 레이아웃은 공유하므로 길이를 비슷하게 유지한다
// ---------------------------------------------------------------------------
const KO = {
  docTitle: 'behavon-jspdfex 04 — page flow, bookmarks, stamping',
  author: 'behavon-jspdfex playground',
  services: ['api-gateway', 'auth', 'billing', 'search', 'notifier'],
  logLong: 'upstream timeout after retry; circuit breaker half-open, falling back to cached response',
  logOk: 'ok',
  lorem:
    '선언형 레이아웃은 측정과 작도를 분리한다. 측정 패스에서 각 블록의 높이와 분할 단위(breakParts)를 확정하고, 페이지 적재기는 그 숫자만으로 어느 블록이 어느 페이지에 놓이는지 결정한다. ' +
    '덕분에 총 페이지 수·북마크 페이지·목차 번호가 Paint 전에 모두 알려지고, header/footer의 1/N 스탬프는 되감기 없이 한 번에 찍힌다.',
  headerDefault: 'behavon-jspdfex 04',
  headerFlowPage: 'Flow p.',
  footerLeft: 'behavon-jspdfex · page flow · bookmarks · stamping',
  watermark: 'DRAFT',
  cover: {
    title: '04 · 페이지 흐름',
    subtitle: '북마크 · 목차 · 1/N 스탬핑 · 각주 · 다단 · 가로 혼합',
    toc: '목차',
    tocNote: '목차의 각 행은 해당 페이지로 점프하는 링크 주석이다. 뷰어의 북마크 패널에도 같은 트리가 /Outlines로 들어간다.',
  },
  s1: {
    section: '1. 개요',
    bookmark: '1. 개요',
    heading: '1. 개요',
    footnote: 'DEVELOPMENT_PLAN.md Phase 3 — 레이아웃 패스에서 totalPages·북마크 페이지가 확정되므로 setPage 되감기 스탬핑이 필요 없다.',
    justify: () =>
      t`이 문단은 ${t.bold()('justify')} 정렬이다. 마지막 줄을 제외한 줄의 어간을 늘려 오른쪽 끝을 맞추고, 어간이 없는 한글 줄은 글자 간격(Tc)으로 맞춘다. 중첩 스팬은 ${t.color('primary')('색')}, ${t.semibold()('굵기')}, ${t.link('#cards')('내부 링크(→ 3. 카드)')}를 섞어도 한 줄 안에서 흐른다.`,
    sub: {
      bookmark: '1.1 분할 정책',
      heading: '1.1 분할 정책',
      body: 'Section은 기본 split(자식 경계에서 쪼갬), Col은 keepTogether(통째로 넘김), 제목은 avoidBreakAfter(다음 블록과 함께 넘김). 표는 행 단위로 쪼개지고 조각마다 헤더가 반복된다.',
      footnote: '쪼갤 수 없는 블록이 빈 페이지보다 크면 UNBREAKABLE_OVERFLOW 진단을 내고 강제 배치한다.',
    },
  },
  s2: {
    section: '2. 데이터',
    bookmark: '2. 데이터 (150행 표)',
    heading: '2. 데이터',
    body: 'autoPageBreak: 150행 표가 페이지를 넘기며 쪼개지고, 각 조각 상단에 헤더가 복제된다. footer(평균 지연)는 마지막 조각에만 붙는다. 제목 Section은 avoidBreakAfter라 표 첫 조각과 같은 페이지에 머문다.',
    col: { id: 'ID', service: 'Service', level: 'Level', latency: 'Latency', message: 'Message' },
    latency: (ms: number) => `${ms} ms`,
    avgLatency: (ms: number) => `avg ${ms} ms`,
  },
  s3: {
    section: '3. 카드',
    bookmark: '3. 장식 카드 분할',
    heading: '3. 장식 카드 분할 (boxBreak)',
    body: '카드도 Flow의 직계 자식이다. 북마크 3.1/3.2는 중첩이 아니라 형제이므로 목차에서 같은 깊이로 보인다.',
    slice: {
      bookmark: '3.1 slice 카드',
      title: 'boxBreak="slice" — 페이지 경계에서 모서리를 열고 다음 페이지에서 이어진다',
      longRow: '카드 안의 행은 Section 자식이라 행 단위로 쪼개진다. 긴 행은 줄바꿈되어 높이가 달라지고, 적재기는 측정된 높이만 본다.',
      row: '카드 행',
    },
    clone: {
      bookmark: '3.2 clone 카드',
      title: 'boxBreak="clone" — 조각마다 패딩·반경·테두리를 모두 갖는 완결 카드',
      row: (n: number) => `clone 행 ${n} · 조각마다 상·하 패딩이 다시 들어가므로 slice보다 한 페이지에 조금 덜 들어간다.`,
    },
  },
  s4: {
    section: '4. 다단',
    bookmark: '4. 다단 (cols=2, balance)',
    heading: '4. 다단 흐름',
    body: 'span="all" 블록은 전체 폭 띠가 되고, 나머지는 두 단에 순서대로 흐른다. 마지막 띠는 fill="balance"로 두 단 높이를 이진 탐색으로 맞춘다.',
  },
  s5: {
    section: '5. 가로',
    bookmark: '5. 가로 페이지 (landscape 혼합)',
    heading: '5. 가로 용지 혼합',
    body: '같은 Document 안에서 Flow마다 용지·방향을 바꿀 수 있다. designWidth=1200은 가로 폭 기준이므로 가로 페이지에서는 세로 공간이 줄어들고, 30행 표는 두 페이지로 나뉜다.',
  },
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex 04 — page flow, bookmarks, stamping',
  author: 'behavon-jspdfex playground',
  services: ['api-gateway', 'auth', 'billing', 'search', 'notifier'],
  logLong: 'upstream timeout after retry; circuit breaker half-open, falling back to cached response',
  logOk: 'ok',
  lorem:
    "A declarative layout separates measurement from drawing. The measure pass fixes each block's height and its split units (breakParts), and the page packer decides from those numbers alone which block lands on which page. " +
    'As a result the total page count, bookmark pages and TOC numbers are all known before Paint, and the header/footer 1/N stamp is written in one pass with no rewinding.',
  headerDefault: 'behavon-jspdfex 04',
  headerFlowPage: 'Flow p.',
  footerLeft: 'behavon-jspdfex · page flow · bookmarks · stamping',
  watermark: 'DRAFT',
  cover: {
    title: '04 · Page Flow',
    subtitle: 'Bookmarks · TOC · 1/N stamping · footnotes · columns · mixed landscape',
    toc: 'Contents',
    tocNote: "Each TOC row is a link annotation that jumps to its page. The same tree also goes into the viewer's bookmark panel as /Outlines.",
  },
  s1: {
    section: '1. Overview',
    bookmark: '1. Overview',
    heading: '1. Overview',
    footnote: 'DEVELOPMENT_PLAN.md Phase 3 — totalPages and bookmark pages are fixed in the layout pass, so no setPage rewind stamping is needed.',
    justify: () =>
      t`This paragraph uses ${t.bold()('justify')} alignment. Every line but the last stretches its word gaps to meet the right edge; Korean lines without gaps are fitted with letter spacing (Tc). Nested spans mix ${t.color('primary')('color')}, ${t.semibold()('weight')} and ${t.link('#cards')('an internal link (→ 3. Cards)')} and still flow within one line.`,
    sub: {
      bookmark: '1.1 Break policy',
      heading: '1.1 Break policy',
      body: 'Section defaults to split (break at child boundaries), Col to keepTogether (moved as a whole), headings to avoidBreakAfter (moved with the next block). Tables split per row and the header repeats on every slice.',
      footnote: 'If an unbreakable block is taller than an empty page, an UNBREAKABLE_OVERFLOW diagnostic is issued and it is placed anyway.',
    },
  },
  s2: {
    section: '2. Data',
    bookmark: '2. Data (150-row table)',
    heading: '2. Data',
    body: 'autoPageBreak: the 150-row table splits across pages and the header is cloned at the top of each slice. The footer (average latency) is attached to the last slice only. The heading Section is avoidBreakAfter, so it stays on the same page as the first slice.',
    col: { id: 'ID', service: 'Service', level: 'Level', latency: 'Latency', message: 'Message' },
    latency: (ms: number) => `${ms} ms`,
    avgLatency: (ms: number) => `avg ${ms} ms`,
  },
  s3: {
    section: '3. Cards',
    bookmark: '3. Decorated card splitting',
    heading: '3. Decorated card splitting (boxBreak)',
    body: 'Cards are direct children of the Flow too. Bookmarks 3.1/3.2 are siblings rather than nested, so they appear at the same depth in the TOC.',
    slice: {
      bookmark: '3.1 slice card',
      title: 'boxBreak="slice" — opens its corners at the page boundary and continues on the next page',
      longRow: 'Rows inside the card are Section children, so it splits per row. Long rows wrap to a different height, and the packer only looks at measured heights.',
      row: 'Card row',
    },
    clone: {
      bookmark: '3.2 clone card',
      title: 'boxBreak="clone" — every slice is a complete card with padding, radius and border',
      row: (n: number) => `clone row ${n} · top/bottom padding is re-applied per slice, so a page fits slightly fewer rows than slice.`,
    },
  },
  s4: {
    section: '4. Columns',
    bookmark: '4. Columns (cols=2, balance)',
    heading: '4. Multi-column flow',
    body: 'A span="all" block becomes a full-width band; everything else flows through the two columns in order. The last band uses fill="balance" to equalize column heights by binary search.',
  },
  s5: {
    section: '5. Landscape',
    bookmark: '5. Landscape pages (mixed orientation)',
    heading: '5. Mixed landscape paper',
    body: 'Paper and orientation can change per Flow within one Document. designWidth=1200 is a width reference, so landscape pages have less vertical room and the 30-row table splits across two pages.',
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

interface LogRow { id: number; service: string; level: 'INFO' | 'WARN' | 'ERROR'; latency: number; message: string }

function makeLogs(n: number, lang: Lang): LogRow[] {
  const s = STR[lang];
  const services = s.services;
  const levels: LogRow['level'][] = ['INFO', 'INFO', 'INFO', 'WARN', 'ERROR'];
  return Array.from({ length: n }, (_, i) => ({
    id: 1000 + i,
    service: services[i % services.length] as string,
    level: levels[(i * 7) % levels.length] as LogRow['level'],
    latency: 20 + ((i * 37) % 480),
    message: i % 11 === 0 ? s.logLong : s.logOk,
  }));
}

function header(lang: Lang) {
  const s = STR[lang];
  return (info: PageStampInfo) => (
    <Col pb={14}>
      <Row justify="between" align="baseline" borderBottom="1 solid border" pb={6}>
        <Text size={11} color="muted">{info.sectionTitle ?? s.headerDefault}</Text>
        <Text size={11} color="muted">{s.headerFlowPage}{info.flowPage}</Text>
      </Row>
    </Col>
  );
}

function footer(lang: Lang) {
  const s = STR[lang];
  return (info: PageStampInfo) => (
    <Col pt={14}>
      <Row justify="between" align="baseline" borderTop="1 solid border" pt={6}>
        <Text size={10} color="muted">{s.footerLeft}</Text>
        <Text size={10} color="muted">{`${info.page} / ${info.totalPages}`}</Text>
      </Row>
    </Col>
  );
}

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const logs = makeLogs(150, lang);
  const paperLabel = `${v.format.toUpperCase()} · ${v.unit} · ${v.orientation}`;
  const hdr = header(lang);
  const ftr = footer(lang);
  const watermark = <Text size={110} bold color="primary/6">{s.watermark}</Text>;
  return (
    <Document title={s.docTitle} author={s.author}>
      {/* 표지: 고정 Page. TOC 번호는 레이아웃 패스에서 채워진다 */}
      <Page p={56} gap={24}>
        <Col gap={8} pt={80}>
          <Text size={40} bold>{s.cover.title}</Text>
          <Text size={16} color="muted">{s.cover.subtitle} · {paperLabel}</Text>
        </Col>
        <Col gap={10} pt={40}>
          <Col borderBottom="2 solid primary" pb={6}><Text size={18} semibold>{s.cover.toc}</Text></Col>
          <TableOfContents size={13} rowGap={10} />
        </Col>
        <Col pt={40}><Text size={11} color="muted">{s.cover.tocNote}</Text></Col>
      </Page>

      <Flow margin={48} gap={14} sectionTitle={s.s1.section} header={hdr} footer={ftr} watermark={watermark}>
        <Section bookmark={s.s1.bookmark} gap={10}>
          <Text size={24} bold breakPolicy="avoidBreakAfter">{s.s1.heading}</Text>
          <Text align="justify">{s.lorem}<Footnote>{s.s1.footnote}</Footnote></Text>
          <Text align="justify">
            {s.s1.justify()}
          </Text>
          <Section bookmark={s.s1.sub.bookmark} gap={6} pt={6}>
            <Text size={16} semibold breakPolicy="avoidBreakAfter">{s.s1.sub.heading}</Text>
            <Text size={12} color="muted">{s.s1.sub.body}<Footnote>{s.s1.sub.footnote}</Footnote></Text>
          </Section>
        </Section>

        <PageBreak sectionTitle={s.s2.section} />

        {/* 표는 Flow의 직계 자식이어야 행 단위로 쪼개진다 (분할은 한 단계: Section 안의 표는 Section의 한 항목) */}
        <Section bookmark={s.s2.bookmark} gap={10} breakPolicy="avoidBreakAfter">
          <Text size={24} bold>{s.s2.heading}</Text>
          <Text size={12} color="muted">{s.s2.body}</Text>
        </Section>
        <Table<LogRow>
            data={logs}
            minRowH={26}
            headerH={32}
            zebra
            rowDivider="0.5 solid border"
            border="1 solid border"
            columns={[
              { header: s.s2.col.id, field: 'id', w: 64, color: 'muted', size: 11 },
              { header: s.s2.col.service, field: 'service', w: 'auto', bold: true, size: 11 },
              { header: s.s2.col.level, field: 'level', w: 70, align: 'center', size: 11, color: (l: LogRow['level']) => (l === 'ERROR' ? 'danger' : l === 'WARN' ? 'caution' : 'good'), bg: (l: LogRow['level']) => (l === 'ERROR' ? 'danger/10' : undefined) },
              { header: s.s2.col.latency, field: 'latency', w: 80, align: 'right', size: 11, format: (ms: number) => s.s2.latency(ms), footer: (rows) => s.s2.avgLatency(Math.round(rows.reduce((acc, r) => acc + r.latency, 0) / rows.length)) },
              { header: s.s2.col.message, field: 'message', w: '1fr', size: 11, color: 'muted', maxLines: 2 },
            ]}
          />

        <PageBreak sectionTitle={s.s3.section} />

        <Section bookmark={s.s3.bookmark} id="cards" gap={6} breakPolicy="avoidBreakAfter">
          <Text size={24} bold>{s.s3.heading}</Text>
          <Text size={12} color="muted">{s.s3.body}</Text>
        </Section>
        <Section bg="surface" border="1 solid primary/40" radius={14} p={16} gap={8} boxBreak="slice" bookmark={s.s3.slice.bookmark}>
            <Text size={14} semibold>{s.s3.slice.title}</Text>
            {Array.from({ length: 28 }, (_, i) => (
              <Row gap={12} align="center" borderBottom="0.5 solid border" pb={6}>
                <Text w={60} size={11} color="muted">{`#${i + 1}`}</Text>
                <Text flex={1} size={12}>{i % 4 === 0 ? s.s3.slice.longRow : s.s3.slice.row}</Text>
                <Sparkline data={Array.from({ length: 8 }, (_, k) => ((i + 1) * (k + 3)) % 17)} w={90} h={16} endDot={false} />
              </Row>
            ))}
          </Section>
        <Section bg="#FFF7ED" border="1 solid caution" radius={14} p={16} gap={8} boxBreak="clone" bookmark={s.s3.clone.bookmark}>
          <Text size={14} semibold>{s.s3.clone.title}</Text>
          {Array.from({ length: 24 }, (_, i) => (
            <Text size={12}>{s.s3.clone.row(i + 1)}</Text>
          ))}
        </Section>
      </Flow>

      {/* 두 번째 Flow: 다단 */}
      <Flow margin={48} gap={10} cols={2} colGap={28} colDivider="0.5 solid border" fill="balance" sectionTitle={s.s4.section} header={hdr} footer={ftr}>
        <Section bookmark={s.s4.bookmark} span="all" gap={6} pb={8}>
          <Text size={24} bold>{s.s4.heading}</Text>
          <Text size={12} color="muted">{s.s4.body}</Text>
        </Section>
        {Array.from({ length: 9 }, (_, i) => (
          <Text size={12} align="justify">{`§${i + 1}. ${s.lorem}`}</Text>
        ))}
      </Flow>

      {/* 세 번째 Flow: 가로 용지 혼합 */}
      <Flow margin={40} orientation="landscape" sectionTitle={s.s5.section} header={hdr} footer={ftr}>
        <Section bookmark={s.s5.bookmark} gap={10} breakPolicy="avoidBreakAfter">
          <Text size={24} bold>{s.s5.heading}</Text>
          <Text size={12} color="muted">{s.s5.body}</Text>
        </Section>
        <Table<LogRow>
            data={logs.slice(0, 30)}
            minRowH={24}
            zebra
            columns={[
              { header: s.s2.col.id, field: 'id', w: 70, size: 11 },
              { header: s.s2.col.service, field: 'service', w: 160, size: 11, bold: true },
              { header: s.s2.col.level, field: 'level', w: 90, align: 'center', size: 11 },
              { header: s.s2.col.latency, field: 'latency', w: 110, align: 'right', size: 11, format: (ms: number) => s.s2.latency(ms) },
              { header: s.s2.col.message, field: 'message', w: '1fr', size: 11, color: 'muted', maxLines: 1 },
            ]}
          />
      </Flow>
    </Document>
  );
}

const example: FeatureExample = {
  id: '04-page-flow-bookmarks-stamping',
  title: {
    en: '04 · Page Flow · Bookmarks · Stamping',
    ko: '04 · 페이지 흐름 · 북마크 · 스탬핑',
  },
  description: {
    en: 'Page cover + TOC, Flow header/footer 1/N, Section bookmark, PageBreak sectionTitle, 150-row table splitting, Footnote, boxBreak slice/clone, cols=2 balance, mixed landscape',
    ko: 'Page 표지+TOC, Flow header/footer 1/N, Section bookmark, PageBreak sectionTitle, 150행 표 분할, Footnote, boxBreak slice/clone, cols=2 balance, landscape 혼합',
  },
  build,
};

export default example;
