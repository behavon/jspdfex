/**
 * Sample 01 — 상표 사용 지침 (1페이지 안내문)
 *
 * 재현한 양식: 상단 조직명 + 가는 괘선, 우상단 로고, 번호 매긴 지침(하위 a/b/c), 하단 괘선 + 로고 + URL 푸터.
 * 본문·로고는 모두 가상의 "한울 오픈데이터 컨소시엄"으로 새로 썼다.
 *  - 고정 <Page> 안에서 푸터를 바닥에 붙이기 위해 designHeight(variant)로 본문 높이를 계산한다
 *  - 하위 항목은 Numbered 안에 Col 중첩, 등록 상표 기호는 Pretendard의 '®' 글리프
 */
import { Col, Row, Text, Svg, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from '../features/types';
import { Numbered, logoSvg, designHeight, CSS_PX } from './shared';

const KO = {
  docTitle: 'HODC 상표 사용 지침',
  org: '한울 오픈데이터 컨소시엄',
  orgHeader: 'The Hanul Open Data Consortium',
  heading: '한울 오픈데이터 컨소시엄의 이름과 로고를 표기하는 방법',
  intro:
    '한울 오픈데이터 컨소시엄 회원은 컨소시엄 검토를 통과한 데이터셋과 서비스에 HODC®, HANUL.DATA®, HANUL.DATA 로고, "HODC 데이터 식별자" 네 가지 상표를 표시할 수 있습니다. 독자는 이 상표를 검토를 거쳤다는 표시로 믿으므로, 아래 규칙은 상표가 늘 같은 모양으로 쓰이고 잘못 읽히지 않게 하려는 것입니다.',
  inText: {
    label: '문장 안에서:',
    items: [
      '상표는 등록된 철자 그대로 적고 띄어쓰기·마침표·하이픈을 넣지 않습니다. (예: "HODC"는 맞고 "H.O.D.C."는 틀림)',
      '문장 속 상표는 주변 글자와 같은 서체로 적고, 굵게·색으로·로고처럼 꾸미지 않습니다. (예: 본문과 같은 서체의 "HODC")',
      '상표를 자기 제품명에 붙이거나 상표와 닮은 이름을 새로 만들지 않습니다. (예: "HODC-Plus", "HanulDat")',
    ],
  },
  logo: '로고 파일은 컨소시엄 웹 사이트의 회원 공간에서만 내려받습니다. 로고를 기울이거나 색·비율을 바꾸지 말고, 주위에 글자 "H"의 높이 이상의 여백을 둡니다.',
  symbol: '® 기호는 HODC와 HANUL.DATA에만 붙입니다. 로고와 "HODC 데이터 식별자"라는 문구는 등록되지 않았으므로 ® 기호를 붙이지 않습니다.',
  noticePlacement: '아래 소유 표시문은 문서의 언어로 옮겨 적되, 상표 자체는 번역하지 않고 등록된 철자 그대로 둡니다. 표시문 앞뒤에 다른 회사의 상표를 나란히 적지 않습니다.',
  noticeText: '소유 표시문: "HODC, HANUL.DATA 및 HANUL.DATA 로고는 한울 오픈데이터 컨소시엄의 것이며, 허락을 받아 사용합니다."',
  licence: '컨소시엄이 검토하지 않은 데이터셋을 검토한 것처럼 보이게 상표를 쓰지 않습니다. 아직 검토 중인 데이터셋에는 상표 대신 "HODC 검토 신청 중"이라고 적을 수 있습니다.',
  domain: {
    label: '"hodc"가 들어간 웹 주소에 관하여:',
    items: [
      '그런 주소를 등록하기 전에 컨소시엄에 서면으로 문의합니다. 결정은 보통 영업일 기준 10일 안에 나옵니다.',
      '주소는 직원 개인이 아니라 회원 기관 명의로 등록합니다.',
      '주소로 처음 열리는 화면에 회원 기관의 이름이 보이게 둡니다.',
      '그런 주소는 모두 연례 회원 보고서에 만료일, 관리 담당자와 함께 적어 냅니다.',
    ],
  },
  revised: '제3.1판 · HODC 이사회 승인, 2026년 11월',
  footerLeft: 'HODC 식별 체계',
  footerUrl: 'https://www.hodc.example',
};

const EN: typeof KO = {
  docTitle: 'HODC Trademark Usage Guidelines',
  org: 'Hanul Open Data Consortium',
  orgHeader: 'The Hanul Open Data Consortium',
  heading: 'How to present the names and logo of the Hanul Open Data Consortium',
  intro:
    'Members of the Hanul Open Data Consortium may show four marks on datasets and services that have passed Consortium review: HODC®, HANUL.DATA®, the HANUL.DATA logo and the phrase "HODC Data Identifier". Readers take them as a sign of that review, so the rules below keep the marks consistent and hard to misread.',
  inText: {
    label: 'Within sentences:',
    items: [
      'Spell each mark exactly as registered, with no extra spaces, dots or hyphens. (e.g. "HODC" is right, "H.O.D.C." is wrong)',
      'Set a mark in the same type as the sentence around it, never in bold, in colour or in a logo-like style. (e.g. "HODC" in plain body text)',
      'Do not attach a mark to your own product name or coin names that resemble it. (e.g. "HODC-Plus", "HanulDat")',
    ],
  },
  logo: 'Take logo artwork only from the members\' area of the Consortium website. Keep it upright and in its original colours and proportions, with clear space around it at least as wide as the letter "H" is tall.',
  symbol: 'Use the ® symbol only with HODC and HANUL.DATA. The logo and the phrase "HODC Data Identifier" are not registered, so they never carry it.',
  noticePlacement: "Translate the ownership statement below into the language of your document, but leave the marks themselves untranslated and in their registered spelling. Do not place another company's marks beside the statement.",
  noticeText: 'Ownership statement: "HODC, HANUL.DATA and the HANUL.DATA logo belong to the Hanul Open Data Consortium and are used with its permission."',
  licence: 'Never use a mark in a way that suggests the Consortium has reviewed a dataset it has not seen. A dataset still under review may say "submitted for HODC review" instead.',
  domain: {
    label: 'For web addresses that contain "hodc":',
    items: [
      'Ask the Consortium in writing before registering such an address; a decision normally follows within ten working days.',
      'Register it in the member\'s name, not in a staff member\'s.',
      "Show the member's own name on the first screen the address opens.",
      'List every such address in the annual member report, with its expiry date and the person who manages it.',
    ],
  },
  revised: 'Version 3.1 · approved by the HODC board, November 2026',
  footerLeft: 'HODC Identifier System',
  footerUrl: 'https://www.hodc.example',
};

const STR: Record<Lang, typeof KO> = { en: EN, ko: KO };

const LOGO = logoSvg('hd', '#0E7490');

function Sub({ items }: { items: readonly string[] }) {
  return (
    <Col gap={3} pt={3}>
      {items.map((s, i) => (
        <Row gap={6} align="start">
          <Text w={22} size={13}>{`${String.fromCharCode(97 + i)}.`}</Text>
          <Text flex={1} size={13}>{s}</Text>
        </Row>
      ))}
    </Col>
  );
}

function build(v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const PAD = 56;
  const headerH = 100;
  const footerH = 64;
  const bodyH = designHeight(v, CSS_PX.a4) - PAD * 2 - headerH - footerH;

  return (
    <Document title={s.docTitle} author={s.org}>
      <Page p={PAD} gap={0}>
        {/* 헤더: 조직명 + 괘선, 우상단 로고 */}
        <Row h={headerH} align="end" justify="between">
          <Col flex={1} gap={6}>
            <Text size={13} color="#334155">{s.orgHeader}</Text>
            <Col h={1} bg="#94A3B8" />
          </Col>
          <Col pl={24} pb={8}>
            <Svg src={LOGO} w={76} h={76} mode="vector" />
          </Col>
        </Row>

        {/* 본문 */}
        <Col h={bodyH} pt={28} gap={16}>
          <Text size={14} bold>{s.heading}</Text>
          <Text size={13} align="justify">{s.intro}</Text>

          <Numbered
            size={13}
            gap={14}
            items={[
              <Col gap={2}>
                <Text size={13}>{s.inText.label}</Text>
                <Sub items={s.inText.items} />
              </Col>,
              <Text size={13}>{s.logo}</Text>,
              <Text size={13}>{s.symbol}</Text>,
              <Text size={13}>{s.noticePlacement}</Text>,
              <Text size={13}>{s.noticeText}</Text>,
              <Text size={13}>{s.licence}</Text>,
              <Col gap={2}>
                <Text size={13}>{s.domain.label}</Text>
                <Sub items={s.domain.items} />
              </Col>,
            ]}
          />

          <Col pt={10}><Text size={11} color="muted">{s.revised}</Text></Col>
        </Col>

        {/* 푸터 */}
        <Col h={footerH} justify="end" gap={10}>
          <Col h={1} bg="#94A3B8" />
          <Row align="center" justify="between">
            <Text size={13} color="#334155">{s.footerLeft}</Text>
            <Svg src={LOGO} w={44} h={44} mode="vector" />
            <Text size={13} color="#334155">{s.footerUrl}</Text>
          </Row>
        </Col>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-01-trademark-guidelines',
  title: { en: 'Sample 01 · Trademark Usage Guidelines', ko: 'Sample 01 · 상표 사용 지침' },
  description: {
    en: 'One-page notice: ruled header, top-right logo, numbered guidelines with sub-items, footer pinned to the bottom. The logo is vector SVG.',
    ko: '1페이지 안내문: 괘선 헤더·우상단 로고·번호 지침(하위 항목)·바닥 고정 푸터. 로고는 벡터 SVG.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
