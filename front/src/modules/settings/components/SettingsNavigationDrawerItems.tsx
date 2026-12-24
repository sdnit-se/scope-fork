import { styled } from '@linaria/react';
import { matchPath, useLocation } from 'react-router-dom';
import { getSettingsPath } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';

import { useSettingsNavigationItems } from '@/settings/hooks/useSettingsNavigationItems';
import { CollapsibleNavigationDrawerSection } from '@/ui/navigation/navigation-drawer/components/CollapsibleNavigationDrawerSection';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';

const StyledSectionsContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[3]};
`;

export const SettingsNavigationDrawerItems = () => {
  const { pathname } = useLocation();
  const sections = useSettingsNavigationItems()
    .map(({ label, items }) => ({
      label,
      items: items.filter(({ isHidden }) => !isHidden),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <StyledSectionsContainer>
      {sections.map(({ label, items }) => (
        <CollapsibleNavigationDrawerSection
          key={label}
          sectionId={`settings/${label}`}
          label={label}
        >
          {items.map(({ label, path, Icon, onClick }) => {
            const to = path && getSettingsPath(path);

            return (
              <NavigationDrawerItem
                key={label}
                label={label}
                to={to}
                Icon={Icon}
                active={
                  to !== undefined &&
                  matchPath({ path: to, end: false }, pathname) !== null
                }
                onClick={onClick}
              />
            );
          })}
        </CollapsibleNavigationDrawerSection>
      ))}
    </StyledSectionsContainer>
  );
};
