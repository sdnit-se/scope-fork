const { createTransformer } = require('@swc/jest');

// Vite finds the areas' files with import.meta.glob, which Jest does not have. Here the folders are read instead, when
// the module is loaded.
const read = (file) => `Object.fromEntries(
  require('node:fs').globSync('*/${file}', { cwd: __dirname }).sort().map((path) => {
    const module = require('./' + path);
    return ['./' + path, module.default ?? module];
  }),
)`;

module.exports = {
  createTransformer: (options) => {
    const swc = createTransformer(options);

    return {
      ...swc,
      process: (source, ...rest) =>
        swc.process(
          source.replace(
            /import\.meta\.glob<.*?>\('\.\/\*\/([\w.]+)', \{[^}]*\}\)/s,
            (_, file) => read(file),
          ),
          ...rest,
        ),
    };
  },
};
