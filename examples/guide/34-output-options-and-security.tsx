/**
 * Guide example 34 — Output options and security
 *
 * One page that lists the output options this very PDF was rendered with, in the same order as
 * docs/en/34-output-options-and-security.md:
 *  1. Document metadata (title, author, subject, keywords, creator)
 *  2. the file name passed to downloadPdf
 *  3. security: owner password and viewer permissions
 *  4. imageCompression
 * The metadata is set on <Document>; security and imageCompression come from `config` below, so the rendered
 * file really is encrypted (it opens without a password; the owner password is "guide-34") and print-only.
 * All strings come from the KO/EN tables below; layout and sizes are shared by both languages.
 */
import { Col, Row, Text, Document, Page, type PdfChild } from 'behavon-jspdfex';
import type { FeatureExample, Lang } from '../features/types';

const META = {
  title: 'behavon-jspdfex guide 34 — Output options and security',
  author: 'behavon-jspdfex guide',
  subject: 'Output options and security',
  keywords: 'behavon-jspdfex, metadata, security, compression',
  creator: 'behavon-jspdfex examples',
} as const;

const KO = {
  docTitle: META.title,
  heading: '34 · Output options and security',
  intro: '이 페이지에 적힌 값은 이 PDF를 만들 때 실제로 쓴 설정입니다. 뷰어의 "문서 속성"을 열어 비교해 보세요.',
  cap1: '1. <Document title author subject keywords creator> — 뷰어의 문서 속성에 들어가는 메타데이터',
  cap2: '2. downloadPdf(tree, "guide-34.pdf") — 두 번째 인자가 저장될 파일 이름',
  cap3: '3. security: { ownerPassword, permissions: ["print"] } — 열 때 비밀번호는 없지만 인쇄만 허용',
  cap4: '4. imageCompression: "MEDIUM" — Image와 래스터 Svg에 적용되는 압축 수준',
  metaKeys: { title: 'title', author: 'author', subject: 'subject', keywords: 'keywords', creator: 'creator' },
  fileName: 'guide-34.pdf',
  fileNote: 'renderPdfToBytes·renderPdfToBlob은 파일 이름을 받지 않습니다. 저장할 때 직접 정합니다.',
  secRows: [
    ['userPassword', '(없음) — 누구나 열 수 있다'],
    ['ownerPassword', '"guide-34" — 권한을 바꾸려면 필요'],
    ['permissions', '["print"] — 인쇄만 허용, 복사·수정은 뷰어가 막음'],
  ],
  secNote: '내장 암호화는 RC4 40비트이고 permissions는 뷰어에 전달하는 권한 플래그입니다. 강한 보호가 필요하면 다른 도구로 다시 암호화하세요.',
  compRows: [
    ['NONE', '압축 없음, 가장 큰 파일'],
    ['FAST', '기본값. 빠르고 품질 손실 없음'],
    ['MEDIUM', '이 PDF가 쓴 값. 더 작은 파일'],
    ['SLOW', '가장 작은 파일, 가장 느림'],
  ],
  exampleTitle: '34 · Output options and security',
  exampleDescription: 'Document 메타데이터, 파일 이름, security(소유자 비밀번호·권한), imageCompression',
};

const EN: typeof KO = {
  docTitle: META.title,
  heading: '34 · Output options and security',
  intro: 'The values on this page are the settings this PDF was really rendered with. Open "Document properties" in your viewer to compare.',
  cap1: '1. <Document title author subject keywords creator> — metadata shown in the viewer\'s document properties',
  cap2: '2. downloadPdf(tree, "guide-34.pdf") — the second argument is the file name of the download',
  cap3: '3. security: { ownerPassword, permissions: ["print"] } — opens without a password, but only printing is allowed',
  cap4: '4. imageCompression: "MEDIUM" — compression level for Image and rasterized Svg',
  metaKeys: { title: 'title', author: 'author', subject: 'subject', keywords: 'keywords', creator: 'creator' },
  fileName: 'guide-34.pdf',
  fileNote: 'renderPdfToBytes and renderPdfToBlob take no file name. You choose it when you save.',
  secRows: [
    ['userPassword', '(none) — anyone can open the file'],
    ['ownerPassword', '"guide-34" — needed to change the permissions'],
    ['permissions', '["print"] — printing allowed; copying and editing blocked by the viewer'],
  ],
  secNote: 'The built-in encryption is RC4 40-bit and permissions are flags handed to the viewer. For strong protection, re-encrypt the bytes with another tool.',
  compRows: [
    ['NONE', 'No compression, largest file'],
    ['FAST', 'Default. Fast, no quality loss'],
    ['MEDIUM', 'What this PDF uses. Smaller file'],
    ['SLOW', 'Smallest file, slowest'],
  ],
  exampleTitle: '34 · Output options and security',
  exampleDescription: 'Document metadata, the file name, security (owner password and permissions), and imageCompression',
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

function KV({ k, v, mark }: { k: string; v: string; mark?: boolean }) {
  return (
    <Row gap={10} align="start">
      <Text size={10} color="muted" w={120}>{k}</Text>
      <Text size={10} bold={mark} flex={1}>{v}</Text>
    </Row>
  );
}

function buildOutputGuide(lang: Lang) {
  const s = STR[lang];
  return (
    <Document title={META.title} author={META.author} subject={META.subject} keywords={META.keywords} creator={META.creator}>
      <Page p={48} gap={14} bg="#F8FAFC">
        <Text size={24} bold>{s.heading}</Text>
        <Text size={12} color="muted">{s.intro}</Text>

        <Card caption={s.cap1}>
          <Col gap={4}>
            <KV k={s.metaKeys.title} v={META.title} />
            <KV k={s.metaKeys.author} v={META.author} />
            <KV k={s.metaKeys.subject} v={META.subject} />
            <KV k={s.metaKeys.keywords} v={META.keywords} />
            <KV k={s.metaKeys.creator} v={META.creator} />
          </Col>
        </Card>

        <Card caption={s.cap2}>
          <Col gap={6} p={10} bg="#0F172A" radius={6}>
            <Text size={10} color="#E2E8F0">{`await downloadPdf(<Report />, '${s.fileName}');`}</Text>
          </Col>
          <Text size={9} color="muted">{s.fileNote}</Text>
        </Card>

        <Card caption={s.cap3}>
          <Col gap={4}>
            {s.secRows.map(([k, v]) => <KV k={k!} v={v!} />)}
          </Col>
          <Text size={9} color="danger">{s.secNote}</Text>
        </Card>

        <Card caption={s.cap4}>
          <Col gap={4}>
            {s.compRows.map(([k, v]) => <KV k={k!} v={v!} mark={k === 'MEDIUM'} />)}
          </Col>
        </Card>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'guide-34-output-options-and-security',
  title: { en: EN.exampleTitle, ko: KO.exampleTitle },
  description: { en: EN.exampleDescription, ko: KO.exampleDescription },
  build: (_variant, lang) => buildOutputGuide(lang),
  // The rendered PDF opens without a password; "guide-34" is the owner password and printing is the only permission.
  config: {
    imageCompression: 'MEDIUM',
    security: { ownerPassword: 'guide-34', permissions: ['print'] },
  },
};

export default example;
