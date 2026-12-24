import { useLingui } from '@lingui/react/macro';
import { scope } from 'scope';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useLocaleOptions } from '@/localization/hooks/useLocaleOptions';
import { Select } from '@/ui/input/components/Select';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useDo } from '~/areas/rows';

/** The page follows by itself once the server knows. */
export const LocalePicker = () => {
  const { t } = useLingui();
  const { does } = useDo();
  const me = useAtomStateValue(currentWorkspaceMemberState);
  const options = useLocaleOptions();

  return (
    me && (
      <Select
        dropdownId="preferred-locale"
        label={t`Language`}
        dropdownWidthAuto
        fullWidth
        withSearchInput
        value={me.locale}
        options={options}
        onChange={(language) =>
          void does(() => scope.act('profile.change', { language }))
        }
      />
    )
  );
};
