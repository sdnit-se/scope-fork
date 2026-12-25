import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { type Kind, scope, type Total, useAnswer } from 'scope';
import { formatToShortNumber } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { Waiting } from '@/records/page/Waiting';
import { kindOf, kindsState } from '@/records/kinds';
import { askOf, both, fieldAt, mayAsk, testFor } from '~/areas/dashboards/ask';
import { Drawing } from '~/areas/dashboards/Drawing';
import {
  figuresOf,
  type Group,
  nameOfFigure,
  type Point,
  wholeOf,
} from '~/areas/dashboards/figures';
import {
  type Chart as ChartBlock,
  inPeriod,
  type Period,
} from '~/areas/dashboards/layout';
import { useOpenList } from '~/areas/dashboards/useOpenList';
import { word } from '~/areas/word';

const StyledNumber = styled.h2`
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.xxl};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  @container block (max-height: 72px) {
    font-size: ${themeCssVariables.font.size.xl};
  }
`;

export const StyledSaid = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
  height: 100%;
  justify-content: center;
  text-align: center;
`;

const useGroups = (ask: Total | undefined) => {
  // The answer before stands until the new one comes, unless it is divided by something else and cannot be drawn as this.
  const shape = JSON.stringify({ ...ask, where: undefined });
  const { answer, sorry } = useAnswer(
    async () => ({
      ...(ask === undefined
        ? { groups: [], rests: [] }
        : (await scope.act('total', ask)).answer),
      shape,
    }),
    JSON.stringify(ask ?? null),
  );

  return {
    groups:
      answer?.shape === shape ? (answer.groups as Group[]) : undefined,
    sorry,
  };
};

/** What a figure is called: the count of a kind, or what is worked out of a field. */
export const useNameOfFigure = () => {
  const { t } = useLingui();

  return (kind: Kind | undefined, ask: Total) => {
    const works = ask.sum?.[0] ? 'sum' : ask.figures?.[0]?.works;
    const path = ask.sum?.[0] ?? ask.figures?.[0]?.field;
    const what = word(
      (path && kind?.fields.find(({ name }) => name === path)?.words) ||
        (kind?.words ?? ''),
    );
    switch (works) {
      case undefined:
        return t`Number of ${what}`;
      case 'sum':
        return t`Sum of ${what}`;
      case 'average':
        return t`Average of ${what}`;
      case 'least':
        return t`Least of ${what}`;
      case 'most':
        return t`Most of ${what}`;
      case 'different':
        return t`Different values of ${what}`;
      case 'filled':
        return t`With ${what}`;
      case 'yes':
        return t`Yes to ${what}`;
    }
  };
};

type ChartProps = {
  chart: ChartBlock;
  /** What the reader chose in place of the period that is kept. */
  period?: Period;
  /** While somebody arranges the page, pressing a bar leads nowhere. */
  still?: boolean;
};

/** One question to the server, drawn. It is asked again whenever something it rests on has changed. */
export const Chart = ({ chart, period, still }: ChartProps) => {
  const { t, i18n } = useLingui();
  const { formatNumber } = useNumberFormat();
  const nameOf = useNameOfFigure();
  const openList = useOpenList();
  const kinds = useAtomValue(kindsState);
  const { where } = chart.ask;
  const ask: Total = {
    ...askOf(chart),
    where: where && period ? inPeriod(where, period) : where,
  };
  const isNumber = chart.looks === 'number';
  const open = mayAsk(kinds, ask);
  const { groups, sorry } = useGroups(open ? ask : undefined);
  const part = useGroups(
    open && isNumber && chart.share
      ? { ...ask, where: both(ask.where, chart.share) }
      : undefined,
  );

  if (kinds.length === 0) return <Waiting />;
  if (!open)
    return (
      <StyledSaid>{t`This shows something that is closed to you, or that is gone.`}</StyledSaid>
    );
  if (groups === undefined || part.groups === undefined)
    return sorry || part.sorry ? (
      <StyledSaid role="alert">{sorry ?? part.sorry}</StyledSaid>
    ) : (
      <Waiting />
    );

  const full = (value: number) =>
    `${chart.before ?? ''}${formatNumber(value, { decimals: Number.isInteger(value) ? 0 : 2 })}${chart.after ?? ''}`;
  const short = chart.exact
    ? full
    : (value: number) =>
        `${chart.before ?? ''}${formatToShortNumber(value)}${chart.after ?? ''}`;

  if (isNumber) {
    const figure = nameOfFigure(ask);
    const value = figure === undefined ? undefined : groups[0]?.[figure];
    const whole = wholeOf(groups, ask);
    const count = groups[0]?.count ?? 0;
    const said = chart.share
      ? `${count === 0 ? 0 : Number(((100 * (part.groups[0]?.count ?? 0)) / count).toFixed(1))}%`
      : typeof value === 'string'
        ? i18n.date(value, { dateStyle: 'medium' })
        : whole.length === 0
          ? '-'
          : whole
              .map(([currency, amount]) =>
                whole.length > 1
                  ? `${short(amount)} ${currency}`
                  : short(amount),
              )
              .join(' · ');

    return <StyledNumber title={said}>{said}</StyledNumber>;
  }

  const kind = kindOf(kinds, ask.kind);
  const field = fieldAt(kinds, ask.kind, ask.by);
  const figures = figuresOf(
    groups,
    { ...chart, ask },
    field,
    fieldAt(kinds, ask.kind, ask.then),
    {
      locale: i18n.locale,
      none: t`Not set`,
      yes: t`Yes`,
      no: t`No`,
      word,
    },
  );
  // Two currencies are never added together, and a slice shows one.
  const [currency, ...others] =
    chart.looks === 'pie' ? figures.series.map(({ label }) => label) : [];
  const rest = others.join(', ');
  const press = ({ key }: Point) => {
    const test = testFor(ask, key);
    if (test) openList(ask.kind, both(ask.where, test));
  };

  return (
    <Drawing
      chart={chart}
      figures={figures}
      names={{ key: word(field?.words ?? ''), figure: nameOf(kind, ask) }}
      short={short}
      full={full}
      onPress={
        still || testFor(ask, '2000-01-01') === undefined ? undefined : press
      }
    >
      {others.length > 0 && (
        <StyledSaid
          style={{ height: 'auto' }}
        >{t`Only ${currency} is shown. There are amounts in ${rest} too.`}</StyledSaid>
      )}
      {figures.leftOut && (
        <StyledSaid
          style={{ height: 'auto' }}
        >{t`Only the first 100 values and 50 series are shown.`}</StyledSaid>
      )}
    </Drawing>
  );
};
