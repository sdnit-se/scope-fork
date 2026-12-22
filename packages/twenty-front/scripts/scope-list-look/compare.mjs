import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

import { ACCEPTED_REGIONS } from './accepted-regions.mjs';

const WIDTH = 1440;
const HEIGHT = 900;
const TOLERANCE = 16;
const TILE = 40;

const differs = (a, b, i) =>
  Math.abs(a[i] - b[i]) > TOLERANCE ||
  Math.abs(a[i + 1] - b[i + 1]) > TOLERANCE ||
  Math.abs(a[i + 2] - b[i + 2]) > TOLERANCE;

const describe = (page, x, y) =>
  page.evaluate(
    ({ x, y }) => {
      const element = document.elementFromPoint(x, y);
      if (!element) return 'nothing';
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return [
        `<${element.tagName.toLowerCase()}> "${element.textContent.trim().slice(0, 24)}"`,
        `box ${box.left},${box.top} ${box.width}x${box.height}`,
        `font ${style.fontWeight} ${style.fontSize}/${style.lineHeight} spacing ${style.letterSpacing}`,
        `features ${style.fontFeatureSettings} kerning ${style.fontKerning} rendering ${style.textRendering} smoothing ${style.webkitFontSmoothing}`,
        `color ${style.color} stroke ${style.strokeWidth} transform ${style.transform}`,
      ].join(' · ');
    },
    { x, y },
  );

const searches = {
  'projects-sum': ['Launch', '158'],
  'opportunities-sum': ['Quagu', '438k'],
};

const trackRequests = (page) => {
  const pending = new Map();
  page.on('request', (request) => {
    if (!(request.headers().accept ?? '').includes('text/event-stream'))
      pending.set(request, Date.now());
  });
  for (const event of ['requestfinished', 'requestfailed'])
    page.on(event, (request) => pending.delete(request));
  page.pendingRequests = pending;
};

const settled = async (page) => {
  await page.waitForFunction(
    () =>
      document.fonts.status === 'loaded' &&
      [...document.images].every((image) => image.complete),
  );
  for (let previous, attempt = 0; attempt < 40; attempt++) {
    while (
      [...page.pendingRequests.values()].some(
        (sentAt) => Date.now() - sentAt < 10000,
      )
    )
      await new Promise((resolve) => setTimeout(resolve, 25));
    const shot = await page.screenshot();
    if (previous?.equals(shot)) return shot;
    previous = shot;
    await page.waitForTimeout(250);
  }
  throw new Error(`${page.url()}: the picture kept changing`);
};

const screen = async (page, origin, view, mode) => {
  const url = `${origin}/objects/${view.plural}?viewId=${view.viewId}&list=${mode}`;
  if (page.url() === 'about:blank' || view.ticked || view.focused) {
    await page.goto(url);
  } else {
    await page.evaluate((url) => {
      history.replaceState(history.state, '', url);
      window.dispatchEvent(
        new PopStateEvent('popstate', { state: history.state }),
      );
    }, url);
    await page.getByText(`Look: ${view.key}`, { exact: true }).waitFor();
  }
  await page
    .waitForFunction(
      (isList) =>
        document.querySelectorAll(
          isList
            ? '[data-scope-list-row]'
            : '[data-replay-ignore-mutations="true"]',
        ).length > 0,
      mode === 'scope',
      { timeout: 60000 },
    )
    .catch(() => {
      throw new Error(
        `${view.key}: the ${mode === 'scope' ? 'list' : 'table'} did not show`,
      );
    });
  if (view.key === 'people' || view.key === 'companies') {
    await page.waitForFunction(() => {
      const photos = document.querySelectorAll(
        'img[src*="/file/files-field/"]',
      );
      return (
        photos.length >= 3 &&
        [...photos]
          .slice(0, 3)
          .every(
            (image) =>
              image.complete &&
              image.naturalWidth === 32 &&
              image.getBoundingClientRect().top < innerHeight &&
              getComputedStyle(image).opacity === '1',
          )
      );
    });
  }
  if (view.focused) {
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    if (mode === 'scope') await page.locator('[data-scope-focus]').waitFor();
  }
  if (view.ticked) {
    await page.getByText('Select', { exact: true }).click();
    const boxes = page.getByLabel('Select row', { exact: true });
    await boxes.nth(1).click();
    await boxes.nth(3).click({ modifiers: ['Shift'] });
    await page.getByText('3 selected', { exact: true }).waitFor();
  }
  await page.mouse.move(5, HEIGHT - 5);
  let sum;
  if (searches[view.key]) {
    const selector =
      mode === 'scope' ? '[data-scope-list-footer]' : '.footer-cell';
    const cell = page.locator(selector).filter({ hasText: /Sum of .*\d/ });
    await cell.waitFor();
    sum = await cell.textContent();
  } else if (mode === 'scope') {
    assert.equal(await page.locator('[data-scope-list-footer]').count(), 0);
  }
  const shot = await settled(page);
  const regions = [];
  for (const region of ACCEPTED_REGIONS) {
    for (const box of await page.evaluate(region.find))
      regions.push({ name: region.name, ...box });
  }
  return { png: PNG.sync.read(shot), regions, sum };
};

export const compare = async ({ context, origin, views, out }) => {
  mkdirSync(out, { recursive: true });
  const compareTheme = async (theme) => {
    const lines = [];
    const log = (line) => lines.push(line);
    let isClean = true;
    const page = await context.newPage();
    trackRequests(page);
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/*', (route) =>
      route.request().url().startsWith(origin)
        ? route.continue()
        : route.abort(),
    );
    await screen(page, origin, views[0], 'table');
    await screen(page, origin, views[0], 'scope');
    for (const view of views) {
      const table = await screen(page, origin, view, 'table');
      const list = await screen(page, origin, view, 'scope');
      if (searches[view.key]) {
        assert.equal(list.sum, table.sum);
        const [search, expected] = searches[view.key];
        const input = page.getByPlaceholder('Search', { exact: true });
        await input.fill(search);
        await input.blur();
        await page
          .locator('[data-scope-list-footer]')
          .getByText(expected, { exact: true })
          .waitFor();
        log(
          `${view.key}: ${list.sum} in both, ${expected} for "${search}" in the list.`,
        );
      }
      const regions = [...table.regions, ...list.regions];
      const accepted = (x, y) =>
        regions.find(
          (r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom,
        );
      const diff = new PNG({ width: WIDTH, height: HEIGHT });
      const tiles = new Map();
      const acceptedByName = {};
      let failing = 0;
      let firstFailing;
      for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
          const i = (y * WIDTH + x) * 4;
          const isDifferent = differs(table.png.data, list.png.data, i);
          const region = isDifferent ? accepted(x, y) : undefined;
          if (isDifferent && region)
            acceptedByName[region.name] =
              (acceptedByName[region.name] ?? 0) + 1;
          if (isDifferent && !region) {
            failing++;
            firstFailing ??= { x, y };
            const tile = `${Math.floor(x / TILE) * TILE},${Math.floor(y / TILE) * TILE}`;
            tiles.set(tile, (tiles.get(tile) ?? 0) + 1);
          }
          const grey =
            table.png.data[i] * 0.3 +
            table.png.data[i + 1] * 0.59 +
            table.png.data[i + 2] * 0.11;
          diff.data[i] = isDifferent ? 255 : grey * 0.4 + 150;
          diff.data[i + 1] = isDifferent
            ? region
              ? 170
              : 0
            : grey * 0.4 + 150;
          diff.data[i + 2] = isDifferent ? 0 : grey * 0.4 + 150;
          diff.data[i + 3] = 255;
        }
      }
      const name = `${theme}-${view.key}`;
      writeFileSync(join(out, `${name}-diff.png`), PNG.sync.write(diff));
      const acceptedText = Object.entries(acceptedByName)
        .map(([region, count]) => `${count} in ${region}`)
        .join(', ');
      log(
        `${name.padEnd(26)} ${String(failing).padStart(6)} px differ outside accepted regions${acceptedText ? ` (accepted: ${acceptedText})` : ''}`,
      );
      if (failing > 0) {
        isClean = false;
        writeFileSync(
          join(out, `${name}-table.png`),
          PNG.sync.write(table.png),
        );
        writeFileSync(join(out, `${name}-list.png`), PNG.sync.write(list.png));
        const worst = [...tiles.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([tile, count]) => `${tile}: ${count}`)
          .join('; ');
        log(`  where (x,y of ${TILE} px tiles: pixels): ${worst}`);
        await screen(page, origin, view, 'table');
        const inTable = await describe(page, firstFailing.x, firstFailing.y);
        await screen(page, origin, view, 'scope');
        const inList = await describe(page, firstFailing.x, firstFailing.y);
        log(
          `  first at ${firstFailing.x},${firstFailing.y}, table: ${inTable}`,
        );
        log(`  first at ${firstFailing.x},${firstFailing.y}, list:  ${inList}`);
      }
    }
    await page.close();
    console.log(lines.join('\n'));
    return isClean;
  };
  await context.clock.setFixedTime(new Date(Date.now()));
  const results = await Promise.all(['light', 'dark'].map(compareTheme));
  // Playwright's frozen screenshot time would also apply to edits and polls on subsequent pages.
  await context.clock.setSystemTime(new Date());
  return results.every(Boolean);
};
