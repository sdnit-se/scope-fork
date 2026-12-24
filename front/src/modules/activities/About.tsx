import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { type Links } from 'scope';
import { OverflowingList } from 'twenty-ui/components/layout';
import { Dropdown } from 'twenty-ui/components/navigation';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordChip } from '@/object-record/components/RecordChip';
import { AboutPicker } from '@/records/AboutPicker';
import { kindsState } from '@/records/kinds';
import { type Row } from '@/records/values';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';

const StyledAbout = styled.div`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.sm};
  cursor: pointer;
  display: flex;
  min-height: 24px;
  overflow: hidden;
  width: 100%;

  &:hover {
    background: ${themeCssVariables.background.transparent.light};
  }
`;

type AboutProps = { kind: 'note' | 'task'; item: Row };

/** What a note or a task is about, by name. A click beside a name links it to more, or takes a link off. */
export const About = ({ kind, item }: AboutProps) => {
  const list = `about-${item.id}`;
  const { closeDropdown } = useCloseDropdown();
  const links = item.about as Links | null | undefined;
  const mayLink =
    useAtomValue(kindsState).some(
      ({ name, may }) => name === 'about' && may.includes('make'),
    ) && !item.trashed_at;
  const names = (
    <OverflowingList overflowLabel={t`Show all items`}>
      {(links?.first ?? []).map(({ id, name, kind: of = '' }) => (
        <RecordChip
          key={id}
          objectNameSingular={of}
          record={{ id, name: name ?? '', __typename: of }}
          triggerEvent="CLICK"
        />
      ))}
    </OverflowingList>
  );

  if (!mayLink) return names;

  return (
    <DropdownRoot dropdownId={list} type="picker" multiple>
      <Dropdown.Trigger
        nativeButton={false}
        render={
          <StyledAbout
            aria-label={
              kind === 'note'
                ? t`What the note is about`
                : t`What the task is about`
            }
          />
        }
      >
        {names}
      </Dropdown.Trigger>
      <DropdownContent width={GenericDropdownContentWidth.ExtraLarge}>
        <AboutPicker
          item={item.id}
          focusId={list}
          onLeave={() => closeDropdown(list)}
        />
      </DropdownContent>
    </DropdownRoot>
  );
};
