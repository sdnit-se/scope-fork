import { execSync } from 'node:child_process';

// One test uses the built package, so it is to be as the source is now.
execSync('bun run --silent packages', {
  cwd: `${import.meta.dirname}/../..`,
  stdio: ['ignore', 2, 2],
});

const jestConfig = {
  silent: true,
  displayName: 'twenty-shared',
  testMatch: ['<rootDir>/src/**/*.{test,spec}.{ts,tsx}'],
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.setup.ts'],
  transformIgnorePatterns: ['/node_modules/(?!(@lingui|@messageformat)/)'],
  transform: {
    '^.+\\.(m?js|[tj]sx?)$': [
      '@swc/jest',
      {
        jsc: {
          parser: {
            syntax: 'typescript',
            tsx: true,
            decorators: true,
          },
          transform: {
            react: { runtime: 'automatic' },
            decoratorMetadata: true,
          },
        },
      },
    ],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(jpg|jpeg|png|gif|webp|svg|svg\\?react)$':
      '<rootDir>/__mocks__/imageMockShared.js',
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  cacheDirectory: '../../node_modules/.cache/jest',
  maxWorkers: 2,
  coverageDirectory: './coverage',
};

export default jestConfig;
