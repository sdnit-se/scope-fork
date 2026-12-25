import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { type Kind } from 'scope';
import { themeCssVariables } from 'twenty-ui/theme';

import { Board } from '@/lists/Board';
import { Calendar } from '@/lists/Calendar';
import { Table as Rows } from '@/lists/Table';
import { ListContext, useListOf } from '@/lists/useList';
import { sortOf, type View, viewOf } from '@/lists/view';
import { Waiting } from '@/records/page/Waiting';
import { fieldOf, useKind } from '@/records/kinds';
import { useRow } from '@/records/seen';
import { VIEWS } from '@/start/questions';
import { StyledSaid } from '~/areas/dashboards/Chart';
import { type Table as TableBlock } from '~/areas/dashboards/layout';
import { word } from '~/areas/word';

const StyledFrame = styled.div`
  background: ${themeCssVariables.background.primary};
  border: 1px solid ${themeCssVariables.border.color.light};
  border-radius: ${themeCssVariables.border.radius.sm};
  box-sizing: border-box;
  height: 100%;
  overflow: hidden;
`;

type ShownViewProps = TableProps & { kind: Kind; view: View };

const ShownView = ({ table, still, kind: whole, view }: ShownViewProps) => {
  const { edits } = table;
  // The rows are only read, unless the block says otherwise.
  const kind = useMemo(
    () =>
      edits
        ? whole
        : { ...whole, may: whole.may.filter((right) => right !== 'change') },
    [edits, whole],
  );
  const list = useListOf(`block-${table.id}`, kind, [view], view);
  const Looks =
    view.groups && view.looks === 'board'
      ? Board
      : view.groups && view.looks === 'calendar'
        ? Calendar
        : Rows;

  return (
    <ListContext.Provider
      value={{
        ...list,
        limit: table.limit ?? 10,
        mayKeep: false,
        // What somebody changes on a dashboard is only for themselves.
        set: ({ columns, groups }) =>
          list.tryOut({
            ...(columns && { columns }),
            ...(groups !== undefined && { groups }),
          }),
      }}
    >
      <StyledFrame inert={still}>
        <Looks />
      </StyledFrame>
    </ListContext.Provider>
  );
};

type TableProps = {
  table: TableBlock;
  /** Whether nothing in it answers, while somebody arranges the page. */
  still?: boolean;
};

/** The records of a view, as it looks, and of a table as many rows as the block has asked for. */
export const Table = ({ table, still }: TableProps) => {
  const { t } = useLingui();
  const { row, sorry } = useRow('view', table.view ?? '', VIEWS.fields);
  const view = row ? viewOf(row) : undefined;
  const kind = useKind(view?.ask.kind);

  if (!table.view) return <StyledSaid>{t`Choose a view.`}</StyledSaid>;
  if (row === null)
    return (
      <StyledSaid>{t`The view that this shows is gone, or closed to you.`}</StyledSaid>
    );
  if (!view)
    return sorry ? (
      <StyledSaid role="alert">{word(sorry)}</StyledSaid>
    ) : (
      <Waiting />
    );
  // The first ten by what is closed to somebody would be any ten, below a title that says which they are.
  const [first] = view.ask.order ?? [];
  if (!kind || (first !== undefined && !fieldOf(kind, sortOf(first).field)))
    return (
      <StyledSaid>{t`This shows something that is closed to you, or that is gone.`}</StyledSaid>
    );

  return (
    <ShownView
      key={view.id}
      table={table}
      still={still}
      kind={kind}
      view={view}
    />
  );
};
