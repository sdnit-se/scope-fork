const { transformSync } = require('@swc/core');
const { createTransformer } = require('@swc/jest');
const { compileModule } = require('svelte/compiler');

// A module of Svelte's own: first without its types, then as Svelte reads it, and then like any other.
const read = (source, filename) =>
  compileModule(
    transformSync(source, {
      jsc: { parser: { syntax: 'typescript' }, target: 'es2022' },
    }).code,
    { generate: 'client', filename },
  ).js.code;

module.exports = {
  createTransformer: (options) => {
    const swc = createTransformer(options);

    return {
      ...swc,
      process: (source, filename, ...rest) =>
        swc.process(read(source, filename), filename, ...rest),
      getCacheKey: (source, filename, ...rest) =>
        swc.getCacheKey(`svelte ${source}`, filename, ...rest),
    };
  },
};
