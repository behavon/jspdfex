/** 브라우저에는 자식 프로세스가 없다. 브라우저에서는 tests/isolated.ts가 Web Worker로 같은 시나리오를 돌린다. */
export function spawnSync(): never {
  throw new Error('child_process.spawnSync is not available in the browser test run (use runIsolated from tests/isolated.ts)');
}
export default { spawnSync };
