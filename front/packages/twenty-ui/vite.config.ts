import react from '@vitejs/plugin-react-swc';
import * as fs from 'fs';
import { Features } from 'lightningcss';
import * as path from 'path';
import { defineConfig } from 'vite';
import sassDts from 'vite-plugin-sass-dts';
import svgr from 'vite-plugin-svgr';

import { wrapInTwentyUiCascadeLayer } from './build-tools/wrapInTwentyUiCascadeLayer.ts';
import { THEME_CSS_FILE_NAME_BY_SCHEME } from './design-tokens/themeCssFileNameByScheme.ts';
import packageJson from './package.json' with { type: 'json' };

const entries = Object.fromEntries(
  Object.keys(packageJson.exports)
    .filter((subpath) => !subpath.endsWith('.css'))
    .map((subpath) => [
      subpath === '.' ? 'index' : subpath.slice(2),
      `src/${subpath}/index.ts`,
    ]),
);

const externalDeps = Object.keys({
  ...(packageJson.dependencies || {}),
  ...(packageJson.peerDependencies || {}),
});

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@ui/': path.resolve(import.meta.dirname, 'src') + '/',
      '@assets/': path.resolve(import.meta.dirname, 'src/assets') + '/',
      '@styles/': path.resolve(import.meta.dirname, 'src/styles') + '/',
    },
  },
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
    postcss: {
      plugins: [
        wrapInTwentyUiCascadeLayer({
          sourceDirectory: path.resolve(import.meta.dirname, 'src'),
        }),
      ],
    },
    lightningcss: {
      exclude: Features.DirSelector,
    },
    preprocessorOptions: {
      scss: {
        loadPaths: [path.resolve(import.meta.dirname, 'src/styles')],
        additionalData: [
          `@use 'abstracts/functions' as *;`,
          `@use 'abstracts/mixins' as *;`,
          `@use 'abstracts/breakpoints' as *;`,
          '',
        ].join('\n'),
      },
    },
  },
  optimizeDeps: {
    // Pre-bundle React and Jotai so Vite's dep optimizer doesn't re-bundle them
    // mid-run during browser-mode Storybook tests — re-bundling rotates the
    // optimized chunk hash and 404s in-flight dynamic imports (vite 8 / rolldown).
    include: [
      '@base-ui/utils/store',
      'react-datepicker',
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
    ],
  },
  root: import.meta.dirname,
  cacheDir: 'node_modules/.vite',
  assetsInclude: ['src/**/*.svg'],
  plugins: [
    react(),
    svgr(),
    // Generates typed *.module.scss.d.ts siblings (dev mode only — backed by
    // sass-embedded). CI/build relies on the ambient src/scss-modules.d.ts.
    sassDts({ esmExport: true, legacyFileFormat: true }),
    {
      name: 'copy-theme-css',
      apply: 'build',
      closeBundle() {
        const distDir = path.resolve(import.meta.dirname, 'dist');
        fs.mkdirSync(distDir, { recursive: true });
        for (const file of Object.values(THEME_CSS_FILE_NAME_BY_SCHEME)) {
          fs.copyFileSync(
            path.resolve(import.meta.dirname, `src/theme/${file}`),
            path.resolve(distDir, file),
          );
        }
      },
    },
  ],
  build: {
    cssCodeSplit: false,
    minify: 'esbuild',
    sourcemap: false,
    emptyOutDir: false,
    outDir: './dist',
    reportCompressedSize: true,
    lib: {
      entry: entries,
      name: 'twenty-ui',
    },
    rollupOptions: {
      external: (id: string) =>
        id !== 'react-datepicker/dist/react-datepicker.css' &&
        externalDeps.some((dep) => id === dep || id.startsWith(dep + '/')),
      output: [
        {
          assetFileNames: 'style.css',
          globals: {
            react: 'React',
            'react-dom': 'ReactDOM',
          },
          format: 'es',
          entryFileNames: '[name].mjs',
        },
        {
          assetFileNames: 'style.css',
          format: 'cjs',
          globals: {
            react: 'React',
            'react-dom': 'ReactDOM',
          },
          esModule: true,
          exports: 'named',
          entryFileNames: '[name].cjs',
        },
      ],
    },
  },
  logLevel: 'error',
});
