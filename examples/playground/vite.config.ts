import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const src = (p: string) => fileURLToPath(new URL(`../../src/${p}`, import.meta.url));

export default defineConfig({
  root,
  resolve: {
    alias: [
      { find: /^behavon-jspdfex\/jsx-runtime$/, replacement: src('jsx-runtime.ts') },
      { find: /^behavon-jspdfex\/jsx-dev-runtime$/, replacement: src('jsx-dev-runtime.ts') },
      { find: /^behavon-jspdfex\/woff2$/, replacement: src('woff2.ts') },
      { find: /^behavon-jspdfex\/variable-font$/, replacement: src('variable-font.ts') },
      { find: /^behavon-jspdfex$/, replacement: src('index.ts') },
    ],
  },
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'behavon-jspdfex',
  },
  // 모듈 Worker(Showcase C): 애드온 동적 import가 코드 분할을 만들므로 iife가 아닌 es 포맷이어야 한다
  worker: { format: 'es' },
  server: { port: 5173, open: true },
});
