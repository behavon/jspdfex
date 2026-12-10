/**
 * 브라우저 단위 테스트에서 테스트 파일의 node:zlib를 대신한다. 테스트 입력을 만드는 압축·해제만 하네스 서버의
 * node:zlib가 처리한다(브라우저에는 Brotli 압축기가 없다). 검사 대상인 라이브러리 코드는 브라우저에서 그대로 돈다.
 */
import { shimRequest } from './fs';

const call = (fn: string) => (data: Uint8Array | ArrayBufferView) =>
  shimRequest(`zlib/${fn}`, '-', new Uint8Array((data as Uint8Array).buffer, (data as Uint8Array).byteOffset, (data as Uint8Array).byteLength).slice());

export const brotliCompressSync = call('brotliCompressSync');
export const brotliDecompressSync = call('brotliDecompressSync');
export const deflateSync = call('deflateSync');
export const inflateSync = call('inflateSync');

export default { brotliCompressSync, brotliDecompressSync, deflateSync, inflateSync };
