import { t } from '@lingui/core/macro';
import { type CSSProperties } from 'react';
import { type Field, type Money } from 'scope';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconChevronDown } from 'twenty-ui/icon';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { getCurrencyPrefix } from '@/localization/utils/getCurrencyPrefix';
import { Shown as Value } from '@/records/Shown';
import { useWritten } from '@/records/written';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { CHECK, footClass, stuckClass } from '@/lists/styles';
import { figureOf, type Group, totalsOf, totalWords } from '@/lists/totals';
import { useList } from '@/lists/useList';
import { type Column, type Shown } from '@/lists/view';

/**
 * A total the way the values above it are written. Money in two currencies is two sums, in one text and no boxes: where there is no room for
 * all of it, only a text ends in dots, and a sum that is cut without them reads as another.
 */
export const Figure = ({ field, column, group }: { field: Field | undefined; column: Column; group: Group | undefined }) => {
  const { formatNumber } = useNumberFormat();
  const written = useWritten();
  const { count, share, value } = figureOf(group, column);
  if (count !== undefined) return <>{formatNumber(count)}</>;
  if (share !== undefined) return <>{formatNumber(share * 100, { decimals: 0 })} %</>;
  if (value === undefined || value === null || !field) return <>-</>;
  if (field.type !== 'money') return <Value field={field} row={{ id: '', [field.name]: value }} />;
  const sums = Object.entries(value as Record<string, number>).map(([currency, amount]): Money => ({ currency, amount: Number(amount) }));
  if (sums.length === 0) return <>-</>;
  return <>{sums.map((money) => getCurrencyPrefix(money.currency) + written(field, money)).join(' + ')}</>;
};

type FootProps = {
  columns: Shown[];
  group: Group | undefined;
  isPicking: boolean;
  /** Whether it is the one below the whole list, where one also chooses what stands there. */
  isLast?: boolean;
  style: CSSProperties;
};

/** What stands below the columns: sums, counts and shares of all that fit, and not only of what has been loaded. */
export const Foot = ({ columns, group, isPicking, isLast, style }: FootProps) => {
  const { place, view, set } = useList();

  return (
    <div data-foot="" style={{ display: 'flex', ...style }}>
      {columns.map(({ field, width, total }, n) => {
        const wide = { width: width + (isPicking && n === 0 ? CHECK : 0), ...(n === 0 && { left: 0 }) };
        const said = total ? (
          <>
            <span>{totalWords(total, field)}</span>
            <b>
              <Figure field={field} column={{ field: field.name, total }} group={group} />
            </b>
          </>
        ) : null;
        const className = n === 0 ? `${footClass} ${stuckClass}` : footClass;
        if (!isLast) return <div key={field.name} className={className} style={wide}>{said}</div>;

        return (
          <DropdownRoot key={field.name} dropdownId={`${place}-total-${field.name}`} type="picker">
            <Dropdown.Trigger
              render={
                <button type="button" className={className} style={{ ...wide, border: 0, font: 'inherit' }}>
                  {said ?? (
                    <i style={n === 0 && !columns.some((one) => one.total) ? { display: 'inline' } : undefined}>
                      {t`Calculate`} <IconChevronDown size={14} />
                    </i>
                  )}
                </button>
              }
            />
            <DropdownContent align="start" side="top">
              <Dropdown.Section>
                {[undefined, ...totalsOf(field)].map((one) => (
                  <Dropdown.OptionItem
                    key={one ?? 'none'}
                    selected={one === total}
                    onSelect={() => set({ columns: view.columns.map((column) => (column.field === field.name ? { ...column, total: one } : column)) })}
                  >
                    {one ? totalWords(one, field) : t`None`}
                  </Dropdown.OptionItem>
                ))}
              </Dropdown.Section>
            </DropdownContent>
          </DropdownRoot>
        );
      })}
    </div>
  );
};
