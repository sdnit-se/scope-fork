import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { type Field, type Where } from 'scope';
import { IconPlus, IconX } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';
import { themeCssVariables } from 'twenty-ui/theme';

import { kindOf, kindsState, useKind } from '@/records/kinds';
import { useRows } from '@/records/seen';
import { nameOf } from '@/records/values';
import { fieldAt } from '~/areas/dashboards/ask';
import { type Period, PERIODS } from '~/areas/dashboards/layout';
import { Figure, Pick, StyledRow, Write } from '~/areas/dashboards/Panel';
import { useFields } from '~/areas/dashboards/useFields';
import { usePeriodNames } from '~/areas/dashboards/usePeriodNames';
import { word } from '~/areas/word';

const StyledGroup = styled.div`
  border: 1px solid ${themeCssVariables.border.color.light};
  border-radius: ${themeCssVariables.border.radius.md};
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  padding: ${themeCssVariables.spacing[2]};
`;

const StyledChoices = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[1]};
`;

const StyledSeveral = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[1]};
`;

const JOINS = ['all', 'any', 'none'] as const;
const joinOf = (test: Where) =>
  JOINS.find((join) => (test as Record<string, unknown>)[join]);
const inside = (test: Where): Where[] => {
  const join = joinOf(test);

  return join ? ((test as Record<string, Where[]>)[join] ?? []) : [test];
};

type Way =
  | 'is'
  | 'not'
  | 'has'
  | 'from'
  | 'to'
  | 'before'
  | 'period'
  | 'past'
  | 'future'
  | 'filled'
  | 'empty';

const waysFor = (field: Field): Way[] => {
  switch (field.type) {
    case 'date':
    case 'time':
      return ['period', 'from', 'before', 'past', 'future', 'filled', 'empty'];
    case 'number':
    case 'money':
      return ['from', 'to', 'before', 'is', 'filled', 'empty'];
    case 'flag':
      return ['is', 'not'];
    case 'choice':
    case 'choices':
    case 'link':
      return ['is', 'not', 'filled', 'empty'];
    case 'any':
    case 'data':
    case 'secret':
      return ['filled', 'empty'];
    default:
      return ['has', 'is', 'not', 'filled', 'empty'];
  }
};

/** Exactly this, as the old program and the lists ask for an amount. */
const isPair = ({ from, to }: Where) =>
  from !== undefined && from !== null && from === to;

const wayOf = (test: Where): Way => {
  if (typeof test.empty === 'boolean') return test.empty ? 'empty' : 'filled';
  if (test.before === 'now' && !test.from) return 'past';
  if (test.from === 'now' && !test.before) return 'future';
  if (test.from && test.before) return 'period';
  if (isPair(test)) return 'is';

  return (
    (['is', 'not', 'has', 'from', 'to', 'before'] as const).find(
      (way) => test[way] !== undefined && test[way] !== null,
    ) ?? 'is'
  );
};

const begun = (field: string, way: Way): Where => {
  switch (way) {
    case 'empty':
      return { field, empty: true };
    case 'filled':
      return { field, empty: false };
    case 'past':
      return { field, before: 'now' };
    case 'future':
      return { field, from: 'now' };
    case 'period':
      return { field, ...PERIODS.this_week };
    default:
      return { field, [way]: way === 'is' || way === 'not' ? [] : '' };
  }
};

const list = (value: unknown): unknown[] =>
  Array.isArray(value)
    ? value
    : value === undefined || value === null
      ? []
      : [value];

/** Which records of the kind that a link leads to, and `me` for a colleague. */
const Linked = ({
  field,
  value,
  onWrite,
}: {
  field: Field;
  value: unknown[];
  onWrite: (value: unknown[]) => void;
}) => {
  const { t } = useLingui();
  const kind = useKind(field.links);
  const { rows = [] } = useRows(
    field.links ?? '',
    kind && { fields: [kind.label], order: [kind.label], limit: 2000 },
  );

  const options = [
    ...(field.links === 'member' ? [{ value: 'me', label: t`Me` }] : []),
    ...rows.map((row) => ({
      value: row.id,
      label: nameOf(kind, row) || t`Untitled`,
    })),
  ];

  return (
    <StyledSeveral>
      {(value.length > 0 ? value : [undefined]).map((one, at) => (
        <Pick
          key={at}
          value={one === undefined ? undefined : String(one)}
          none={t`Choose`}
          options={options}
          onPick={(next) => onWrite(value.toSpliced(at, 1, ...(next === undefined ? [] : [next])))}
        />
      ))}
    </StyledSeveral>
  );
};

const Value = ({
  field,
  test,
  onTest,
}: {
  field: Field;
  test: Where;
  onTest: (test: Where) => void;
}) => {
  const { t } = useLingui();
  const names = usePeriodNames();
  const way = wayOf(test);
  const write = (value: unknown) => onTest({ field: test.field, [way]: value });

  if (['past', 'future', 'empty', 'filled'].includes(way)) return null;
  if (way === 'period') {
    const kept = (Object.keys(PERIODS) as Period[]).find(
      (one) =>
        PERIODS[one].from === test.from && PERIODS[one].before === test.before,
    );

    return (
      <Pick
        value={kept}
        none={kept ? undefined : `${test.from} – ${test.before}`}
        options={(Object.keys(PERIODS) as Period[]).map((value) => ({
          value,
          label: names[value],
        }))}
        onPick={(one) => one && onTest({ field: test.field, ...PERIODS[one] })}
      />
    );
  }
  const value = isPair(test)
    ? test.from
    : (test as Record<string, unknown>)[way];
  if (field.type === 'link')
    return <Linked field={field} value={list(value)} onWrite={write} />;
  if (field.type === 'flag')
    return (
      <Pick
        value={
          list(value).length === 0
            ? undefined
            : list(value)[0] === false
              ? 'no'
              : 'yes'
        }
        none={list(value).length === 0 ? t`Choose` : undefined}
        options={[
          { value: 'yes', label: t`Yes` },
          { value: 'no', label: t`No` },
        ]}
        onPick={(one) => write(one === 'yes')}
      />
    );
  if (field.choices) {
    const picked = list(value);

    return (
      <StyledChoices>
        {field.choices
          .filter((one) => !one.retired || picked.includes(one.is))
          .map((one) => (
            <Button
              key={one.is}
              size="sm"
              variant={picked.includes(one.is) ? 'solid' : 'outline'}
              color={picked.includes(one.is) ? 'accent' : 'neutral'}
              aria-pressed={picked.includes(one.is)}
              onClick={() =>
                write(
                  picked.includes(one.is)
                    ? picked.filter((other) => other !== one.is)
                    : [...picked, one.is],
                )
              }
            >
              {word(one.words ?? one.is)}
            </Button>
          ))}
      </StyledChoices>
    );
  }
  if (field.type === 'number' || field.type === 'money') {
    const [number] = list(value);

    return (
      <Figure
        field={field}
        value={typeof number === 'number' ? number : undefined}
        onWrite={(number) => write(number ?? '')}
      />
    );
  }

  return (
    <Write
      type={
        field.type === 'date' || field.type === 'time' ? 'date' : undefined
      }
      value={String(list(value)[0] ?? '')}
      onWrite={(text) => write(text ?? '')}
    />
  );
};

/** Whether a test says what to look for, so that the server can be asked. */
const isWhole = (test: Where): boolean =>
  joinOf(test)
    ? inside(test).length > 0
    : typeof test.empty === 'boolean' ||
      [
        test.is,
        test.not,
        test.has,
        test.from,
        test.to,
        test.before,
        test.words,
      ].some(
        (value) =>
          value !== undefined &&
          value !== null &&
          value !== '' &&
          !(Array.isArray(value) && value.length === 0),
      );

/** What is asked of the server: the test without what nobody has filled in yet. */
export const wholeTest = (test: Where | undefined): Where | undefined => {
  if (test === undefined) return undefined;
  const join = joinOf(test);
  if (!join) return isWhole(test) ? test : undefined;
  const parts = inside(test).flatMap((one) => wholeTest(one) ?? []);

  return parts.length === 0 ? undefined : ({ [join]: parts } as Where);
};

type TestsProps = {
  kind: string;
  test: Where | undefined;
  onTest: (test: Where | undefined) => void;
  nested?: boolean;
};

/** Tests on the records of a kind, all of which or any of which must hold. */
export const Tests = ({ kind, test, onTest, nested }: TestsProps) => {
  const { t } = useLingui();
  const kinds = useAtomValue(kindsState);
  const fields = useFields(kind);
  const join = (test && joinOf(test)) || 'all';
  const parts = test ? inside(test) : [];
  const ways: Record<Way, string> = {
    is: t`is`,
    not: t`is not`,
    has: t`contains`,
    from: t`from`,
    to: t`at most`,
    before: t`before`,
    period: t`in the period`,
    past: t`in the past`,
    future: t`in the future`,
    filled: t`is filled in`,
    empty: t`is empty`,
  };
  const write = (next: Where[], how: string = join) =>
    onTest(next.length === 0 ? undefined : ({ [how]: next } as Where));
  const put = (at: number, next: Where | undefined) =>
    write(parts.flatMap((one, nr) => (nr === at ? (next ?? []) : one)));
  const first = kindOf(kinds, kind)?.label ?? 'id';

  return (
    <StyledGroup>
      {(parts.length > 1 || nested) && (
        <Pick
          value={join}
          options={[
            { value: 'all', label: t`All of these` },
            { value: 'any', label: t`Any of these` },
            { value: 'none', label: t`None of these` },
          ]}
          onPick={(how) => write(parts, how)}
        />
      )}
      {parts.map((part, at) => {
        if (joinOf(part))
          return (
            <Tests
              key={at}
              kind={kind}
              test={part}
              onTest={(next) => put(at, next)}
              nested
            />
          );
        const field = fieldAt(kinds, kind, part.field);

        return (
          <div key={at}>
            <StyledRow>
              <Pick
                value={part.field ?? undefined}
                none={field ? undefined : (part.field ?? '')}
                options={fields}
                onPick={(path) => {
                  const next = fieldAt(kinds, kind, path);
                  if (path && next) put(at, begun(path, waysFor(next)[0]));
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label={t`Remove`}
                startIcon={<IconX />}
                onClick={() => put(at, undefined)}
              />
            </StyledRow>
            {field && (
              <StyledRow>
                <Pick
                  value={wayOf(part)}
                  options={[
                    ...new Set([...waysFor(field), wayOf(part)]),
                  ].map((value) => ({
                    value,
                    label: ways[value],
                  }))}
                  onPick={(way) => way && put(at, begun(part.field ?? '', way))}
                />
                <Value
                  field={field}
                  test={part}
                  onTest={(next) => put(at, next)}
                />
              </StyledRow>
            )}
          </div>
        );
      })}
      <StyledRow>
        <Button
          size="sm"
          variant="ghost"
          startIcon={<IconPlus />}
          onClick={() => {
            const field = fieldAt(kinds, kind, first);
            write([
              ...parts,
              begun(first, field ? waysFor(field)[0] : 'filled'),
            ]);
          }}
        >{t`Test`}</Button>
        {!nested && (
          <Button
            size="sm"
            variant="ghost"
            startIcon={<IconPlus />}
            onClick={() => write([...parts, { any: [begun(first, 'filled')] }])}
          >{t`Group`}</Button>
        )}
      </StyledRow>
    </StyledGroup>
  );
};
