import { memo, type MouseEvent } from 'react';
import { type Kind, type Linked, type Links } from 'scope';
import { Checkbox } from 'twenty-ui/primitives/input';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { styled } from '@linaria/react';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordChip } from '@/object-record/components/RecordChip';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { Shown, wordOf } from '@/records/Shown';
import { isEmpty, type Row } from '@/records/values';
import { cellClass, checkClass, plainClass, ROW, rowClass, stuckClass, TRAIL } from '@/lists/styles';
import { type Shown as Column } from '@/lists/view';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { word } from '~/areas/word';

const Bar = styled.span`
  background: ${themeCssVariables.background.tertiary};
  border-radius: ${themeCssVariables.border.radius.sm};
  height: 12px;
  width: 60%;
`;

const Found = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
  cursor: help;
  flex-shrink: 0;
  font-size: ${themeCssVariables.font.size.sm};
  margin-left: auto;
  max-width: 45%;
  overflow: hidden;
  padding-left: ${themeCssVariables.spacing[1]};
  text-overflow: ellipsis;
`;

/** The text that a value is found by. */
const textOf = (field: Kind['fields'][number], value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (field.choices) return field.choices.filter(({ is }) => (Array.isArray(value) ? value.includes(is) : value === is)).map(wordOf).join(', ');
  if (field.type === 'link') return (value as Linked).name ?? '';
  if (field.type === 'links') return (value as Links).first.map(({ name }) => name).join(', ');
  if (field.type === 'money') return String((value as { amount: number }).amount);
  return Array.isArray(value) ? value.join(', ') : String(value);
};

/** In which field some words were found, with what stands around them, unless the name itself has them. */
const foundIn = (kind: Kind, row: Row, words: string) => {
  const look = words.trim().toLocaleLowerCase();
  if (look === '' || String(row[kind.label] ?? '').toLocaleLowerCase().includes(look)) return undefined;
  for (const field of kind.fields) {
    if (field.common || field.name === kind.label) continue;
    const text = textOf(field, row[field.name]);
    const at = text.toLocaleLowerCase().indexOf(look);
    if (at >= 0) return { label: word(field.words), text: `${at > 40 ? '…' : ''}${text.slice(Math.max(0, at - 40), at + look.length + 60)}` };
  }
  return undefined;
};

type LineProps = {
  kind: Kind;
  row: Row | undefined;
  line: number;
  down: number;
  columns: Column[];
  isPicking: boolean;
  isPicked: boolean;
  /** The column that the keyboard is on, or nothing for the row as a whole. */
  spot?: string;
  words: string;
  /** Whether it is one line with the name to the left and what else there is to the right, without columns. */
  isPlain?: boolean;
  onClick: (event: MouseEvent<HTMLElement>, id: string, line: number) => void;
};

/** A record as a row. Until it has come there are bars where its values are going to stand. */
export const Line = memo(({ kind, row, line, down, columns, isPicking, isPicked, spot, words, isPlain, onClick }: LineProps) => {
  // What somebody has just typed shows before the server has answered.
  const now = useAtomFamilyStateValue(recordStoreFamilyState, row?.id ?? '') as Row | null | undefined;
  const shown = row && (now ?? row);
  const found = shown && words !== '' ? foundIn(kind, shown, words) : undefined;

  if (isPlain) {
    return (
      <div
        className={`${rowClass} ${plainClass}`}
        style={{ top: down }}
        data-row={row?.id}
        data-picked={isPicked || undefined}
        data-spot={spot !== undefined ? '' : undefined}
        onClick={(event) => row && onClick(event, row.id, line)}
      >
        {isPicking && (
          <span data-check="">
            <Checkbox hoverable checked={isPicked} />
          </span>
        )}
        {shown ? <RecordChip objectNameSingular={kind.name} record={{ ...shown, __typename: kind.name }} size="sm" /> : <Bar />}
        <div>
          {shown &&
            columns
              .filter(({ field }) => field.name !== kind.label && !isEmpty(field, shown))
              .map(({ field }) => (
                <span key={field.name} title={word(field.words)}>
                  <Shown field={field} row={shown} lines={1} />
                </span>
              ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={rowClass}
      style={{ top: down }}
      data-row={row?.id}
      data-picked={isPicked || undefined}
      data-spot={spot === '' ? '' : undefined}
      onClick={(event) => row && onClick(event, row.id, line)}
    >
      {isPicking && (
        <div className={checkClass} data-check="">
          <Checkbox hoverable checked={isPicked} />
        </div>
      )}
      {columns.map(({ field, width }, n) => (
        <div
          key={field.name}
          className={n === 0 ? `${cellClass} ${stuckClass}` : cellClass}
          style={{ width }}
          data-cell={field.name}
          data-spot={spot === field.name ? '' : undefined}
        >
          {!shown ? (
            <Bar />
          ) : field.name === kind.label ? (
            <RecordChip objectNameSingular={kind.name} record={{ ...shown, __typename: kind.name }} maxWidth={width - 16} size="sm" />
          ) : (field.name === 'made_by' || field.name === 'changed_by') && !shown[field.name] ? (
            // Nobody did it by hand, so it says through what it came.
            String(shown[field.name.replace('by', 'via')] ?? '')
          ) : (
            <Shown field={field} row={shown} lines={1} />
          )}
          {n === 0 && found && (
            <Tooltip content={found.text}>
              <Found>{found.label}</Found>
            </Tooltip>
          )}
        </div>
      ))}
      <div className={cellClass} style={{ borderRight: 'none', flexGrow: 1, height: ROW, padding: 0, width: TRAIL }} />
    </div>
  );
});
