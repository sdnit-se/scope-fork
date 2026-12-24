const { createTransformer } = require('@swc/jest');

// Vite finds the areas' files with import.meta.glob, which Jest does not have. Here the folders are read instead, when
// the module is loaded. A test can name another place where the areas are, in `AREAS`.
const readFolders = (source) =>
  source.replace(
    /import\.meta\.glob<.*?>\('\.\/\*\/([\w.]+)', \{[^}]*\}\)/s,
    (_, file) => `Object.fromEntries(
      require('node:fs').globSync('*/${file}', { cwd: globalThis.AREAS ?? __dirname }).sort().map((path) => {
        const module = require((globalThis.AREAS ?? __dirname) + '/' + path);
        return ['./' + path, module.default ?? module];
      }),
    )`,
  );

module.exports = {
  createTransformer: (options) => {
    const swc = createTransformer(options);

    return {
      ...swc,
      process: (source, ...rest) => swc.process(readFolders(source), ...rest),
      // Jest keeps what it has transformed, and asks here whether that still holds.
      getCacheKey: (source, ...rest) =>
        swc.getCacheKey(readFolders(source), ...rest),
    };
  },
};
