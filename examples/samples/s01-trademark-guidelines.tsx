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
  heading: '한울 오픈데이터 컨소시엄이 보유한 상표의 사용에 관하여',
  intro:
    '한울 오픈데이터 컨소시엄("컨소시엄")은 HODC®, HANUL.DATA®, HANUL.DATA 로고 및 "HODC 데이터 식별자"(이하 "HODC 상표")의 상표권을 보유합니다. 인쇄물, 온라인 매체, 소프트웨어 화면 등 어떤 형태로든 위 상표를 사용할 때에는 아래 지침을 따라야 합니다.',
  inText: {
    label: '본문 안에서:',
    items: [
      '상표는 항상 형용사로 쓰고 뒤에 제품·서비스를 가리키는 명사를 붙입니다. (예: "HODC® 식별 체계")',
      '상표를 명사나 동사로 쓰지 않습니다. (예: "HODC를 발급한다", "식별자를 HODC한다"는 잘못된 표현)',
      '본문에서 HODC, HANUL.DATA, HODC 식별자는 모두 대문자로 적어 주변 글자와 구별되게 합니다.',
    ],
  },
  logo: '로고는 컨소시엄이 배포하는 "HANUL.DATA 아이덴티티 안내서"의 규격(여백·최소 크기·색상)을 지켜 사용하며, 보조 자료에서도 변형하지 않습니다.',
  symbol: '인쇄물에서는 상표가 처음 나오는 자리에, 웹 페이지에서는 각 페이지에서 처음 나오는 자리에 등록 상표 기호(®)를 위 첨자로 붙입니다. (예: HODC®, HANUL.DATA®)',
  noticePlacement: '위 기호와 별도로, 인쇄물 끝이나 웹 사이트의 "상표 고지" 페이지에 아래 상표 고지문을 그대로 적습니다. 웹 사이트는 각 페이지 하단에서 그 고지로 이동할 수 있어야 합니다.',
  noticeText: '상표 고지문: "HODC®, HANUL.DATA® 및 HANUL.DATA 로고는 한울 오픈데이터 컨소시엄의 등록 상표입니다."',
  licence: '컨소시엄과 서면으로 사용을 허락받은 회원 기관만 HODC 상표를 사용할 수 있으며, 허락받은 기관도 제3자에게 사용을 재허락할 수 없습니다.',
  domain: {
    label: '도메인 이름("HODC 도메인")에 관하여:',
    items: [
      '허락받은 회원 기관만 HODC 도메인을 만들 수 있습니다. 등록 대행 기관은 HODC 도메인을 만들 수 없습니다.',
      'HODC 도메인을 만들었다면 컨소시엄에 알려야 합니다.',
      'HODC 도메인은 컨소시엄이 승인한 서비스와 안내에만 사용합니다.',
      '회원 자격이 끝나거나 사용 허락이 취소되면 HODC 도메인을 즉시 내리거나 컨소시엄에 이전해야 합니다.',
    ],
  },
  revised: 'HODC 상표 지침: 최종 개정 2026년 11월',
  footerLeft: 'HODC 식별 체계',
  footerUrl: 'https://www.hodc.example',
};

const EN: typeof KO = {
  docTitle: 'HODC Trademark Usage Guidelines',
  org: 'Hanul Open Data Consortium',
  orgHeader: 'The Hanul Open Data Consortium',
  heading: 'On the use of trademarks owned by the Hanul Open Data Consortium',
  intro:
    'The Hanul Open Data Consortium (the "Consortium") owns the trademarks HODC®, HANUL.DATA®, the HANUL.DATA logo and "HODC Data Identifier" (together, the "HODC Marks"). Whenever these marks are used in any form — in print, online media or software screens — the guidelines below must be followed.',
  inText: {
    label: 'In running text:',
    items: [
      'Always use a mark as an adjective followed by a noun naming the product or service. (e.g. "the HODC® identifier system")',
      'Do not use a mark as a noun or a verb. (e.g. "issue an HODC" or "HODC the identifier" are incorrect)',
      'Write HODC, HANUL.DATA and HODC Identifier in capital letters so they stand out from the surrounding text.',
    ],
  },
  logo: 'Use the logo in accordance with the specifications (clear space, minimum size, colours) in the "HANUL.DATA Identity Guide" distributed by the Consortium, and do not alter it even in supporting materials.',
  symbol: 'Attach the registered trademark symbol (®) as a superscript where a mark first appears in a printed piece, and where it first appears on each web page. (e.g. HODC®, HANUL.DATA®)',
  noticePlacement: 'In addition to the symbol, reproduce the trademark notice below verbatim at the end of printed materials or on the "Trademark Notice" page of a website. Every page of the website must link to that notice from its footer.',
  noticeText: 'Trademark notice: "HODC®, HANUL.DATA® and the HANUL.DATA logo are registered trademarks of the Hanul Open Data Consortium."',
  licence: 'Only member organisations that have been granted written permission by the Consortium may use the HODC Marks, and permitted organisations may not sublicense their use to third parties.',
  domain: {
    label: 'Regarding domain names ("HODC Domains"):',
    items: [
      'Only permitted member organisations may create an HODC Domain. Registration agents may not create HODC Domains.',
      'If you create an HODC Domain, you must notify the Consortium.',
      'HODC Domains may be used only for services and information approved by the Consortium.',
      'When membership ends or permission is revoked, the HODC Domain must be taken down immediately or transferred to the Consortium.',
    ],
  },
  revised: 'HODC Trademark Guidelines: last revised November 2026',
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
