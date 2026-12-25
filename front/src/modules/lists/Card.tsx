import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { memo, type MouseEvent, useMemo, useState } from 'react';
import { type Field, type Kind } from 'scope';
import { IconEye, IconEyeOff } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import { useOpenCommandMenuDropdownAtCursor } from '@/command-menu-item/hooks/useOpenCommandMenuDropdownAtCursor';
import { RecordChip } from '@/object-record/components/RecordChip';
import { RecordCard } from '@/object-record/record-card/components/RecordCard';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { seen } from '@/records/seen';
import { useSave } from '@/records/useSave';
import { isEmpty, mayEdit, type Row } from '@/records/values';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { type Draw, useCells } from '@/lists/cells';
import { Edit } from '@/lists/Edit';
import { FieldIcon } from '@/lists/Fields';
import { useList, usePicks } from '@/lists/useList';
import { useStill } from '@/lists/useStill';
import { columnsOf, type Shown as Column } from '@/lists/view';
import { word } from '~/areas/word';

const Header = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  height: 32px;
  justify-content: space-between;
  padding: 0 ${themeCssVariables.spacing[2]};

  & > span {
    display: flex;
    min-width: 0;
  }

  & > div {
    align-items: center;
    display: flex;
  }
`;

const Values = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[2]};

  & > div {
    align-items: center;
    border-radius: ${themeCssVariables.border.radius.sm};
    color: ${themeCssVariables.font.color.primary};
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
    height: 24px;
    min-width: 0;
    overflow: hidden;
    padding: 0 2px;
  }

  & > div:hover {
    background: ${themeCssVariables.background.transparent.light};
  }

  & svg {
    color: ${themeCssVariables.font.color.tertiary};
  }

  & > div > i {
    color: ${themeCssVariables.font.color.light};
    font-style: normal;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

type CardProps = {
  kind: Kind;
  id: string;
  columns: Column[];
  draw: Draw;
  isCompact: boolean;
  isPicked: boolean;
  isHere?: boolean;
  onPick: (id: string) => void;
  onEdit: (id: string, field: Field, element: HTMLElement) => void;
};

/** A record on a board or in a calendar: its name, and below it the fields that show, each of which a click edits. */
export const Card = memo(({ kind, id, columns, draw, isCompact, isPicked, isHere, onPick, onEdit }: CardProps) => {
  const row = useAtomFamilyStateValue(recordStoreFamilyState, id) as Row | null | undefined;
  const [isOpen, setIsOpen] = useState(false);
  if (!row) return null;
  return (
    <RecordCard data-selected={isPicked} data-focused={isHere}>
      <Header>
        <span>
          <RecordChip objectNameSingular={kind.name} record={{ ...row, __typename: kind.name }} variant="ghost" isBold size="sm" triggerEvent="CLICK" />
        </span>
        <div>
          {isCompact && (
            <button type="button" className="compact-icon-container" aria-label={t`Show fields`} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', display: 'flex' }} onClick={() => setIsOpen(!isOpen)}>
              {isOpen ? <IconEyeOff size={14} /> : <IconEye size={14} />}
            </button>
          )}
          <div className="checkbox-container" data-check="">
            <Checkbox hoverable checked={isPicked} onCheckedChange={() => onPick(id)} />
          </div>
        </div>
      </Header>
      {(!isCompact || isOpen) && (
        <Values>
          {columns
            .filter(({ field }) => field.name !== kind.label)
            .map(({ field }) => (
              <div
                key={field.name}
                onClick={(event) => !(event.target as HTMLElement).closest('a, button, [data-clickable]') && onEdit(id, field, event.currentTarget)}
              >
                <Tooltip content={word(field.words)}>
                  <span style={{ display: 'flex' }}>
                    <FieldIcon field={field} size={14} />
                  </span>
                </Tooltip>
                {isEmpty(field, row) ? <i>{word(field.words)}</i> : draw(kind, field, row)}
              </div>
            ))}
        </Values>
      )}
    </RecordCard>
  );
});

/** What the cards of a board and of a calendar have in common: what shows on them, and what a press on one does. */
export const useCards = () => {
  const { place, kind, view } = useList();
  const picks = usePicks(place);
  const store = useStore();
  const save = useSave();
  const { openCommandMenuDropdownAtCursor } = useOpenCommandMenuDropdownAtCursor();
  const { draw, onMouseDown, onClick } = useCells(true);
  const [edited, setEdited] = useState<{ row: Row; field: Field; element: HTMLElement }>();
  const columns = useMemo(() => columnsOf(kind, view), [kind, view]);

  const onEdit = useStill((id: string, field: Field, element: HTMLElement) => {
    const row = seen(store, id);
    if (!row || !mayEdit(kind, field, row)) return;
    if (field.type === 'flag') void save(kind.name, id, { [field.name]: row[field.name] !== true });
    else setEdited({ row, field, element });
  });
  const onPick = useStill((id: string) => picks.toggle([id], !picks.has(id)));
  const onContextMenu = (event: MouseEvent<HTMLElement>) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-card]')?.dataset.card;
    if (id && openCommandMenuDropdownAtCursor(event) && !picks.has(id)) picks.set({ all: false, ids: [id] });
  };

  return {
    card: { kind, columns, draw, isCompact: view.groups?.compact ?? false, onPick, onEdit },
    ears: { onContextMenu, onMouseDown, onClick },
    isEditing: edited !== undefined,
    editor: edited && <Edit key={`${edited.row.id} ${edited.field.name}`} kind={kind} field={edited.field} row={edited.row} anchor={edited.element} onDone={() => setEdited(undefined)} />,
  };
};
