import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { type Kind } from 'scope';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { TintedIconTile } from 'twenty-ui/components/data-display';
import {
  IconBox,
  IconFolder,
  IconLink,
  IconPerspective,
  IconTable,
  useIcons,
} from 'twenty-ui/icon';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { useTheme } from 'twenty-ui/theme';

import { APP_NAME } from '@/app/constants/AppName';
import { Face } from '@/file/components/Face';
import { DEFAULT_NAVIGATION_MENU_ITEM_COLOR_FOLDER } from '@/navigation-menu-item/common/constants/NavigationMenuItemDefaultColorFolder';
import { DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK } from '@/navigation-menu-item/common/constants/NavigationMenuItemDefaultColorLink';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { type NewNavigationMenuItemInput } from '@/navigation-menu-item/edit/hooks/useNavigationMenuItemEditController';
import { type NavigationMenuItemAddStep } from '@/navigation-menu-item/edit/types/NavigationMenuItemAddStep';
import { type NavigationMenuItemOption } from '@/navigation-menu-item/edit/types/NavigationMenuItemOption';
import { colorOf, KindIcon } from '@/records/KindIcon';
import { isInner, kindsState } from '@/records/kinds';
import { shapeOf } from '@/records/values';
import { useSearch } from '@/side-panel/pages/search/hooks/useSearch';
import { isStandIn } from '@/start/arrangement';
import { ColoredIcon } from '@/ui/icon/components/ColoredIcon';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsState } from '@/views/states/viewsState';
import { namedPages } from '~/areas/routes';
import { word } from '~/areas/word';

type UseNavigationMenuItemAddOptionsParams = {
  step: NavigationMenuItemAddStep;
  search: string;
  objectId: string | null;
  folderId?: string;
  currentItems: NavigationMenuItem[];
  isSearchingAllItems: boolean;
  addItem: (input: NewNavigationMenuItemInput) => void;
  navigateToStep: (step: NavigationMenuItemAddStep) => void;
  selectObject: (objectId: string) => void;
};

export const useNavigationMenuItemAddOptions = ({
  step,
  search,
  objectId,
  folderId,
  currentItems,
  isSearchingAllItems,
  addItem,
  navigateToStep,
  selectObject,
}: UseNavigationMenuItemAddOptionsParams) => {
  const { t } = useLingui();
  const theme = useTheme();
  const { getIcon } = useIcons();

  const views = useAtomStateValue(viewsState).filter(
    ({ id, isOwn }) => !isOwn && !isStandIn(id),
  );
  const kinds = useAtomValue(kindsState)
    .filter(({ name }) => !isInner(name))
    .toSorted((a, b) => word(a.words).localeCompare(word(b.words)));
  const hadKinds = currentItems.map((item) =>
    item.type === NavigationMenuItemType.OBJECT ? item.kind : undefined,
  );
  const hadViews = currentItems.map(({ viewId }) => viewId);
  const { hits, isLooking, sorry } = useSearch(
    search,
    null,
    step === 'record' || isSearchingAllItems,
  );
  const getItems = (
    targetStep: NavigationMenuItemAddStep = step,
  ): NavigationMenuItemOption[] => {
    if (targetStep === 'main') {
      return [
        {
          id: 'object',
          label: t`Object`,
          icon: <TintedIconTile icon={<IconBox size={theme.icon.size.md} />} />,
          onClick: () => navigateToStep('object'),
          hasSubMenu: true,
        },
        {
          id: 'view',
          label: t`View`,
          icon: (
            <TintedIconTile icon={<IconTable size={theme.icon.size.md} />} />
          ),
          onClick: () => navigateToStep('view'),
          hasSubMenu: true,
        },
        {
          id: 'record',
          label: t`Record`,
          icon: <Avatar name={t`Record`} shape="circle" size="md" />,
          onClick: () => navigateToStep('record'),
          hasSubMenu: true,
        },
        {
          id: 'folder',
          label: t`Folder`,
          contextualText: isDefined(folderId)
            ? t`Cannot nest folders into folders`
            : undefined,
          Icon: isDefined(folderId) ? IconFolder : undefined,
          icon: isDefined(folderId) ? undefined : (
            <ColoredIcon
              Icon={IconFolder}
              color={DEFAULT_NAVIGATION_MENU_ITEM_COLOR_FOLDER}
            />
          ),
          onClick: () => {
            addItem({
              type: NavigationMenuItemType.FOLDER,
              name: t`New folder`,
              color: DEFAULT_NAVIGATION_MENU_ITEM_COLOR_FOLDER,
            });
          },
          isDisabled: isDefined(folderId),
        },
        {
          id: 'link',
          label: t`Link`,
          icon: (
            <ColoredIcon
              Icon={IconLink}
              color={DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK}
            />
          ),
          onClick: () => {
            addItem({
              type: NavigationMenuItemType.LINK,
              name: APP_NAME,
              link: window.location.origin,
              color: DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK,
            });
          },
        },
        {
          id: 'page',
          label: t`Page`,
          icon: (
            <TintedIconTile
              icon={<IconPerspective size={theme.icon.size.md} />}
            />
          ),
          onClick: () => navigateToStep('page'),
          hasSubMenu: true,
        },
      ];
    }
    const optionOf = (kind: Kind) => ({
      id: kind.name,
      label: word(kind.words),
      searchableValues: [
        word(kind.words),
        word(kind.single ?? kind.words),
        kind.name,
      ],
      icon: <KindIcon kind={kind} />,
    });

    if (targetStep === 'object') {
      return kinds
        .map((kind) => {
          const isAlreadyInSidebar = hadKinds.includes(kind.name);

          return {
            ...optionOf(kind),
            isAlreadyInSidebar,
            isDisabled: isAlreadyInSidebar,
            onClick: () =>
              addItem({
                type: NavigationMenuItemType.OBJECT,
                kind: kind.name,
                color: colorOf(kind),
              }),
          };
        })
        .sort((a, b) => Number(a.isDisabled) - Number(b.isDisabled));
    }

    if (targetStep === 'view' && !isDefined(objectId) && !isSearchingAllItems) {
      return kinds
        .filter(({ name }) => views.some(({ kind }) => kind === name))
        .map((kind) => ({
          ...optionOf(kind),
          hasSubMenu: true,
          onClick: () => selectObject(kind.name),
        }));
    }

    if (targetStep === 'view') {
      return views
        .filter(({ kind }) => isSearchingAllItems || kind === objectId)
        .toSorted((a, b) => a.position - b.position)
        .map((view) => {
          const Icon = getIcon(view.icon);
          const isAlreadyInSidebar = hadViews.includes(view.id);

          return {
            id: view.id,
            label: word(view.name),
            icon: <TintedIconTile icon={<Icon size={theme.icon.size.md} />} />,
            isDisabled: isAlreadyInSidebar,
            isAlreadyInSidebar,
            onClick: () =>
              addItem({ type: NavigationMenuItemType.VIEW, viewId: view.id }),
          };
        });
    }

    if (targetStep === 'page') {
      const had = currentItems.map(({ link }) => link);

      return namedPages().map(({ address, label, icon }) => {
        const isAlreadyInSidebar = had.includes(address);

        return {
          id: address,
          label: word(label),
          icon: (
            <ColoredIcon
              Icon={getIcon(icon)}
              color={DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK}
            />
          ),
          isDisabled: isAlreadyInSidebar,
          isAlreadyInSidebar,
          onClick: () =>
            addItem({
              type: NavigationMenuItemType.LINK,
              name: word(label),
              link: address,
              icon,
              color: DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK,
            }),
        };
      });
    }
    if (targetStep === 'record') {
      const had = currentItems.map(({ record }) => record?.id);

      return hits.map(({ id, kind, name }) => {
        const isAlreadyInSidebar = had.includes(id);

        return {
          id,
          label: name,
          icon: (
            <Face name={name} shape={shapeOf(kind)} size="md" colorSeed={id} />
          ),
          isDisabled: isAlreadyInSidebar,
          isAlreadyInSidebar,
          onClick: () =>
            addItem({
              type: NavigationMenuItemType.RECORD,
              kind,
              record: { id, name },
            }),
        };
      });
    }
    return [];
  };

  return { getItems, isLooking, sorry };
};
