import { execSync } from 'node:child_process';

// Whoever starts Jest gets the packages and the words as they are now.
execSync('bun run --silent packages', {
  cwd: import.meta.dirname,
  // As for everybody else, or the next build would take along what was made for tests.
  env: { ...process.env, NODE_ENV: 'production' },
  stdio: ['ignore', 2, 2],
});

const isCI = process.env.CI === 'true';

process.env.TZ = 'GMT';
process.env.LC_ALL = 'en_US.UTF-8';
const swcOptions = {
  jsc: {
    parser: { syntax: 'typescript', tsx: true },
    transform: { react: { runtime: 'automatic' } },
    experimental: { plugins: [['@lingui/swc-plugin', {}]] },
  },
};

const jestConfig = {
  ...(isCI && { reporters: ['./jest-failures-only-reporter.cjs'] }),
  displayName: 'front',
  testMatch: ['<rootDir>/src/**/*.{test,spec}.{js,ts,tsx}'],
  setupFilesAfterEnv: ['./setupTests.ts'],
  testEnvironment: 'jsdom',
  testEnvironmentOptions: {},

  transformIgnorePatterns: [
    '/node_modules/(?!(twenty-ui|@lingui|@messageformat|apollo-upload-client|extract-files|is-plain-obj|@preact/signals-core|svelte|esm-env|marked|ai|@ai-sdk|@workflow)/.*)',
    '/packages/',
  ],
  transform: {
    '/src/areas/(all|swedish)\\.ts$': ['./jest-glob.cjs', swcOptions],
    '\\.svelte\\.ts$': ['./jest-svelte.cjs', swcOptions],
    '^.+\\.(ts|js|tsx|jsx|mjs)$': ['@swc/jest', swcOptions],
  },
  moduleNameMapper: {
    '\\.(jpg|jpeg|png|gif|webp|svg|svg\\?react)$':
      '<rootDir>/__mocks__/imageMockFront.js',
    '\\.css$': '<rootDir>/__mocks__/styleMock.js',
    '\\?worker$': '<rootDir>/__mocks__/workerMock.js',
    '^scope$': '<rootDir>/../server/client/live.ts',
    '^react$': '<rootDir>/node_modules/react',
    '^@/(.*)$': '<rootDir>/src/modules/$1',
    '^~/(.*)$': '<rootDir>/src/$1',
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  collectCoverageFrom: ['<rootDir>/src/**/*.ts'],
  coveragePathIgnorePatterns: [
    'states/.+State.ts$',
    'states/selectors/*',
    'contexts/.+Context.ts',
    'testing/*',
    'tests/*',
    'config/*',
    'graphql/queries/*',
    'graphql/mutations/*',
    'graphql/subscriptions/*',
    'graphql/fragments/*',
    'types/*',
    'constants/*',
    'generated-metadata/*',
    'generated/*',
    '__stories__/*',
    'display/icon/index.ts',
  ],
  coverageDirectory: './coverage',
  cacheDirectory: './node_modules/.cache/jest',
  maxWorkers: 3,
  workerIdleMemoryLimit: '512MB',
  errorOnDeprecated: true,
  testTimeout: 30000,
};

export default jestConfig;
