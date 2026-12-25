#!/usr/bin/env bun
// Looks at a page the way a colleague sees it, without a window. `start` starts all that it needs:
//
//     ./start company -- front/look.ts /objects/companies
//     ./start company -- front/look.ts /objects/people --as recruiter --wide 390 'await page.getByText("Kim Lund").click()' 'await page.keyboard.press("Escape")'
//
// `--browser webkit` is Safari, and `firefox` Firefox, on a phone too when it is narrow. See browser.ts.
//
// Another Scope than the one that `start` has is looked at with a session of one's own there, which stands alone in a file, and with the
// address that leads to a copy of it, where there is one that a cookie tells the browser of:
//
//     bun front/look.ts /objects/companies --at https://crm.example.com --session FILE --by /trial
//
// `--as` is the beginning of a colleague's address, and `nobody` is somebody who is not signed in. Each text after the address is done to the page (Playwright's `page`), and after each one there is a picture in .look/. It says what the page
// reads, and what went wrong in it.
import { readFileSync } from 'node:fs';

import { type Request } from 'playwright-core';

import { launch, phone, settle } from './browser.ts';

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
const named = said('browser', 'chromium');
const [address = '/', ...steps] = args;
const to = `${import.meta.dir}/../.look/`;

const browser = await launch(named, {
  args: ['--no-sandbox'],
  // Its clock is that of the Scope that `start` has, wherever that has been moved.
  env: { ...process.env, LD_PRELOAD: process.env.MOVER ?? '' },
});
const mine = await browser.newContext({
  // Whoever has only made a window of Chromium narrow goes on seeing what it is like with a mouse.
  ...(wide < 500 && named !== 'chromium' && phone(browser)),
  viewport: { width: wide, height: high },
  colorScheme: dark === 'dark' ? 'dark' : 'light',
  locale: 'sv-SE',
  timezoneId: 'Europe/Stockholm',
});
await settle(mine);
const page = await mine.newPage();
const wrong = new Set<string>();
page.on('pageerror', (error) => wrong.add(`error: ${error.message}`));
page.on('console', (one) => {
  // Nobody writes while it looks, so it does without Vite's line for that. The rest is what Safari and Firefox say of what they do without.
  if (/websocket|"interactive-widget"|'unsafe-eval'|microtasks/i.test(one.text())) return;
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
// The stand's own door lets them in, and at another place the session that is given.
if (session !== '')
  await mine.addCookies([
    {
      name: '__Host-twenty-session',
      value: readFileSync(session, 'utf8').trim(),
      url: at,
      secure: true,
      httpOnly: true,
    },
  ]);
else if (as !== 'nobody')
  await mine.request.get(`${process.env.CONTROL}/in?pass=start-${as}&to=/`, {
    maxRedirects: 0,
  });

const picture = async (n: number) => {
  // Until nothing has been on its way for a second, or for half a minute at most.
  for (let still = 0, waited = 0; still < 10 && waited < 300; waited++) {
    await page.waitForTimeout(100);
    still = [...open].some((one) => new URL(one.url()).pathname !== '/live')
      ? 0
      : still + 1;
  }
  await page.screenshot({ path: `${to}${n}.png` });
};
// Chromium drops what it is loading whenever a container comes or goes on the machine, so all but the stream is fetched for it.
await page.route(
  (url) => browser.browserType().name() === 'chromium' && url.pathname !== '/live',
  (one) =>
    one
      .fetch({ maxRedirects: 0, timeout: 20_000 })
      .then((response) => one.fulfill({ response }))
      .catch(() => one.abort())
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
// The page is there, so what a step looks for is there too, or not at all. Then the steps after it are left, and what there is to press is said.
page.setDefaultTimeout(4_000);
for (const [n, step] of steps.entries()) {
  try {
    const answer = await new Function(
      'page',
      `return (async () => { ${step} })()`,
    )(page);
    if (answer !== undefined) console.log(answer);
  } catch (error) {
    wrong.add(`step ${n + 1}: ${(error as Error).message}`);
    wrong.add(
      `What is there:\n${await page.locator('body').ariaSnapshot().then((all) => all.split('\n').filter((one) => /- (button|link|textbox|combobox|checkbox|switch|tab|menuitem|option|heading)/.test(one)).map((one) => one.trim()).join('\n'))}`,
    );
    process.exitCode = 1;
    await picture(n + 1);
    break;
  }
  await picture(n + 1);
}
console.log(
  `${new URL(page.url()).pathname}${new URL(page.url()).search}\n${await page.innerText('body')}\n`,
);
for (const one of wrong) console.log(one);
await browser.close();
