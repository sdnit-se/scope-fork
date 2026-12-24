import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      maxWorkers: 2,
      include: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'design-tokens/**/*.{test,spec}.{ts,tsx}',
        'build-tools/**/*.{test,spec}.{ts,tsx}',
      ],
      setupFiles: ['./setupTests.ts'],
      css: { modules: { classNameStrategy: 'non-scoped' } },
    },
  }),
);
