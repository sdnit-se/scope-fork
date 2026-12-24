#!/usr/bin/env bun
// Looks at a page the way a colleague sees it, without a window. `start` starts all that it needs:
//
//     ./start company -- front/look.ts /objects/companies
//     ./start company -- front/look.ts /objects/people --as recruiter --wide 390 'await page.getByText("Kim Lund").click()' 'await page.keyboard.press("Escape")'
//
// Another Scope than the one that `start` has is looked at with a session of one's own there, which stands alone in a file, and with the
// address that leads to a copy of it, where there is one that a cookie tells the browser of:
//
//     bun front/look.ts /objects/companies --at https://crm.example.com --session FILE --by /trial
//
// `--as` is the beginning of a colleague's address, and `nobody` is somebody who is not signed in. Each text after the address is done to the page (Playwright's `page`), and after each one there is a picture in .look/. It says what the page
// reads, and what went wrong in it.
import { readFileSync } from 'node:fs';

import { chromium, type Request } from 'playwright-core';

const args = process.argv.slice(2);
const said = (name: string, usual: string) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? usual : args.splice(at, 2)[1];
};
const [as, wide, high, dark] = [
  said('as', 'seller'),
  Number(said('wide', '1400')),
  Number(said('high', '900')),
  said('look', 'light'),
];
const [at, session, by] = [
  said('at', process.env.SCREENS ?? ''),
  said('session', ''),
  said('by', ''),
];
const [address = '/', ...steps] = args;
const to = `${import.meta.dir}/../.look/`;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({
  viewport: { width: wide, height: high },
  colorScheme: dark === 'dark' ? 'dark' : 'light',
  locale: 'sv-SE',
  timezoneId: 'Europe/Stockholm',
});
const wrong = new Set<string>();
page.on('pageerror', (error) => wrong.add(`error: ${error.message}`));
page.on('console', (one) => {
  // Nobody writes while it looks, so it does without Vite's line for that.
  if (/websocket/i.test(one.text())) return;
  if (['error', 'warning'].includes(one.type()))
    wrong.add(`${one.type()}: ${one.text().slice(0, 300)}`);
});
page.on('response', (one) => {
  if (one.status() >= 400)
    wrong.add(
      `${one.status()}: ${one.url()} ${one.request().postData()?.slice(0, 200) ?? ''}`,
    );
});
const open = new Set<Request>();
page.on('request', (one) => open.add(one));
page.on('requestfinished', (one) => open.delete(one));
page.on('requestfailed', (one) => open.delete(one));
if (as !== 'nobody')
  await page
    .context()
    .addCookies([
      session === ''
        ? { name: 'twenty-session', value: `start-${as}`, url: at }
        : {
            name: '__Host-twenty-session',
            value: readFileSync(session, 'utf8').trim(),
            url: at,
            secure: true,
            httpOnly: true,
          },
    ]);

const picture = async (n: number) => {
  // Until nothing has been on its way for a second, or for half a minute at most.
  for (let still = 0, waited = 0; still < 10 && waited < 300; waited++) {
    await page.waitForTimeout(100);
    still = [...open].some((one) => !one.url().endsWith('/live'))
      ? 0
      : still + 1;
  }
  await page.screenshot({ path: `${to}${n}.png` });
};
// Chromium drops what it is loading whenever a container comes or goes on the machine, so all but the stream is fetched for it.
await page.route(
  (url) => url.pathname !== '/live',
  async (one) =>
    one
      .fulfill({ response: await one.fetch({ maxRedirects: 0 }) })
      .catch(() => {}),
);
if (by !== '') await page.goto(at + by, { waitUntil: 'commit' });
await page.goto(at + address, { timeout: 120_000 });
await page
  .waitForFunction(
    () => document.querySelector('#root')?.textContent,
    undefined,
    { timeout: 60_000 },
  )
  .catch(() => {});
await picture(0);
for (const [n, step] of steps.entries()) {
  const answer = await new Function(
    'page',
    `return (async () => { ${step} })()`,
  )(page).catch((e: Error) => wrong.add(`step ${n + 1}: ${e.message}`));
  if (answer !== undefined && !(answer instanceof Set)) console.log(answer);
  await picture(n + 1);
}
console.log(
  `${new URL(page.url()).pathname}${new URL(page.url()).search}\n${await page.innerText('body')}\n`,
);
for (const one of wrong) console.log(one);
await browser.close();
