// The browser that a program looks with. Chromium is the one of this machine. `firefox` and `webkit`, which is what Safari is and everything on
// an iPhone, come from Playwright's own container, since WebKit wants the libraries of Ubuntu.
//
//     --browser=webkit             as new as Playwright has it
//     --browser=webkit@1.54.2      the one of another Playwright. That one has Safari 26.0 and Firefox 140, the oldest that Scope has to work in
import { existsSync } from 'node:fs';
import { dirname } from 'node:path';

import type {
  Browser,
  BrowserContext,
  BrowserContextOptions,
  LaunchOptions,
} from 'playwright-core';

type Playwright = typeof import('playwright-core');

/** Playwright as whoever has been started has it, or another version of it. */
const playwright = async (version: string) => {
  const cache = `${process.env.XDG_CACHE_HOME ?? `${process.env.HOME}/.cache`}/scope-playwright/${version}`;
  if (version !== '' && !existsSync(`${cache}/node_modules`))
    await Bun.$`mkdir -p ${cache} && cd ${cache} && bun add --silent playwright-core@${version}`;
  const at = dirname(
    Bun.resolveSync(
      'playwright-core/package.json',
      version === '' ? dirname(Bun.main) : cache,
    ),
  );
  const all: Playwright = await import(`${at}/index.mjs`);

  return { at, all, version: version || (await Bun.file(`${at}/package.json`).json()).version };
};

export const launch = async (
  named = 'chromium',
  options: LaunchOptions = {},
): Promise<Browser> => {
  const [name, wanted = ''] = named.split('@');
  const { at, all, version } = await playwright(wanted);
  if (name !== 'firefox' && name !== 'webkit')
    return await all.chromium.launch({
      executablePath: process.env.CHROMIUM,
      ...options,
    });

  // It ends with whoever has started it, however that ends, since nothing holds its input open any more.
  const server = Bun.spawn(
    ['docker', 'run', '--rm', '--interactive', '--init', '--network=host', '--ipc=host', `--volume=${at}:/playwright:ro`, `mcr.microsoft.com/playwright:v${version}-noble`,
      'bash', '-c', 'node /playwright/cli.js run-server --host 127.0.0.1 --port 0 & cat'],
    { stdin: 'pipe', stdout: 'pipe', stderr: 'inherit' },
  );
  let said = '';
  for await (const part of server.stdout) {
    said += new TextDecoder().decode(part);
    const address = /ws:\/\/\S+/.exec(said)?.[0];
    if (!address) continue;
    const browser = await all[name].connect(address, {
      headers: { 'x-playwright-launch-options': JSON.stringify({
        // Without this no page of it may read what has been copied.
        firefoxUserPrefs: { 'dom.events.testing.asyncClipboard': true },
      }) },
    });
    browser.on('disconnected', () => void server.stdin.end());

    return browser;
  }
  throw new Error(`Playwright's container has not started: ${said}`);
};

/** What a browser of its own is like on somebody's phone: an iPhone in WebKit, and an Android in the others. */
export const phone = (browser: Browser): BrowserContextOptions => {
  const kind = browser.browserType().name(), size = { viewport: { width: 390, height: 844 }, hasTouch: true };
  if (kind === 'firefox')
    return { ...size, userAgent: `Mozilla/5.0 (Android 15; Mobile; rv:${browser.version()}) Gecko/${browser.version()} Firefox/${browser.version()}` };

  return {
    ...size,
    isMobile: true,
    ...(kind === 'webkit' && {
      deviceScaleFactor: 3,
      userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${browser.version()} Mobile/15E148 Safari/604.1`,
    }),
  };
};

/**
 * Runs in every page of WebKit. On a Mac and an iPhone a press on a button or a link does not give it the keyboard, and whoever had it loses it.
 * WebKit does otherwise on Linux.
 */
const pressesLikeMac = () => {
  const PRESSED =
    'a[href], button, input:is([type=button], [type=checkbox], [type=file], [type=radio], [type=submit])';
  let begun: MouseEvent | undefined;
  const end = () => {
    const event = begun;
    begun = undefined;
    if (!event || event.defaultPrevented) return;
    const pressed = (event.target as Element).closest(PRESSED);
    if (!pressed || pressed.hasAttribute('tabindex')) return;
    // What is kept from getting the keyboard this way is not dragged either.
    if (pressed.closest('[draggable=true]')) return;
    event.preventDefault();
    const around = pressed.parentElement?.closest<HTMLElement>('[tabindex]');
    if (around) around.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur();
  };
  window.addEventListener(
    'mousedown',
    (event) => {
      begun = event;
      // When all have heard it, or as soon as somebody keeps it from the rest.
      for (const name of ['stopPropagation', 'stopImmediatePropagation'] as const)
        event[name] = () => {
          Event.prototype[name].call(event);
          queueMicrotask(end);
        };
    },
    true,
  );
  window.addEventListener('mousedown', end);
};

/** Has a browser be as it is on somebody's desk, for whoever opens a page in it. Each has to be asked for something else to read what is copied. */
export const settle = async (context: BrowserContext) => {
  const kind = context.browser()?.browserType().name();
  if (kind === 'webkit') await context.addInitScript(pressesLikeMac);
  if (kind !== 'firefox')
    await context.grantPermissions(['clipboard-read', ...(kind === 'chromium' ? ['clipboard-write'] : [])]);
};
