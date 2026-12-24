import path from 'path';
import { type PackageJson } from 'type-fest';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };
import { createDomutilsStubPlugin } from './scripts/worker/createDomutilsStubPlugin.mts';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/packages/twenty-front-component-renderer',
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@/': path.resolve(import.meta.dirname, 'src') + '/',
    },
  },
  worker: {
    format: 'iife',
    rollupOptions: {
      output: {
        codeSplitting: false,
      },
    },
    plugins: () => [
      createDomutilsStubPlugin(),
      {
        name: 'define-process-env',
        transform: (code: string) =>
          code
            .replace(/process\.env\.NODE_ENV/g, JSON.stringify('production'))
            .replace(/process\.env/g, '{}'),
      },
    ],
  },
  build: {
    emptyOutDir: false,
    outDir: 'dist',
    lib: {
      entry: 'src/index.ts',
      name: 'twenty-front-component-renderer',
    },
    rollupOptions: {
      onwarn: (warning, warn) => {
        if (
          warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
          warning.message.includes('"use client"')
        ) {
          return;
        }
        warn(warning);
      },
      external: (id: string) => {
        const deps = Object.keys(
          (packageJson as PackageJson).dependencies || {},
        );

        return deps.some((dep) => id === dep || id.startsWith(dep + '/'));
      },
      output: [
        {
          format: 'es',
          entryFileNames: '[name].mjs',
        },
        {
          format: 'cjs',
          esModule: true,
          exports: 'named',
          entryFileNames: '[name].cjs',
        },
      ],
    },
  },
  logLevel: 'warn',
});
