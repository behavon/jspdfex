/**
 * Guide example 19 — Image
 *
 * One page that walks through every prop of <Image>, in the same order as docs/en/19-image.md:
 *  1. src bytes + w only (h from the aspect ratio)   2. w and h together (stretched) and cropping with overflow="hidden"
 *  3. no w/h — fills the parent width               4. src as a data URL string
 *  5. alias — the same picture stored once          (imageCompression is set in `config` below)
 * The pictures are small PNGs generated in code with makePng() from examples/samples/shared.tsx, so the example
 * needs no files and renders the same in the browser, in a Worker and in Node.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Grid, Text, Image, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';
import { makePng, mix, type Rgb } from '../samples/shared';

const KO = {
  docTitle: 'behavon-jspdfex guide 19 — Image',
  heading: '19 · Image',
  intro: 'PNG·JPEG 바이트를 페이지에 놓는 노드입니다. 아래 카드는 매뉴얼의 "하나씩 살펴보기" 순서와 같습니다.',
  cap1: '1. src + w={160} — 높이는 원본 비율(80×50)로 계산된다',
  cap2: '2. w={160} h={60} — 비율이 깨진다 · 오른쪽: Col overflow="hidden"으로 잘라내기',
  cap3: '3. w·h 없음 — 부모(카드) 너비를 꽉 채운다',
  cap4: '4. src가 data URL 문자열 — 바이트 대신 "data:image/png;base64,…"',
  cap5: '5. alias="logo" — 같은 그림 세 번, PDF 안에는 한 번만 저장',
  exampleTitle: '19 · Image',
  exampleDescription: 'src 바이트·data URL, w/h와 비율, 잘라내기, alias, imageCompression',
};

const EN: typeof KO = {
  docTitle: 'behavon-jspdfex guide 19 — Image',
  heading: '19 · Image',
  intro: 'A node that places PNG or JPEG bytes on the page. The cards below follow the "Step by step" order of the manual page.',
  cap1: '1. src + w={160} — the height follows the source ratio (80×50)',
  cap2: '2. w={160} h={60} — the picture is stretched · right: cropping with Col overflow="hidden"',
  cap3: '3. no w or h — fills the width of the parent (the card)',
  cap4: '4. src as a data URL string — "data:image/png;base64,…" instead of bytes',
  cap5: '5. alias="logo" — the same picture three times, stored once in the PDF',
  exampleTitle: '19 · Image',
  exampleDescription: 'src bytes and data URL, w/h and aspect ratio, cropping, alias, imageCompression',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

// Pictures are built from pixel functions, so every render produces the same bytes.
const BLUE: Rgb = [46, 93, 204];
const SKY: Rgb = [186, 214, 255];
const AMBER: Rgb = [245, 158, 11];
const RED: Rgb = [220, 38, 38];

/** 80×50 horizontal gradient with a white diagonal stripe */
function landscapePng(): Promise<Uint8Array> {
  return makePng(80, 50, (x, y) => {
    const onStripe = Math.abs(x - y * 1.6 - 20) < 3;
    return onStripe ? [255, 255, 255] : mix(SKY, BLUE, x / 80);
  });
}

/** 64×64 warm gradient with a dark circle in the middle */
function logoPng(): Promise<Uint8Array> {
  return makePng(64, 64, (x, y) => {
    const dx = x - 32;
    const dy = y - 32;
    const inside = dx * dx + dy * dy < 18 * 18;
    return inside ? [30, 41, 59] : mix(AMBER, RED, (x + y) / 128);
  });
}

function toDataUrl(png: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < png.length; i += 8192) bin += String.fromCharCode(...png.subarray(i, i + 8192));
  return `data:image/png;base64,${btoa(bin)}`;
}

const CARD = { p: 14, gap: 8, border: '1 solid border', radius: 8, bg: '#FFFFFF' } as const;

function Card({ caption, children }: { caption: string; children?: PdfChild }) {
  return (
    <Col {...CARD}>
      <Text size={10} color="muted">{caption}</Text>
      {children}
    </Col>
  );
}

async function buildImageGuide(lang: Lang) {
  const s = STR[lang];
  const [landscape, logo] = await Promise.all([landscapePng(), logoPng()]);
  const logoUrl = toDataUrl(logo);
  return (
    <Document title={s.docTitle}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Grid cols="repeat(2, 1fr)" gap={14}>
          <Card caption={s.cap1}>
            <Image src={landscape} w={160} />
          </Card>
          <Card caption={s.cap2}>
            <Row gap={16} align="center">
              <Image src={landscape} w={160} h={60} />
              <Col w={60} h={60} radius={30} overflow="hidden">
                <Image src={logo} w={60} h={60} />
              </Col>
            </Row>
          </Card>
          <Card caption={s.cap3}>
            <Image src={landscape} />
          </Card>
          <Card caption={s.cap4}>
            <Image src={logoUrl} w={64} />
          </Card>
        </Grid>

        <Card caption={s.cap5}>
          <Row gap={12} align="center">
            <Image src={logo} w={64} alias="logo" />
            <Image src={logo} w={48} alias="logo" />
            <Image src={logo} w={32} alias="logo" />
          </Row>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-19-image',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildImageGuide(lang),
  config: { imageCompression: 'MEDIUM' },
};

export default example;
