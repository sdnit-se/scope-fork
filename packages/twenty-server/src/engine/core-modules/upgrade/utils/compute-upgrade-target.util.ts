import { type DiscoveryService } from '@nestjs/core';

import { InstanceCommandProviderModule } from 'src/database/commands/upgrade-version-command/instance-command-provider.module';
import { WorkspaceCommandProviderModule } from 'src/database/commands/upgrade-version-command/workspace-command-provider.module';
import { UpgradeCommandRegistryService } from 'src/engine/core-modules/upgrade/services/upgrade-command-registry.service';
import { UpgradeSequenceReaderService } from 'src/engine/core-modules/upgrade/services/upgrade-sequence-reader.service';
import { isDefined } from 'twenty-shared/utils';

export type UpgradeTarget = {
  instance: string;
  workspace: string;
};

type ModuleEntry =
  | Function
  | {
      module?: Function;
      forwardRef?: () => Function;
      imports?: ModuleEntry[];
      providers?: unknown[];
    };

const collectProviderClasses = (
  entry: ModuleEntry,
  seen: Set<unknown>,
  classes: Set<Function>,
): void => {
  const moduleClass =
    typeof entry === 'function'
      ? entry
      : (entry.forwardRef?.() ?? entry.module);

  if (seen.has(entry) || (isDefined(moduleClass) && seen.has(moduleClass))) {
    return;
  }

  seen.add(entry);

  if (isDefined(moduleClass)) {
    seen.add(moduleClass);
  }

  const dynamic = typeof entry === 'function' ? {} : entry;
  const imports: ModuleEntry[] = [
    ...((isDefined(moduleClass) &&
      Reflect.getMetadata('imports', moduleClass)) ||
      []),
    ...(dynamic.imports ?? []),
  ];
  const providers: unknown[] = [
    ...((isDefined(moduleClass) &&
      Reflect.getMetadata('providers', moduleClass)) ||
      []),
    ...(dynamic.providers ?? []),
  ];

  for (const provider of providers) {
    if (typeof provider === 'function') {
      classes.add(provider);
    }
  }

  for (const imported of imports) {
    if (isDefined(imported)) {
      collectProviderClasses(imported, seen, classes);
    }
  }
};

export const computeUpgradeTarget = (): UpgradeTarget => {
  const classes = new Set<Function>();
  const seen = new Set<unknown>();

  for (const module of [
    InstanceCommandProviderModule,
    WorkspaceCommandProviderModule,
  ]) {
    collectProviderClasses(module, seen, classes);
  }

  const discoveryService = {
    getProviders: () =>
      [...classes].map((metatype) => ({
        metatype,
        instance: Object.create(metatype.prototype),
      })),
  } as unknown as DiscoveryService;

  const registry = new UpgradeCommandRegistryService(discoveryService);

  registry.onModuleInit();

  const reader = new UpgradeSequenceReaderService(registry);
  const instanceSteps = reader.getUpgradeStepNames({
    'fast-instance': true,
    'slow-instance': true,
  });
  const workspaceSteps = reader.getUpgradeStepNames({ workspace: true });
  const instance = instanceSteps[instanceSteps.length - 1];
  const workspace = workspaceSteps[workspaceSteps.length - 1];

  if (!isDefined(instance) || !isDefined(workspace)) {
    throw new Error(
      'The upgrade sequence has no instance or no workspace command',
    );
  }

  return { instance, workspace };
};
