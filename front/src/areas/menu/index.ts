import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { createElement, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppPath,
  NavigationMenuItemType,
  SettingsPath,
  SidePanelPages,
} from 'twenty-shared/types';
import { getAppPath, getSettingsPath } from 'twenty-shared/utils';
import {
  type IconComponent,
  IconHeart,
  IconHeartOff,
  IconSearch,
  IconSettings,
  useIcons,
} from 'twenty-ui/icon';
import { normalizeSearchText } from 'twenty-ui/utilities';
import { v4 } from 'uuid';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { type CommandMenuContextApi } from '@/command-menu-item/types/CommandMenuContextApi';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { useFavourites } from '@/navigation-menu-item/common/hooks/useFavourites';
import { useOpenSettingsMenu } from '@/navigation/hooks/useOpenSettings';
import { isInner, kindsState, many } from '@/records/kinds';
import { nameOf } from '@/records/values';
import { settingsSections } from '@/settings/hooks/useSettingsNavigationItems';
import { permissionFlagMapSelector } from '@/settings/roles/states/permissionFlagMapSelector';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Area, type Button } from '~/areas/area';
import { namedPages, SETTINGS } from '~/areas/routes';
import { word } from '~/areas/word';
import { PermissionFlagType } from '~/types/old';

const useAdd = () => {
  const { items, add } = useFavourites();

  return ({ kind, selectedRecords }: HeadlessCommandContextApi) =>
    add(
      selectedRecords
        .filter(({ id }) => !items.some(({ record }) => record?.id === id))
        .map((row) => ({
          type: NavigationMenuItemType.RECORD,
          kind: kind?.name,
          record: { id: row.id, name: nameOf(kind, row) },
        })),
    );
};

const useRemove = () => {
  const change = useChangeMenu();
  const { items } = useFavourites();

  return ({ selectedRecords }: HeadlessCommandContextApi) =>
    change({
      gone: items
        .filter(({ record }) =>
          selectedRecords.some(({ id }) => id === record?.id),
        )
        .map(({ id }) => id),
    });
};

/** How many of those that are selected somebody has among their favourites, or none where there is nothing to have there. */
const isHad = (all: boolean) => (here: CommandMenuContextApi) =>
  here.numberOfSelectedRecords > 0 &&
  !here.isSelectAll &&
  here.selectedRecords.every(({ deletedAt, trashed_at }) =>
    [deletedAt, trashed_at].every((at) => at === undefined || at === null),
  ) &&
  here.favoriteRecordIds.length >= here.numberOfSelectedRecords === all;

/** Leaves the list that Ctrl+K opened, for a page. */
const goTo = (address: string) => () => {
  const navigate = useNavigate();
  const { closeSidePanelMenu } = useSidePanelMenu();

  return () => {
    closeSidePanelMenu();
    navigate(address);
  };
};

/** After G, for the kinds that everybody opens all day. */
const KEYS: Record<string, string> = {
  company: 'C',
  dashboard: 'D',
  note: 'N',
  deal: 'O',
  person: 'P',
  task: 'T',
};

/** The icon that a kind has by name. It is made once, or it would be drawn anew each time somebody asks for the buttons. */
const icons = new Map<string | null | undefined, IconComponent>();
const iconOf = (name?: string | null) => {
  const icon: IconComponent =
    icons.get(name) ??
    ((props) => createElement(useIcons().getIcon(name), props));
  icons.set(name, icon);

  return icon;
};

/** One for each page that is no list, such as the inbox. Those of Settings have theirs already. */
const pages = (): Button[] =>
  namedPages()
    .filter(({ address }) => !address.startsWith(SETTINGS))
    .map(({ address, label, icon }) => {
      const page = word(label);

      return {
        name: `menu.go.${address}`,
        label: t`Go to ${page}`,
        Icon: iconOf(icon),
        place: 'everywhere',
        group: 'go',
        usePress: goTo(address),
      };
    });

const lists = (): Button[] =>
  jotaiStore
    .get(kindsState)
    .filter(({ name }) => !isInner(name))
    .map(({ name, words, icon }) => {
      const list = word(words);

      return {
        name: `menu.go.${name}`,
        label: t`Go to ${list}`,
        Icon: iconOf(icon),
        place: 'everywhere',
        group: 'go',
        keys: name in KEYS ? [['G'], [KEYS[name]]] : undefined,
        usePress: goTo(
          getAppPath(AppPath.RecordIndexPage, { objectNamePlural: many(name) }),
        ),
      };
    });

/** One for each page of Settings that somebody may open. */
const settings = (): Button[] =>
  settingsSections(jotaiStore.get(permissionFlagMapSelector.atom))
    .flatMap(({ items }) => items)
    .flatMap(({ label: page, path, Icon, isHidden }) =>
      path === undefined || isHidden
        ? []
        : {
            name: `menu.settings.${path}`,
            label: t`Go to settings: ${page}`,
            Icon,
            place: 'everywhere',
            group: 'go',
            usePress: goTo(getSettingsPath(path)),
          },
    );

const useSettings = () => {
  const store = useStore();
  const go = goTo(getSettingsPath(SettingsPath.ProfilePage))();
  const { openSettingsMenu } = useOpenSettingsMenu();

  return () => {
    // Whoever arranges a page would lose what is not saved.
    if (store.get(isLayoutCustomizationModeEnabledState.atom)) return;
    openSettingsMenu();
    go();
  };
};

const useSearch = () => {
  const store = useStore();
  const { navigateSidePanel } = useNavigateSidePanel();

  return () => {
    // Whoever wrote the name of this button to find it does not look for a record by that name.
    const words = normalizeSearchText(store.get(sidePanelSearchState.atom));
    if (normalizeSearchText(word('Search')).startsWith(words))
      store.set(sidePanelSearchState.atom, '');
    navigateSidePanel({
      page: SidePanelPages.SearchRecords,
      pageTitle: word('Search'),
      pageIcon: IconSearch,
      pageId: v4(),
    });
  };
};

export default {
  addresses: [
    {
      address: '/settings/layout',
      page: lazy(() => import('./Layout')),
      may: PermissionFlagType.LAYOUTS,
    },
  ],
  buttons: () => [
    {
      name: 'menu.favourite',
      label: 'Add to Favorites',
      Icon: IconHeart,
      place: 'records',
      shown: true,
      at: 3,
      keys: [['⇧', 'F']],
      usePress: useAdd,
      when: isHad(false),
    },
    {
      name: 'menu.no-favourite',
      label: 'Remove from Favorites',
      Icon: IconHeartOff,
      place: 'records',
      shown: true,
      at: 3,
      keys: [['⇧', 'F']],
      usePress: useRemove,
      when: isHad(true),
    },
    {
      name: 'menu.search',
      label: 'Search',
      Icon: IconSearch,
      place: 'everywhere',
      group: 'find',
      opens: true,
      usePress: useSearch,
    },
    ...lists(),
    ...pages(),
    {
      name: 'menu.settings',
      label: 'Go to Settings',
      Icon: IconSettings,
      place: 'everywhere',
      group: 'go',
      keys: [['G'], ['S']],
      usePress: useSettings,
    },
    ...settings(),
  ],
} satisfies Area;
