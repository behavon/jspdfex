/** 브라우저 단위 테스트용 Web Worker: 받은 시나리오를 돌리고 결과를 돌려준다(tests/isolated.ts). */
import { runScenario, type Scenario } from './isolated-scenarios';

self.onmessage = async (e: MessageEvent<Scenario>) => {
  try {
    (self as unknown as Worker).postMessage({ ok: true, out: await runScenario(e.data) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, error: String((err as Error)?.stack ?? err) });
  }
};
