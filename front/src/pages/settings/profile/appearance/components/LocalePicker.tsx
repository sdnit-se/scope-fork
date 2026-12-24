import { useLingui } from '@lingui/react/macro';
import { scope } from 'scope';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { LANGUAGES } from '@/localization/language';
import { Select } from '@/ui/input/components/Select';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useDo } from '~/areas/rows';

/** The page follows by itself once the server knows. */
export const LocalePicker = () => {
  const { t } = useLingui();
  const { does } = useDo();
  const me = useAtomStateValue(currentWorkspaceMemberState);

  return (
    me && (
      <Select
        dropdownId="preferred-locale"
        label={t`Language`}
        dropdownWidthAuto
        fullWidth
        value={me.locale}
        options={Object.entries(LANGUAGES).map(([value, label]) => ({
          value,
          label,
        }))}
        onChange={(language) =>
          void does(() => scope.act('profile.change', { language }))
        }
      />
    )
  );
};
