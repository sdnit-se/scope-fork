import { useLingui } from '@lingui/react/macro';
import { type Id } from 'scope';
import { IconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconCheckbox, IconNotes, IconPlus } from 'twenty-ui/icon';

import { useMayWrite, useStart } from '@/activities/useStart';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';

/** Begins a note or a task about the record whose timeline it is. */
export const Begin = ({ record, kind }: { record: Id; kind: string }) => {
  const { t } = useLingui();
  const start = useStart();
  const mayNote = useMayWrite('note', kind);
  const mayTask = useMayWrite('task', kind);

  if (!mayNote && !mayTask) return null;

  return (
    <DropdownRoot dropdownId={`timeline-begin-${record}`} type="menu">
      <Dropdown.Trigger
        render={
          <IconButton size="sm" variant="ghost" aria-label={t`Create related`}>
            <IconPlus />
          </IconButton>
        }
      />
      <DropdownContent align="end">
        <Dropdown.Section>
          {mayNote && (
            <Dropdown.ActionItem
              startIcon={<IconNotes />}
              onClick={() => void start('note', record)}
            >{t`New note`}</Dropdown.ActionItem>
          )}
          {mayTask && (
            <Dropdown.ActionItem
              startIcon={<IconCheckbox />}
              onClick={() => void start('task', record)}
            >{t`New task`}</Dropdown.ActionItem>
          )}
        </Dropdown.Section>
      </DropdownContent>
    </DropdownRoot>
  );
};
