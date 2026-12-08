/**
 * `behavon-jspdfex/woff2` — 온디맨드 WOFF2 애드온. 이 모듈을 import하면 코어 폰트 로더에 언패커가 등록된다.
 *
 *   import 'behavon-jspdfex/woff2';                      // Node/SSR: node:zlib Brotli 자동 사용
 *   import { installWoff2 } from 'behavon-jspdfex/woff2';
 *   installWoff2({ decodeBrotli: (bytes) => decompress(bytes) }); // 브라우저: 외부 Brotli 디코더 주입
 *
 * 코어 번들에는 포함되지 않는다 (DEVELOPMENT_PLAN.md 8절 결정 1).
 */
import { registerWoff2Unpacker } from './fonts/font-validator.js';
import { unpackWoff2, type Woff2UnpackOptions } from './fonts/woff2-unpacker.js';

export { unpackWoff2, defaultBrotliDecoder, assembleSfnt, sfntHasTable } from './fonts/woff2-unpacker.js';
export type { BrotliDecoder, Woff2UnpackOptions } from './fonts/woff2-unpacker.js';

let current: Woff2UnpackOptions = {};

/** 언패커를 (다시) 등록한다. 브라우저에서는 `decodeBrotli`를 넘겨야 한다. */
export function installWoff2(options: Woff2UnpackOptions = {}): void {
  current = options;
  registerWoff2Unpacker((bytes) => unpackWoff2(bytes, current));
}

installWoff2();
