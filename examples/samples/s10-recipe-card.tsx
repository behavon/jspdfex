/**
 * Sample 10 — 레시피 카드 (A4 2페이지)
 *
 * 재현한 양식: 로고 헤더, 1쪽 좌측 큰 사진 + 우측 제목/준비·조리·인분 배지/메모/재료 불릿, 2쪽 "만드는 법" 단계(굵은 소제목 + 본문) + 영양 정보 4칸 + 푸터 로고.
 * 브랜드·레시피·사진은 전부 새로 만들었다. 사진은 makePng() 픽셀 함수로 그린 추상 이미지(식탁보 질감 + 접시 + 파운드케이크 실루엣)다.
 *  - <Image src={Uint8Array}>: canvas 없이 PNG 바이트를 바로 삽입 (Node · Worker 동일)
 *  - 둥근 모서리 사진 프레임은 Col radius + overflow="hidden" 클리핑
 */
import { Col, Row, Grid, Text, Svg, Image, Document, Page } from 'behavon-jspdfex';
import type { FeatureExample, Lang, PaperVariant } from '../features/types';
import { Bullets, logoSvg, makePng, mix, valueNoise, CSS_PX, type Rgb } from './shared';

interface Strings {
  docTitle: string;
  author: string;
  brand: string;
  tagline: string;
  headerRight1: string;
  headerRight2: string;
  title: string;
  subtitle: string;
  badges: { prep: [string, string]; bake: [string, string]; yield: [string, string] };
  noteTitle: string;
  note: string;
  ingredientsTitle: string;
  ingredients: string[];
  tipsTitle: string;
  tips: Array<[string, string]>;
  stepsTitle: string;
  steps: Array<[string, string]>;
  nutritionTitle: string;
  nutrition: Array<[string, string]>;
  nutritionNote: string;
  storageTitle: string;
  storage: [string, string];
  variation: [string, string];
  footer: string;
}

const KO: Strings = {
  docTitle: '단호박 호두 파운드케이크 — Haneul Kitchen',
  author: 'Haneul Kitchen',
  brand: 'HANEUL KITCHEN',
  tagline: '집에서 굽는 계절 베이킹',
  headerRight1: '레시피 No. 27 · 가을',
  headerRight2: '단호박 호두 파운드케이크 · 2/2',
  title: '단호박 호두 파운드케이크',
  subtitle: 'Kabocha & Walnut Pound Cake',
  badges: { prep: ['준비', '25분'], bake: ['굽기', '55분'], yield: ['분량', '8조각'] },
  noteTitle: '메모',
  note: '단호박의 수분이 많으면 반죽이 질어집니다. 으깬 뒤 체에 10분 올려 물기를 빼면 결이 고와집니다. 호두 대신 피칸을 써도 좋습니다.',
  ingredientsTitle: '재료',
  ingredients: [
    '단호박 (익혀서 으깬 것) 220g',
    '무염 버터 (실온) 170g',
    '설탕 150g · 황설탕 30g',
    '달걀 (실온) 3개',
    '박력분 210g',
    '베이킹파우더 1작은술 · 소금 1/2작은술',
    '시나몬 가루 1작은술',
    '구운 호두 80g (굵게 다진 것)',
    '바닐라 익스트랙 1작은술',
  ],
  tipsTitle: '셰프의 팁',
  tips: [
    ['버터 온도', '손가락으로 눌렀을 때 자국이 남되 흐르지 않는 20°C 전후가 가장 잘 섞입니다.'],
    ['달걀 분리', '반죽이 분리되면 가루 재료를 한 숟갈 먼저 넣고 섞으면 금세 매끈해집니다.'],
    ['윗면 갈라짐', '구운 지 25분쯤 지나 칼집을 내면 가운데가 가지런히 벌어집니다.'],
  ],
  stepsTitle: '만드는 법',
  steps: [
    ['오븐 예열과 틀 준비', '오븐을 170°C로 예열합니다. 22cm 파운드 틀 안쪽에 버터를 얇게 바르고 유산지를 깔아 둡니다.'],
    ['단호박 익히기', '단호박은 씨를 긁어내고 큼직하게 잘라 찜기에 12분 찝니다. 껍질을 벗겨 포크로 곱게 으깨고 완전히 식힙니다. 으깬 단호박 220g을 계량합니다.'],
    ['버터와 설탕 섞기', '실온 버터를 거품기로 부드럽게 푼 뒤 설탕을 두 번에 나눠 넣고 색이 연해질 때까지 3분간 휘젓습니다.'],
    ['달걀과 단호박 넣기', '달걀을 하나씩 넣고 그때마다 완전히 섞습니다. 으깬 단호박과 바닐라를 넣고 가볍게 섞습니다. 분리된 것처럼 보여도 괜찮습니다.'],
    ['가루 재료 섞기', '체 친 박력분·베이킹파우더·시나몬·소금을 넣고 주걱으로 가루가 보이지 않을 때까지만 자르듯 섞습니다. 구운 호두의 2/3를 넣고 두세 번 더 섞습니다.'],
    ['굽기', '반죽을 틀에 담고 윗면을 고른 뒤 남은 호두를 올립니다. 170°C에서 50~55분, 꼬치를 찔러 묻어나는 것이 없으면 꺼냅니다. 25분쯤 지났을 때 윗면 가운데에 칼집을 내면 예쁘게 갈라집니다.'],
    ['식히기', '틀째 10분 식힌 뒤 꺼내 식힘망에서 완전히 식힙니다. 랩으로 싸서 하룻밤 두면 더 촉촉해집니다.'],
  ],
  nutritionTitle: '영양 정보 (1조각 기준)',
  nutrition: [
    ['열량', '312 kcal'],
    ['탄수화물', '36 g'],
    ['단백질', '5 g'],
    ['지방', '17 g'],
  ],
  nutritionNote: '* 재료 브랜드와 조각 크기에 따라 달라질 수 있습니다.',
  storageTitle: '보관과 변형',
  storage: ['보관', '실온에서 3일, 냉장 1주일. 조각내어 랩으로 싸 냉동하면 한 달까지 보관할 수 있고, 먹기 전 토스터에 2분 데우면 갓 구운 식감이 돌아옵니다.'],
  variation: ['변형', '크림치즈 프로스팅을 올리면 디저트용으로, 호두 대신 크랜베리 60g을 넣으면 새콤한 버전이 됩니다. 머핀 틀에 나누어 담으면 22분이면 구워집니다.'],
  footer: 'haneulkitchen.example · @haneul.kitchen',
};

const EN: Strings = {
  docTitle: 'Kabocha & Walnut Pound Cake — Haneul Kitchen',
  author: 'Haneul Kitchen',
  brand: 'HANEUL KITCHEN',
  tagline: 'Seasonal baking from a home oven',
  headerRight1: 'Recipe No. 27 · Autumn',
  headerRight2: 'Kabocha & Walnut Pound Cake · 2/2',
  title: 'Kabocha & Walnut Pound Cake',
  subtitle: '단호박 호두 파운드케이크',
  badges: { prep: ['Prep', '25 min'], bake: ['Bake', '55 min'], yield: ['Yield', '8 slices'] },
  noteTitle: 'Notes',
  note: 'If the kabocha is very moist the batter turns loose. Drain the mash in a sieve for 10 minutes for a finer crumb. Pecans work well in place of walnuts.',
  ingredientsTitle: 'Ingredients',
  ingredients: [
    'Kabocha squash, steamed and mashed, 220 g',
    'Unsalted butter, room temperature, 170 g',
    'Sugar 150 g · brown sugar 30 g',
    'Eggs, room temperature, 3',
    'Cake flour 210 g',
    'Baking powder 1 tsp · salt 1/2 tsp',
    'Ground cinnamon 1 tsp',
    'Toasted walnuts 80 g, roughly chopped',
    'Vanilla extract 1 tsp',
  ],
  tipsTitle: "Chef's Tips",
  tips: [
    ['Butter temperature', 'Butter at about 20°C, soft enough to hold a fingerprint but not runny, blends most smoothly.'],
    ['Split batter', 'If the batter separates, stir in a spoonful of the dry ingredients first and it comes back together quickly.'],
    ['The crack on top', 'Score the top with a knife about 25 minutes into baking and the centre splits in a neat line.'],
  ],
  stepsTitle: 'Method',
  steps: [
    ['Preheat the oven and prepare the tin', 'Preheat the oven to 170°C. Butter a 22 cm loaf tin lightly and line it with baking paper.'],
    ['Cook the kabocha', 'Scrape out the seeds, cut the squash into chunks and steam for 12 minutes. Peel, mash finely with a fork, cool completely and measure out 220 g.'],
    ['Beat the butter and sugar', 'Whisk the soft butter until smooth, then add the sugar in two additions and beat for about 3 minutes until pale.'],
    ['Add the eggs and kabocha', 'Add the eggs one at a time, mixing well after each. Fold in the kabocha and vanilla; a slightly split look is fine.'],
    ['Fold in the dry ingredients', 'Add the sifted flour, baking powder, cinnamon and salt and fold with a spatula just until no flour shows. Fold in two-thirds of the walnuts.'],
    ['Bake', 'Fill the tin, level the top and scatter the remaining walnuts. Bake at 170°C for 50–55 minutes, until a skewer comes out clean. Scoring the top at 25 minutes gives a neat crack.'],
    ['Cool', 'Cool in the tin for 10 minutes, then turn out onto a rack to cool completely. Wrapped overnight it becomes even moister.'],
  ],
  nutritionTitle: 'Nutrition (per slice)',
  nutrition: [
    ['Calories', '312 kcal'],
    ['Carbs', '36 g'],
    ['Protein', '5 g'],
    ['Fat', '17 g'],
  ],
  nutritionNote: '* Values vary with ingredient brands and slice size.',
  storageTitle: 'Storage & Variations',
  storage: ['Storage', 'Keeps 3 days at room temperature or 1 week in the fridge. Sliced, wrapped and frozen it lasts a month; 2 minutes in a toaster brings back the fresh-baked texture.'],
  variation: ['Variations', 'Add cream cheese frosting for a dessert version, or swap the walnuts for 60 g of cranberries for a tart one. In a muffin tin it bakes in 22 minutes.'],
  footer: 'haneulkitchen.example · @haneul.kitchen',
};

const STR: Record<Lang, Strings> = { en: EN, ko: KO };

const BROWN = '#7C4A1E';
const CREAM = '#FFF8EE';
const LOGO = logoSvg('HK', BROWN, '#FFF8EE');

/** 추상 "음식 사진": 리넨 질감 배경, 흰 접시, 단호박색 파운드케이크 + 호두 점 */
async function foodPhoto(): Promise<Uint8Array> {
  const W = 420;
  const H = 540;
  const noise = valueNoise(7, 18);
  const grain = valueNoise(11, 3);
  const linen: Rgb = [214, 196, 170];
  const linen2: Rgb = [190, 168, 138];
  const plate: Rgb = [246, 243, 236];
  const plateEdge: Rgb = [214, 208, 196];
  const cake: Rgb = [222, 150, 52];
  const crust: Rgb = [150, 86, 30];
  const nut: Rgb = [96, 62, 34];
  const cx = W / 2;
  const cy = H * 0.56;
  const pr = W * 0.42;
  return makePng(W, H, (x, y) => {
    let c = mix(linen, linen2, noise(x, y) * 0.8 + grain(x, y) * 0.3);
    const d = Math.hypot(x - cx, y - cy);
    if (d < pr) {
      c = d > pr - 10 ? mix(plate, plateEdge, (d - (pr - 10)) / 10) : mix(plate, plateEdge, Math.max(0, (d - pr * 0.8) / (pr * 0.2)) * 0.5);
      // 파운드케이크 (둥근 윗면의 사다리꼴 단면)
      const lx = (x - cx) / (pr * 0.62);
      const ly = (y - (cy + 10)) / (pr * 0.42);
      const top = -Math.sqrt(Math.max(0, 1 - lx * lx)) * 0.55 - 0.45;
      if (Math.abs(lx) < 1 && ly > top && ly < 0.85) {
        const depth = (ly - top) / (0.85 - top);
        c = mix(cake, crust, Math.pow(depth, 2.2) * 0.9);
        if (ly < top + 0.12) c = mix(c, crust, 0.6);
        const nx = Math.floor((x + 13) / 26);
        const ny = Math.floor((y + 7) / 22);
        const h = (nx * 73856093) ^ (ny * 19349663);
        if ((h & 7) === 3 && Math.hypot(((x + 13) % 26) - 13, ((y + 7) % 22) - 11) < 5) c = nut;
      }
    }
    // 부드러운 비네팅
    const v = Math.hypot((x - W / 2) / W, (y - H / 2) / H);
    return mix(c, [60, 40, 20], Math.max(0, v - 0.45) * 0.9);
  });
}

function Badge({ label, value }: { label: string; value: string }) {
  return (
    <Col bg={CREAM} radius={12} p={12} gap={2} align="center" border="1 solid #EBDDC7">
      <Text size={10} color={BROWN} bold>{label}</Text>
      <Text size={15} bold>{value}</Text>
    </Col>
  );
}

function Header({ brand, tagline, right }: { brand: string; tagline: string; right: string }) {
  return (
    <Row justify="between" align="center" pb={10} borderBottom="1 solid #EBDDC7">
      <Row gap={12} align="center">
        <Svg src={LOGO} w={44} h={44} mode="vector" />
        <Col>
          <Text size={16} bold color={BROWN}>{brand}</Text>
          <Text size={9} color="muted">{tagline}</Text>
        </Col>
      </Row>
      <Text size={11} color="muted">{right}</Text>
    </Row>
  );
}

async function build(_v: PaperVariant, lang: Lang) {
  const s = STR[lang];
  const photo = await foodPhoto();
  return (
    <Document title={s.docTitle} author={s.author}>
      <Page p={44} gap={22}>
        <Header brand={s.brand} tagline={s.tagline} right={s.headerRight1} />
        <Row gap={26} align="start">
          <Col w={380} radius={18} overflow="hidden">
            <Image src={photo} w={380} h={489} />
          </Col>
          <Col flex={1} gap={18}>
            <Col gap={6}>
              <Text size={26} bold lineHeight={1.15}>{s.title}</Text>
              <Text size={13} color="muted">{s.subtitle}</Text>
            </Col>
            <Grid cols={3} gap={10}>
              <Badge label={s.badges.prep[0]} value={s.badges.prep[1]} />
              <Badge label={s.badges.bake[0]} value={s.badges.bake[1]} />
              <Badge label={s.badges.yield[0]} value={s.badges.yield[1]} />
            </Grid>
            <Col bg={CREAM} radius={12} p={14} gap={4}>
              <Text size={11} bold color={BROWN}>{s.noteTitle}</Text>
              <Text size={11.5} lineHeight={1.45}>{s.note}</Text>
            </Col>
            <Col gap={10}>
              <Text size={18} bold color={BROWN}>{s.ingredientsTitle}</Text>
              <Bullets size={12} gap={6} items={s.ingredients} />
            </Col>
          </Col>
        </Row>
        <Col gap={10} pt={6}>
          <Text size={18} bold color={BROWN}>{s.tipsTitle}</Text>
          <Grid cols={3} gap={12}>
            {s.tips.map(([k, v]) => (
              <Col bg={CREAM} radius={12} p={14} gap={4} border="1 solid #EBDDC7">
                <Text size={12} bold>{k}</Text>
                <Text size={11.5} lineHeight={1.45} color="#374151">{v}</Text>
              </Col>
            ))}
          </Grid>
        </Col>
      </Page>

      <Page p={44} gap={20}>
        <Header brand={s.brand} tagline={s.tagline} right={s.headerRight2} />
        <Col gap={14}>
          <Text size={22} bold color={BROWN}>{s.stepsTitle}</Text>
          {s.steps.map(([title, body], i) => (
            <Row gap={14} align="start">
              <Col w={34} h={34} radius={17} bg={BROWN} justify="center" align="center">
                <Text size={14} bold color="inverse" align="center">{String(i + 1)}</Text>
              </Col>
              <Col flex={1} gap={3} pt={4}>
                <Text size={15} bold>{title}</Text>
                <Text size={13} lineHeight={1.45} color="#374151">{body}</Text>
              </Col>
            </Row>
          ))}
        </Col>

        <Col gap={12}>
          <Text size={18} bold color={BROWN}>{s.nutritionTitle}</Text>
          <Grid cols={4} gap={12}>
            {s.nutrition.map(([k, v]) => (
              <Col border="1 solid #EBDDC7" radius={12} p={14} gap={4} align="center">
                <Text size={10.5} color="muted">{k}</Text>
                <Text size={18} bold>{v}</Text>
              </Col>
            ))}
          </Grid>
          <Text size={10} color="muted">{s.nutritionNote}</Text>
        </Col>

        <Col gap={12}>
          <Text size={18} bold color={BROWN}>{s.storageTitle}</Text>
          <Grid cols={2} gap={12}>
            <Col bg={CREAM} radius={12} p={16} gap={6} border="1 solid #EBDDC7">
              <Text size={13} bold>{s.storage[0]}</Text>
              <Text size={12} lineHeight={1.45} color="#374151">{s.storage[1]}</Text>
            </Col>
            <Col bg={CREAM} radius={12} p={16} gap={6} border="1 solid #EBDDC7">
              <Text size={13} bold>{s.variation[0]}</Text>
              <Text size={12} lineHeight={1.45} color="#374151">{s.variation[1]}</Text>
            </Col>
          </Grid>
        </Col>

        <Col align="center" gap={6} pt={12}>
          <Svg src={LOGO} w={48} h={48} mode="vector" />
          <Text size={10} color="muted">{s.footer}</Text>
        </Col>
      </Page>
    </Document>
  );
}

const example: FeatureExample = {
  id: 'sample-10-recipe-card',
  title: { en: 'Sample 10 · Recipe Card (2p)', ko: 'Sample 10 · 레시피 카드 (2p)' },
  description: {
    en: 'PNG photo drawn by a pixel function + rounded frame, badge Grid, notes box, ingredient bullets, numbered steps, 4-cell nutrition panel. Generated without image files.',
    ko: '픽셀 함수로 만든 PNG 사진 + 둥근 프레임, 배지 Grid, 메모 상자, 재료 불릿, 번호 단계, 영양 정보 4칸. 이미지 파일 없이 생성.',
  },
  build,
  config: { designWidth: CSS_PX.a4 },
};
export default example;
