/**
 * 기능 예제 01 — 좌표 · 정렬 · Grid · ZBox (Phase 1 + Phase 2 범위)
 *
 * 검증 항목
 *  - designWidth=1200 가상 좌표계가 a4/letter × pt/mm/px × 세로/가로 어느 용지에서도 같은 비율로 스케일된다
 *  - Col/Row justify · align(+baseline) · gap · flex · reverse · wrap · divider · 패딩 단축
 *  - Grid 트랙 엔진("repeat(7, 1fr)", "120 1fr auto") + colDivider/rowDivider
 *  - ZBox + Anchor 9방향 오버레이, radius=[tl,tr,br,bl], borderTop/Bottom 변별 테두리
 *  - 벡터 그라디언트 배너(ShadingPattern) + overflow="hidden" 원형 클리핑
 *  - flag="section|slot" 와이어프레임 (플레이그라운드 flags 토글 시에만 그려짐, 기본 0바이트)
 *  - AcroForm TextField · CheckBox · SelectField
 *  - Custom 노드 눈금자: px → unit 변환이 ctx.tx 한 곳에서만 일어남을 눈으로 확인
 */
import { Col, Row, Grid, ZBox, Anchor, Text, Image, Custom, Document, Page, TextField, CheckBox, SelectField, type PdfRenderContext, type Rect } from 'behavon-jspdfex';
import type { FeatureExample, PaperVariant, Lang } from './types';

/** 사용자에게 보이는 문자열. ko가 원문, en은 같은 뜻·비슷한 길이로 맞춘다 */
const KO = {
  title: '01 · 좌표계 · Grid · ZBox',
  description: '다중 용지/단위 스케일링, Col/Row justify·align·baseline·flex·reverse·wrap·divider, Grid 트랙 + divider, ZBox/Anchor, radius 배열, 그라디언트 배너 + 원형 클립, borderSides, AcroForm, flags 와이어프레임',
  docTitle: 'behavon-jspdfex 01 — coords, grid & zbox',
  docAuthor: 'behavon-jspdfex playground',
  pageLabel: 'Page 1',
  heroTitle: '01 · 좌표계 · Grid · ZBox',
  heroSub: ' — designWidth 1200 · 벡터 그라디언트는 ShadingPattern, 원형은 overflow="hidden" 클립',
  anchorTopRight: 'ANCHOR top-right',
  anchorBottomRight: 'Anchor bottom-right · offset(-16, -10)',
  gridTitle: 'Grid cols="repeat(7, 1fr)" + colDivider · rowDivider',
  gridBaseline: 'align="baseline": 크기가 다른 텍스트의 글자 밑선을 맞춘다',
  days: ['월', '화', '수', '목', '금', '토', '일'],
  trackLabel: '120 / 1fr / auto',
  autoWidth: 'auto 폭',
  paddingTitle: '패딩 단축 · radius 배열',
  paddingSub: 'p / px / py / pt·pr·pb·pl 순으로 구체적인 값이 우선',
  radiusDemo: 'radius=[16,0,16,0] ▸ [0,12,0,12]',
  colAlignTitle: 'Col align=center · divider',
  borderTitle: 'borderTop / borderBottom',
  borderSub: '변별 테두리는 열린 패스로 그린다',
  rowTitle: 'Row justify × align · flex · reverse · wrap',
  alignStartStart: 'start / start',
  alignBetweenStretch: 'between / stretch',
  reverseLabel: 'reverse · flex 1:2',
  flex1: 'flex 1 (첫 자식, 오른쪽)',
  flex2: 'flex 2',
  wrapLabel: 'wrap · rowGap 6',
  chips: ['Layout', 'Grid', 'ZBox', 'Anchor', 'Gradient', 'Clip', 'Divider', 'Flex', 'Wrap', 'Reverse', 'Baseline', 'AcroForm', 'Flags', 'Diagnostics'],
  formTitle: 'AcroForm 입력 양식',
  formName: '이름',
  formNamePlaceholder: '성명을 입력하세요',
  formPlan: '요금제',
  planOptions: ['Basic', 'Pro', 'Enterprise'],
  planValue: 'Pro',
  formAgree: '동의',
  agreeText: '약관에 동의합니다',
  textTitle: 'Text align · valign · maxLines=2',
  leftTop: 'left · top',
  centerMiddle: 'center · middle',
  rightBottom: 'right · bottom',
  ellipsisPara:
    '이 문장은 가용 폭을 넘길 만큼 길게 이어집니다. 두 번째 줄 끝에서 fitTextWithEllipsis가 O(log N)으로 잘라 말줄임을 붙이고, 세 번째 줄 이후는 그려지지 않습니다. 한글은 Zero-Config 프리셋(Pretendard .woff → .ttf 복원)으로 자동 임베딩됩니다.',
  footer: '모든 수치는 Virtual px. 변환은 coords.tx 한 곳에서만 일어난다. flags 토글을 켜면 section/slot 와이어프레임이 덧그려진다.',
  version: 'behavon-jspdfex v0.1.0',
};

const EN: typeof KO = {
  title: '01 · Coordinates · Grid · ZBox',
  description: 'Multi-paper/unit scaling, Col/Row justify·align·baseline·flex·reverse·wrap·divider, Grid tracks + divider, ZBox/Anchor, radius array, gradient banner + circular clip, borderSides, AcroForm, flags wireframe',
  docTitle: 'behavon-jspdfex 01 — coords, grid & zbox',
  docAuthor: 'behavon-jspdfex playground',
  pageLabel: 'Page 1',
  heroTitle: '01 · Coordinates · Grid · ZBox',
  heroSub: ' — designWidth 1200 · vector gradient via ShadingPattern, circle clipped with overflow="hidden"',
  anchorTopRight: 'ANCHOR top-right',
  anchorBottomRight: 'Anchor bottom-right · offset(-16, -10)',
  gridTitle: 'Grid cols="repeat(7, 1fr)" + colDivider · rowDivider',
  gridBaseline: 'align="baseline": aligns the baselines of differently sized text',
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  trackLabel: '120 / 1fr / auto',
  autoWidth: 'auto width',
  paddingTitle: 'Padding shorthands · radius array',
  paddingSub: 'More specific values win: p / px / py / pt·pr·pb·pl',
  radiusDemo: 'radius=[16,0,16,0] ▸ [0,12,0,12]',
  colAlignTitle: 'Col align=center · divider',
  borderTitle: 'borderTop / borderBottom',
  borderSub: 'Per-side borders are drawn as open paths',
  rowTitle: 'Row justify × align · flex · reverse · wrap',
  alignStartStart: 'start / start',
  alignBetweenStretch: 'between / stretch',
  reverseLabel: 'reverse · flex 1:2',
  flex1: 'flex 1 (first child, right)',
  flex2: 'flex 2',
  wrapLabel: 'wrap · rowGap 6',
  chips: ['Layout', 'Grid', 'ZBox', 'Anchor', 'Gradient', 'Clip', 'Divider', 'Flex', 'Wrap', 'Reverse', 'Baseline', 'AcroForm', 'Flags', 'Diagnostics'],
  formTitle: 'AcroForm input fields',
  formName: 'Name',
  formNamePlaceholder: 'Enter your full name',
  formPlan: 'Plan',
  planOptions: ['Basic', 'Pro', 'Enterprise'],
  planValue: 'Pro',
  formAgree: 'Consent',
  agreeText: 'I agree to the terms',
  textTitle: 'Text align · valign · maxLines=2',
  leftTop: 'left · top',
  centerMiddle: 'center · middle',
  rightBottom: 'right · bottom',
  ellipsisPara:
    'This sentence runs long enough to exceed the available width. At the end of the second line fitTextWithEllipsis truncates it in O(log N) and appends an ellipsis; the third line onward is not drawn. Korean is embedded automatically by the Zero-Config preset (Pretendard .woff → .ttf restore).',
  footer: 'All numbers are virtual px; conversion happens only in coords.tx. Turn on the flags toggle to overlay section/slot wireframes.',
  version: 'behavon-jspdfex v0.1.0',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { bg: 'surface', radius: 8, border: '1 solid #2E5DCC/40', p: 16, flag: 'slot' } as const;

function Ruler({ w, h }: { w: number; h: number }) {
  return (
    <Custom
      w={w}
      h={h}
      paint={(doc, rect: Rect, ctx: PdfRenderContext) => {
        doc.setDrawColor('#999999');
        doc.setLineWidth(ctx.tx(0.5));
        doc.line(ctx.tx(rect.x), ctx.tx(rect.y + h / 2), ctx.tx(rect.x + rect.w), ctx.tx(rect.y + h / 2));
        doc.setFontSize(ctx.coords.fontPt(9));
        doc.setTextColor('#999999');
        for (let x = 0; x <= rect.w; x += 100) {
          const px = rect.x + x;
          doc.line(ctx.tx(px), ctx.tx(rect.y), ctx.tx(px), ctx.tx(rect.y + h));
          if (x < rect.w) doc.text(String(x), ctx.tx(px + 3), ctx.tx(rect.y + 2), { baseline: 'top' });
        }
      }}
    />
  );
}

/** 전용 OffscreenCanvas로 아바타 PNG를 만든다 (Node에서는 단색 Col로 대체) */
async function avatarPng(size: number): Promise<Uint8Array | null> {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext('2d');
  if (!g) return null;
  const grad = g.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#F59E0B');
  grad.addColorStop(1, '#DC2626');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#FFFFFF';
  g.font = `bold ${size * 0.45}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('JX', size / 2, size / 2 + size * 0.03);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  canvas.width = 0;
  canvas.height = 0;
  return new Uint8Array(await blob.arrayBuffer());
}

function AlignRow({ label, justify, align }: { label: string; justify: 'start' | 'center' | 'end' | 'between'; align: 'start' | 'center' | 'end' | 'stretch' | 'baseline' }) {
  return (
    <Row gap={12} align="center">
      <Text w={180} size={12} color="muted">{label}</Text>
      <Row h={56} gap={8} justify={justify} align={align} bg="#2E5DCC/8" radius={6} px={8} py={6} flex={1}>
        <Col w={90} h={20} bg="primary" radius={4} />
        <Col w={90} h={36} bg="good" radius={4} />
        <Col w={90} h={28} bg="caution" radius={4} />
      </Row>
    </Row>
  );
}

async function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const paperLabel = `${v.format.toUpperCase()} · ${v.unit} · ${v.orientation}`;
  const avatar = await avatarPng(160);
  return (
    <Document title={s.docTitle} author={s.docAuthor}>
      <Page p={40} gap={18} label={s.pageLabel}>
        {/* 그라디언트 배너 + ZBox/Anchor + 원형 클리핑 */}
        <ZBox h={120} radius={[24, 8, 24, 8]} overflow="hidden" bg="linear-gradient(135deg, #0F172A 0%, #1D4ED8 60%, #38BDF8 100%)" flag="section" label="Hero">
          <Row p={24} gap={20} align="center">
            <Col w={72} h={72} radius={36} overflow="hidden" bg="#F59E0B">
              {avatar ? <Image src={avatar} w={72} h={72} /> : <Col w={72} h={72} bg="#DC2626" />}
            </Col>
            <Col gap={4} flex={1}>
              <Text size={28} bold color="inverse">{s.heroTitle}</Text>
              <Text size={12} color="#BFDBFE">{paperLabel + s.heroSub}</Text>
            </Col>
          </Row>
          <Anchor align="top-right" offsetX={-16} offsetY={12}>
            <Row bg="#FFFFFF/20" radius={12} px={10} py={4}>
              <Text size={10} color="inverse" bold>{s.anchorTopRight}</Text>
            </Row>
          </Anchor>
          <Anchor align="bottom-right" offsetX={-16} offsetY={-10}>
            <Text size={10} color="#BFDBFE">{s.anchorBottomRight}</Text>
          </Anchor>
        </ZBox>
        <Ruler w={1120} h={18} />

        {/* Grid: 요일 헤더 + 트랙 혼합 */}
        <Col {...CARD} gap={10} label="Grid">
          <Row justify="between" align="baseline">
            <Text size={16} semibold>{s.gridTitle}</Text>
            <Text size={11} color="muted">{s.gridBaseline}</Text>
          </Row>
          <Grid cols="repeat(7, 1fr)" gap={0} colDivider="1 dashed #CBD5E1" rowDivider="1 solid #E2E8F0" border="1 solid #E2E8F0" radius={6}>
            {s.days.map((d, i) => (
              <Col py={6} bg={i >= 5 ? '#FEE2E2/60' : undefined}>
                <Text size={12} bold align="center" color={i === 6 ? 'danger' : i === 5 ? 'primary' : 'text'}>{d}</Text>
              </Col>
            ))}
            {Array.from({ length: 14 }, (_, i) => (
              <Col h={44} p={6}>
                <Text size={11} color="muted">{String(i + 1)}</Text>
              </Col>
            ))}
          </Grid>
          <Grid cols="120 1fr auto" gap={12} align="center">
            <Text size={11} color="muted">{s.trackLabel}</Text>
            <Col h={22} bg="#2E5DCC/20" radius={4} />
            <Row bg="good" radius={11} px={10} py={3}><Text size={10} color="inverse" bold>{s.autoWidth}</Text></Row>
          </Grid>
        </Col>

        <Row gap={16}>
          <Col {...CARD} flex={1} gap={6} label="Padding">
            <Text size={16} semibold>{s.paddingTitle}</Text>
            <Text size={12} color="muted">{s.paddingSub}</Text>
            <Col bg="#2E5DCC/12" p={20} pt={6} radius={[16, 0, 16, 0]}>
              <Col bg="#2E5DCC/25" py={8} px={16} radius={[0, 12, 0, 12]}>
                <Text size={12} align="center">{s.radiusDemo}</Text>
              </Col>
            </Col>
          </Col>
          <Col {...CARD} flex={1} gap={6} align="center" label="Col align">
            <Text size={16} semibold>{s.colAlignTitle}</Text>
            <Col gap={8} divider="1 dashed #94A3B8" align="center">
              <Col w={160} h={28} bg="good/70" radius={14} />
              <Col w={240} h={28} bg="good/40" radius={14} />
              <Col w={320} h={28} bg="good/20" radius={14} />
            </Col>
          </Col>
          <Col {...CARD} flex={1} gap={6} justify="end" h={176} label="borderSides">
            <Text size={16} semibold>{s.borderTitle}</Text>
            <Text size={12} color="muted">{s.borderSub}</Text>
            <Row gap={6} justify="end" borderTop="2 solid #DC2626" borderBottom="1 dashed #DC2626/60" py={6}>
              <Col w={40} h={24} bg="danger/80" radius={4} />
              <Col w={40} h={24} bg="danger/50" radius={4} />
              <Col w={40} h={24} bg="danger/25" radius={4} />
            </Row>
          </Col>
        </Row>

        <Col gap={8} label="Row align">
          <Text size={16} semibold>{s.rowTitle}</Text>
          <AlignRow label={s.alignStartStart} justify="start" align="start" />
          <AlignRow label={s.alignBetweenStretch} justify="between" align="stretch" />
          <Row gap={12} align="center">
            <Text w={180} size={12} color="muted">{s.reverseLabel}</Text>
            <Row h={40} gap={8} reverse bg="#2E5DCC/8" radius={6} px={8} py={6} flex={1}>
              <Col flex={1} bg="primary" radius={4}><Text size={10} color="inverse" align="center" valign="middle">{s.flex1}</Text></Col>
              <Col flex={2} bg="good" radius={4}><Text size={10} color="inverse" align="center" valign="middle">{s.flex2}</Text></Col>
            </Row>
          </Row>
          <Row gap={12} align="start">
            <Text w={180} size={12} color="muted">{s.wrapLabel}</Text>
            <Row wrap gap={8} rowGap={6} bg="#2E5DCC/8" radius={6} p={8} flex={1}>
              {s.chips.map((t) => (
                <Row bg="#FFFFFF" border="1 solid #CBD5E1" radius={12} px={10} py={4}><Text size={11}>{t}</Text></Row>
              ))}
            </Row>
          </Row>
        </Col>

        <Row gap={16}>
          <Col {...CARD} flex={1} gap={8} label="AcroForm">
            <Text size={16} semibold>{s.formTitle}</Text>
            <Grid cols="100 1fr" gap={8} align="center">
              <Text size={12} color="muted">{s.formName}</Text>
              <TextField name="fullName" h={32} placeholder={s.formNamePlaceholder} />
              <Text size={12} color="muted">{s.formPlan}</Text>
              <SelectField name="plan" h={32} options={s.planOptions} value={s.planValue} />
              <Text size={12} color="muted">{s.formAgree}</Text>
              <Row gap={8} align="center"><CheckBox name="agree" checked /><Text size={12}>{s.agreeText}</Text></Row>
            </Grid>
          </Col>
          <Col {...CARD} flex={1} gap={8} label="Text">
            <Text size={16} semibold>{s.textTitle}</Text>
            <Row gap={8}>
              <Col flex={1} h={48} bg="#FFFFFF" border="1 dashed #D8D8D8" radius={4}><Text size={11} align="left" valign="top">{s.leftTop}</Text></Col>
              <Col flex={1} h={48} bg="#FFFFFF" border="1 dashed #D8D8D8" radius={4}><Text size={11} align="center" valign="middle">{s.centerMiddle}</Text></Col>
              <Col flex={1} h={48} bg="#FFFFFF" border="1 dashed #D8D8D8" radius={4}><Text size={11} align="right" valign="bottom">{s.rightBottom}</Text></Col>
            </Row>
            <Text size={11} color="text" maxLines={2} lineHeight={1.5}>{s.ellipsisPara}</Text>
          </Col>
        </Row>

        <Row justify="between" align="center" border="1 solid #D8D8D8" radius={6} px={16} py={10}>
          <Text size={11} color="muted">{s.footer}</Text>
          <Text size={11} color="primary" bold>{s.version}</Text>
        </Row>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: '01-coords-grid-and-zbox',
  title: { en: EN.title, ko: KO.title },
  description: { en: EN.description, ko: KO.description },
  build,
};

export default example;
