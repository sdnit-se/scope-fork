import { type CommandMenuContextApi } from 'twenty-shared/types';

import { type CommandMenuItemDefinition } from '@/command-menu-item/types/CommandMenuItemDefinition';
import { areas } from '~/areas/all';
import { word } from '~/areas/word';
import {
  CommandMenuItemAvailabilityType,
  EngineComponentKey,
} from '~/generated-metadata/graphql';

const AVAILABILITY = {
  everywhere: CommandMenuItemAvailabilityType.GLOBAL,
  kind: CommandMenuItemAvailabilityType.GLOBAL_OBJECT_CONTEXT,
  records: CommandMenuItemAvailabilityType.RECORD_SELECTION,
};

/** The areas' buttons that belong where the person is, after those that the server lists. */
export const areaButtons = (
  here: CommandMenuContextApi,
): CommandMenuItemDefinition[] =>
  areas
    .flatMap(({ buttons = [] }) => buttons)
    .filter(
      ({ kind, when }) =>
        (kind === undefined || kind === here.objectMetadataItem.nameSingular) &&
        (when === undefined || when(here)),
    )
    .map((areaButton, place) => ({
      __typename: 'CommandMenuItem',
      areaButton,
      id: areaButton.name,
      label: word(areaButton.label),
      availabilityType: AVAILABILITY[areaButton.place],
      isPinned: areaButton.shown === true,
      position: 1e9 + place,
      isActive: true,
      engineComponentKey: EngineComponentKey.FRONT_COMPONENT_RENDERER,
      universalIdentifier: null,
      applicationId: null,
      frontComponentId: null,
      frontComponent: null,
      icon: null,
      shortLabel: null,
      hotKeys: null,
      conditionalAvailabilityExpression: null,
      conditionalPinnedExpression: null,
      availabilityObjectMetadataId: null,
      navigationTargetObjectMetadataId: null,
      pageLayoutId: null,
      payload: null,
    }));
