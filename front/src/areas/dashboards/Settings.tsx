import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { type Total } from 'scope';
import {
  IconArrowDown,
  IconArrowUp,
  IconChartBar,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconTable,
  IconTextSize,
  IconTrash,
  IconWorld,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';

import { kindsState } from '@/records/kinds';
import { useRows } from '@/records/seen';
import { IconPicker } from '@/ui/input/components/IconPicker';
import { fieldAt } from '~/areas/dashboards/ask';
import { COLORS } from '~/areas/dashboards/Drawing';
import {
  below,
  type Block,
  type Chart,
  type Order,
  type Tab,
  type Table,
} from '~/areas/dashboards/layout';
import {
  Figure,
  Pick,
  StyledPanel,
  StyledRow,
  Turn,
  Write,
} from '~/areas/dashboards/Panel';
import { Tests } from '~/areas/dashboards/Tests';
import { useFields } from '~/areas/dashboards/useFields';
import { word } from '~/areas/word';

type Works = 'count' | 'sum' | NonNullable<Total['figures']>[number]['works'];
type Per = NonNullable<Total['per']>;

/** Kinds that hold Scope together, which nobody makes a chart of. */
const INNER = new Set(
  'kind field role rights member holds pass setting about hold entry view page mark dashboard'.split(
    ' ',
  ),
);

/** In which order the points or the series stand. */
const Ordering = ({
  label,
  field,
  order,
  usual,
  onOrder,
}: {
  label: string;
  field: ReturnType<typeof fieldAt>;
  order: Order | undefined;
  usual: string;
  onOrder: (order: Order | undefined) => void;
}) => {
  const { t } = useLingui();
  const mine = Array.isArray(order) ? order : undefined;
  const choices = field?.choices?.filter(({ retired }) => !retired) ?? [];
  const all = mine && [
    ...mine,
    ...choices.map(({ is }) => is).filter((one) => !mine.includes(one)),
  ];
  const move = (at: number, by: number) => {
    if (!all) return;
    const next = [...all];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    onOrder(next);
  };

  return (
    <>
      <Pick
        label={label}
        value={mine ? 'mine' : ((order as string | undefined) ?? usual)}
        options={[
          {
            value: 'key',
            label: choices.length ? t`As the choices stand` : t`Rising`,
          },
          {
            value: '-key',
            label: choices.length
              ? t`Against how the choices stand`
              : t`Falling`,
          },
          { value: 'name', label: t`From A to Z` },
          { value: '-name', label: t`From Z to A` },
          { value: 'value', label: t`Smallest first` },
          { value: '-value', label: t`Largest first` },
          ...(choices.length
            ? [{ value: 'mine', label: t`My own order` }]
            : []),
        ]}
        onPick={(next) =>
          onOrder(
            next === 'mine'
              ? choices.map(({ is }) => is)
              : (next as Order | undefined),
          )
        }
      />
      {all?.map((one, at) => (
        <StyledRow key={one}>
          <span>
            {word(choices.find(({ is }) => is === one)?.words ?? one)}
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Move up`}
            disabled={at === 0}
            startIcon={<IconArrowUp />}
            onClick={() => move(at, -1)}
          />
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Move down`}
            disabled={at === all.length - 1}
            startIcon={<IconArrowDown />}
            onClick={() => move(at, 1)}
          />
        </StyledRow>
      ))}
    </>
  );
};

export const ChartSettings = ({
  chart,
  onChart,
}: {
  chart: Chart;
  onChart: (next: Partial<Chart>) => void;
}) => {
  const { t } = useLingui();
  const kinds = useAtomValue(kindsState);
  const { ask, looks } = chart;
  const fields = useFields(ask.kind);
  const change = (next: Partial<Total>) =>
    onChart({ ask: { ...ask, ...next } });

  const works: Works = ask.sum?.[0]
    ? 'sum'
    : (ask.figures?.[0]?.works ?? 'count');
  const worked = ask.sum?.[0] ?? ask.figures?.[0]?.field;
  const fits = (how: Works) =>
    fields.filter(({ value, type }) =>
      value.includes('.')
        ? false
        : how === 'yes'
          ? type === 'flag'
          : how === 'different' || how === 'filled'
            ? true
            : type === 'number' ||
              type === 'money' ||
              ((how === 'least' || how === 'most') &&
                looks === 'number' &&
                (type === 'date' || type === 'time')),
    );
  const figure = (how: Works, field = fits(how)[0]?.value): Partial<Total> => ({
    sum: how === 'sum' && field ? [field] : undefined,
    figures:
      how !== 'count' && how !== 'sum' && field
        ? [{ works: how, field }]
        : undefined,
  });

  const by = fieldAt(kinds, ask.kind, ask.by);
  const then = fieldAt(kinds, ask.kind, ask.then);
  const isTime = (type: string | undefined) =>
    type === 'date' || type === 'time';
  const per = (
    label: string,
    value: Total['per'],
    onPer: (per: Per | undefined) => void,
  ) => (
    <Pick<Per>
      label={label}
      value={value ?? undefined}
      options={[
        { value: 'day', label: t`Day` },
        { value: 'week', label: t`Week` },
        { value: 'month', label: t`Month` },
        { value: 'quarter', label: t`Quarter` },
        { value: 'year', label: t`Year` },
        { value: 'weekday', label: t`Day of the week` },
        { value: 'month_of_year', label: t`Month of the year` },
        { value: 'quarter_of_year', label: t`Quarter of the year` },
      ]}
      onPick={onPer}
    />
  );
  const typeOf = (path: string | undefined) =>
    fields.find(({ value }) => value === path)?.type;
  const group = (path: string | undefined) => ({
    path,
    per: isTime(typeOf(path)) ? ('month' as const) : undefined,
  });

  const drawn = looks !== 'number';
  const upright = looks === 'bars' || looks === 'lines';
  const turns: [keyof Chart, string, boolean][] = [
    ['lying', t`Lying bars`, looks === 'bars'],
    ['stacked', t`On top of each other`, upright && !!ask.then],
    ['running', t`Running total`, upright],
    ['skip_empty', t`Leave out what is empty`, drawn],
    ['values', t`Figures beside them`, drawn],
    ['whole', t`Total in the middle`, looks === 'pie'],
    ['exact', t`Every digit`, true],
  ];

  return (
    <>
      <Pick
        label={t`Kind of chart`}
        value={looks}
        options={[
          { value: 'number', label: t`Number` },
          { value: 'bars', label: t`Bars` },
          { value: 'lines', label: t`Lines` },
          { value: 'pie', label: t`Pie` },
        ]}
        onPick={(next) => next && onChart({ looks: next })}
      />
      <Pick
        label={t`About`}
        value={ask.kind}
        options={kinds
          .filter(({ name, may }) => !INNER.has(name) && may.includes('see'))
          .map(({ name, words }) => ({ value: name, label: word(words) }))}
        onPick={(kind) =>
          kind &&
          onChart({
            ask: { kind },
            share: undefined,
            order: undefined,
            then_order: undefined,
          })
        }
      />
      <StyledRow>
        <Pick<Works>
          label={t`Figure`}
          value={works}
          options={[
            { value: 'count', label: t`Count` },
            { value: 'sum', label: t`Sum` },
            { value: 'average', label: t`Average` },
            { value: 'least', label: t`Least` },
            { value: 'most', label: t`Most` },
            { value: 'different', label: t`Different values` },
            { value: 'filled', label: t`Filled in` },
            { value: 'yes', label: t`Yes` },
          ]}
          onPick={(how) => how && change(figure(how))}
        />
        {works !== 'count' && (
          <Pick
            label={t`Of`}
            value={worked}
            options={fits(works)}
            onPick={(field) => change(figure(works, field))}
          />
        )}
      </StyledRow>

      <h4>{t`Which ones`}</h4>
      <Tests
        kind={ask.kind}
        test={ask.where ?? undefined}
        onTest={(where) => change({ where })}
      />
      {!drawn && works === 'count' && (
        <>
          <Turn
            on={chart.share !== undefined}
            onTurn={(on) => onChart({ share: on ? { all: [] } : undefined })}
          >
            {t`As a share of them`}
          </Turn>
          {chart.share && (
            <Tests
              kind={ask.kind}
              test={chart.share}
              onTest={(share) => onChart({ share: share ?? { all: [] } })}
            />
          )}
        </>
      )}

      {drawn && (
        <>
          <h4>{t`Divided`}</h4>
          <Pick
            label={
              looks === 'pie' ? t`One slice for each` : t`One point for each`
            }
            value={ask.by ?? undefined}
            none={ask.by ? undefined : t`Choose`}
            options={fields}
            onPick={(path) => {
              const next = group(path);
              onChart({
                ask: { ...ask, by: next.path, per: next.per },
                order: undefined,
              });
            }}
          />
          {isTime(by?.type) &&
            per(t`Stretch of time`, ask.per, (next) => change({ per: next }))}
          <Ordering
            label={t`Order`}
            field={by}
            order={chart.order}
            usual={looks === 'pie' ? '-value' : 'key'}
            onOrder={(order) => onChart({ order })}
          />
        </>
      )}
      {upright && (
        <>
          <Pick
            label={t`And within them for each`}
            value={ask.then ?? undefined}
            none={t`Nothing more`}
            options={fields}
            onPick={(path) => {
              const next = group(path);
              onChart({
                ask: { ...ask, then: next.path, then_per: next.per },
                then_order: undefined,
              });
            }}
          />
          {isTime(then?.type) &&
            per(t`Stretch of time`, ask.then_per, (next) =>
              change({ then_per: next }),
            )}
          {ask.then && (
            <Ordering
              label={t`Order within them`}
              field={then}
              order={chart.then_order}
              usual="key"
              onOrder={(then_order) => onChart({ then_order })}
            />
          )}
        </>
      )}

      <h4>{t`Appearance`}</h4>
      {turns.map(
        ([name, label, there]) =>
          there && (
            <Turn
              key={name}
              on={chart[name] as boolean | undefined}
              onTurn={(on) => onChart({ [name]: on })}
            >
              {label}
            </Turn>
          ),
      )}
      {drawn && (
        <>
          <Turn
            on={!chart.no_legend}
            onTurn={(on) => onChart({ no_legend: on ? undefined : true })}
          >
            {t`Legend`}
          </Turn>
          <Pick
            label={t`Colour`}
            value={chart.color}
            none={t`By itself`}
            options={COLORS.map((value) => ({ value, label: word(value) }))}
            onPick={(color) => onChart({ color })}
          />
        </>
      )}
      {upright && (
        <>
          <Pick
            label={t`Names on the axes`}
            value={chart.axes}
            none={t`None`}
            options={[
              { value: 'x', label: t`Below` },
              { value: 'y', label: t`At the side` },
              { value: 'both', label: t`Both` },
            ]}
            onPick={(axes) => onChart({ axes })}
          />
          <StyledRow>
            <Figure
              label={t`From`}
              value={chart.least}
              onWrite={(least) => onChart({ least })}
            />
            <Figure
              label={t`To`}
              value={chart.most}
              onWrite={(most) => onChart({ most })}
            />
          </StyledRow>
        </>
      )}
      <StyledRow>
        <Write
          label={t`Before the figure`}
          value={chart.before}
          onWrite={(before) => onChart({ before })}
        />
        <Write
          label={t`After it`}
          value={chart.after}
          onWrite={(after) => onChart({ after })}
        />
      </StyledRow>
    </>
  );
};

const TableSettings = ({
  table,
  onTable,
}: {
  table: Table;
  onTable: (next: Partial<Table>) => void;
}) => {
  const { t } = useLingui();
  const kinds = useAtomValue(kindsState);
  const { rows = [] } = useRows('view', {
    fields: ['name', 'kind', 'owner'],
    // Nobody else would see one of somebody's own.
    where: {
      any: [
        { field: 'owner', empty: true },
        ...(table.view ? [{ field: 'id', is: table.view }] : []),
      ],
    },
    order: ['name'],
    limit: 2000,
  });

  return (
    <>
      <Pick
        label={t`View`}
        value={table.view}
        none={t`Choose`}
        options={rows.map(({ id, name, kind, owner }) => ({
          value: id,
          label: [
            name ?? '',
            word(
              kinds.find((one) => one.name === kind)?.words ?? String(kind),
            ),
            ...(owner ? [t`Only me`] : []),
          ].join(' · '),
        }))}
        onPick={(view) => onTable({ view })}
      />
      <p>{t`Others see nothing here when the view is only yours, so choose one that everybody sees.`}</p>
      <Figure
        label={t`Rows at most`}
        value={table.limit ?? 10}
        onWrite={(most) =>
          onTable({ limit: Math.min(Math.max(Math.floor(most ?? 10), 1), 200) })
        }
      />
      <Turn
        on={table.edits === true}
        onTurn={(on) => onTable({ edits: on || undefined })}
      >{t`Change values in it`}</Turn>
    </>
  );
};

type SettingsProps = {
  name: string;
  onName: (name: string) => void;
  tabs: Tab[];
  onTabs: (tabs: Tab[]) => void;
  tab: Tab;
  onTab: (next: Partial<Tab>) => void;
  block: Block | undefined;
  onBlock: (next: Partial<Block>) => void;
  onPick: (id: string | undefined) => void;
};

/** What stands beside a dashboard while somebody arranges it: the block they pressed, or else the tab and what can be put on it. */
export const Settings = ({
  name,
  onName,
  tabs,
  onTabs,
  tab,
  onTab,
  block,
  onBlock,
  onPick,
}: SettingsProps) => {
  const { t } = useLingui();
  const at = tabs.findIndex(({ id }) => id === tab.id);
  const moveTab = (by: number) => {
    const next = [...tabs];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    onTabs(next);
  };
  const add = (
    made: Record<string, unknown>,
    rows: number,
    columns: number,
  ) => {
    const id = crypto.randomUUID();
    onTab({
      blocks: [
        ...tab.blocks,
        {
          id,
          title: '',
          at: { row: below(tab.blocks), column: 0, rows, columns },
          ...made,
        } as Block,
      ],
    });
    onPick(id);
  };

  if (block) {
    return (
      <StyledPanel aria-label={t`Settings of the block`}>
        <StyledRow>
          <Button
            size="sm"
            variant="ghost"
            startIcon={<IconChevronLeft />}
            onClick={() => onPick(undefined)}
          >{t`The tab`}</Button>
          <span />
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Duplicate`}
            startIcon={<IconCopy />}
            onClick={() => {
              const { id: _, at: place, ...rest } = structuredClone(block);
              add(rest, place.rows, place.columns);
            }}
          />
          <Button
            size="sm"
            variant="ghost"
            color="danger"
            aria-label={t`Remove`}
            startIcon={<IconTrash />}
            onClick={() => {
              onTab({ blocks: tab.blocks.filter(({ id }) => id !== block.id) });
              onPick(undefined);
            }}
          />
        </StyledRow>
        {block.type !== 'text' && (
          <Write
            label={t`Title`}
            value={block.title}
            onWrite={(title = '') => onBlock({ title })}
          />
        )}
        {block.type === 'chart' && (
          <ChartSettings chart={block} onChart={onBlock} />
        )}
        {block.type === 'table' && (
          <TableSettings table={block} onTable={onBlock} />
        )}
        {block.type === 'web' && (
          <Write
            label={t`Address`}
            type="url"
            value={block.address}
            onWrite={(address) => onBlock({ address })}
          />
        )}
        {block.type === 'text' && t`Write in the block itself.`}
      </StyledPanel>
    );
  }

  return (
    <StyledPanel aria-label={t`Settings of the tab`}>
      <Write
        label={t`Name of the dashboard`}
        value={name}
        onWrite={(next = '') => onName(next)}
      />
      <h4>{t`This tab`}</h4>
      <StyledRow>
        <IconPicker
          selectedIconKey={tab.icon ?? undefined}
          onChange={({ iconKey }) => onTab({ icon: iconKey })}
        />
        <Write value={tab.title} onWrite={(title = '') => onTab({ title })} />
      </StyledRow>
      <StyledRow>
        <Button
          size="sm"
          aria-label={t`Move left`}
          disabled={at <= 0}
          startIcon={<IconChevronLeft />}
          onClick={() => moveTab(-1)}
        />
        <Button
          size="sm"
          aria-label={t`Move right`}
          disabled={at === tabs.length - 1}
          startIcon={<IconChevronRight />}
          onClick={() => moveTab(1)}
        />
        <span />
        <Button
          size="sm"
          color="danger"
          disabled={tabs.length === 1}
          startIcon={<IconTrash />}
          onClick={() => onTabs(tabs.filter(({ id }) => id !== tab.id))}
        >{t`Remove the tab`}</Button>
      </StyledRow>
      <h4>{t`Put on it`}</h4>
      <Button
        fullWidth
        startIcon={<IconChartBar />}
        onClick={() =>
          add(
            {
              type: 'chart',
              title: t`Deals by stage`,
              looks: 'bars',
              ask: { kind: 'deal', by: 'stage' },
            },
            5,
            6,
          )
        }
      >{t`Chart`}</Button>
      <Button
        fullWidth
        startIcon={<IconTable />}
        onClick={() => add({ type: 'table', title: t`List` }, 6, 12)}
      >{t`List`}</Button>
      <Button
        fullWidth
        startIcon={<IconTextSize />}
        onClick={() => add({ type: 'text' }, 2, 12)}
      >{t`Text`}</Button>
      <Button
        fullWidth
        startIcon={<IconWorld />}
        onClick={() => add({ type: 'web', title: t`Web page` }, 6, 6)}
      >{t`Web page`}</Button>
    </StyledPanel>
  );
};
