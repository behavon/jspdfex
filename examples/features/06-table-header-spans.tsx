/**
 * Feature examples 06a–06g — table header stages, row headers (merge), footer stages and rotation (plan/07).
 *  06a  header stages (group paths: col-span, row-span, same name merged vertically), 70 rows over several pages
 *  06b  row headers on the left and right edge (merge blocks), zebra, row dividers that skip merged cells
 *  06c  header stages + row headers + footer stages in one table
 *  06d  row headers in the middle (option chain: CALL | expiry · strike | PUT)
 *  06e  vertical (90°) header, group and merged cells
 *  06f  a wide table rotated onto portrait pages (<Table rotate>)
 *  06g  the same wide table on a landscape page, for comparison
 * All strings come from the KO/EN tables below; data is fixed so every render looks the same.
 */
import { Text, Table, Document, Flow, type TableColumnSpec } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from './types';

const KO = {
  region: '지역',
  regions: ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원'],
  district: '지점',
  months: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
  h1: '상반기',
  h2: '하반기',
  total: '합계',
  sum: '합계',
  // 06b
  cat: '대분류',
  sub: '소분류',
  item: '품목',
  qty: '수량',
  amount: '금액',
  team: '담당 조',
  dept: '담당 부서',
  cats: ['식품', '생활', '전자', '의류'],
  subs: [['과자', '음료', '냉동'], ['세제', '주방'], ['음향', '조명', '케이블', '충전'], ['상의', '하의', '신발']],
  depts: ['영업1부', '영업2부', '영업3부'],
  teams: [['A조', 'B조'], ['A조', 'B조', 'C조'], ['A조', 'B조']],
  product: '상품',
  // 06c
  hq: '본부',
  squad: '팀',
  revenue: '매출',
  cost: '비용',
  note: '비고',
  memo: '메모',
  hqs: ['국내1본부', '국내2본부', '국내3본부', '해외본부'],
  squadName: (n: number) => `${n}팀`,
  subtotal: '국내 소계',
  grand: '총계',
  // 06d
  expiry: '만기',
  strike: '행사가',
  volume: '거래량',
  bid: '매수',
  ask: '매도',
  last: '현재가',
  expiries: ['1월물', '2월물', '3월물'],
  // 06e
  klass: '반',
  name: '이름',
  attendance: '출석',
  day: (d: number) => `${d}일`,
  klasses: ['1반', '2반', '3반', '4반', '5반'],
  student: '학생',
  // 06f / 06g
  before: '아래 표는 열이 14개라 세로 쪽 폭에 들어가지 않습니다. rotate를 주면 표가 새 쪽에서 시작하고, 표 전체를 반시계 90도로 돌려 쪽마다 조각 하나씩 그립니다. 책을 시계 방향으로 돌려 읽습니다.',
  after: '표가 끝나면 본문은 다시 세로 쪽에서 이어집니다. 같은 표를 가로 쪽에 넣은 결과는 06g와 비교해 보세요.',
  landscape: '06f와 같은 데이터를 돌리지 않고 가로 쪽(<Flow orientation="landscape">)에 넣었습니다. 쪽 자체가 가로라서 본문도 가로 쪽에 놓입니다. 가로 쪽도 가상 폭은 1200px이라 열은 고정 폭 대신 \'1fr\'·\'auto\'로 내용 폭에 맞춥니다.',
  t: {
    a: ['06a · 표 헤더 여러 단계', '그룹 경로(group)로 헤더를 3단계로 쌓습니다: 2025 > 상반기/하반기 > 월. 지역은 세 단계를, 합계는 위 두 단계를 차지하고, 70행이 여러 쪽으로 나뉘어 헤더 전체가 쪽마다 반복됩니다.'],
    b: ['06b · 왼쪽·오른쪽 row헤더', '대분류·소분류(왼쪽)와 담당 조·담당 부서(오른쪽)를 merge로 세로 합칩니다. 왼쪽 블록은 왼쪽 열이, 오른쪽 블록은 오른쪽 열이 바깥 단계입니다. 쪽에 걸린 묶음은 다음 쪽 맨 위에 값을 다시 적습니다.'],
    c: ['06c · 헤더 단계 + row헤더 + 푸터 단계', '본부·팀 row헤더, 2025 > 상/하반기 > 매출·비용 헤더 3단계, 2단계 푸터(국내 소계·총계)를 한 표에 씁니다. 팀 푸터는 null로 본부 칸에 합쳐지고, 비고 푸터 한 항목이 두 단계를 차지합니다.'],
    d: ['06d · 가운데 row헤더 (옵션 시세표)', 'CALL 열과 PUT 열 사이에 만기·행사가 row헤더를 둡니다. 가운데 블록은 왼쪽 열(만기)이 바깥 단계이고, 내가격 행은 bg 함수로 칠합니다.'],
    e: ['06e · 90도 회전 칸', '날짜 머리글(headerVertical), 출석 그룹 칸({ text, vertical: true }), 반 합친 칸(vertical)을 반시계 90도로 돌려 좁은 열에도 머리글이 들어갑니다.'],
    f: ['06f · 표 회전 (rotate)', '좌우로 긴 표를 세로 쪽에 90도 돌려 넣습니다. 앞뒤 단락은 다른 쪽에 놓이고, 돌린 쪽마다 헤더가 반복되며 푸터는 마지막 쪽에만 그립니다.'],
    g: ['06g · 가로 쪽 (비교용)', '06f와 같은 데이터를 가로 쪽에 돌리지 않고 넣습니다. 열은 \'1fr\'·\'auto\'로 내용 폭에 맞춥니다.'],
  } as Record<string, [string, string]>,
};

const EN: typeof KO = {
  region: 'Region',
  regions: ['North', 'South', 'East', 'West', 'Central', 'Coast', 'Valley', 'Hills', 'Metro', 'Rural'],
  district: 'Branch',
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  h1: 'H1',
  h2: 'H2',
  total: 'Total',
  sum: 'Total',
  cat: 'Category',
  sub: 'Subcategory',
  item: 'Item',
  qty: 'Qty',
  amount: 'Amount',
  team: 'Team',
  dept: 'Department',
  cats: ['Food', 'Household', 'Electronics', 'Clothing'],
  subs: [['Snacks', 'Drinks', 'Frozen'], ['Detergent', 'Kitchen'], ['Audio', 'Lighting', 'Cables', 'Chargers'], ['Tops', 'Bottoms', 'Shoes']],
  depts: ['Sales 1', 'Sales 2', 'Sales 3'],
  teams: [['Team A', 'Team B'], ['Team A', 'Team B', 'Team C'], ['Team A', 'Team B']],
  product: 'Product',
  hq: 'Division',
  squad: 'Team',
  revenue: 'Revenue',
  cost: 'Cost',
  note: 'Note',
  memo: 'Memo',
  hqs: ['Domestic 1', 'Domestic 2', 'Domestic 3', 'Overseas'],
  squadName: (n: number) => `Team ${n}`,
  subtotal: 'Domestic subtotal',
  grand: 'Grand total',
  expiry: 'Expiry',
  strike: 'Strike',
  volume: 'Volume',
  bid: 'Bid',
  ask: 'Ask',
  last: 'Last',
  expiries: ['Jan', 'Feb', 'Mar'],
  klass: 'Class',
  name: 'Name',
  attendance: 'Attendance',
  day: (d: number) => `Day ${d}`,
  klasses: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
  student: 'Student',
  before: 'The table below has 14 columns and does not fit the width of a portrait page. With rotate, the table starts on a new page and the whole table is drawn turned 90° counter-clockwise, one slice per page. Turn the book clockwise to read it.',
  after: 'After the table the text continues on portrait pages. Compare with 06g, which puts the same table on a landscape page.',
  landscape: 'The same data as 06f, not rotated, on a landscape page (<Flow orientation="landscape">). The page itself is landscape, so the text is on a landscape page too. A landscape page is still 1200px wide in virtual px, so the columns use \'1fr\' and \'auto\' to fit the content width instead of fixed widths.',
  t: {
    a: ['06a · Table header stages', 'Group paths stack the header in three stages: 2025 > H1/H2 > month. Region spans all three stages, Total spans the top two, and the 70 rows run over several pages with the whole header repeated on each.'],
    b: ['06b · Row headers on the left and right', 'Category and subcategory (left) and team and department (right) are merged vertically. In the left block the left column is the outer one; in the right block the right column is. A group cut by a page break repeats its value at the top of the next page.'],
    c: ['06c · Header stages + row headers + footer stages', 'Division and team row headers, a three-stage header 2025 > H1/H2 > revenue and cost, and a two-stage footer (domestic subtotal and grand total) in one table. The team footer joins the division cell with null; the single note footer entry spans both stages.'],
    d: ['06d · Row headers in the middle (option chain)', 'Expiry and strike row headers sit between the CALL and PUT columns. In a middle block the left column (expiry) is the outer one; in-the-money rows are painted with a bg function.'],
    e: ['06e · Vertical cells', 'Day headers (headerVertical), the attendance group cell ({ text, vertical: true }) and the merged class cells (vertical) are turned 90° counter-clockwise so headers fit narrow columns.'],
    f: ['06f · Rotated table (rotate)', 'A wide table turned 90° onto portrait pages. The paragraphs before and after it sit on other pages; the header repeats on every turned page and the footer is drawn on the last one only.'],
    g: ['06g · Landscape page (for comparison)', 'The same data as 06f on a landscape page, not rotated; the columns fit the content width with \'1fr\' and \'auto\'.'],
  },
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const money = (v: number) => v.toLocaleString('en-US');
const sumOf = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((acc, r) => acc + f(r), 0);

function Title({ text, desc }: { text: string; desc: string }) {
  return [
    <Text size={22} bold>{text}</Text>,
    <Text size={12} color="muted">{desc}</Text>,
  ];
}

// ── 06a / 06f / 06g: monthly figures per branch ───────────────────────────────

interface Monthly {
  region: string;
  m: number[];
}

function monthlyOf(lang: Lang): Monthly[] {
  const s = STR[lang];
  return Array.from({ length: 70 }, (_, i) => ({
    region: `${s.regions[i % 10]} ${s.district} ${Math.floor(i / 10) + 1}`,
    m: Array.from({ length: 12 }, (_, k) => 80 + ((i * 37 + k * 53) % 120)),
  }));
}

function monthlyColumns(s: typeof KO, mode: 'stages' | 'flat'): TableColumnSpec<Monthly>[] {
  const monthCol = (k: number): TableColumnSpec<Monthly> => ({
    header: s.months[k] as string,
    field: (r) => r.m[k],
    w: mode === 'stages' ? '1fr' : 88,
    align: 'right',
    group: mode === 'stages' ? ['2025', k < 6 ? s.h1 : s.h2] : ['2025'],
    footer: (rows) => money(sumOf(rows, (r) => r.m[k] as number)),
  });
  return [
    { header: s.region, field: 'region', w: mode === 'stages' ? 'auto' : 150, footer: s.sum },
    ...Array.from({ length: 12 }, (_, k) => monthCol(k)),
    {
      header: s.total,
      field: (r) => sumOf(r.m, (v) => v),
      w: mode === 'stages' ? 'auto' : 110,
      align: 'right',
      bold: true,
      format: (v: number) => money(v),
      ...(mode === 'stages' ? { group: [s.total, s.total] } : {}),
      footer: (rows) => money(sumOf(rows, (r) => sumOf(r.m, (v) => v))),
    },
  ];
}

function build06a(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.a as [string, string];
  return (
    <Document title={title}>
      <Flow gap={12}>
        {Title({ text: title, desc })}
        <Table<Monthly>
          data={monthlyOf(lang)}
          headerBg="#E2E8F0"
          rowDivider="0.5 solid border"
          colDivider="0.5 solid border"
          columns={monthlyColumns(s, 'stages').map((c) => ({ ...c, size: 10 }))}
        />
      </Flow>
    </Document>
  );
}

// ── 06b: left and right row headers ──────────────────────────────────────────

interface Sale {
  cat: string;
  sub: string;
  item: string;
  qty: number;
  unit: number;
  team: string;
  dept: string;
}

function salesOf(lang: Lang): Sale[] {
  const s = STR[lang];
  // Rows per subcategory; the left groups and the right groups end at different rows.
  const counts = [[6, 5, 7], [6, 5], [5, 6, 5, 6], [7, 6, 6]];
  const deptRows = [24, 26, 20];
  const rows: Sale[] = [];
  let n = 0;
  counts.forEach((subs, ci) =>
    subs.forEach((cnt, si) => {
      for (let j = 0; j < cnt; j++) {
        rows.push({ cat: s.cats[ci] as string, sub: (s.subs[ci] as string[])[si] as string, item: `${s.product} ${n + 1}`, qty: ((n * 7) % 19) + 1, unit: 1200 + ((n * 41) % 30) * 350, team: '', dept: '' });
        n++;
      }
    }),
  );
  let r = 0;
  deptRows.forEach((cnt, di) => {
    const teams = s.teams[di] as string[];
    const per = Math.ceil(cnt / teams.length);
    for (let j = 0; j < cnt; j++, r++) {
      const row = rows[r] as Sale;
      row.dept = s.depts[di] as string;
      row.team = teams[Math.min(teams.length - 1, Math.floor(j / per))] as string;
    }
  });
  return rows;
}

function build06b(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.b as [string, string];
  return (
    <Document title={title}>
      <Flow gap={12}>
        {Title({ text: title, desc })}
        <Table<Sale>
          data={salesOf(lang)}
          zebra="#F3F6FF"
          rowDivider="0.5 solid border"
          colDivider="0.5 solid border"
          headerBg="#1E293B"
          headerColor="inverse"
          columns={[
            { header: s.cat, field: 'cat', w: 'auto', merge: true, bold: true },
            { header: s.sub, field: 'sub', w: 'auto', merge: true },
            { header: s.item, field: 'item', w: '1fr' },
            { header: s.qty, field: 'qty', w: 70, align: 'right' },
            { header: s.amount, field: (r) => r.qty * r.unit, w: 120, align: 'right', format: (v: number) => money(v) },
            { header: s.team, field: 'team', w: 'auto', merge: true, align: 'center' },
            { header: s.dept, field: 'dept', w: 'auto', merge: true, align: 'center', bold: true },
          ]}
        />
      </Flow>
    </Document>
  );
}

// ── 06c: header stages + row headers + footer stages ─────────────────────────

interface Budget {
  hq: string;
  squad: string;
  domestic: boolean;
  v: [number, number, number, number];
}

function budgetOf(lang: Lang): Budget[] {
  const s = STR[lang];
  const squads = [[6, 5, 7], [5, 6, 6, 4], [7, 6, 5], [6, 7]];
  const rows: Budget[] = [];
  let n = 0;
  squads.forEach((list, hi) =>
    list.forEach((cnt, si) => {
      for (let j = 0; j < cnt; j++, n++) {
        rows.push({
          hq: s.hqs[hi] as string,
          squad: s.squadName(si + 1),
          domestic: hi < 3,
          v: [300 + ((n * 37) % 200), 120 + ((n * 23) % 90), 320 + ((n * 41) % 210), 130 + ((n * 29) % 95)],
        });
      }
    }),
  );
  return rows;
}

function build06c(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.c as [string, string];
  const valueCol = (k: number, half: string, kind: string): TableColumnSpec<Budget> => ({
    header: kind,
    field: (r) => r.v[k],
    w: '1fr',
    align: 'right',
    format: (v: number) => money(v),
    group: ['2025', half],
    footer: [
      (rows) => money(sumOf(rows.filter((r) => r.domestic), (r) => r.v[k] as number)),
      (rows) => money(sumOf(rows, (r) => r.v[k] as number)),
    ],
  });
  return (
    <Document title={title}>
      <Flow gap={12}>
        {Title({ text: title, desc })}
        <Table<Budget>
          data={budgetOf(lang)}
          headerBg="#E2E8F0"
          rowDivider="0.5 solid border"
          colDivider="0.5 solid border"
          columns={[
            { header: s.hq, field: 'hq', w: 'auto', merge: true, bold: true, footer: [s.subtotal, s.grand] },
            { header: s.squad, field: 'squad', w: 'auto', merge: true, footer: [null, null] },
            valueCol(0, s.h1, s.revenue),
            valueCol(1, s.h1, s.cost),
            valueCol(2, s.h2, s.revenue),
            valueCol(3, s.h2, s.cost),
            { header: s.note, field: () => '', w: 120, group: [s.memo], footer: ['-'], align: 'center' },
          ]}
        />
      </Flow>
    </Document>
  );
}

// ── 06d: middle row headers (option chain) ───────────────────────────────────

interface Quote {
  expiry: string;
  strike: number;
  callItm: boolean;
  putItm: boolean;
  c: [number, number, number, number];
  p: [number, number, number, number];
}

function chainOf(lang: Lang): Quote[] {
  const s = STR[lang];
  const spot = 360;
  const rows: Quote[] = [];
  s.expiries.forEach((expiry, ei) => {
    for (let i = 0; i < 24; i++) {
      const strike = 330 + i * 2.5;
      const call = Math.max(0.05, spot - strike) + 1.2 + ei * 1.5 + ((i * 7) % 5) * 0.1;
      const put = Math.max(0.05, strike - spot) + 1.1 + ei * 1.4 + ((i * 3) % 5) * 0.1;
      rows.push({
        expiry,
        strike,
        callItm: strike < spot,
        putItm: strike > spot,
        c: [1000 + ((i * 131 + ei * 17) % 9000), call - 0.05, call + 0.05, call],
        p: [900 + ((i * 113 + ei * 29) % 8800), put - 0.05, put + 0.05, put],
      });
    }
  });
  return rows;
}

function build06d(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.d as [string, string];
  const price = (v: number) => v.toFixed(2);
  const callBg = (_v: unknown, r: Quote) => (r.callItm ? 'good/15' : undefined);
  const putBg = (_v: unknown, r: Quote) => (r.putItm ? 'danger/15' : undefined);
  const side = (which: 'c' | 'p', k: number, header: string): TableColumnSpec<Quote> => ({
    header,
    field: (r) => r[which][k],
    w: '1fr',
    align: 'right',
    format: k === 0 ? (v: number) => money(v) : price,
    group: which === 'c' ? 'CALL' : 'PUT',
    bg: which === 'c' ? callBg : putBg,
  });
  return (
    <Document title={title}>
      <Flow gap={12}>
        {Title({ text: title, desc })}
        <Table<Quote>
          data={chainOf(lang)}
          headerBg="#E2E8F0"
          rowDivider="0.5 solid border"
          colDivider="0.5 solid border"
          columns={[
            side('c', 0, s.volume),
            side('c', 1, s.bid),
            side('c', 2, s.ask),
            side('c', 3, s.last),
            { header: s.expiry, field: 'expiry', w: 'auto', merge: true, bold: true, align: 'center', bg: '#F1F5F9' },
            { header: s.strike, field: 'strike', w: 'auto', merge: true, bold: true, align: 'center', bg: '#F1F5F9', format: (v: number) => v.toFixed(1) },
            side('p', 3, s.last),
            side('p', 2, s.ask),
            side('p', 1, s.bid),
            side('p', 0, s.volume),
          ]}
        />
      </Flow>
    </Document>
  );
}

// ── 06e: vertical cells ──────────────────────────────────────────────────────

interface Pupil {
  klass: string;
  name: string;
  days: boolean[];
}

function pupilsOf(lang: Lang): Pupil[] {
  const s = STR[lang];
  return Array.from({ length: 70 }, (_, i) => ({
    klass: s.klasses[Math.floor(i / 14)] as string,
    name: `${s.student} ${i + 1}`,
    days: Array.from({ length: 20 }, (_, d) => (i * 13 + d * 7) % 17 !== 0),
  }));
}

function build06e(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.e as [string, string];
  const dayCol = (d: number): TableColumnSpec<Pupil> => ({
    header: s.day(d + 1),
    field: (r) => (r.days[d] ? 'O' : '-'),
    w: 24,
    px: 2,
    align: 'center',
    headerVertical: true,
    group: [{ text: s.attendance, vertical: true }],
  });
  return (
    <Document title={title}>
      <Flow gap={12}>
        {Title({ text: title, desc })}
        <Table<Pupil>
          data={pupilsOf(lang)}
          headerBg="#E2E8F0"
          rowDivider="0.5 solid border"
          colDivider="0.5 solid border"
          columns={[
            { header: s.klass, field: 'klass', w: 'auto', merge: true, vertical: true, bold: true, align: 'center' },
            { header: s.name, field: 'name', w: '1fr' },
            ...Array.from({ length: 20 }, (_, d) => dayCol(d)),
            { header: s.total, field: (r) => r.days.filter(Boolean).length, w: 'auto', align: 'right', headerVertical: true, bold: true },
          ]}
        />
      </Flow>
    </Document>
  );
}

// ── 06f / 06g: rotated table vs landscape page ───────────────────────────────

function wideTable(lang: Lang, rotate: boolean) {
  const s = STR[lang];
  // 돌린 표는 고정 폭(합 1316px)으로 세로 쪽 내용 폭 1120을 넘긴다. 가로 쪽도 가상 폭은 1200이라(designWidth)
  // 같은 고정 폭이면 넘치므로, 가로 쪽 표는 지역·합계를 'auto', 월을 '1fr'로 내용 폭에 맞춘다.
  const columns = monthlyColumns(s, 'flat').map((c): TableColumnSpec<Monthly> => (rotate ? c : { ...c, w: c.w === 88 ? '1fr' : 'auto' }));
  return (
    <Table<Monthly>
      data={monthlyOf(lang)}
      rotate={rotate}
      headerBg="#E2E8F0"
      rowDivider="0.5 solid border"
      colDivider="0.5 solid border"
      columns={columns}
    />
  );
}

function build06f(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.f as [string, string];
  return (
    <Document title={title}>
      <Flow gap={12}>
        {Title({ text: title, desc })}
        <Text size={12}>{s.before}</Text>
        {wideTable(lang, true)}
        <Text size={12}>{s.after}</Text>
      </Flow>
    </Document>
  );
}

function build06g(lang: Lang) {
  const s = STR[lang];
  const [title, desc] = s.t.g as [string, string];
  return (
    <Document title={title}>
      <Flow gap={12} orientation="landscape">
        {Title({ text: title, desc })}
        <Text size={12}>{s.landscape}</Text>
        {wideTable(lang, false)}
      </Flow>
    </Document>
  );
}

function example(id: string, key: string, build: (lang: Lang) => ReturnType<typeof build06a>): FeatureExample {
  return {
    id,
    title: { en: (EN.t[key] as [string, string])[0], ko: (KO.t[key] as [string, string])[0] },
    description: { en: (EN.t[key] as [string, string])[1], ko: (KO.t[key] as [string, string])[1] },
    build: (_variant, lang) => build(lang),
  };
}

export const tableSpanExamples: FeatureExample[] = [
  example('06a-table-multi-row-header', 'a', build06a),
  example('06b-table-multi-col-header', 'b', build06b),
  example('06c-table-spans-integrated', 'c', build06c),
  example('06d-table-middle-row-header', 'd', build06d),
  example('06e-table-vertical-cells', 'e', build06e),
  example('06f-table-rotated', 'f', build06f),
  example('06g-table-landscape-page', 'g', build06g),
];
