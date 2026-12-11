/**
 * 저장소 상태 요구사항 — 사용자가 지시한 저장소·패키지 상태가 유지되는지 지킨다 (런타임 동작이 아니므로 Node에서만 돈다:
 * tests/browser/run.mjs BROWSER_EXCLUDE). 각 describe 이름에 그 상태를 정한 사용자 지시 원문을 적는다.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(REPO, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const git = (...args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8' });
/** 추적 중이거나 .gitignore에 걸리지 않은 새 파일 (= 커밋하면 저장소에 들어갈 파일) */
const repoFiles = () => git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter((f) => f && existsSync(join(REPO, f)));
const TEXT = /\.(ts|tsx|mts|mjs|js|json|md|txt|yml|yaml|html|css)$|^(\.gitignore|\.gitattributes|\.npmrc|LICENSE)$/;

describe('"일단 모든 구현은 behavon과 관계없는 걸로 확정하고 구현해." — 코어는 behavon에 의존하지 않는다', () => {
  it('src/ 어디에도 behavon 패키지 import가 없다 (behavon-jspdfex 자기 이름은 제외)', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(join(REPO, dir))) {
        const p = `${dir}/${e}`;
        if (statSync(join(REPO, p)).isDirectory()) walk(p);
        else if (/(from|import\(|require\()\s*['"]behavon(\/[^'"]*)?['"]/.test(read(p))) hits.push(p);
      }
    };
    walk('src');
    expect(hits).toEqual([]);
  });
  it('dependencies·peerDependencies에 behavon이 없다 (예제 앱용 devDependency만)', () => {
    expect(Object.keys(pkg.dependencies ?? {})).not.toContain('behavon');
    expect(Object.keys(pkg.peerDependencies ?? {})).toEqual(['jspdf']);
  });
});

describe('"패키지명은 behavon-jspdfex이고 버전은 0.1.0으로 세팅해줘." · "그리고 나서 0.1.1로 버전업해." · "0.2.0으로 버전 업데이트 확정으로 기록하고."', () => {
  // 0.2.0: 제목 갈라짐 진단(HEADING_SEPARATED) 추가. 진단이 늘면 strictLayout·hasOverflow 결과가 바뀌므로 minor를 올린다.
  it('name behavon-jspdfex, version 0.2.0', () => {
    expect(pkg.name).toBe('behavon-jspdfex');
    expect(pkg.version).toBe('0.2.0');
  });
});

describe('"제품명도 behavon-jspdfex로 모두 바꿔." — 제품명을 jspdfex 단독으로 쓰지 않는다', () => {
  it('저장소에 들어갈 텍스트 파일의 jspdfex는 behavon-jspdfex 또는 저장소 주소(behavon/jspdfex, behavon.github.io/jspdfex, Pages base /jspdfex/)뿐이다', () => {
    const bad: string[] = [];
    for (const f of repoFiles()) {
      // 이 파일은 검사 규칙을 설명하느라 단독 표기를 쓴다
      if (f === 'tests/requirements.test.ts' || (!TEXT.test(f.split('/').pop()!) && !TEXT.test(f))) continue;
      read(f).split('\n').forEach((line, i) => {
        const rest = line.replace(/behavon-jspdfex|behavon\/jspdfex|behavon\.github\.io\/jspdfex|--base=\/jspdfex\//gi, '');
        if (/jspdfex/i.test(rest)) bad.push(`${f}:${i + 1}: ${line.trim().slice(0, 120)}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe('"원격주소는 https://github.com/behavon/jspdfex 이야. 원격깃은 https://github.com/behavon/jspdfex.git 이고. 반영해."', () => {
  it('package.json repository·homepage·bugs', () => {
    expect(pkg.repository).toEqual({ type: 'git', url: 'git+https://github.com/behavon/jspdfex.git' });
    expect(pkg.homepage).toBe('https://github.com/behavon/jspdfex#readme');
    expect(pkg.bugs).toEqual({ url: 'https://github.com/behavon/jspdfex/issues' });
  });
  it('git remote origin', () => {
    // actions/checkout은 origin을 .git 없이 설정한다
    expect(git('remote', 'get-url', 'origin').trim()).toMatch(/^https:\/\/github\.com\/behavon\/jspdfex(\.git)?$/);
  });
});

describe('"behavon처럼 개인프로젝트라 유지보수 느릴수 있다는 메시지 넣어야할 것 같은데" — 유지보수 정책 절', () => {
  it('README.md "## Maintenance policy", README.ko.md "## 유지보수 정책"에 개인 시간·응답 보장 없음 문장', () => {
    const en = read('README.md');
    const ko = read('README.ko.md');
    expect(en).toContain('## Maintenance policy');
    expect(en).toContain('This project is maintained in my personal spare time.');
    expect(en).toContain('there is no guaranteed response time or fix schedule');
    expect(ko).toContain('## 유지보수 정책');
    expect(ko).toContain('이 프로젝트는 개인 여가 시간에 유지보수하고 있습니다.');
    expect(ko).toContain('정해진 응답 시간이나 수정 일정을 보장하지 않습니다');
  });
  it('공개 전 조치: LICENSE(MIT), 폰트 픽스처 OFL 고지, CI 워크플로', () => {
    expect(read('LICENSE')).toMatch(/^MIT License/);
    expect(pkg.license).toBe('MIT');
    expect(read('tests/fixtures/LICENSE-Pretendard.txt')).toContain('SIL OPEN FONT LICENSE');
    expect(read('.github/workflows/ci.yml')).toMatch(/npm run typecheck[\s\S]*npm test[\s\S]*npm run test:pack/);
  });

  it('REV-003: CI가 브라우저 단위 테스트와 Worker·래스터 앱 검사를 돌린다', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toMatch(/playwright install --with-deps chromium firefox webkit/);
    expect(ci).toMatch(/npm run test:browser/);
    expect(ci).toMatch(/browser-app-check\.mjs chromium[\s\S]*STEPS: workerBench,plainWorker,plainRace,guide36/);
  });

  it('회귀(BUG-021): publish 경로도 패키지 검사를 돌리고, build는 dist를 먼저 비운다', () => {
    expect(pkg.scripts.prepublishOnly).toMatch(/npm test[\s\S]*npm run test:pack/);
    expect(pkg.scripts['test:pack']).toMatch(/^npm run build && node scripts\/pack-check\.mjs/);
    // 옛 dist 파일이 남아 패키지에 섞이지 않게: tsc 전에 dist를 지운다
    expect(pkg.scripts.build).toMatch(/rmSync\('dist'[^)]*\)[\s\S]*&& tsc -p tsconfig\.build\.json/);
  });
});

describe('"루트의 README도 한국어판과 영문판을 따로 만들고, 예제랑 메뉴얼 링크 걸어주고. 영문판을 기본 버전으로." · "모든 기능에 대해 docs/폴더에 영문판과 한국어판으로 각각의 문서"', () => {
  it('README.md(영문, 기본)와 README.ko.md가 서로 링크하고, 각자 매뉴얼과 examples/guide를 링크한다', () => {
    const en = read('README.md');
    const ko = read('README.ko.md');
    expect(en.split('\n')[2]).toBe('**English** · [한국어](./README.ko.md)');
    expect(ko.split('\n')[2]).toBe('[English](./README.md) · **한국어**');
    for (const [doc, lang] of [[en, 'en'], [ko, 'ko']] as const) {
      expect(doc).toContain(`](./docs/${lang}/README.md)`);
      expect(doc).toContain('](./examples/guide)');
    }
  });
  it('README·llms.txt·docs의 상대 링크는 모두 있는 파일을 가리킨다', () => {
    const mds = ['README.md', 'README.ko.md', 'llms.txt', ...['en', 'ko'].flatMap((l) => readdirSync(join(REPO, 'docs', l)).map((f) => `docs/${l}/${f}`))];
    const missing: string[] = [];
    let count = 0;
    for (const md of mds) {
      for (const m of read(md).matchAll(/\]\((\.{1,2}\/[^)#\s]*)/g)) {
        count++;
        if (!existsSync(resolve(REPO, dirname(md), decodeURI(m[1]!)))) missing.push(`${md} → ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
    expect(count).toBeGreaterThan(500);
  });
  it('docs/en과 docs/ko의 파일 목록이 같다', () => {
    expect(readdirSync(join(REPO, 'docs/ko'))).toEqual(readdirSync(join(REPO, 'docs/en')));
  });
});

describe('"그리고 메뉴얼 문체가 서로 달라." — 한국어 매뉴얼 문체를 하나로', () => {
  it('docs/ko 본문(코드 블록·표·제목·인용 제외)의 "다."로 끝나는 문장은 모두 합니다체(…니다.)다', () => {
    const bad: string[] = [];
    for (const f of readdirSync(join(REPO, 'docs/ko'))) {
      let fence = false;
      read(`docs/ko/${f}`).split('\n').forEach((line, i) => {
        const s = line.trim();
        if (s.startsWith('```')) { fence = !fence; return; }
        if (fence || !s || /^(\||#|>|<!--)/.test(s)) return;
        for (const m of s.matchAll(/[^.!?]*[가-힣]다\.(?=\s|$)/g)) if (!/니다\.$/.test(m[0].trim())) bad.push(`docs/ko/${f}:${i + 1}: …${m[0].trim().slice(-30)}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe('"각 기능별로 예제를 모두 일일이 만들어야해."', () => {
  it('docs/en/NN-*.md마다 같은 번호의 예제가 있다 (01–39·42: examples/guide, 40·41: Behavon + React 앱)', () => {
    const guide = readdirSync(join(REPO, 'examples/guide'));
    const missing = readdirSync(join(REPO, 'docs/en'))
      .filter((f) => /^\d\d-/.test(f))
      .filter((f) => {
        const nn = f.slice(0, 3);
        if (nn === '40-') return !existsSync(join(REPO, 'examples/react-behavon/playground/App.tsx'));
        if (nn === '41-') return !existsSync(join(REPO, 'examples/react-behavon/worker-bench/App.tsx'));
        return !guide.some((g) => g.startsWith(nn));
      });
    expect(missing).toEqual([]);
  });
});

describe('"samples 는 legacy로 옮기고" · "배포와 관계없는 파일은 gitignore에 추가해서 안보이게 해줘."', () => {
  it('루트에 samples/가 없고 legacy/·plan/·examples/output/·.check/는 .gitignore에 있다', () => {
    expect(existsSync(join(REPO, 'samples'))).toBe(false);
    const ignore = read('.gitignore').split('\n');
    for (const p of ['legacy/', 'plan/', 'examples/output/', '.check/']) expect(ignore).toContain(p);
  });
  it('npm 패키지에는 dist·README 두 개·llms.txt만 넣는다 (LICENSE·package.json은 npm이 자동 포함)', () => {
    expect(pkg.files).toEqual(['dist', 'README.md', 'README.ko.md', 'llms.txt']);
  });
});

describe('"0장 문서 문서 추가랑 테스트 추가해." — 페이지가 0장인 문서의 오류를 매뉴얼에 적는다', () => {
  it('docs/en·ko 33: 렌더와 measurePdf가 "the document produced no page"를 던진다는 항목', () => {
    expect(read('docs/en/33-output-filters.md')).toMatch(/\*\*Rendering or `measurePdf` throws `the document produced no page`\.\*\*/);
    expect(read('docs/ko/33-output-filters.md')).toMatch(/\*\*렌더링이나 `measurePdf`가 `the document produced no page`를 던집니다\.\*\*/);
  });
});

describe('저장소·테스트 실행 환경', () => {
  it('npm test는 드라이브 문자 우회 스크립트로 vitest를 띄운다 (vitest-dev/vitest#11872)', () => {
    expect(pkg.scripts.test).toBe('node scripts/run-vitest.mjs run');
    expect(read('scripts/run-vitest.mjs')).toContain('realpathSync.native');
  });
  it('.gitattributes: 텍스트는 LF, 인덱스에 CRLF로 저장된 텍스트 파일이 없다', () => {
    expect(read('.gitattributes')).toContain('* text=auto eol=lf');
    const crlf = git('ls-files', '--eol').split('\n').filter((l) => /^i\/crlf/.test(l));
    expect(crlf).toEqual([]);
  });
  it('"그 범위를 택한건 내가 테스트를 거기서만 했기때문이지 거기만 지원하려고 한건 아니야." — package.json에 Node engines 제한을 두지 않는다 (실제 지원 범위는 scripts/pack-check.mjs가 버전별로 잰다)', () => {
    expect(pkg.engines).toBeUndefined();
  });
});
