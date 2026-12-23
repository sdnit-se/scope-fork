// @ts-check
const globalCoverage = {
  exclude: ['src/generated/**/*'],
};

const modulesCoverage = {
  include: ['src/modules/**/*'],
  exclude: ['src/**/*.ts'],
};

const pagesCoverage = {
  exclude: ['src/generated/**/*', 'src/modules/**/*', 'src/**/*.ts'],
};

const performanceCoverage = {
  exclude: ['src/generated/**/*', 'src/modules/**/*', 'src/**/*.ts'],
};

const getCoverageConfig = () => {
  const storybookStoriesFolders = process.env.STORYBOOK_SCOPE;
  switch (storybookStoriesFolders) {
    case 'pages':
      return pagesCoverage;
    case 'modules':
      return modulesCoverage;
    case 'performance':
      return performanceCoverage;
    default:
      return globalCoverage;
  }
};

module.exports = getCoverageConfig();
