import { NavigationMenuItemType } from 'twenty-shared/types';
import { isSafeInternalPath } from 'twenty-shared/utils';
import { IconLink, IconWorld, useIcons } from 'twenty-ui/icon';

import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { NavigationMenuItemIconWithOverlay } from '@/navigation-menu-item/display/components/NavigationMenuItemIconWithOverlay';
import { LinkIconWithLinkOverlay } from '@/navigation-menu-item/display/link/components/LinkIconWithLinkOverlay';
import { type Shown } from '@/navigation-menu-item/display/shown';
import { RecordFace } from '@/records/KindIcon';
import { ColoredIcon } from '@/ui/icon/components/ColoredIcon';

type NavigationMenuItemIconProps = {
  item: NavigationMenuItem;
  shown: Shown;
};

export const NavigationMenuItemIcon = ({
  item,
  shown,
}: NavigationMenuItemIconProps) => {
  const { getIcon } = useIcons();

  if (item.type === NavigationMenuItemType.RECORD && item.record)
    return (
      <RecordFace
        kind={shown.kind}
        id={item.record.id}
        name={shown.label}
        size="md"
      />
    );
  if (
    item.type === NavigationMenuItemType.LINK &&
    !isSafeInternalPath(shown.to)
  )
    return (
      <LinkIconWithLinkOverlay
        LinkIcon={IconLink}
        DefaultIcon={IconWorld}
        color={shown.color}
      />
    );
  const icon = <ColoredIcon Icon={getIcon(shown.icon)} color={shown.color} />;

  return shown.view ? (
    <NavigationMenuItemIconWithOverlay OverlayIcon={getIcon(shown.view.icon)}>
      {icon}
    </NavigationMenuItemIconWithOverlay>
  ) : (
    icon
  );
};
