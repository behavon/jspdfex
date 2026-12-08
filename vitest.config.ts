import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^behavon-jspdfex\/jsx-runtime$/, replacement: here('./src/jsx-runtime.ts') },
      { find: /^behavon-jspdfex\/jsx-dev-runtime$/, replacement: here('./src/jsx-dev-runtime.ts') },
      { find: /^behavon-jspdfex\/woff2$/, replacement: here('./src/woff2.ts') },
      { find: /^behavon-jspdfex\/variable-font$/, replacement: here('./src/variable-font.ts') },
      { find: /^behavon-jspdfex$/, replacement: here('./src/index.ts') },
    ],
  },
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'behavon-jspdfex',
  },
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
  },
});
