import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Field, type Kind, type Linked } from 'scope';
import { Button } from 'twenty-ui/primitives/input';
import { IconChevronDown, IconPlus, IconUnlink } from 'twenty-ui/icon';
import { IconButton } from 'twenty-ui/components/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordChip } from '@/object-record/components/RecordChip';
import { Cell } from '@/records/Cell';
import { fieldOf, useKind } from '@/records/kinds';
import { type FieldBlock } from '@/records/page/layout';
import { comesFrom, usualColumns } from '@/records/page/linked';
import { useRows } from '@/records/seen';
import { useBegin } from '@/records/useBegin';
import { useSave } from '@/records/useSave';
import { mayEdit, nameOf, type Row } from '@/records/values';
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
  height: ${themeCssVariables.spacing[8]};
  justify-content: space-between;
`;

const StyledButtons = styled.div`
  align-items: center;
  display: flex;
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

const StyledNobody = styled.div`
  color: ${themeCssVariables.font.color.light};
  padding: ${themeCssVariables.spacing[2]} 0;
`;

const StyledFoot = styled.div`
  padding: ${themeCssVariables.spacing[1]};
`;

const AT_FIRST = 5;

type ListedProps = {
  /** The record that they are linked to, and the link of theirs that leads to it. */
  to: Row;
  by: Field;
  of: Kind;
  rows: Row[];
  columns: { field: string; width?: number }[];
  place: string;
};

const Cards = ({ by, of, rows, columns, place }: ListedProps) => {
  const save = useSave();
  const [open, setOpen] = useState<string>();
  const [most, setMost] = useState(AT_FIRST);

  return (
    <div>
      {rows.slice(0, most).map((one) => (
        <StyledCard key={one.id}>
          <StyledHead
            onClick={() => setOpen(open === one.id ? undefined : one.id)}
          >
            <RecordChip
              objectNameSingular={of.name}
              record={{ __typename: of.name, ...one }}
            />
            <StyledButtons>
              {mayEdit(of, by, one) && !by.needed && (
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={t`Detach`}
                  onClick={(event) => {
                    event.stopPropagation();
                    void save(of.name, one.id, { [by.name]: null });
                  }}
                >
                  <IconUnlink />
                </IconButton>
              )}
              <IconButton
                size="sm"
                variant="ghost"
                aria-expanded={open === one.id}
                aria-label={t`Show fields`}
              >
                <IconChevronDown />
              </IconButton>
            </StyledButtons>
          </StyledHead>
          {open === one.id && (
            <StyledFields>
              {columns.map(({ field: name }) => {
                const field = fieldOf(of, name);

                return (
                  field && (
                    <Cell
                      key={name}
                      kind={of}
                      field={field}
                      row={one}
                      place={place}
                      isNamed
                    />
                  )
                );
              })}
            </StyledFields>
          )}
        </StyledCard>
      ))}
      {rows.length > most && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setMost(most + 5 * AT_FIRST)}
        >
          {t`Show more`}
        </Button>
      )}
    </div>
  );
};

const Table = ({ of, rows, columns, place }: ListedProps) => {
  const label = fieldOf(of, of.label);

  return (
    <StyledTable>
      <table>
        <colgroup>
          <col style={{ width: 220 }} />
          {columns.map(({ field, width = 150 }) => (
            <col key={field} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>{word(label?.words ?? '')}</th>
            {columns.map(({ field }) => (
              <th key={field}>{word(fieldOf(of, field)?.words ?? '')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((one) => (
            <tr key={one.id}>
              <td>
                <RecordChip
                  objectNameSingular={of.name}
                  record={{ __typename: of.name, ...one }}
                />
              </td>
              {columns.map(({ field: name }) => {
                const field = fieldOf(of, name);

                return (
                  <td key={name}>
                    {field && (
                      <Cell kind={of} field={field} row={one} place={place} />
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

/** The records that link to this one, as cards that open or in a table. A new one is made with the link filled in. */
export const LinkedBlock = ({ block, kind, row, field }: LinkedBlockProps) => {
  const begin = useBegin();
  const from = comesFrom(kind, field);
  const of = useKind(from.of);
  const by = fieldOf(of, from.by);
  const isTable = block.looks === 'table';
  const columns = (
    block.columns ??
    (of ? usualColumns(of, from.by, isTable ? 6 : 10) : []).map((name) => ({
      field: name,
      width: undefined,
    }))
  ).filter(({ field: name }) => name !== of?.label && fieldOf(of, name));
  const { rows, sorry } = useRows(
    from.of,
    of && by
      ? {
          fields: [
            of.label,
            from.by,
            ...columns.map(({ field: name }) => name),
          ],
          where: { field: from.by, is: row.id },
          order: [of.label],
          limit: 500,
        }
      : undefined,
  );

  if (of === undefined || by === undefined) return null;

  const here: Linked = { id: row.id, name: nameOf(kind, row) };
  const listed = {
    to: row,
    by,
    of,
    rows: rows ?? [],
    columns,
    place: block.id,
  };

  return (
    <div data-count={rows?.length}>
      {rows?.length === 0 ? (
        <StyledNobody>{sorry ?? t`Nothing here yet`}</StyledNobody>
      ) : isTable ? (
        <Table {...listed} />
      ) : (
        <Cards {...listed} />
      )}
      {of.may.includes('make') && by.sets && !row.trashed_at && (
        <StyledFoot>
          <Button
            size="sm"
            variant="ghost"
            startIcon={<IconPlus />}
            onClick={() => void begin(of.name, { [by.name]: here })}
          >
            {t`Add New`}
          </Button>
        </StyledFoot>
      )}
    </div>
  );
};
