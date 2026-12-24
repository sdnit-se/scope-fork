import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { IconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconFilter, IconFilterOff } from 'twenty-ui/icon';

import { GROUPS, usePicked } from '@/activities/timeline/shown';
import { kindOf, kindsState } from '@/records/kinds';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { word } from '~/areas/word';

/** Narrows the timeline to changes, notes, tasks, mail or files. */
export const Narrow = ({ record: id }: { record: string }) => {
  const { t } = useLingui();
  const kinds = useAtomValue(kindsState);
  const [picked, setPicked] = usePicked(id);

  return (
    <DropdownRoot dropdownId={`timeline-filter-${id}`} type="picker" multiple>
      <Dropdown.Trigger
        render={
          <IconButton
            size="sm"
            variant={picked.length > 0 ? 'soft' : 'ghost'}
            aria-label={t`Filter timeline`}
          >
            <IconFilter />
          </IconButton>
        }
      />
      <DropdownContent align="end">
        <Dropdown.Section>
          {GROUPS.filter(
            (one) => one === 'changes' || kindOf(kinds, one) !== undefined,
          ).map((one) => (
            <Dropdown.OptionItem
              key={one}
              selected={picked.includes(one)}
              onSelect={() =>
                setPicked(
                  picked.includes(one)
                    ? picked.filter((other) => other !== one)
                    : [...picked, one],
                )
              }
            >
              {one === 'changes'
                ? t`Changes`
                : word(kindOf(kinds, one)?.words ?? one)}
            </Dropdown.OptionItem>
          ))}
        </Dropdown.Section>
        {picked.length > 0 && (
          <>
            <Dropdown.Separator />
            <Dropdown.Section>
              <Dropdown.ActionItem
                startIcon={<IconFilterOff />}
                closeOnClick={false}
                onClick={() => setPicked([])}
              >{t`Clear filter`}</Dropdown.ActionItem>
            </Dropdown.Section>
          </>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};
