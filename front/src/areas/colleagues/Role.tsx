import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { scope, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { TO_CUSTOMERS } from '~/areas/colleagues/access';
import { useDo } from '~/areas/rows';
import { word } from '~/areas/word';

const MAY = ['see', 'make', 'change', 'trash', 'erase'] as const;

type May = (typeof MAY)[number] | 'do';

const StyledTable = styled.table`
  border-collapse: collapse;
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.md};
  width: 100%;

  th,
  td {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    font-weight: ${themeCssVariables.font.weight.regular};
    height: 32px;
    padding: 0 ${themeCssVariables.spacing[1]};
    text-align: center;
  }

  thead th {
    color: ${themeCssVariables.font.color.tertiary};
    font-size: ${themeCssVariables.font.size.sm};
  }

  tr > :first-child {
    text-align: left;
  }

  label {
    align-items: center;
    display: inline-flex;
    gap: ${themeCssVariables.spacing[1]};
    margin: 0 ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[2]} 0;
  }
`;

/** What one role may see and do, which is what the server goes by. */
export const Role = () => {
  const { t } = useLingui();
  const { role = '' } = useParams();
  const navigate = useNavigate();
  const { busy, does } = useDo();
  const [typed, type] = useState<string>();
  const one = useFind('role', {
    fields: ['words'],
    where: { field: 'name', is: role },
  })?.[0];
  const kinds = useFind('kind', {
    fields: ['name', 'words'],
    order: ['words'],
    limit: 500,
  });
  const closed = useFind('field', {
    fields: ['kind', 'name', 'words'],
    where: { field: 'closed', is: true },
    limit: 2000,
  });
  const rights = useFind('rights', {
    fields: ['role', 'kind', 'may', 'opens'],
    limit: 2000,
  });
  const mine = rights?.filter((right) => right.role === role) ?? [];
  const all = mine.some(({ kind }) => kind === '*');
  const operations = [
    ...new Set([
      TO_CUSTOMERS,
      ...(rights ?? []).flatMap(({ kind, may }) =>
        kind !== '*' && (may as May[] | null)?.includes('do') ? [kind ?? ''] : [],
      ),
    ]),
  ].sort();

  const put = (kind: string, set: { may?: May[]; opens?: string[] }) => {
    const line = mine.find((right) => right.kind === kind);

    void does(() =>
      line
        ? scope.set('rights', line.id, set, {
            ...(set.may && { may: line.may }),
            ...(set.opens && { opens: line.opens }),
          })
        : scope.make('rights', { role, kind, may: ['see'], ...set }),
    );
  };

  // Nobody changes what they cannot see, so seeing comes and goes with the rest.
  const toggled = (may: May[], what: May) => {
    if (!may.includes(what))
      return what === 'see' || what === 'do' || may.includes('see')
        ? [...may, what]
        : [...may, 'see' as const, what];
    return what === 'see' ? [] : may.filter((one) => one !== what);
  };

  const titles: Record<(typeof MAY)[number], string> = {
    see: t`See`,
    make: t`Make`,
    change: t`Alter`,
    trash: t`Throw away`,
    erase: t`Erase for good`,
  };

  return (
    <SettingsPageLayout
      title={one && word(one.words ?? '')}
      links={[
        { children: t`Workspace` },
        { children: t`Members`, href: '/settings/members' },
        { children: t`Roles`, href: '/settings/members#roles' },
        { children: one ? word(one.words ?? '') : '' },
      ]}
    >
      <SettingsPageContainer>
        {one && (
          <Section.Root>
            <Section.Header title={t`Name`} />
            <SettingsTextInput
              instanceId="role-words"
              value={typed ?? one.words ?? ''}
              onChange={type}
              onBlur={() =>
                typed &&
                typed !== one.words &&
                void does(() => scope.set('role', one.id, { words: typed })).then(
                  () => type(undefined),
                )
              }
            />
          </Section.Root>
        )}
        <Section.Root>
          <Section.Header
            title={t`What it may do`}
            description={
              all
                ? t`Everything. That cannot be changed, so that somebody always can change the rest.`
                : t`What is not ticked is closed, in lists, search, history and for agents too`
            }
          />
          {!all && (
            <StyledTable>
              <thead>
                <tr>
                  <th scope="col">{t`Kind`}</th>
                  {MAY.map((what) => (
                    <th key={what} scope="col">
                      {titles[what]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {kinds?.map(({ name, words }) => {
                  const line = mine.find(({ kind }) => kind === name);
                  const may = (line?.may ?? []) as May[];
                  const opens = line?.opens ?? [];
                  const hidden = may.includes('see')
                    ? (closed?.filter(({ kind }) => kind === name) ?? [])
                    : [];

                  return [
                    <tr key={name}>
                      <th scope="row">{word(words ?? '')}</th>
                      {MAY.map((what) => (
                        <td key={what}>
                          <input
                            type="checkbox"
                            aria-label={`${word(words ?? '')}: ${titles[what]}`}
                            checked={may.includes(what)}
                            disabled={busy}
                            onChange={() =>
                              put(name ?? '', { may: toggled(may, what) })
                            }
                          />
                        </td>
                      ))}
                    </tr>,
                    hidden.length > 0 && (
                      <tr key={`${name} opens`}>
                        <td colSpan={MAY.length + 1}>
                          {hidden.map((field) => (
                            <label key={field.id}>
                              <input
                                type="checkbox"
                                checked={opens.includes(field.name ?? '')}
                                disabled={busy}
                                onChange={({ target }) =>
                                  put(name ?? '', {
                                    opens: target.checked
                                      ? [...opens, field.name ?? '']
                                      : opens.filter((one) => one !== field.name),
                                  })
                                }
                              />
                              {word(field.words ?? '')}
                            </label>
                          ))}
                        </td>
                      </tr>
                    ),
                  ];
                })}
                {operations.map((name) => (
                  <tr key={name}>
                    <th scope="row">{word(name)}</th>
                    <td colSpan={MAY.length}>
                      <input
                        type="checkbox"
                        aria-label={word(name)}
                        checked={mine.some(
                          ({ kind, may }) =>
                            kind === name && (may as May[] | null)?.includes('do'),
                        )}
                        disabled={busy}
                        onChange={({ target }) =>
                          put(name, { may: target.checked ? ['do'] : [] })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </StyledTable>
          )}
        </Section.Root>
        {one && !all && (
          <Section.Root>
            <Section.Header
              title={t`Take the role away`}
              description={t`Whoever has it sees nothing until they are given another`}
            />
            <Button
              variant="outline"
              color="danger"
              disabled={busy}
              onClick={() =>
                void does(() =>
                  scope.change([{ kind: 'role', id: one.id, trash: true }]),
                ).then((went) => went && navigate('/settings/members#roles'))
              }
            >
              {t`Take away`}
            </Button>
          </Section.Root>
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
