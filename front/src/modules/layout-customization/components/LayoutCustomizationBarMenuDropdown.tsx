import { useStore } from 'jotai';
import { type Kind } from 'scope';

import { kindsState } from '@/records/kinds';
import { draftsState, pageKey, unarranged } from '@/records/page/pages';
import { LAYOUT_CUSTOMIZATION_BAR_DROPDOWN_ID } from '@/layout-customization/constants/LayoutCustomizationBarDropdownId';
import { useLingui } from '@lingui/react/macro';
import { IconDotsVertical, IconReload } from 'twenty-ui/icon';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { LightIconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';

/** Puts the page of a kind back to how Scope brings it. That is a change like any other: it can be cancelled until it is saved. */
export const LayoutCustomizationBarMenuDropdown = ({
  kind,
}: {
  kind: Kind;
}) => {
  const { t } = useLingui();
  const store = useStore();

  const reset = () =>
    store.set(draftsState, (was) => ({
      ...was,
      [pageKey('record', kind.name)]: unarranged(
        'record',
        kind,
        store.get(kindsState),
      ),
    }));

  return (
    <DropdownRoot dropdownId={LAYOUT_CUSTOMIZATION_BAR_DROPDOWN_ID} type="menu">
      <Dropdown.Trigger
        render={
          <LightIconButton
            emphasis="subtle"
            color="inherit"
            aria-label={t`Layout customization menu`}
          >
            <IconDotsVertical />
          </LightIconButton>
        }
      />
      <DropdownContent width={GenericDropdownContentWidth.Large}>
        <Dropdown.Section>
          <Dropdown.ActionItem startIcon={<IconReload />} onClick={reset}>
            {t`Reset record page layout`}
          </Dropdown.ActionItem>
        </Dropdown.Section>
      </DropdownContent>
    </DropdownRoot>
  );
};
