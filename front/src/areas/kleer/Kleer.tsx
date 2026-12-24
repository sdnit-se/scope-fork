import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { type Id, scope, sentence, useAnswer } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import { Button } from 'twenty-ui/primitives';
import { themeCssVariables } from 'twenty-ui/theme';

import { fieldOf, kindOf, kindsState, useKind } from '@/records/kinds';
import { useRow, useRows } from '@/records/seen';
import { Shown } from '@/records/Shown';
import { isEmpty, nameOf } from '@/records/values';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { Select } from '@/ui/input/components/Select';
import { word } from '~/areas/word';

const StyledFigures = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));

  div {
    background: ${themeCssVariables.background.secondary};
    border: 1px solid ${themeCssVariables.border.color.light};
    border-radius: ${themeCssVariables.border.radius.md};
    padding: ${themeCssVariables.spacing[3]};
  }

  b {
    display: block;
    font-size: ${themeCssVariables.font.size.xl};
  }
`;

const StyledTable = styled.table`
  border-collapse: collapse;
  width: 100%;

  th,
  td {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    padding: ${themeCssVariables.spacing[2]};
    text-align: left;
    vertical-align: middle;
  }

  a {
    color: inherit;
  }

  th {
    color: ${themeCssVariables.font.color.tertiary};
    font-weight: ${themeCssVariables.font.weight.medium};
  }
`;

const StyledRow = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
`;

/** A field, what stands in it and what is to stand there. */
const StyledChange = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  grid-template-columns: 170px minmax(0, 1fr) auto minmax(0, 1fr);

  > :first-child {
    color: ${themeCssVariables.font.color.tertiary};
  }
`;

const StyledNotice = styled.p`
  background: ${themeCssVariables.background.transparent.orange};
  border-radius: ${themeCssVariables.border.radius.md};
  margin: 0;
  padding: ${themeCssVariables.spacing[3]};
`;

type Night = {
  id: Id;
  made_at: string;
  day: string;
  trial: boolean | null;
  invoices: number | null;
  customers: number | null;
  paired: number | null;
  unpaired: Unpaired[] | null;
  unmatched: number | null;
  unknown: string[] | null;
  changed: number | null;
  held?: Held[] | null;
};

/** A change that a trial, or a switch that is off, has held back. */
type Held = {
  kind: string;
  id: Id;
  make: boolean;
  trash?: boolean;
  set?: Record<string, unknown>;
  from?: Record<string, unknown>;
};

type Unpaired = { number: number; name: string; last: string; fits: Id[] };

/** A customer in Kleer that is no company here yet, and which one it is. The next night fills in what it has been invoiced. */
const Pairing = ({ one }: { one: Unpaired }) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const kind = kindOf(useAtomValue(kindsState), 'company');
  const { rows = [] } = useRows('company', {
    fields: ['name', 'kleer_numbers'],
    order: ['name'],
    limit: 2000,
  });
  const company = rows.find((row) =>
    ((row.kleer_numbers as string[] | null) ?? []).includes(String(one.number)),
  );
  const write = async (id: Id, numbers: string[]) => {
    try {
      await scope.set(
        'company',
        id,
        { kleer_numbers: numbers },
        {
          kleer_numbers: (rows.find((row) => row.id === id)?.kleer_numbers ??
            null) as string[] | null,
        },
      );
    } catch (error) {
      enqueueToast({ status: 'error', children: word(sentence(error)) });
    }
  };
  if (!kind?.fields.some(({ name, sets }) => name === 'kleer_numbers' && sets))
    return null;

  return company ? (
    <StyledRow>
      <Link to={`/object/company/${company.id}`}>{nameOf(kind, company)}</Link>
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          void write(
            company.id,
            (company.kleer_numbers as string[]).filter(
              (number) => number !== String(one.number),
            ),
          )
        }
      >{t`Undo`}</Button>
    </StyledRow>
  ) : (
    <Select<string>
      dropdownId={`kleer-${one.number}`}
      withSearchInput
      value=""
      emptyOption={{ value: '', label: t`Which company is it?` }}
      options={[
        // Those with the same name stand first.
        ...rows.filter(({ id }) => one.fits.includes(id)),
        ...rows.filter(({ id }) => !one.fits.includes(id)),
      ].map((row) => ({
        value: row.id,
        label: nameOf(kind, row) || t`Untitled`,
      }))}
      onChange={(id) =>
        void write(id, [
          ...((rows.find((row) => row.id === id)?.kleer_numbers as
            string[] | null) ?? []),
          String(one.number),
        ])
      }
    />
  );
};

const HeldBack = ({ one }: { one: Held }) => {
  const { t } = useLingui();
  const kind = useKind(one.kind);
  const { row } = useRow(one.kind, one.id, kind ? [kind.label] : []);
  const now = { id: one.id, ...one.set };
  const before = { id: one.id, ...one.from };
  const name = nameOf(kind, one.make ? now : row) || word(kind?.single ?? '');

  return (
    <tr>
      <td>
        {one.make ? (
          name
        ) : (
          <Link to={`/object/${one.kind}/${one.id}`}>{name}</Link>
        )}
      </td>
      <td>
        {one.make && `${t`Is made`} `}
        {one.trash && t`Goes to the trash`}
        {Object.keys(one.set ?? {}).flatMap((name) => {
          const field = fieldOf(kind, name);

          return field && !['link', 'any'].includes(field.type)
            ? [
                <StyledChange key={name}>
                  <span>{word(field.words)}</span>
                  <span>
                    {!isEmpty(field, before) && (
                      <Shown field={field} row={before} still lines={1} />
                    )}
                  </span>
                  <span>→</span>
                  <span>
                    {isEmpty(field, now) ? (
                      '–'
                    ) : (
                      <Shown field={field} row={now} still lines={1} />
                    )}
                  </span>
                </StyledChange>,
              ]
            : [];
        })}
      </td>
    </tr>
  );
};

const FIELDS = [
  'made_at',
  'day',
  'trial',
  'invoices',
  'customers',
  'paired',
  'unpaired',
  'unmatched',
  'unknown',
  'changed',
  'held',
];

/** So many of those held back are shown. */
const MOST = 50;

/** When the bookkeeping was last read, what came of it, and what it could not place. */
export default function Kleer() {
  const { t, i18n } = useLingui();
  const { enqueueToast } = useToast();
  const kinds = useAtomValue(kindsState);
  const [busy, setBusy] = useState<string>();
  const night = useKind('night');
  const { rows, sorry } = useRows('night', {
    // What it held back is closed to most.
    fields: FIELDS.filter((name) => !night || fieldOf(night, name)),
    order: ['-made_at'],
    limit: 30,
  });
  const nights = rows as Night[] | undefined;
  const last = nights?.find(({ trial }) => !trial);
  const newest = nights?.[0];
  const held = newest?.held ?? [];
  const late =
    last !== undefined &&
    Date.now() - new Date(last.made_at).getTime() > 36 * 3_600_000;
  const { answer: told } = useAnswer(
    async () =>
      last === undefined
        ? { changes: [], rests: ['night'] }
        : {
            ...(await scope.act('changes', { record: last.id })).answer,
            rests: ['night'],
          },
    `kleer ${last?.id}`,
  );
  const call = told?.changes[0]?.call;
  const when = (at: string) =>
    i18n.date(at, { dateStyle: 'medium', timeStyle: 'short' });

  const has = async (
    name: string,
    work: () => Promise<unknown>,
    then: string,
  ) => {
    setBusy(name);
    try {
      await work();
      enqueueToast({ status: 'success', children: then });
    } catch (error) {
      enqueueToast({ status: 'error', children: word(sentence(error)) });
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <SettingsPageLayout
      title={t`Kleer`}
      links={[{ children: t`Workspace` }, { children: t`Kleer` }]}
    >
      <SettingsPageContainer>
        <p>{t`Every night the bookkeeping in Kleer is read, and what each customer has been invoiced is brought here. Nothing is ever written in Kleer.`}</p>
        {sorry && <p role="alert">{word(sorry)}</p>}
        {kinds.length > 0 && !kindOf(kinds, 'night') && (
          <p>{t`This is closed to you.`}</p>
        )}
        {nights && !last && (
          <StyledNotice>{t`Kleer has not been read yet. It needs the number of the company there, and a key, among the settings.`}</StyledNotice>
        )}
        {last && (
          <Section.Root>
            <Section.Header title={t`Last read ${when(last.made_at)}`} />
            {late && (
              <StyledNotice role="alert">{t`It should have been read since then, and it has not. The reason is in the inbox of whoever takes care of Scope.`}</StyledNotice>
            )}
            <StyledFigures>
              <div>
                <b>{last.invoices ?? 0}</b>
                {t`invoices`}
              </div>
              <div>
                <b>
                  {last.paired ?? 0} / {last.customers ?? 0}
                </b>
                {t`customers that are a company here`}
              </div>
              <div>
                <b>{last.unmatched ?? 0}</b>
                {t`references that are no contact here`}
              </div>
              <div>
                <b>{last.changed ?? 0}</b>
                {t`records changed`}
              </div>
            </StyledFigures>
          </Section.Root>
        )}
        {nights && (
          <>
            <StyledRow>
              <Button
                loading={busy === 'trial'}
                onClick={() =>
                  void has(
                    'trial',
                    () => scope.act('kleer.night', { trial: true }),
                    t`It is being read. What it would change is below in a moment.`,
                  )
                }
              >{t`Read it and only look`}</Button>
              <Button
                loading={busy === 'now'}
                onClick={() =>
                  void has(
                    'now',
                    () => scope.act('kleer.night', { trial: false }),
                    t`It is being read. The figures are here in a moment.`,
                  )
                }
              >{t`Read it now`}</Button>
              {call && (last?.changed ?? 0) > 0 && (
                <Button
                  color="danger"
                  loading={busy === 'undo'}
                  onClick={() =>
                    void has(
                      'undo',
                      () => scope.act('undo', { call }),
                      t`All that it changed is as it was before.`,
                    )
                  }
                >{t`Take back what it changed`}</Button>
              )}
            </StyledRow>
            {(newest?.unpaired ?? []).length > 0 && (
              <Section.Root>
                <Section.Header
                  title={t`Customers in Kleer that are no company here`}
                  description={t`Say which company it is, and the next night fills in what it has been invoiced.`}
                />
                <StyledTable>
                  <thead>
                    <tr>
                      <th>{t`Customer`}</th>
                      <th>{t`Number`}</th>
                      <th>{t`Latest invoice`}</th>
                      <th>{t`Company`}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(newest?.unpaired ?? []).map((one) => (
                      <tr key={one.number}>
                        <td>{one.name}</td>
                        <td>{one.number}</td>
                        <td>{one.last}</td>
                        <td>
                          <Pairing one={one} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </StyledTable>
              </Section.Root>
            )}
            {(newest?.unknown ?? []).length > 0 && (
              <Section.Root>
                <Section.Header
                  title={t`Products that mean nothing here yet`}
                  description={t`Say what each of them is in kleer.names, among what this company has filled in.`}
                />
                <p>{(newest?.unknown ?? []).join(', ')}</p>
              </Section.Root>
            )}
          </>
        )}
        {held.length > 0 && (
          <Section.Root>
            <Section.Header
              title={`${newest?.trial ? t`What it would change` : t`What was held back`} (${held.length})`}
            />
            <StyledTable>
              <tbody>
                {held.slice(0, MOST).map((one) => (
                  <HeldBack key={`${one.kind} ${one.id}`} one={one} />
                ))}
              </tbody>
            </StyledTable>
            {held.length > MOST && (
              <p>{t`These are the first ${MOST}. The figures above count all.`}</p>
            )}
          </Section.Root>
        )}
        {nights && nights.length > 0 && (
          <Section.Root>
            <Section.Header title={t`Each time`} />
            <StyledTable>
              <thead>
                <tr>
                  <th>{t`When`}</th>
                  <th>{t`Invoices`}</th>
                  <th>{t`Records changed`}</th>
                  <th aria-hidden />
                </tr>
              </thead>
              <tbody>
                {nights.map((night) => (
                  <tr key={night.id}>
                    <td>{when(night.made_at)}</td>
                    <td>{night.invoices}</td>
                    <td>{night.changed}</td>
                    <td>{night.trial && t`Only to look`}</td>
                  </tr>
                ))}
              </tbody>
            </StyledTable>
          </Section.Root>
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
}
