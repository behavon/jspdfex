/**
 * 기능 예제 02 — 타이포그래피 · 웹 폰트 (Phase 2 범위)
 *
 * 검증 항목
 *  - Zero-Config 한글 프리셋: webFonts 생략 + 한글 포함 → Pretendard .woff(jsDelivr) 자동 다운로드 → .ttf 복원 → Raw Binary VFS 직주입
 *  - 생존 노드 폰트 스캔: 실제로 쓰인 웨이트(normal/medium/semibold/bold)만 로드. 두 번째 렌더부터 CacheStorage 히트
 *  - 멀티라인 자동 줄바꿈 · lineHeight · maxLines 말줄임 · align/valign · 한·영 혼용 폭 측정
 *  - 테마 전환: size를 생략한 Text는 theme.font.body·lineHeight·colors.text를 따른다 (플레이그라운드 테마 선택)
 *  - 오버플로우 진단: 마지막 카드는 h를 의도적으로 작게 잡아 BOX_VERTICAL_OVERFLOW를 낸다 (flags=overflow로 표시)
 *
 * 중첩 <Text> 리치 텍스트·justify·Footnote·.woff2·가변 폰트는 Phase 3~4.
 */
import { Col, Row, Grid, Text, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, PaperVariant, Lang } from './types';

/** 사용자에게 보이는 문자열. ko가 원문, en은 같은 뜻·비슷한 길이로 맞춘다.
 *  en의 웨이트 샘플에도 한글 팬그램을 남겨 한글 감지 → Pretendard 프리셋 경로가 유지되게 한다 */
const KO = {
  title: '02 · 타이포그래피 · 웹 폰트',
  description: 'Zero-Config 한글 프리셋(Pretendard .woff→.ttf), 웨이트별 로드, 멀티라인·lineHeight·maxLines·valign, 테마 기본값, 의도적 오버플로우 진단',
  docTitle: 'behavon-jspdfex 02 — typography & web fonts',
  docAuthor: 'behavon-jspdfex playground',
  lorem:
    '선언형 레이아웃 엔진은 측정(Measure)과 작도(Paint)를 분리합니다. 측정 패스에서 각 노드의 크기를 확정하고, 작도 패스에서는 이미 알고 있는 사각형 안에만 그립니다. ' +
    '덕분에 텍스트 줄바꿈과 말줄임이 결정적이고, 같은 트리를 다른 용지·단위로 렌더해도 비율이 보존됩니다. ' +
    '오른쪽 카드는 높이를 120px로 고정했으므로 이 문단이 카드보다 길어지면 진단 패널에 경로와 초과 px가 보고됩니다.',
  loremEn:
    'Pretendard is loaded on demand: only the weights that survive filtering are fetched, the .woff container is unpacked to TrueType without any dependency, and the raw binary is injected straight into the jsPDF VFS.',
  weightSample: '다람쥐 헌 쳇바퀴에 타고파 — The quick brown fox',
  headerTitle: '02 · 타이포그래피 · 웹 폰트',
  headerSub: ' · webFonts 생략 → 한글 감지 → Pretendard 프리셋',
  weightsTitle: '웨이트 스캔 · 로드 (normal / medium / semibold / bold)',
  weightNormal: 'normal',
  weightMedium: 'weight=medium',
  weightSemibold: 'semibold',
  weightBold: 'bold',
  weightsNote: '위 네 줄이 각각 다른 .woff 파일에서 왔다. 쓰지 않은 Light/ExtraBold는 내려받지 않는다.',
  multilineTitle: '멀티라인 · lineHeight 1.8',
  themeTitle: '테마 기본값 (size 생략)',
  themePara: '이 문단은 size·lineHeight·color를 모두 생략했다. 플레이그라운드에서 clean / report / compact 테마를 바꾸면 본문 크기·행간·글자색이 함께 바뀐다.',
  tokens: ['primary', 'good', 'caution', 'danger', 'muted'],
  valignLabel: 'valign=middle · align=center',
  centered: '가운데 정렬',
  maxLinesLabel: 'maxLines=2 말줄임',
  overflowLabel: 'h=120 고정 + 긴 본문 → BOX_VERTICAL_OVERFLOW',
  footer: '진단 패널에 Overflow 카드의 경로·초과 px·소스 위치(jsx-dev-runtime)가 보여야 한다. "측정만" 버튼은 Paint 없이 같은 진단을 낸다.',
  version: 'behavon-jspdfex v0.1.1',
};

const EN: typeof KO = {
  title: '02 · Typography · Web fonts',
  description: 'Zero-Config Korean preset (Pretendard .woff→.ttf), per-weight loading, multiline·lineHeight·maxLines·valign, theme defaults, intentional overflow diagnostics',
  docTitle: 'behavon-jspdfex 02 — typography & web fonts',
  docAuthor: 'behavon-jspdfex playground',
  lorem:
    'A declarative layout engine separates measuring from painting: the measure pass fixes every node size, and paint draws only inside known rectangles. ' +
    'Line breaks and ellipsis are deterministic, and proportions survive any paper size or unit.',
  loremEn:
    'Pretendard is loaded on demand: only the weights that survive filtering are fetched, the .woff container is unpacked to TrueType without any dependency, and the raw binary is injected straight into the jsPDF VFS.',
  weightSample: 'The quick brown fox — 다람쥐 헌 쳇바퀴에 타고파',
  headerTitle: '02 · Typography · Web fonts',
  headerSub: ' · webFonts omitted → Korean detected → Pretendard preset',
  weightsTitle: 'Weight scan · load (normal / medium / semibold / bold)',
  weightNormal: 'normal',
  weightMedium: 'weight=medium',
  weightSemibold: 'semibold',
  weightBold: 'bold',
  weightsNote: 'Each of the four lines above came from a different .woff file. Unused Light/ExtraBold are not downloaded.',
  multilineTitle: 'Multiline · lineHeight 1.8',
  themeTitle: 'Theme defaults (size omitted)',
  themePara: 'This paragraph omits size, lineHeight and color. Switching the clean / report / compact theme in the playground changes body size, line spacing and text color together.',
  tokens: ['primary', 'good', 'caution', 'danger', 'muted'],
  valignLabel: 'valign=middle · align=center',
  centered: 'Centered',
  maxLinesLabel: 'maxLines=2 ellipsis',
  overflowLabel: 'Fixed h=120 + long body → BOX_VERTICAL_OVERFLOW',
  footer: 'The diagnostics panel should show the Overflow card path, overflow px and source location (jsx-dev-runtime). The "Measure only" button yields the same diagnostics without Paint.',
  version: 'behavon-jspdfex v0.1.1',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const CARD = { bg: 'surface', radius: 8, border: '1 solid border', p: 16, flag: 'slot' } as const;

function Weight({ label, sample, ...props }: { label: string; sample: string; weight?: 'medium' | 'semibold' | 'bold'; bold?: boolean; semibold?: boolean }) {
  return (
    <Row gap={12} align="baseline">
      <Text w={120} size={11} color="muted">{label}</Text>
      <Text size={18} {...props}>{sample}</Text>
    </Row>
  );
}

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const paperLabel = `${v.format.toUpperCase()} · ${v.unit} · ${v.orientation}`;
  return (
    <Document title={s.docTitle} author={s.docAuthor}>
      <Page p={40} gap={18}>
        <Row justify="between" align="baseline" borderBottom="2 solid primary" pb={10} flag="section" label="Header">
          <Text size={28} bold>{s.headerTitle}</Text>
          <Text size={12} color="muted">{paperLabel + s.headerSub}</Text>
        </Row>

        <Col {...CARD} gap={8} label="Weights">
          <Text size={16} semibold>{s.weightsTitle}</Text>
          <Weight label={s.weightNormal} sample={s.weightSample} />
          <Weight label={s.weightMedium} sample={s.weightSample} weight="medium" />
          <Weight label={s.weightSemibold} sample={s.weightSample} semibold />
          <Weight label={s.weightBold} sample={s.weightSample} bold />
          <Text size={11} color="muted">{s.weightsNote}</Text>
        </Col>

        <Grid cols="1fr 1fr" gap={16}>
          <Col {...CARD} gap={8} label="Multiline">
            <Text size={16} semibold>{s.multilineTitle}</Text>
            <Text lineHeight={1.8}>{s.lorem}</Text>
            <Text size={12} color="muted" lineHeight={1.6}>{s.loremEn}</Text>
          </Col>
          <Col {...CARD} gap={8} label="Theme">
            <Text size={16} semibold>{s.themeTitle}</Text>
            <Text>{s.themePara}</Text>
            <Row gap={8} wrap>
              {s.tokens.map((tok) => (
                <Row bg={`${tok}/15`} border={`1 solid ${tok}`} radius={12} px={10} py={3}><Text size={11} color={tok} bold>{tok}</Text></Row>
              ))}
            </Row>
          </Col>
        </Grid>

        <Grid cols="repeat(3, 1fr)" gap={16}>
          <Col {...CARD} h={120} gap={4} label="valign">
            <Text size={11} color="muted">{s.valignLabel}</Text>
            <Col flex={1} bg="#FFFFFF" border="1 dashed border" radius={4}>
              <Text align="center" valign="middle">{s.centered}</Text>
            </Col>
          </Col>
          <Col {...CARD} h={120} gap={4} label="maxLines">
            <Text size={11} color="muted">{s.maxLinesLabel}</Text>
            <Text size={12} maxLines={2}>{s.lorem}</Text>
          </Col>
          <Col {...CARD} h={120} gap={4} label="Overflow" flag="section">
            <Text size={11} color="danger">{s.overflowLabel}</Text>
            <Text size={12}>{s.lorem}</Text>
          </Col>
        </Grid>

        <Row justify="between" align="center" border="1 solid border" radius={6} px={16} py={10}>
          <Text size={11} color="muted">{s.footer}</Text>
          <Text size={11} color="primary" bold>{s.version}</Text>
        </Row>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: '02-typography-richtext-webfonts',
  title: { en: EN.title, ko: KO.title },
  description: { en: EN.description, ko: KO.description },
  build,
  config: { onOverflow: () => {} },
};

export default example;
