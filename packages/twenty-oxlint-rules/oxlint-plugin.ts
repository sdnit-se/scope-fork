import { definePlugin } from '@oxlint/plugins';

import {
  rule as applicationTargetGuards,
  RULE_NAME as applicationTargetGuardsName,
} from './rules/application-target-guards';
import {
  rule as graphqlResolversShouldBeGuarded,
  RULE_NAME as graphqlResolversShouldBeGuardedName,
} from './rules/graphql-resolvers-should-be-guarded';
import {
  rule as noDataMutationInFastInstanceCommand,
  RULE_NAME as noDataMutationInFastInstanceCommandName,
} from './rules/no-data-mutation-in-fast-instance-command';
import {
  rule as noIcuEscapingApostrophe,
  RULE_NAME as noIcuEscapingApostropheName,
} from './rules/no-icu-escaping-apostrophe';
import {
  rule as noJotaiStoreInSelector,
  RULE_NAME as noJotaiStoreInSelectorName,
} from './rules/no-jotai-store-in-selector';
import {
  rule as noRuntimeImportFromUpgradeCommand,
  RULE_NAME as noRuntimeImportFromUpgradeCommandName,
} from './rules/no-runtime-import-from-upgrade-command';
import {
  rule as noWindowOpen,
  RULE_NAME as noWindowOpenName,
} from './rules/no-window-open';
import {
  rule as preferWorkspaceScopedRepository,
  RULE_NAME as preferWorkspaceScopedRepositoryName,
} from './rules/prefer-workspace-scoped-repository';
import {
  rule as restApiMethodsShouldBeGuarded,
  RULE_NAME as restApiMethodsShouldBeGuardedName,
} from './rules/rest-api-methods-should-be-guarded';

export default definePlugin({
  meta: { name: 'twenty' },
  rules: {
    [applicationTargetGuardsName]: applicationTargetGuards,
    [graphqlResolversShouldBeGuardedName]: graphqlResolversShouldBeGuarded,
    [noDataMutationInFastInstanceCommandName]:
      noDataMutationInFastInstanceCommand,
    [noIcuEscapingApostropheName]: noIcuEscapingApostrophe,
    [noJotaiStoreInSelectorName]: noJotaiStoreInSelector,
    [noRuntimeImportFromUpgradeCommandName]: noRuntimeImportFromUpgradeCommand,
    [noWindowOpenName]: noWindowOpen,
    [preferWorkspaceScopedRepositoryName]: preferWorkspaceScopedRepository,
    [restApiMethodsShouldBeGuardedName]: restApiMethodsShouldBeGuarded,
  },
});
