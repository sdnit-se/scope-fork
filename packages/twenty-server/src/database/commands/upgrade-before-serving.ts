import { type INestApplication } from '@nestjs/common';

import { CommandShutdownService } from 'src/database/commands/command-runners/command-shutdown.service';
import { CronRegisterAllCommand } from 'src/database/commands/cron-register-all.command';
import { UpgradeCommand } from 'src/database/commands/upgrade-version-command/upgrade.command';
import { FlushCacheCommand } from 'src/engine/core-modules/cache-storage/commands/flush-cache.command';

export const upgradeBeforeServing = async (app: INestApplication) => {
  await app.init();

  if (process.env.DISABLE_DB_MIGRATIONS !== 'true') {
    const flushCache = app.get(FlushCacheCommand);

    await flushCache.run([]);
    await app
      .get(UpgradeCommand)
      .run([], {})
      .catch(() => process.exit(1));

    if (app.get(CommandShutdownService).isShutdownRequested()) {
      process.exit(1);
    }

    await flushCache.run([]);
  }

  if (process.env.DISABLE_CRON_JOBS_REGISTRATION !== 'true') {
    await app.get(CronRegisterAllCommand).run();
  }
};
