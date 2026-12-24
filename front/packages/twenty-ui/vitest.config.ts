import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: {
      environment: 'jsdom',
      globals: true,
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
