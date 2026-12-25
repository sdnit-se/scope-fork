import { isNonEmptyString } from '@sniptt/guards';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import react from '@vitejs/plugin-react-swc';
import wyw from '@wyw-in-js/vite';
import fs from 'fs';
import { createRequire } from 'module';
import { Features } from 'lightningcss';
import { availableParallelism } from 'os';
import path from 'path';
import { promisify } from 'util';
import { brotliCompress, constants, gzip, gzipSync } from 'zlib';
import { visualizer } from 'rollup-plugin-visualizer';
import {
  defineConfig,
  loadEnv,
  type PluginOption,
  searchForWorkspaceRoot,
} from 'vite';
import svgr from 'vite-plugin-svgr';

import { SERVER_PATHS } from './src/config/serverPaths.ts';

const require = createRequire(import.meta.url);

/** Files of a package that something fetches while the page runs, which would otherwise come from somebody else's address or not at all. */
const packageFiles = (
  address: string,
  folder: string,
  names = fs.readdirSync(folder),
): PluginOption => ({
  name: `files at ${address}`,
  configureServer: (server) => {
    server.middlewares.use(address, (request, response, next) => {
      const name = (request.url ?? '').replace(/^\//, '').split('?')[0];
      if (!names.includes(name)) return next();
      if (name.endsWith('.json'))
        response.setHeader('Content-Type', 'application/json');
      if (name.endsWith('.wasm'))
        response.setHeader('Content-Type', 'application/wasm');
      response.end(fs.readFileSync(path.join(folder, name)));
    });
  },
  generateBundle() {
    for (const name of names)
      this.emitFile({
        type: 'asset',
        fileName: `${address.slice(1)}/${name}`,
        source: fs.readFileSync(path.join(folder, name)),
      });
  },
});

const pdf = path.dirname(require.resolve('pdfjs-dist/package.json'));

const buildVersionFilePlugin = (): PluginOption => ({
  name: 'build-version-file',
  apply: 'build',
  generateBundle(_options, bundle) {
    const entryChunk = Object.values(bundle).find(
      (chunk) =>
        chunk.type === 'chunk' &&
        chunk.isEntry &&
        chunk.fileName.startsWith('assets/index-'),
    );

    if (entryChunk !== undefined) {
      this.emitFile({
        type: 'asset',
        fileName: 'build-version.txt',
        source: `/${entryChunk.fileName}\n`,
      });
    }
  },
});

/** The most that the first page may be, packed, in KB. Whoever adds to it finds out here. What not everybody needs at once is loaded with `soon`. */
const FIRST_PAGE = 725;

/** The browser hears of the program itself in the first lines, and not when the few that ask the first questions have come. */
const firstPage = (): PluginOption => ({
  name: 'first-page',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle = {} }) => {
      const partOf = (file: string) => {
        const all = Object.values(bundle);
        const one = all.find(
          (it) => it.type === 'chunk' && it.facadeModuleId?.endsWith(file),
        );
        if (one?.type !== 'chunk')
          throw new Error(`${file} is in no part of its own`);
        const names = new Set([one.fileName]);
        for (const name of names) {
          const part = bundle[name];
          if (part?.type === 'chunk')
            part.imports.forEach((it) => names.add(it));
        }
        return [...names];
      };
      const main = partOf('/src/main.tsx');
      const names = new Set(
        [
          '/index.html',
          '/pages/object-record/RecordIndexPage.tsx',
          '/areas/swedish.ts',
        ]
          .flatMap(partOf)
          .concat(main),
      );
      const size = [...names].reduce((sum, name) => {
        const part = bundle[name];
        return sum + (part?.type === 'chunk' ? gzipSync(part.code).length : 0);
      }, 0);
      console.log(`the first page is ${Math.round(size / 1000)} KB`);
      if (size > FIRST_PAGE * 1000)
        throw new Error(
          `The first page is ${Math.round(size / 1000)} KB, and ${FIRST_PAGE} is the most that it may be.`,
        );

      return main.map((name) => ({
        tag: 'link',
        attrs: { rel: 'modulepreload', crossorigin: true, href: `/${name}` },
        injectTo: 'head' as const,
      }));
    },
  },
});

/** What gets much smaller stands there packed too, for the server to give out, so that nobody has to pack it for each browser that asks. */
const packedToo = (): PluginOption => ({
  name: 'packed-too',
  apply: 'build',
  async writeBundle({ dir = '' }, bundle) {
    const ways = {
      br: (whole: Buffer) =>
        promisify(brotliCompress)(whole, {
          params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
        }),
      gz: (whole: Buffer) => promisify(gzip)(whole, { level: 9 }),
    };
    const files = Object.keys(bundle).filter((name) =>
      /^assets\/.*\.(js|mjs|css|wasm|svg|json)$/.test(name),
    );
    await Promise.all(
      files.map(async (name) => {
        const file = path.join(dir, name);
        const whole = await fs.promises.readFile(file);
        if (whole.length < 1000) return;
        for (const [ending, pack] of Object.entries(ways))
          await fs.promises.writeFile(`${file}.${ending}`, await pack(whole));
      }),
    );
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');

  const {
    VITE_BUILD_SOURCEMAP,
    VITE_HOST,
    SSL_CERT_PATH,
    SSL_KEY_PATH,
    REACT_APP_PORT,
    REACT_APP_SERVER_BASE_URL,
    IS_DEBUG_MODE,
  } = env;

  const port = isNonEmptyString(REACT_APP_PORT)
    ? parseInt(REACT_APP_PORT)
    : 3001;

  // Everything that is not a file here is the server's to answer. A session is accepted only from Scope's own pages, so it hears its own
  // address as theirs.
  const server = isNonEmptyString(REACT_APP_SERVER_BASE_URL)
    ? REACT_APP_SERVER_BASE_URL
    : 'http://localhost:8791';

  const proxy = {
    [SERVER_PATHS]: {
      target: server,
      headers: { origin: process.env.SCOPE_ADDRESS ?? server },
    },
  };

  if (VITE_BUILD_SOURCEMAP === 'true') {
    console.log(`VITE_BUILD_SOURCEMAP: ${VITE_BUILD_SOURCEMAP}`);
  }

  return {
    root: import.meta.dirname,

    server: {
      port,
      // Another one there would be somebody else's program.
      strictPort: true,
      proxy,
      ...(VITE_HOST ? { host: VITE_HOST } : {}),
      ...(SSL_KEY_PATH && SSL_CERT_PATH
        ? {
            protocol: 'https',
            https: {
              key: fs.readFileSync(env.SSL_KEY_PATH),
              cert: fs.readFileSync(env.SSL_CERT_PATH),
            },
          }
        : {
            protocol: 'http',
          }),
      fs: {
        allow: [
          searchForWorkspaceRoot(process.cwd()),
          path.resolve(import.meta.dirname, '../server/client'),
        ],
      },
    },

    plugins: [
      buildVersionFilePlugin(),
      firstPage(),
      packedToo(),
      react({
        // Keeps the English text in the code, so that one that no catalogue has yet is shown and not its id.
        plugins: [['@lingui/swc-plugin', { descriptorFields: 'message' }]],
        // Svelte's own modules need their class fields as they are written.
        devTarget: 'es2022',
      }),
      svgr(),
      // For the area `designer` alone.
      svelte({ configFile: false }),
      packageFiles(
        '/emojibase/en',
        path.dirname(require.resolve('emojibase-data/en/data.json')),
        ['data.json', 'messages.json'],
      ),
      ...['cmaps', 'standard_fonts', 'wasm', 'iccs'].map((folder) =>
        packageFiles(`/pdf/${folder}`, path.join(pdf, folder)),
      ),
      {
        // Before the code is compiled, because it looks for the styles in the source.
        ...wyw({
          // Each worker loads a compiler of its own, which a small machine has no memory for.
          parallel: availableParallelism() >= 16 && 8,
          importOverrides: {
            '@lingui/core': { mock: './lingui-while-building.mjs' },
            '@lingui/core/macro': { mock: './lingui-while-building.mjs' },
            // Nothing needs to be said about these, which are in the old module format.
            ...Object.fromEntries(
              [
                '@floating-ui/react',
                '@sniptt/guards',
                'qs',
                'react',
                'react-qr-code',
                'react/jsx-runtime',
              ].map((name) => [name, { unknown: 'allow' as const }]),
            ),
          },
          include: [
            path.resolve(import.meta.dirname, 'src') + '/**/*.{ts,tsx}',
          ],
          exclude: ['**/*.svelte.ts'],
        }),
        enforce: 'pre',
      },
      ...(env.ANALYZE === 'true'
        ? [
            visualizer({
              open: !process.env.CI,
              gzipSize: true,
              brotliSize: true,
              filename: 'dist/stats.html',
            }) as PluginOption,
          ]
        : []),
    ],

    optimizeDeps: {
      exclude: [
        './node_modules/.vite',
        './node_modules/.cache',
        './node_modules/twenty-ui',
      ],
      // React and the heavy libraries behind lazy() (charts, rich-text editors)
      // are bundled at the start. Otherwise Vite finds them while a page is being
      // drawn, and loads the page again.
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        '@tiptap/extension-code',
        '@tiptap/extension-code-block',
        '@tiptap/extension-drag-handle-react',
        '@tiptap/extension-file-handler',
        '@tiptap/extension-image',
        '@tiptap/extension-table',
        '@tiptap/extension-text-align',
        '@tiptap/extension-text-style',
        '@tiptap/pm/tables',
      ],
    },

    build: {
      outDir: 'build',
      sourcemap: VITE_BUILD_SOURCEMAP === 'true' ? 'hidden' : false,
      chunkSizeWarningLimit: Infinity,
    },

    envPrefix: 'REACT_APP_',

    define: {
      'process.env': {
        IS_DEBUG_MODE,
        IS_DEV_ENV: mode === 'development' ? 'true' : 'false',
      },
    },
    css: {
      modules: {
        localsConvention: 'camelCaseOnly',
      },
      lightningcss: {
        exclude: Features.DirSelector,
      },
    },
    resolve: {
      tsconfigPaths: true,
      // The client is made beside the server, where there is no React.
      dedupe: ['react'],
      alias: [
        {
          find: /^scope$/,
          replacement: path.resolve(
            import.meta.dirname,
            '../server/client/live.ts',
          ),
        },
        // wyw-in-js 1.x resolves modules in its CSS evaluator via vite's
        // resolve.alias (not resolve.tsconfigPaths), so the `@/` and `~/`
        // tsconfig path aliases must be mirrored here.
        {
          find: /^@\//,
          replacement: path.resolve(import.meta.dirname, 'src/modules') + '/',
        },
        {
          find: /^~\//,
          replacement: path.resolve(import.meta.dirname, 'src') + '/',
        },
        {
          find: 'path',
          replacement: 'rollup-plugin-node-polyfills/polyfills/path',
        },
      ],
    },
  };
});
