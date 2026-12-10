/**
 * 브라우저 하네스: tests/browser/run.mjs가 연 페이지에서 vitest 실행기로 테스트 파일을 수집·실행하고,
 * 결과를 window.__results에 남긴다. 파일 목록은 ?files=a.test.ts,b.test.tsx 로 받는다.
 */
import './shims/buffer';
import { startTests } from 'vitest/internal/browser';

declare const __REPO__: string;

type Task = {
  type: string;
  name: string;
  mode: string;
  tasks?: Task[];
  result?: { state?: string; errors?: Array<{ message?: string; stack?: string }> };
};

const files = (new URLSearchParams(location.search).get('files') ?? '').split(',').filter(Boolean);
const log = document.getElementById('log')!;

const config = {
  root: __REPO__,
  name: 'browser',
  setupFiles: [],
  passWithNoTests: false,
  allowOnly: false,
  sequence: { shuffle: false, concurrent: false, seed: 0, hooks: 'stack', setupFiles: 'list' },
  maxConcurrency: 5,
  testTimeout: 120_000,
  hookTimeout: 120_000,
  retry: 0,
  repeats: 0,
  includeTaskLocation: false,
  tags: [],
  strictTags: false,
  tagsFilter: undefined,
  taskTitleValueFormatTruncate: 40,
  testNamePattern: undefined,
};

const runner = {
  config,
  importFile: (filepath: string) => import(/* @vite-ignore */ filepath),
};

const tests: Array<{ file: string; name: string; state: string; error?: string }> = [];
const fileErrors: Array<{ file: string; error: string }> = [];
const perFile: Record<string, { pass: number; fail: number; skip: number }> = {};

function walk(file: string, t: Task, prefix: string) {
  const name = prefix ? `${prefix} > ${t.name}` : t.name;
  if (t.type === 'suite') {
    for (const c of t.tasks ?? []) walk(file, c, name);
    return;
  }
  const state = t.mode === 'skip' || t.mode === 'todo' ? 'skip' : t.result?.state === 'pass' ? 'pass' : 'fail';
  const err = t.result?.errors?.[0];
  tests.push({ file, name: `${file} > ${name}`, state, error: state === 'fail' ? String(err?.message ?? t.result?.state ?? 'not run').slice(0, 600) : undefined });
  perFile[file]![state as 'pass' | 'fail' | 'skip']++;
}

(async () => {
  (window as unknown as { __started: boolean }).__started = true;
  for (const f of files) {
    perFile[f] = { pass: 0, fail: 0, skip: 0 };
    log.textContent = `running ${f}…`;
    try {
      const [file] = (await startTests([`/tests/${f}`], runner as never)) as unknown as Task[];
      if (file!.result?.state === 'fail' && !(file!.tasks ?? []).length) {
        fileErrors.push({ file: f, error: String(file!.result.errors?.[0]?.message ?? 'collect failed').slice(0, 600) });
        continue;
      }
      for (const t of file!.tasks ?? []) walk(f, t, '');
      if (file!.result?.errors?.length) fileErrors.push({ file: f, error: String(file!.result.errors[0]?.message).slice(0, 600) });
    } catch (e) {
      fileErrors.push({ file: f, error: String((e as Error)?.message ?? e).slice(0, 600) });
    }
  }
  (window as unknown as { __results: unknown }).__results = { tests, fileErrors, perFile };
  (window as unknown as { __done: boolean }).__done = true;
  log.textContent = `done: ${tests.length} tests`;
})();
