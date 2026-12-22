import { Inject } from '@nestjs/common';

import { Command } from 'nest-commander';
import { isDefined } from 'twenty-shared/utils';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { fromDeleteObjectInputToFlatFieldMetadatasToDelete } from 'src/engine/metadata-modules/flat-object-metadata/utils/from-delete-object-input-to-flat-field-metadatas-to-delete.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { WorkspaceMigrationBuilderException } from 'src/engine/workspace-manager/workspace-migration/exceptions/workspace-migration-builder-exception';
import { WorkspaceMigrationValidateBuildAndRunService } from 'src/engine/workspace-manager/workspace-migration/services/workspace-migration-validate-build-and-run-service';

// Standard objects of the removed AI chat and workflows. Their tables go with them;
// core.agent, core.skill, core.workflow and core.workflowVersion keep their rows.
const REMOVED_OBJECT_UNIVERSAL_IDENTIFIERS = new Set([
  'fab0fff8-0c90-4116-9bb0-7dbc07392633',
  '9f2a5bf4-3a57-4e61-b561-eaf5a5b86973',
  'a043622a-48ef-426f-b55d-3fdcf4ae52f2',
  '63697477-8606-415e-86cb-be078d7fcf7e',
  '62d0354c-3b99-4769-b0f5-4e2651c2ca7d',
  '214bacb0-df89-494e-be42-e5b11c99cff6',
  '7d34e524-cbaf-4a53-b021-eb0313397f22',
  '20202020-62be-406c-b9ca-8caa50d51392',
  '20202020-3319-4234-a34c-7f3b9d2e4d1f',
  '20202020-d65d-4ab9-9344-d77bfb376a3d',
  '20202020-4e28-4e95-a9d7-6c00874f843c',
]);

const WORKFLOWS_NAVIGATION_FOLDER_UNIVERSAL_IDENTIFIER =
  '20202020-b007-4b07-8b07-c0aba11c0007';

const REMOVED_WIDGET_TYPES = new Set([
  'WORKFLOW',
  'WORKFLOW_VERSION',
  'WORKFLOW_RUN',
  'CHAT',
  'CHAT_THREADS',
]);

const REMOVED_PERMISSION_FLAG_KEYS = new Set([
  'WORKFLOWS',
  'AI',
  'AI_SETTINGS',
  'HTTP_REQUEST_TOOL',
  'CODE_INTERPRETER_TOOL',
]);

const isRemovedEngineComponentKey = (engineComponentKey: string) =>
  /WORKFLOW|AI_CHAT|^ASK_AI$|^GO_TO_RUNS$/.test(engineComponentKey);

@RegisteredWorkspaceCommand('2.54.0', 1796968786894)
@Command({
  name: 'upgrade:2-54:remove-ai-and-workflow-metadata',
  description:
    'Delete the AI chat and workflow objects and the menu items, layouts, flags and role targets that served them',
})
export class RemoveAiAndWorkflowMetadataCommand extends ProvisionedWorkspaceCommandRunner {
  @Inject(ApplicationService)
  private readonly applicationService: ApplicationService;

  @Inject(WorkspaceCacheService)
  private readonly workspaceCacheService: WorkspaceCacheService;

  @Inject(WorkspaceMigrationValidateBuildAndRunService)
  private readonly workspaceMigrationValidateBuildAndRunService: WorkspaceMigrationValidateBuildAndRunService;

  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    const {
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      flatIndexMaps,
      flatViewMaps,
      flatCommandMenuItemMaps,
      flatNavigationMenuItemMaps,
      flatPageLayoutMaps,
      flatPageLayoutTabMaps,
      flatPageLayoutWidgetMaps,
      flatPermissionFlagMaps,
      flatRolePermissionFlagMaps,
      flatRoleTargetMaps,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
      'flatViewMaps',
      'flatCommandMenuItemMaps',
      'flatNavigationMenuItemMaps',
      'flatPageLayoutMaps',
      'flatPageLayoutTabMaps',
      'flatPageLayoutWidgetMaps',
      'flatPermissionFlagMaps',
      'flatRolePermissionFlagMaps',
      'flatRoleTargetMaps',
    ]);

    const values = <T>(maps: { byUniversalIdentifier: Partial<Record<string, T>> }) =>
      Object.values(maps.byUniversalIdentifier).filter(isDefined);

    const removedObjects = values(flatObjectMetadataMaps).filter(
      ({ universalIdentifier }) =>
        REMOVED_OBJECT_UNIVERSAL_IDENTIFIERS.has(universalIdentifier),
    );
    const removedObjectIds = new Set(removedObjects.map(({ id }) => id));

    const objectDeletions = removedObjects.map(({ id }) =>
      fromDeleteObjectInputToFlatFieldMetadatasToDelete({
        deleteObjectInput: { id },
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
        flatIndexMaps,
        flatViewMaps,
      }),
    );
    const removedViewIds = new Set(
      objectDeletions.flatMap(({ flatViewToDelete }) =>
        flatViewToDelete.map(({ id }) => id),
      ),
    );

    const removedPageLayoutIds = new Set(
      values(flatPageLayoutMaps)
        .filter(
          ({ objectMetadataId }) =>
            isDefined(objectMetadataId) &&
            removedObjectIds.has(objectMetadataId),
        )
        .map(({ id }) => id),
    );
    const widgets = values(flatPageLayoutWidgetMaps);
    const removedWidgets = widgets.filter(({ type }) =>
      REMOVED_WIDGET_TYPES.has(type),
    );
    const removedWidgetIds = new Set(removedWidgets.map(({ id }) => id));
    const removedTabs = values(flatPageLayoutTabMaps).filter(
      ({ id, pageLayoutId }) =>
        removedPageLayoutIds.has(pageLayoutId) ||
        (widgets.some(({ pageLayoutTabId }) => pageLayoutTabId === id) &&
          widgets
            .filter(({ pageLayoutTabId }) => pageLayoutTabId === id)
            .every(({ id: widgetId }) => removedWidgetIds.has(widgetId))),
    );
    const removedTabIds = new Set(removedTabs.map(({ id }) => id));
    const widgetsToDelete = widgets.filter(
      ({ id, pageLayoutTabId }) =>
        removedWidgetIds.has(id) || removedTabIds.has(pageLayoutTabId),
    );

    const commandMenuItemsToDelete = values(flatCommandMenuItemMaps).filter(
      ({ engineComponentKey, availabilityObjectMetadataId, navigationTargetObjectMetadataId }) =>
        isRemovedEngineComponentKey(engineComponentKey) ||
        (isDefined(availabilityObjectMetadataId) &&
          removedObjectIds.has(availabilityObjectMetadataId)) ||
        (isDefined(navigationTargetObjectMetadataId) &&
          removedObjectIds.has(navigationTargetObjectMetadataId)),
    );

    const navigationMenuItems = values(flatNavigationMenuItemMaps);
    const navigationMenuItemsToDelete = navigationMenuItems.filter(
      ({ type, targetObjectMetadataId, viewId }) =>
        String(type) === 'AGENT_CHAT_CHANNEL' ||
        (isDefined(targetObjectMetadataId) &&
          removedObjectIds.has(targetObjectMetadataId)) ||
        (isDefined(viewId) && removedViewIds.has(viewId)),
    );
    const workflowsFolder = navigationMenuItems.find(
      ({ universalIdentifier, folderId }) =>
        universalIdentifier ===
          WORKFLOWS_NAVIGATION_FOLDER_UNIVERSAL_IDENTIFIER && !folderId,
    );

    if (
      isDefined(workflowsFolder) &&
      navigationMenuItems
        .filter(({ folderId }) => folderId === workflowsFolder.id)
        .every((item) => navigationMenuItemsToDelete.includes(item))
    ) {
      navigationMenuItemsToDelete.push(workflowsFolder);
    }

    const permissionFlagsToDelete = values(flatPermissionFlagMaps).filter(
      ({ key }) => REMOVED_PERMISSION_FLAG_KEYS.has(key),
    );
    const removedPermissionFlagIds = new Set(
      permissionFlagsToDelete.map(({ id }) => id),
    );
    const rolePermissionFlagsToDelete = values(
      flatRolePermissionFlagMaps,
    ).filter(({ permissionFlagId }) =>
      removedPermissionFlagIds.has(permissionFlagId),
    );

    // Agent assignments: the entity no longer maps agentId, so these hold no target.
    const roleTargetsToDelete = values(flatRoleTargetMaps).filter(
      ({ userWorkspaceId, apiKeyId }) =>
        !isDefined(userWorkspaceId) && !isDefined(apiKeyId),
    );

    const deletionCount =
      removedObjects.length +
      widgetsToDelete.length +
      removedTabs.length +
      commandMenuItemsToDelete.length +
      navigationMenuItemsToDelete.length +
      permissionFlagsToDelete.length +
      roleTargetsToDelete.length;

    if (deletionCount === 0) {
      return;
    }

    this.logger.log(
      `${options.dryRun ? '[DRY RUN] ' : ''}Workspace ${workspaceId}: deleting ${removedObjects.length} objects, ${widgetsToDelete.length} widgets, ${removedTabs.length} tabs, ${removedPageLayoutIds.size} layouts, ${commandMenuItemsToDelete.length} command menu items, ${navigationMenuItemsToDelete.length} navigation items, ${permissionFlagsToDelete.length} permission flags and ${roleTargetsToDelete.length} agent role targets`,
    );

    if (options.dryRun) {
      return;
    }

    const { twentyStandardFlatApplication } =
      await this.applicationService.findWorkspaceTwentyStandardAndCustomApplicationOrThrow(
        { workspaceId },
      );

    const toDelete = <T extends { universalIdentifier: string }>(
      flatEntities: T[],
    ) => ({
      flatEntityToCreate: [],
      flatEntityToDelete: [
        ...new Map(
          flatEntities.map((flatEntity) => [
            flatEntity.universalIdentifier,
            flatEntity,
          ]),
        ).values(),
      ],
      flatEntityToUpdate: [],
    });

    const result =
      await this.workspaceMigrationValidateBuildAndRunService.validateBuildAndRunWorkspaceMigration(
        {
          workspaceId,
          isSystemBuild: true,
          applicationUniversalIdentifier:
            twentyStandardFlatApplication.universalIdentifier,
          allFlatEntityOperationByMetadataName: {
            objectMetadata: toDelete(
              objectDeletions.map(
                ({ flatObjectMetadataToDelete }) => flatObjectMetadataToDelete,
              ),
            ),
            fieldMetadata: toDelete(
              objectDeletions.flatMap(
                ({ flatFieldMetadatasToDelete }) => flatFieldMetadatasToDelete,
              ),
            ),
            index: toDelete(
              objectDeletions.flatMap(({ flatIndexToDelete }) => flatIndexToDelete),
            ),
            view: toDelete(
              objectDeletions.flatMap(({ flatViewToDelete }) => flatViewToDelete),
            ),
            pageLayout: toDelete(
              values(flatPageLayoutMaps).filter(({ id }) =>
                removedPageLayoutIds.has(id),
              ),
            ),
            pageLayoutTab: toDelete(removedTabs),
            pageLayoutWidget: toDelete(widgetsToDelete),
            commandMenuItem: toDelete(commandMenuItemsToDelete),
            navigationMenuItem: toDelete(navigationMenuItemsToDelete),
            rolePermissionFlag: toDelete(rolePermissionFlagsToDelete),
            permissionFlag: toDelete(permissionFlagsToDelete),
            roleTarget: toDelete(roleTargetsToDelete),
          },
        },
      );

    if (result.status === 'fail') {
      throw new WorkspaceMigrationBuilderException(
        result,
        `Failed to remove AI and workflow metadata for workspace ${workspaceId}`,
      );
    }
  }
}
