import { useLingui } from '@lingui/react/macro';
import { useContext } from 'react';
import {
  IconApps,
  IconArrowUpRight,
  IconBox,
  IconCheckbox,
  IconPlus,
  IconSearch,
  IconTable,
} from 'twenty-ui/icon';
import { normalizeSearchText } from 'twenty-ui/utilities';

import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuItemRenderer } from '@/command-menu-item/display/components/CommandMenuItemRenderer';
import { CommandMenuItemSectionGroup } from '@/command-menu-item/display/components/CommandMenuItemSectionGroup';
import { useCommandMenuAppActions } from '@/command-menu-item/display/hooks/useCommandMenuAppActions';
import { useCommandMenuItemCurrentViewSectionContext } from '@/command-menu-item/display/hooks/useCommandMenuItemCurrentViewSectionContext';
import { useCommandMenuItemObjectSectionContext } from '@/command-menu-item/display/hooks/useCommandMenuItemObjectSectionContext';
import { useCommandMenuItemSelectionSectionContext } from '@/command-menu-item/display/hooks/useCommandMenuItemSelectionSectionContext';
import { useCommandMenuItemWorkspaceSectionContext } from '@/command-menu-item/display/hooks/useCommandMenuItemWorkspaceSectionContext';
import { CommandMenuItem } from '@/command-menu/components/CommandMenuItem';
import { SidePanelList } from '@/side-panel/components/SidePanelList';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { SelectableListItem } from '@/ui/layout/selectable-list/components/SelectableListItem';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type Button } from '~/areas/area';
import { word } from '~/areas/word';

/** The list that Ctrl+K opens: everything that somebody can do where they are, and wherever they are. */
export const SidePanelCommandMenuItemDisplayPage = () => {
  const { t } = useLingui();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const { appActions } = useCommandMenuAppActions();
  const { buttons } = useContext(CommandMenuContext);
  const words = useAtomStateValue(sidePanelSearchState).trim();
  const sought = normalizeSearchText(words);
  const found = buttons.filter(({ label, keys = [] }) =>
    [word(label), keys.flat().join('')].some((text) =>
      normalizeSearchText(text).includes(sought),
    ),
  );
  const isEmpty = found.length + appActions.length === 0;
  // What no button is called may still be the name of a record.
  const instead = isEmpty
    ? buttons.filter(({ group }) => group === 'find')
    : [];

  const selection = useCommandMenuItemSelectionSectionContext();
  const view = useCommandMenuItemCurrentViewSectionContext();
  const kind = useCommandMenuItemObjectSectionContext();
  const company = useCommandMenuItemWorkspaceSectionContext();
  const sections = [
    {
      of: 'records',
      heading: t`Selection`,
      Icon: IconCheckbox,
      about: selection,
    },
    { of: 'view', heading: t`View`, Icon: IconTable, about: view },
    {
      of: 'kind',
      heading: kind ? t`Object` : t`This object`,
      Icon: IconBox,
      about: kind,
    },
    { of: 'find', heading: t`Find`, Icon: IconSearch },
    { of: 'make', heading: t`Create record`, Icon: IconPlus },
    { of: 'everywhere', heading: t`Workspace`, Icon: IconApps, about: company },
    { of: 'go', heading: t`Go to`, Icon: IconArrowUpRight },
  ]
    .map((section) => {
      const here = found.filter(
        ({ place, group }) => (group ?? place) === section.of,
      );

      return {
        ...section,
        buttons: [
          ...here.filter(({ shown }) => shown),
          ...here.filter(({ shown }) => !shown),
        ],
        others: section.of === 'everywhere' ? appActions : [],
      };
    })
    .filter(({ buttons, others }) => buttons.length + others.length > 0);

  const line = (button: Button) => (
    <CommandMenuItemRenderer button={button} key={button.name} />
  );

  return (
    <SidePanelList
      selectableItemIds={[
        ...sections.flatMap(({ buttons, others }) => [
          ...buttons.map(({ name }) => name),
          ...others.map(({ id }) => id),
        ]),
        ...instead.map(({ name }) => name),
      ]}
      noResults={isEmpty && instead.length === 0}
    >
      {sections.map(({ of, heading, Icon, about, buttons, others }) => (
        <CommandMenuItemSectionGroup
          key={of}
          heading={heading}
          Icon={Icon}
          context={about}
        >
          {buttons.map(line)}
          {others.map(({ id, label, Icon, onClick }) => {
            const press = () => {
              onClick();
              closeSidePanelMenu();
            };

            return (
              <SelectableListItem key={id} itemId={id} onEnter={press}>
                <CommandMenuItem
                  id={id}
                  label={label}
                  Icon={Icon}
                  onClick={press}
                />
              </SelectableListItem>
            );
          })}
        </CommandMenuItemSectionGroup>
      ))}
      {instead.length > 0 && (
        <CommandMenuItemSectionGroup
          heading={t`Use ‘${words}’ with...`}
          Icon={IconSearch}
        >
          {instead.map(line)}
        </CommandMenuItemSectionGroup>
      )}
    </SidePanelList>
  );
};
