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
  // The PDF example files (examples/guide, examples/showcases, ...) carry no pragma and compile with the
  // behavon-jspdfex JSX runtime. The React files in this folder start with `/** @jsxImportSource react */`,
  // which esbuild applies per file, so one Vite config serves both kinds of JSX.
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'behavon-jspdfex',
  },
  // Module Worker: the font add-ons are dynamic imports, so the worker bundle must be 'es', not iife.
  worker: { format: 'es' },
  build: {
    rollupOptions: {
      input: {
        index: `${root}index.html`,
        playground: `${root}playground/index.html`,
        'worker-bench': `${root}worker-bench/index.html`,
      },
    },
  },
  server: { port: 5174, open: true },
});
