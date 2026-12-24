import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { type Find } from 'scope';
import { useIcons } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordChip } from '@/object-record/components/RecordChip';
import { WidgetSkeletonLoader } from '@/page-layout/widgets/components/WidgetSkeletonLoader';
import { fieldOf, useKind } from '@/records/kinds';
import { useRow, useRows } from '@/records/seen';
import { Shown } from '@/records/Shown';
import { nameOf } from '@/records/values';
import { StyledSaid } from '~/areas/dashboards/Chart';
import { type Table as TableBlock } from '~/areas/dashboards/layout';
import { word } from '~/areas/word';

const StyledFrame = styled.div`
  border: 1px solid ${themeCssVariables.border.color.light};
  border-radius: ${themeCssVariables.border.radius.sm};
  box-sizing: border-box;
  height: 100%;
  overflow: auto;

  table {
    border-collapse: separate;
    border-spacing: 0;
    min-width: 100%;
    table-layout: fixed;
    width: max-content;
  }

  th,
  td {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    border-right: 1px solid ${themeCssVariables.border.color.light};
    box-sizing: border-box;
    height: 33px;
    max-width: 0;
    overflow: hidden;
    padding: 0 ${themeCssVariables.spacing[2]};
    text-align: left;
    white-space: nowrap;
  }

  th {
    background: ${themeCssVariables.background.secondary};
    color: ${themeCssVariables.font.color.tertiary};
    font-weight: ${themeCssVariables.font.weight.medium};
    position: sticky;
    top: 0;
    z-index: 1;
  }

  th > span {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
    overflow: hidden;
    text-overflow: ellipsis;
  }

  th:last-child,
  td:last-child {
    border-right: none;
  }
`;

type Column = { field: string; width?: number };

/** The rows of a view, as many as the block has asked for. */
export const Table = ({ table }: { table: TableBlock }) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const view = useRow('view', table.view ?? '', ['ask', 'columns']);
  const ask = view.row?.ask as Find | undefined;
  const kind = useKind(ask?.kind);
  const columns = ((view.row?.columns ?? []) as Column[]).flatMap((column) => {
    const field = fieldOf(kind, column.field);

    return field ? [{ ...column, field }] : [];
  });
  const { rows, sorry } = useRows(
    ask?.kind ?? '',
    ask && kind
      ? {
          ...(ask.where && { where: ask.where }),
          ...(ask.order && { order: ask.order }),
          fields: columns.map(({ field }) => field.name),
          limit: table.limit ?? 10,
        }
      : undefined,
  );

  if (!table.view) return <StyledSaid>{t`Choose a view.`}</StyledSaid>;
  if (view.row === null)
    return (
      <StyledSaid>{t`The view that this shows is gone, or closed to you.`}</StyledSaid>
    );
  if (view.row && !kind)
    return (
      <StyledSaid>{t`This shows something that is closed to you, or that is gone.`}</StyledSaid>
    );
  if (rows === undefined || kind === undefined)
    return sorry || view.sorry ? (
      <StyledSaid role="alert">{word(sorry ?? view.sorry ?? '')}</StyledSaid>
    ) : (
      <WidgetSkeletonLoader />
    );

  return (
    <StyledFrame>
      <table>
        <colgroup>
          {columns.map(({ field, width }) => (
            <col key={field.name} style={{ width: width ?? 150 }} />
          ))}
          <col />
        </colgroup>
        <thead>
          <tr>
            {columns.map(({ field }) => {
              const Icon = getIcon(field.icon);

              return (
                <th key={field.name}>
                  <span>
                    <Icon size={16} /> {word(field.words)}
                  </span>
                </th>
              );
            })}
            <th aria-hidden />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map(({ field }) => (
                <td key={field.name}>
                  {field.name === kind.label ? (
                    <RecordChip
                      objectNameSingular={kind.name}
                      record={{
                        ...row,
                        name: nameOf(kind, row) || t`Untitled`,
                        __typename: kind.name,
                      }}
                    />
                  ) : (
                    <Shown field={field} row={row} />
                  )}
                </td>
              ))}
              <td />
            </tr>
          ))}
        </tbody>
      </table>
    </StyledFrame>
  );
};
