import { Face } from '@/file/components/Face';
import { APP_NAME } from '@/app/constants/AppName';
import { type NavigationMenuItemAddStep } from '@/navigation-menu-item/edit/types/NavigationMenuItemAddStep';
import { useLingui } from '@lingui/react/macro';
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
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { useSearch } from '@/side-panel/pages/search/hooks/useSearch';
import { namedPages } from '~/areas/routes';
import { word } from '~/areas/word';

import { DEFAULT_NAVIGATION_MENU_ITEM_COLOR_FOLDER } from '@/navigation-menu-item/common/constants/NavigationMenuItemDefaultColorFolder';
import { DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK } from '@/navigation-menu-item/common/constants/NavigationMenuItemDefaultColorLink';
import { type NavigationMenuItemOption } from '@/navigation-menu-item/edit/types/NavigationMenuItemOption';
import { type NewNavigationMenuItemInput } from '@/navigation-menu-item/edit/hooks/useNavigationMenuItemEditController';
import { useNavigationMenuObjectMetadataForSection } from '@/navigation-menu-item/edit/hooks/useNavigationMenuObjectMetadataForSection';
import { getAvailableObjectMetadataForNewSidebarItem } from '@/navigation-menu-item/edit/utils/getAvailableObjectMetadataForNewSidebarItem';
import { isViewDisplayableInNavigationMenu } from '@/navigation-menu-item/edit/utils/isViewDisplayableInNavigationMenu';
import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { useFilteredObjectMetadataItems } from '@/object-metadata/hooks/useFilteredObjectMetadataItems';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { shapeOf } from '@/records/values';
import { getObjectColorWithFallback } from '@/object-metadata/utils/getObjectColorWithFallback';
import { ColoredIcon } from '@/ui/icon/components/ColoredIcon';
import { ViewKey } from '@/views/types/ViewKey';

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

  const { objectMetadataItems } = useObjectMetadataItems();
  const { activeNonSystemObjectMetadataItems } =
    useFilteredObjectMetadataItems();
  const {
    views,
    objectMetadataIdsWithIndexView,
    objectMetadataIdsAlreadyAdded,
    viewIdsAlreadyAdded,
  } = useNavigationMenuObjectMetadataForSection(currentItems);
  const { hits, isLooking } = useSearch(
    search,
    null,
    step === 'record' || isSearchingAllItems,
  );
  const {
    availableObjectMetadataItems,
    availableSystemObjectMetadataItems,
    objectMetadataItemsWithViews,
    availableSystemObjectMetadataItemsForView,
  } = getAvailableObjectMetadataForNewSidebarItem({
    objectMetadataItems,
    activeNonSystemObjectMetadataItems,
    objectMetadataIdsWithIndexView,
    objectMetadataIdsWithDisplayableViews: new Set(
      views
        .filter((view) => view.key !== ViewKey.INDEX)
        .map((view) => view.objectMetadataId),
    ),
  });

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
    if (
      targetStep === 'object' ||
      (targetStep === 'view' && !isDefined(objectId) && !isSearchingAllItems)
    ) {
      const objects =
        targetStep === 'object'
          ? [
              ...availableObjectMetadataItems,
              ...availableSystemObjectMetadataItems,
            ]
          : [
              ...objectMetadataItemsWithViews,
              ...availableSystemObjectMetadataItemsForView,
            ];
      if (targetStep === 'object') {
        objects.sort(
          (firstObject, secondObject) =>
            Number(objectMetadataIdsAlreadyAdded.has(firstObject.id)) -
            Number(objectMetadataIdsAlreadyAdded.has(secondObject.id)),
        );
      }
      return objects.map((object) => ({
        id: object.id,
        label: object.labelPlural,
        searchableValues: [
          object.labelPlural,
          object.labelSingular,
          object.namePlural,
          object.nameSingular,
        ],
        icon: <ObjectMetadataIcon objectMetadataItem={object} />,
        isAlreadyInSidebar:
          targetStep === 'object' &&
          objectMetadataIdsAlreadyAdded.has(object.id),
        isDisabled:
          targetStep === 'object' &&
          objectMetadataIdsAlreadyAdded.has(object.id),
        hasSubMenu: targetStep === 'view',
        onClick: () => {
          if (targetStep === 'view') {
            selectObject(object.id);
          } else {
            addItem({
              type: NavigationMenuItemType.OBJECT,
              targetObjectMetadataId: object.id,
              color: getObjectColorWithFallback(object),
            });
          }
        },
      }));
    }
    if (targetStep === 'view') {
      const objectIdsWithViews = new Set(
        [
          ...objectMetadataItemsWithViews,
          ...availableSystemObjectMetadataItemsForView,
        ].map((object) => object.id),
      );

      return views
        .filter(
          (view) =>
            (isSearchingAllItems
              ? objectIdsWithViews.has(view.objectMetadataId)
              : view.objectMetadataId === objectId) &&
            isViewDisplayableInNavigationMenu(view),
        )
        .sort((a, b) => a.position - b.position)
        .map((view) => {
          const Icon = getIcon(view.icon);
          return {
            id: view.id,
            label: view.name,
            icon: <TintedIconTile icon={<Icon size={theme.icon.size.md} />} />,
            isDisabled: viewIdsAlreadyAdded.has(view.id),
            isAlreadyInSidebar: viewIdsAlreadyAdded.has(view.id),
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
      const had = currentItems.map(({ targetRecordId }) => targetRecordId);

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
              targetObjectMetadataId: kind,
              targetRecordId: id,
              targetRecordIdentifier: { id, labelIdentifier: name },
            }),
        };
      });
    }
    return [];
  };

  return { getItems, isLooking };
};
