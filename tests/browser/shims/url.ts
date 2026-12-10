/** 브라우저 단위 테스트에서 테스트 파일의 node:url을 대신한다. 하네스가 서빙하는 http URL은 저장소 디스크 경로로 바꾼다. */
import { toDiskPath } from './fs';

export function fileURLToPath(u: string | URL): string {
  return toDiskPath(u);
}

export function pathToFileURL(p: string): URL {
  return new URL(`file:///${p.replace(/\\/g, '/').replace(/^\//, '')}`);
}

const NativeURL = globalThis.URL;
export { NativeURL as URL };
export default { fileURLToPath, pathToFileURL, URL: NativeURL };
