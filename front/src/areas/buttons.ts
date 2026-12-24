import { type CommandMenuContextApi } from 'twenty-shared/types';

import { areas } from '~/areas/all';
import { word } from '~/areas/word';
import {
  CommandMenuItemAvailabilityType,
  type CommandMenuItemFieldsFragment,
  EngineComponentKey,
} from '~/generated-metadata/graphql';

const AVAILABILITY = {
  everywhere: CommandMenuItemAvailabilityType.GLOBAL,
  kind: CommandMenuItemAvailabilityType.GLOBAL_OBJECT_CONTEXT,
  records: CommandMenuItemAvailabilityType.RECORD_SELECTION,
};

const all = () =>
  areas.flatMap(({ buttons = [] }) =>
    typeof buttons === 'function' ? buttons() : buttons,
  );

/** The area's button with that name. In the lists of buttons its name is its id. */
export const areaButton = (name: string) =>
  all().find((button) => button.name === name);

/** The areas' buttons that belong where the person is. */
export const areaButtons = (
  here: CommandMenuContextApi,
): CommandMenuItemFieldsFragment[] =>
  all()
    .filter(
      ({ kind, when }) =>
        (kind === undefined || kind === here.objectMetadataItem.nameSingular) &&
        (when === undefined || when(here)),
    )
    .map(({ name, label, text, place, shown = false }, index) => ({
      __typename: 'CommandMenuItem',
      id: name,
      label: word(label),
      availabilityType: AVAILABILITY[place],
      isPinned: shown,
      position: index,
      isActive: true,
      engineComponentKey: EngineComponentKey.FRONT_COMPONENT_RENDERER,
      universalIdentifier: null,
      applicationId: null,
      frontComponentId: null,
      frontComponent: null,
      icon: null,
      shortLabel: text === undefined ? null : word(text),
      hotKeys: null,
      conditionalAvailabilityExpression: null,
      conditionalPinnedExpression: null,
      availabilityObjectMetadataId: null,
      navigationTargetObjectMetadataId: null,
      pageLayoutId: null,
      payload: null,
    }));
