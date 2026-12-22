const FLINGS = [
  ['fast down', 400],
  ['fast up', -400],
];

const flingOnce = async (page, origin, view, mode) => {
  await page.goto(
    `${origin}/objects/${view.plural}?viewId=${view.viewId}&list=${mode}`,
  );
  await page.waitForFunction(
    () =>
      document.querySelectorAll(
        '[data-replay-ignore-mutations="true"], [data-scope-list-row]',
      ).length > 20,
    null,
    { timeout: 60000 },
  );
  await page.waitForTimeout(6000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.mouse.move(800, 500);
  const results = [];
  for (const [name, deltaY] of FLINGS) {
    await page.evaluate(() => {
      window.__frames = [];
      const sample = () => {
        window.__frames.push(performance.now());
        window.__raf = requestAnimationFrame(sample);
      };
      sample();
    });
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, deltaY);
      await page.waitForTimeout(16);
    }
    const frames = await page.evaluate(() => {
      cancelAnimationFrame(window.__raf);
      return window.__frames;
    });
    const gaps = frames
      .slice(1)
      .map((time, i) => time - frames[i])
      .sort((a, b) => a - b);
    results.push(
      `${name} ${Math.round(gaps[Math.floor(0.95 * (gaps.length - 1))])} ms`,
    );
    await page.waitForTimeout(3000);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return results.join(', ');
};

export const fling = async ({ context, origin, views }) => {
  const view = views.find((candidate) => candidate.key === 'people');
  const page = await context.newPage();
  for (const [mode, label] of [
    ['table', 'table'],
    ['scope', 'list '],
  ]) {
    for (let run = 1; run <= 3; run++) {
      console.log(
        `${label} run ${run}, slowest 5 % of frames at 4× CPU: ${await flingOnce(page, origin, view, mode)}`,
      );
    }
  }
  await page.close();
};
