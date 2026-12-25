import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { type Change, scope, sentence, useAnswer, useFind } from 'scope';
import { MainButton } from 'twenty-ui/components/input';
import { IconCheck, IconShield, IconX } from 'twenty-ui/icon';
import { Status } from 'twenty-ui/primitives/data-display';
import { themeCssVariables } from 'twenty-ui/theme';

import { Face } from '@/file/components/Face';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import {
  BY_NAME,
  comesTo,
  given,
  instead,
  isReader,
  type Person,
  roleOf,
} from '~/areas/colleagues/access';
import { word } from '~/areas/word';
import { profileState } from '~/areas/signin/standing';

const StyledPage = styled.div`
  color: ${themeCssVariables.font.color.primary};
  display: grid;
  flex: 1;
  font-size: ${themeCssVariables.font.size.md};
  grid-template-columns: minmax(0, 1fr) 360px;
  min-height: 0;

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }
`;

const StyledPeople = styled.div`
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[4]};
`;

const StyledPerson = styled.button`
  align-items: center;
  background: none;
  border: 0;
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  color: inherit;
  cursor: pointer;
  display: grid;
  font: inherit;
  gap: ${themeCssVariables.spacing[2]};
  grid-template-columns: 24px minmax(0, 1fr) minmax(0, 160px) 90px;
  min-height: 40px;
  padding: 0 ${themeCssVariables.spacing[2]};
  text-align: left;
  width: 100%;

  &:hover {
    background: ${themeCssVariables.background.transparent.light};
  }

  &[aria-pressed='true'] {
    background: ${themeCssVariables.background.transparent.medium};
  }

  > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    color: ${themeCssVariables.font.color.tertiary};
    font-size: ${themeCssVariables.font.size.sm};
  }

  @media (max-width: 600px) {
    grid-template-columns: 24px minmax(0, 1fr) auto;

    > small {
      display: none;
    }
  }
`;

const StyledNotice = styled.p`
  background: ${themeCssVariables.background.transparent.orange};
  border-radius: ${themeCssVariables.border.radius.sm};
  margin: 0 0 ${themeCssVariables.spacing[3]};
  padding: ${themeCssVariables.spacing[3]};
`;

const StyledSide = styled.aside`
  border-left: 1px solid ${themeCssVariables.border.color.light};
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[4]};
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[4]};

  h2,
  h3 {
    color: ${themeCssVariables.font.color.primary};
    font-size: ${themeCssVariables.font.size.md};
    font-weight: ${themeCssVariables.font.weight.semiBold};
    margin: 0 0 ${themeCssVariables.spacing[1]};
    overflow-wrap: anywhere;
  }

  p,
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
    padding: ${themeCssVariables.spacing[1]} 0;
  }

  li[data-no] {
    color: ${themeCssVariables.font.color.light};
  }
`;

const StyledChoice = styled.label`
  align-items: center;
  cursor: pointer;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  min-height: 28px;
`;

/** Who may see what, and where somebody new is given a role. */
export const Access = () => {
  const { t, i18n } = useLingui();
  const [asked, ask] = useSearchParams();
  const me = useAtomStateValue(profileState);
  const [shown, show] = useState<string>();
  const [chosen, choose] = useState<string>();
  const [busy, work] = useState(false);
  const [said, say] = useState<{ good: boolean; text: string }>();
  const people = useFind('member', {
    fields: ['name', 'given', 'email', 'made_at'],
    where: { field: 'left_at', empty: true },
    order: ['name'],
    limit: 2000,
  });
  const holdings = useFind('holds', {
    fields: ['member', 'role'],
    limit: 2000,
  });
  const { answer, sorry } = useAnswer(
    () => scope.act('roles', {}).then(({ answer }) => answer),
    'roles',
  );
  const header = (
    <PageCardHeader icon={<IconShield size={18} />} title={t`Access`} />
  );

  if (!people || !holdings || !answer)
    return (
      <PageCardLayout header={header}>
        <StyledPeople>{sorry}</StyledPeople>
      </PageCardLayout>
    );

  const roles = answer.roles.filter(({ name }) => name !== BY_NAME);
  const named = (role: string) =>
    word(roles.find(({ name }) => name === role)?.words ?? role);
  const called = (one: Person) => one.name ?? one.email ?? '';
  const day = (at: string | null) =>
    at === null ? '' : new Date(at).toLocaleDateString(i18n.locale);
  const waits = people.filter(({ id }) => roleOf(id, holdings) === null);
  const person =
    people.find(({ id }) => id === asked.get('person')) ??
    people.find(({ id }) => id === shown) ??
    waits[0] ??
    people.find(({ id }) => id !== me?.id);
  // They stay there when they have a role and wait no longer, or what is pressed next would be given to somebody else.
  if (person && person.id !== shown) {
    show(person.id);
    choose(undefined);
  }
  const first = person ? (person.given ?? called(person)) : '';
  const has = person ? roleOf(person.id, holdings) : null;
  const role = roles.find(({ name }) => name === (chosen ?? has));

  const put = async (changes: Change[], done: string) => {
    work(true);
    say(
      await scope.change(changes).then(
        () => ({ good: true, text: done }),
        (error) => ({ good: false, text: sentence(error) }),
      ),
    );
    choose(undefined);
    work(false);
  };

  const letRead = (id: string, reads: boolean) =>
    put(
      reads
        ? [given(id, BY_NAME)]
        : holdings
            .filter(({ member, role }) => member?.id === id && role === BY_NAME)
            .map(({ id }) => ({ kind: 'holds', id, trash: true })),
      reads
        ? t`${first} may read what is confidential about candidates.`
        : t`${first} may no longer read what is confidential about candidates.`,
    );

  return (
    <PageCardLayout header={header}>
      <StyledPage>
        <StyledPeople>
          {waits.length > 0 && (
            <StyledNotice role="status">
              {waits.length === 1
                ? t`${called(waits[0])} came in for the first time ${day(waits[0].made_at)} and is waiting for a role.`
                : t`${waits.length} people are waiting for a role.`}
            </StyledNotice>
          )}
          {people.map((one) => {
            const held = roleOf(one.id, holdings);

            return (
              <StyledPerson
                key={one.id}
                type="button"
                aria-pressed={one.id === person?.id}
                onClick={() => {
                  ask({ person: one.id }, { replace: true });
                  choose(undefined);
                  say(undefined);
                }}
              >
                <Face
                  name={called(one)}
                  colorSeed={one.id}
                  size="md"
                  shape="circle"
                />
                <span>
                  {called(one)} <small>{one.email}</small>
                </span>
                {held === null ? (
                  <Status color="orange">{t`Waiting for a role`}</Status>
                ) : (
                  <span>{named(held)}</span>
                )}
                <small>{day(one.made_at)}</small>
              </StyledPerson>
            );
          })}
        </StyledPeople>
        {person && (
          <StyledSide aria-label={called(person)}>
            <div>
              <h2>{called(person)}</h2>
              {person.email}
            </div>
            {person.id === me?.id ? (
              <p>{t`Somebody else changes your role, so that you cannot lock yourself out.`}</p>
            ) : (
              <>
                <div
                  role="radiogroup"
                  aria-label={t`Which role should ${first} have?`}
                >
                  <h3>{t`Which role should ${first} have?`}</h3>
                  {roles.map(({ name, words }) => (
                    <StyledChoice key={name}>
                      <input
                        type="radio"
                        name="role"
                        checked={(chosen ?? has) === name}
                        onChange={() => choose(name)}
                        disabled={busy}
                      />
                      {word(words)}
                    </StyledChoice>
                  ))}
                </div>
                {role && (
                  <div>
                    <h3>{t`${first} can then`}</h3>
                    <ul>
                      {Object.entries(comesTo(role)).map(([line, yes]) => (
                        <li key={line} data-no={yes ? undefined : ''}>
                          {yes ? (
                            <IconCheck size={14} />
                          ) : (
                            <IconX size={14} role="img" aria-label={t`No`} />
                          )}
                          {word(line)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {chosen !== undefined && chosen !== has && (
                  <MainButton
                    fullWidth
                    disabled={busy}
                    onClick={() =>
                      void put(
                        instead(person.id, chosen, holdings),
                        t`${first} now has the role ${named(chosen)}.`,
                      )
                    }
                  >
                    {t`Give ${first} the role ${named(chosen)}`}
                  </MainButton>
                )}
                <StyledChoice>
                  <input
                    type="checkbox"
                    checked={isReader(person.id, holdings)}
                    disabled={busy}
                    onChange={({ target }) =>
                      void letRead(person.id, target.checked)
                    }
                  />
                  {t`May read sealed notes and what applicants wrote`}
                </StyledChoice>
                <p>{t`The change is made and recorded in your name.`}</p>
              </>
            )}
            {said && <p role={said.good ? 'status' : 'alert'}>{said.text}</p>}
          </StyledSide>
        )}
      </StyledPage>
    </PageCardLayout>
  );
};
