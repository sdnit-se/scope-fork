import { readdirSync } from 'fs';
import { join } from 'path';

import { TWENTY_CURRENT_VERSION } from 'src/engine/core-modules/upgrade/constants/twenty-current-version.constant';
import { getRegisteredInstanceCommandMetadata } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { getRegisteredWorkspaceCommandMetadata } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { computeUpgradeTarget } from 'src/engine/core-modules/upgrade/utils/compute-upgrade-target.util';

const CURRENT_VERSION_FOLDER = join(
  __dirname,
  '../../../../../database/commands/upgrade-version-command',
  TWENTY_CURRENT_VERSION.split('.').slice(0, 2).join('-'),
);

type CommandFile = {
  name: string;
  kind: 'fast' | 'slow' | 'workspace';
  timestamp: number;
};

const readCommandFiles = (): CommandFile[] =>
  readdirSync(CURRENT_VERSION_FOLDER)
    .filter((file) => file.endsWith('.ts'))
    .flatMap((file) =>
      Object.values(
        require(join(CURRENT_VERSION_FOLDER, file)) as Record<string, unknown>,
      ),
    )
    .flatMap((exported): CommandFile[] => {
      if (typeof exported !== 'function') {
        return [];
      }

      const instance = getRegisteredInstanceCommandMetadata(exported);
      const workspace = getRegisteredWorkspaceCommandMetadata(exported);
      const metadata = instance ?? workspace;

      if (metadata === undefined) {
        return [];
      }

      return [
        {
          name: `${metadata.version}_${exported.name}_${metadata.timestamp}`,
          kind: instance?.type ?? 'workspace',
          timestamp: metadata.timestamp,
        },
      ];
    });

const newest = (commands: CommandFile[]) =>
  [...commands].sort((left, right) => right.timestamp - left.timestamp)[0]
    ?.name;

describe('computeUpgradeTarget', () => {
  it('names the commands the upgrade sequence runs last', () => {
    const commands = readCommandFiles();
    const slow = commands.filter((command) => command.kind === 'slow');

    expect(computeUpgradeTarget()).toEqual({
      instance: newest(
        slow.length > 0
          ? slow
          : commands.filter((command) => command.kind === 'fast'),
      ),
      workspace: newest(
        commands.filter((command) => command.kind === 'workspace'),
      ),
    });
  });
});
