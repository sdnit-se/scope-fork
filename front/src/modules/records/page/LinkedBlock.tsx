import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type ReactNode, useId, useState } from 'react';
import { type Field, type Kind, type Linked } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconArrowUpRight,
  IconChevronDown,
  IconPlus,
  IconUnlink,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { toAddress } from '@/lists/address';
import { FieldIcon } from '@/lists/Fields';
import { RecordChip } from '@/object-record/components/RecordChip';
import { Cell } from '@/records/Cell';
import { fieldOf, many, mayBegin, useKind } from '@/records/kinds';
import { Actions } from '@/records/page/BlockFrame';
import { type FieldBlock } from '@/records/page/layout';
import { usualColumns } from '@/records/page/linked';
import { useLinked } from '@/records/page/useLinked';
import { type Picked, Picker } from '@/records/Picker';
import { useNow, useRows } from '@/records/seen';
import { useBegin } from '@/records/useBegin';
import { useSorry } from '@/records/useSave';
import { called, type Row } from '@/records/values';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { word } from '~/areas/word';

const StyledCard = styled.div`
  &:not(:last-child) {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
  }
`;

const StyledHead = styled.div`
  align-items: center;
  cursor: pointer;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  height: ${themeCssVariables.spacing[10]};
  justify-content: space-between;
`;

/* They show once somebody points at the card or reaches them with the keyboard, and always where nobody can point. */
const StyledButtons = styled.div`
  align-items: center;
  display: flex;

  @media (hover: hover) {
    ${StyledHead}:not(:hover, :focus-within) > &:not([data-open]) {
      opacity: 0;
    }
  }
`;

const StyledFields = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  padding: ${themeCssVariables.spacing[1]} 0 ${themeCssVariables.spacing[3]};
`;

const StyledTable = styled.div`
  overflow-x: auto;
  width: 100%;

  /* As wide as its columns, and never by what stands in them. */
  table {
    border-collapse: collapse;
    min-width: 100%;
    table-layout: fixed;
  }

  th {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    color: ${themeCssVariables.font.color.tertiary};
    font-weight: ${themeCssVariables.font.weight.medium};
    height: ${themeCssVariables.spacing[8]};
    overflow: hidden;
    padding: 0 ${themeCssVariables.spacing[2]};
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  th > span {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
  }

  td {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    border-inline-start: 1px solid ${themeCssVariables.border.color.light};
    height: ${themeCssVariables.spacing[8]};
    overflow: hidden;
    padding: 0 ${themeCssVariables.spacing[1]};
  }

  td:first-child {
    border-inline-start: none;
    padding-inline-start: ${themeCssVariables.spacing[2]};
  }
`;

/* The name, and what takes it away once somebody points at the line or reaches it with the keyboard. */
const StyledFirst = styled.div`
  align-items: center;
  display: flex;
  justify-content: space-between;

  > button {
    opacity: 0;
  }

  tr:hover & > button,
  > button:focus-visible {
    opacity: 1;
  }
`;

const StyledNobody = styled.div`
  color: ${themeCssVariables.font.color.light};
  padding: ${themeCssVariables.spacing[2]} 0;
`;

const StyledFoot = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  padding: ${themeCssVariables.spacing[1]};
`;

const AT_FIRST = 5;

type ListedProps = {
  of: Kind;
  rows: Row[];
  /** How one is taken away from them, if it may be. */
  detach: (one: Row) => (() => unknown) | undefined;
  columns: { field: string; width?: number }[];
  place: string;
};

const Detach = ({ onDetach }: { onDetach?: () => unknown }) =>
  onDetach && (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={t`Detach`}
      onClick={(event) => {
        event.stopPropagation();
        onDetach();
      }}
    >
      <IconUnlink />
    </IconButton>
  );

type CardProps = Pick<ListedProps, 'of' | 'columns' | 'place'> & {
  row: Row;
  head?: ReactNode;
  onDetach?: () => unknown;
};

const Card = ({ of, row, columns, place, head, onDetach }: CardProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <StyledCard data-row={row.id}>
      <StyledHead onClick={() => setIsOpen(!isOpen)}>
        {head ?? (
          <RecordChip
            objectNameSingular={of.name}
            record={{ __typename: of.name, ...row }}
          />
        )}
        <StyledButtons data-open={isOpen || undefined}>
          <Detach onDetach={onDetach} />
          <IconButton
            size="sm"
            variant="ghost"
            aria-expanded={isOpen}
            aria-label={t`Show fields`}
          >
            <IconChevronDown />
          </IconButton>
        </StyledButtons>
      </StyledHead>
      {isOpen && (
        <StyledFields>
          {columns.map(({ field: name }) => {
            const field = fieldOf(of, name);

            return (
              field && (
                <Cell
                  key={name}
                  kind={of}
                  field={field}
                  row={row}
                  place={place}
                  isNamed
                />
              )
            );
          })}
        </StyledFields>
      )}
    </StyledCard>
  );
};

const Cards = ({ of, rows, columns, place, detach }: ListedProps) => {
  const [most, setMost] = useState(AT_FIRST);
  const remainingCount = rows.length - most;

  return (
    <div>
      {rows.slice(0, most).map((one) => (
        <Card
          key={one.id}
          of={of}
          row={one}
          columns={columns}
          place={place}
          onDetach={detach(one)}
        />
      ))}
      {rows.length > most && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setMost(most + 5 * AT_FIRST)}
        >
          {t`More (${remainingCount})`}
        </Button>
      )}
    </div>
  );
};

const Table = ({ of, rows, columns, place, detach }: ListedProps) => {
  const label = fieldOf(of, of.label);
  const wide = columns.reduce((sum, { width = 150 }) => sum + width, 220);
  const head = (field: Field | undefined) =>
    field && (
      <span>
        <FieldIcon field={field} />
        {word(field.words)}
      </span>
    );

  return (
    <StyledTable>
      <table style={{ width: wide }}>
        <colgroup>
          <col style={{ width: 220 }} />
          {columns.map(({ field, width = 150 }) => (
            <col key={field} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>{head(label)}</th>
            {columns.map(({ field }) => (
              <th key={field}>{head(fieldOf(of, field))}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((one) => (
            <tr key={one.id} data-row={one.id}>
              <td>
                <StyledFirst>
                  <RecordChip
                    objectNameSingular={of.name}
                    record={{ __typename: of.name, ...one }}
                  />
                  <Detach onDetach={detach(one)} />
                </StyledFirst>
              </td>
              {columns.map(({ field: name }) => {
                const field = fieldOf(of, name);

                return (
                  <td key={name}>
                    {field && (
                      <Cell
                        kind={of}
                        field={field}
                        row={one}
                        place={place}
                        isBlank
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </StyledTable>
  );
};

type LinkedBlockProps = {
  block: FieldBlock;
  kind: Kind;
  row: Row;
  field: Field;
};

const columnsOf = (
  { columns }: FieldBlock,
  of: Kind | undefined,
  without: string,
  most: number,
) =>
  (
    columns ??
    (of ? usualColumns(of, without, most) : []).map((name) => ({
      field: name,
      width: undefined,
    }))
  ).filter(({ field: name }) => name !== of?.label && fieldOf(of, name));

/** The record that a link leads to, with its fields. Another one is picked where its name stands. */
export const LinkBlock = ({ block, kind, row: given, field }: LinkedBlockProps) => {
  // The name above the fields and the fields themselves are those of one record, also right after another one has been picked.
  const row = useNow(given);
  const of = useKind(field.links ?? '');
  const id = (row[field.name] as Linked | null | undefined)?.id;
  const columns = columnsOf(block, of, '', 10);
  const { rows } = useRows(
    field.links ?? '',
    of && id
      ? {
          fields: [of.label, ...columns.map(({ field: name }) => name)],
          where: { field: 'id', is: id },
        }
      : undefined,
  );
  const one = id === undefined ? undefined : rows?.find((it) => it.id === id);
  const head = (
    <Cell kind={kind} field={field} row={row} place={block.id} isHead={one !== undefined} />
  );

  return of && one ? (
    <Card
      key={one.id}
      of={of}
      row={one}
      columns={columns}
      place={`${block.id}-${one.id}`}
      head={head}
    />
  ) : (
    head
  );
};

type AttachProps = {
  of: Kind;
  without: string[];
  onPick: (one: Picked) => unknown;
  onMake?: (words: string) => unknown;
};

/** Finds a record that is there already and puts it among them. */
const Attach = ({ of, without, onPick, onMake }: AttachProps) => {
  const id = useId();
  const { closeDropdown } = useCloseDropdown();
  const close = () => closeDropdown(id);

  return (
    <DropdownRoot dropdownId={id} type="picker">
      <Dropdown.Trigger
        render={
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Add relation`}
            startIcon={<IconPlus />}
          >
            {t`Add`}
          </Button>
        }
      />
      <DropdownContent align="end">
        <Picker
          kinds={[of.name]}
          focusId={id}
          without={without}
          onLeave={close}
          onPick={(one) => {
            close();
            if (one) void onPick(one);
          }}
          onMake={
            onMake &&
            ((_, words) => {
              close();
              void onMake(words);
            })
          }
        />
      </DropdownContent>
    </DropdownRoot>
  );
};

/** The records that link to this one, as cards that open or in a table. A new one is made with the link filled in. */
export const LinkedBlock = ({ block, kind, row, field }: LinkedBlockProps) => {
  const begin = useBegin();
  const linked = useLinked(kind, field, row);
  const { of, by, here, ask, isNone, attach, takenFrom, make, detach } = linked;
  const sorry = useSorry();
  const dialogId = useId();
  const { openDialog } = useDialog();
  /** One that somebody has picked and that is linked to another, until they have said that they mean it. */
  const [taken, setTaken] = useState<{ one: Picked; from: string }>();
  const isTable = block.looks === 'table';
  const columns = columnsOf(block, of, by?.name ?? '', isTable ? 6 : 10);
  const found = useRows(
    of?.name ?? '',
    of &&
      ask && {
        ...ask,
        fields: [
          of.label,
          ...(by ? [by.name] : []),
          ...columns.map(({ field: name }) => name),
        ],
      },
  );
  if (of === undefined) return null;

  const rows = isNone ? [] : found.rows;
  const count = (row[field.name] as { count?: number } | null)?.count ?? 0;
  const shown = rows?.length ?? 0;
  const relationLabelPlural = word(of.words).toLocaleLowerCase();
  const mayMake = Boolean(
    mayBegin(of) && by?.sets && !row.trashed_at,
  );
  const makeHere = (words: string) =>
    begin(
      of.name,
      { ...(by && { [by.name]: here }), ...called(of, words) },
      true,
    );
  const pick = async (one: Picked) => {
    try {
      const from = await takenFrom(one);
      if (!from) return void attach?.(one);
      setTaken({ one, from: from.name || t`Untitled` });
      openDialog(dialogId);
    } catch (error) {
      sorry(error, of.name);
    }
  };
  const name = taken?.one.name || t`Untitled`;
  const from = taken?.from ?? '';
  const to = here.name || t`Untitled`;
  // The people of a mailing list that follows a view are those of the view, and whoever was put there by hand would get nothing.
  const view = kind.name === 'list' ? (row.view as Linked | null) : undefined;
  if (view)
    return (
      <StyledNobody>{t`They come from the view ${word(view.name ?? '')}.`}</StyledNobody>
    );
  const listed = { of, rows: rows ?? [], columns, place: block.id, detach };

  return (
    <div data-count={rows?.length}>
      {rows?.length === 0 || found.sorry ? (
        <StyledNobody>{found.sorry ?? t`Nothing here yet`}</StyledNobody>
      ) : isTable ? (
        <Table {...listed} />
      ) : (
        <Cards {...listed} />
      )}
      {rows && rows.length > 0 && count > rows.length && (
        <StyledNobody>{t`The first ${shown} of ${count}`}</StyledNobody>
      )}
      <Actions>
        {by && (
          <NavigationButton
            size="sm"
            variant="ghost"
            to={`${getAppPath(AppPath.RecordIndexPage, { objectNamePlural: many(of.name) })}?${toAddress({ field: by.name, is: row.id })}`}
            aria-label={t`See all ${relationLabelPlural} linked to this record`}
            startIcon={<IconArrowUpRight />}
          />
        )}
        {attach && (
          <Attach
            of={of}
            without={(rows ?? []).map(({ id }) => id)}
            onPick={pick}
            onMake={make ?? (mayMake ? makeHere : undefined)}
          />
        )}
      </Actions>
      {isTable && mayMake && (
        <StyledFoot>
          <Button
            size="sm"
            variant="ghost"
            startIcon={<IconPlus />}
            onClick={() => void makeHere('')}
          >
            {t`Add New`}
          </Button>
        </StyledFoot>
      )}
      <ConfirmationDialog
        dialogId={dialogId}
        title={t`${name} is linked to ${from}`}
        subtitle={t`If you go on, ${name} is linked to ${to} instead, and no longer to ${from}.`}
        confirmButtonText={t`Link to ${to}`}
        confirmButtonColor="accent"
        onConfirmClick={() => taken && void attach?.(taken.one)}
      />
    </div>
  );
};
