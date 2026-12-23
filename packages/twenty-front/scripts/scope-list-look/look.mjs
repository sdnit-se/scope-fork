import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

import { compare } from './compare.mjs';
import { checkKeyboard, checkListChoice } from './keyboard.mjs';
import { fling } from './fling.mjs';
import { seed, signIn } from './seed.mjs';
import { checkSearch } from './search.mjs';
import { checkSelection } from './selection.mjs';
import { checkSorts } from './sorts.mjs';
import { OUT, startStack } from './stack.mjs';

const command = process.argv[2] ?? 'check';
if (!['check', 'fling'].includes(command)) {
  console.error('usage: node look.mjs check|fling');
  process.exit(2);
}

const executablePath =
  process.env.CHROME_PATH ??
  process.env.CHROME_BIN ??
  ['/usr/bin/chromium', '/usr/sbin/chromium', '/usr/bin/chromium-browser'].find(
    existsSync,
  );
const stack = await startStack();
let isClean = true;
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath });
  const session = await signIn(browser, stack.origin);
  const views = await seed(session, {
    extraPeople: command === 'fling' ? 1200 : 0,
  });
  const run = {
    context: session.context,
    origin: stack.origin,
    views,
    out: OUT,
  };
  if (command === 'check') {
    await checkListChoice(run);
    const ticked = { ...views[0], key: 'companies-ticked', ticked: true };
    const focused = { ...views[0], key: 'companies-focused', focused: true };
    const compared = views.filter(({ key }) => key !== 'projects-no-columns');
    // Resetting Playwright's clock still hides navigation timing and gives new pages the same time origin.
    const { context: screenshots } = await signIn(browser, stack.origin);
    isClean = await compare({
      ...run,
      context: screenshots,
      views: [...compared, ticked, focused],
    });
    await screenshots.close();
    await checkKeyboard({ ...run, graphql: session.graphql });
    await checkSelection({ ...run, graphql: session.graphql });
    await checkSearch({ ...run, ...session });
    await checkSorts({ ...run, metadata: session.metadata });
    console.log(
      isClean
        ? 'The list matches the table outside the accepted regions.'
        : `The list differs from the table; screens, diffs and the stack's logs are in ${run.out}.`,
    );
  } else {
    await fling(run);
  }
} catch (error) {
  isClean = false;
  console.error(error);
} finally {
  await browser?.close();
  await stack.stop();
}
process.exit(isClean ? 0 : 1);
