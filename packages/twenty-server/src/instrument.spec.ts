import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

it('keeps mail sorting callback queries out of Sentry errors, transactions, spans and later breadcrumbs', () => {
  const script = `
    const Sentry = require('@sentry/node');
    const envelopes = [];
    const init = Sentry.init;
    Sentry.init = options => init({
      ...options,
      dsn: 'http://fixture@127.0.0.1:1/1',
      tracesSampler: () => 1,
      transport: () => ({
        send: async envelope => {
          envelopes.push(envelope);
          return { statusCode: 200 };
        },
        flush: async () => true,
      }),
    });
    require('./src/instrument.ts');
    const server = require('node:http').createServer((request, response) => {
      const url = request.url;
      const attributes = { 'url.full': url, 'url.query': url.split('?')[1] };
      Sentry.startSpan({ name: url, attributes }, () => {
        Sentry.captureException(new Error('callback failed'));
        response.writeHead(500).end();
      });
    });
    server.listen(0, '127.0.0.1', async () => {
      const base = 'http://127.0.0.1:' + server.address().port;
      for (const path of [
        '/rest/metadata/mail-sorting/google?code=privateCode&state=privateState',
        '/rest/metadata/other?visible=yes',
      ]) {
        const response = await fetch(base + path);
        await response.text();
      }
      server.close();
      await Sentry.close(3000);
      process.stdout.write(JSON.stringify(envelopes));
    });
  `;
  const output = execFileSync(
    process.execPath,
    ['-r', 'tsx/cjs', '-r', 'tsconfig-paths/register', '-e', script],
    {
      cwd: join(__dirname, '..'),
      env: {
        NODE_ENV: 'test',
        EXCEPTION_HANDLER_DRIVER: 'SENTRY',
        SENTRY_TRACES_SAMPLE_RATE: '1',
        SENTRY_PROFILES_SAMPLE_RATE: '0',
      },
      encoding: 'utf8',
      timeout: 10000,
    },
  );
  expect(output).not.toMatch(/privateCode|privateState/);
  expect(output).toContain('visible=yes');
  type Item = [
    { type: string },
    { request?: { url?: string }; spans?: { description: string }[] },
  ];
  const envelopes: [unknown, Item[]][] = JSON.parse(output);
  const items = envelopes
    .flatMap(([, items]) => items)
    .filter(([, item]) =>
      item.request?.url?.endsWith('/rest/metadata/mail-sorting/google'),
    );
  expect(items.map(([header]) => header.type).sort()).toEqual([
    'event',
    'transaction',
  ]);
  const spans = items.flatMap(([, item]) => item.spans ?? []);
  expect(spans.map((span) => span.description)).toContain(
    '/rest/metadata/mail-sorting/google',
  );
});
