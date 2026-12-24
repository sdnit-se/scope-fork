// What Vite finds when the invented areas stand where the real ones do. The test beside it reads what this prints.
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const here = '/src/areas/__tests__/';
const vite = await createServer({
  server: { middlewareMode: true, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  plugins: [
    {
      name: 'invented-areas',
      enforce: 'pre',
      resolveId: (id) => (id.startsWith(here) ? process.cwd() + id : undefined),
      load: (id) =>
        /__tests__.(all|swedish).ts$/.test(id)
          ? readFileSync(id.replace('__tests__/', ''), 'utf8')
          : undefined,
    },
  ],
});
const { areas } = await vite.ssrLoadModule(here + 'all.ts');
const { swedish } = await vite.ssrLoadModule(here + 'swedish.ts');
const page = (await vite.transformRequest(here + 'ponds/Pond.tsx')).code;
process.stdout.write(
  '\n' + JSON.stringify({ areas, swedish: Object.values(swedish({})), page }),
);
await vite.close();
