import { fileURLToPath } from 'node:url';

import {
  checkPublishReadiness,
  PublishCheckError,
} from './check-publish-readiness.mjs';

const packageDirectory = fileURLToPath(new URL('..', import.meta.url));

try {
  const { version, executable, bundleFileCount, templateFileCount, pins } =
    await checkPublishReadiness({ packageDirectory });
  const pinList = pins
    .map(({ name, version: pinnedVersion }) => `${name}@${pinnedVersion}`)
    .join(', ');

  console.log(`twenty ${version} is ready to publish:`);
  console.log(
    `  ${executable}, the app worker, ${bundleFileCount} bundle files and ${templateFileCount} template files are present`,
  );
  console.log(`  app init pins ${pinList}, all on npm`);
} catch (error) {
  if (error instanceof PublishCheckError) {
    console.error(`Publish check failed: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
