import { fileURLToPath } from 'url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Lets a test import packages/synthex-mcp/src, whose own node_modules CI does not install.
  resolve: { alias: { yaml: fileURLToPath(new URL('./node_modules/yaml', import.meta.url)) } },
  test: {
    include: ['schemas/**/*.test.ts', 'assertions/**/*.test.ts'],
    globals: true,
  },
});
