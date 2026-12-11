/**
 * 시나리오를 격리된 실행 단위에서 돌리고 제한 시간이 지나면 끊는다.
 *  - Node: vite-node 자식 프로세스(spawnSync timeout)
 *  - 브라우저(tests/browser/run.mjs): Web Worker(terminate)
 * 무한루프가 다시 생기면 메인 스레드를 막지 않고 { ok: false, error: 'timeout …' }으로 끝난다.
 */
import type { Scenario } from './isolated-scenarios';

export type IsolatedResult = { ok: true; out: any } | { ok: false; error: string };

export const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

export async function runIsolated(s: Scenario, timeoutMs: number): Promise<IsolatedResult> {
  if (inBrowser) {
    const worker = new Worker(new URL('./isolated-worker.ts', import.meta.url), { type: 'module' });
    return new Promise<IsolatedResult>((resolve) => {
      const timer = setTimeout(() => {
        worker.terminate();
        resolve({ ok: false, error: `timeout: did not finish within ${timeoutMs} ms` });
      }, timeoutMs);
      worker.onmessage = (e: MessageEvent<IsolatedResult>) => {
        clearTimeout(timer);
        worker.terminate();
        resolve(e.data);
      };
      worker.onerror = (e) => {
        clearTimeout(timer);
        worker.terminate();
        resolve({ ok: false, error: `worker error: ${e.message}` });
      };
      worker.postMessage(s);
    });
  }
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const repo = fileURLToPath(new URL('..', import.meta.url));
  const entry = fileURLToPath(new URL('./isolated-scenarios.ts', import.meta.url)).replace(/\\/g, '/');
  const dir = mkdtempSync(join(tmpdir(), 'behavon-jspdfex-isolated-'));
  const script = join(dir, 'run.ts');
  writeFileSync(script, `import { runScenario } from '${entry}';\nconsole.log(JSON.stringify(await runScenario(${JSON.stringify(s)})));\n`);
  const viteNode = join(repo, 'node_modules/vite-node/vite-node.mjs');
  const r = (() => {
    try {
      return spawnSync(process.execPath, [viteNode, '--root', repo, script], { cwd: repo, timeout: timeoutMs, encoding: 'utf8' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  })();
  if (r.error) return { ok: false, error: `${String(r.error)} signal=${r.signal} stderr=${r.stderr}` };
  if (r.status !== 0) return { ok: false, error: `exit ${r.status}: ${r.stderr}` };
  const line = r.stdout.trim().split('\n').pop() ?? '';
  return { ok: true, out: JSON.parse(line) };
}
