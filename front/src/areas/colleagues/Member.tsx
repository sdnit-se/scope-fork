import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Refused, scope, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { IconChevronRight, IconLock, IconShield } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { PictureInput } from '@/file/components/PictureInput';
import { usePicture } from '@/file/pictures';
import { useSay } from '@/lists/useSay';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { StyledSelect } from '~/areas/colleagues/Members';
import { Line, Row, Rows, useDo, useTyped } from '~/areas/rows';
import { hashOf, newCode } from '~/areas/signin/secret';
import { word } from '~/areas/word';
import { profileState } from '~/areas/signin/standing';
import { NotFound } from '~/pages/not-found/NotFound';

type Person = {
  id: string;
  name: string | null;
  given: string | null;
  family: string | null;
  email: string | null;
  title: string | null;
  second: boolean | null;
  left_at: string | null;
};

const StyledNote = styled.p`
  color: ${themeCssVariables.font.color.secondary};
  font-size: ${themeCssVariables.font.size.md};
  margin: 0 0 ${themeCssVariables.spacing[2]};
`;

type FactProps = {
  one: Person;
  name: 'given' | 'family' | 'title' | 'email';
  label: string;
};

const Fact = ({ one, name, label }: FactProps) => {
  const { does } = useDo();
  const { typed, type, was, done } = useTyped(one[name] ?? '');

  return (
    <SettingsTextInput
      instanceId={`member-${name}`}
      label={label}
      value={typed}
      onChange={type}
      onBlur={() =>
        typed !== was &&
        void does(() =>
          scope.set(
            'member',
            one.id,
            { [name]: typed || null },
            { [name]: was || null },
          ),
        ).then(done)
      }
      fullWidth
    />
  );
};

const Facts = ({ one }: { one: Person }) => {
  const { t } = useLingui();

  return (
    <Section.Root>
      <Section.Header
        title={t`Who it is`}
        description={t`With another address they sign in with another Google account`}
      />
      <Line onSubmit={(event) => event.preventDefault()}>
        <Fact one={one} name="given" label={t`First Name`} />
        <Fact one={one} name="family" label={t`Last Name`} />
        <Fact one={one} name="title" label={t`Job Title`} />
        <Fact one={one} name="email" label={t`Email`} />
      </Line>
    </Section.Root>
  );
};

/** Somebody who has lost their phone gets a code from a colleague, who shows that they are themselves. */
const Recovery = ({ one }: { one: Person }) => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const [own, write] = useState('');
  const [made, make] = useState<string>();

  return (
    <Section.Root>
      <Section.Header
        title={t`Lost phone`}
        description={t`A code that lets them in once without their second factor. It lasts an hour. You give a code from your own app first`}
      />
      {made ? (
        <Rows>
          <Row
            icon={<IconShield size={16} />}
            title={made}
            text={t`Read it to them. It is not shown again.`}
          />
        </Rows>
      ) : (
        <Line
          onSubmit={(event) => {
            event.preventDefault();
            void does(async () => {
              const code = newCode();
              const { answer } = await scope.act('second.recover', {
                member: one.id,
                hash: await hashOf(code.replaceAll('-', '')),
                code: own,
              });
              if (answer.sorry)
                throw new Refused({ code: 'invalid', sentence: answer.sorry });
              make(code);
            }).finally(() => write(''));
          }}
        >
          <SettingsTextInput
            instanceId="member-own-code"
            label={t`Six digits from your own app`}
            value={own}
            onChange={write}
          />
          <Button type="submit" disabled={busy || own.trim().length < 6}>
            {t`Make a code`}
          </Button>
        </Line>
      )}
    </Section.Root>
  );
};

/** The keys that somebody has made and the invitations that they have sent, which go on without them until somebody ends them. */
const useStanding = (by: string) => {
  const mine = { field: 'made_by', is: by };
  const now = Date.now();
  const lasts = ({ ends_at }: { ends_at: string | null }) =>
    !ends_at || Date.parse(ends_at) > now;
  const keys = useFind('pass', {
    fields: ['name', 'role', 'used_at', 'ends_at'],
    where: { all: [mine, { field: 'member', empty: true }] },
    order: ['name'],
    limit: 500,
  });
  const invitations = useFind('invitation', {
    fields: ['email', 'role', 'ends_at'],
    where: { all: [mine, { field: 'came', empty: true }] },
    order: ['email'],
    limit: 500,
  });

  return {
    keys: keys?.filter(lasts) ?? [],
    invitations: invitations?.filter(lasts) ?? [],
  };
};

const Leaving = ({ one, words }: { one: Person; words: (role: string | null) => string }) => {
  const { t, i18n } = useLingui();
  const { busy, does } = useDo();
  const say = useSay();
  const [to, choose] = useState('');
  const [kept, keep] = useState<string[]>([]);
  const { keys, invitations } = useStanding(one.id);
  const first = one.given ?? one.name ?? one.email ?? '';
  const others = (
    useFind('member', {
      fields: ['name', 'email'],
      where: { field: 'left_at', empty: true },
      order: ['name'],
      limit: 2000,
    }) ?? []
  ).filter(({ id }) => id !== one.id);
  const goes = ({ id }: { id: string }) => !kept.includes(id);
  const ended = keys
    .filter(goes)
    .map(({ id }) => ({ do: 'key.end', with: { key: id } }));
  const withdrawn = invitations.filter(goes).map(({ id }) => ({
    do: 'change',
    with: { changes: [{ kind: 'invitation', id, trash: true }] },
  }));
  const tick = (id: string, name: string | null) => (
    <input
      type="checkbox"
      aria-label={name ?? ''}
      checked={!kept.includes(id)}
      disabled={busy}
      onChange={({ target }) =>
        keep(target.checked ? kept.filter((other) => other !== id) : [...kept, id])
      }
    />
  );
  const standing = keys.length + invitations.length > 0 && (
    <Rows>
      {keys.map(({ id, name, role, used_at }) => (
        <Row
          key={id}
          icon={tick(id, name)}
          title={t`The key ${name}`}
          text={[
            words(role),
            used_at
              ? t`last used ${new Date(used_at).toLocaleDateString(i18n.locale)}`
              : t`never used`,
          ].join(' · ')}
        />
      ))}
      {invitations.map(({ id, email, role }) => (
        <Row
          key={id}
          icon={tick(id, email)}
          title={t`The invitation to ${email}`}
          text={words(role)}
        />
      ))}
    </Rows>
  );

  if (one.left_at)
    return (
      <>
        <Section.Root>
          <Section.Header
            title={t`${first} has left`}
            description={t`${first} cannot sign in, and history keeps the name`}
          />
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              void does(() => scope.set('member', one.id, { left_at: null }))
            }
          >
            {t`Let ${first} back in`}
          </Button>
        </Section.Root>
        {standing && (
          <Section.Root>
            <Section.Header
              title={t`What still goes on`}
              description={t`${first} made these. A program that uses a key stops when it ends`}
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || ended.length + withdrawn.length === 0}
                  onClick={() =>
                    void does(() => scope.call([...ended, ...withdrawn]))
                  }
                >
                  {t`End what is ticked`}
                </Button>
              }
            />
            {standing}
          </Section.Root>
        )}
      </>
    );

  return (
    <Section.Root>
      <Section.Header
        title={t`When ${first} leaves`}
        description={t`${first} is signed out for good, and so are the agents that ${first} let in. Whoever takes over gets the companies, contacts, deals, tasks and all else that is theirs to do. History keeps the name`}
      />
      {standing && (
        <>
          <StyledNote>{t`${first} made these, and they would go on. What is ticked ends too. A program that uses a key stops then, so give it another first.`}</StyledNote>
          {standing}
          {keys.length > 0 && (
            <StyledNote>{t`A key that has ended stays ended, also if you undo that ${first} leaves.`}</StyledNote>
          )}
        </>
      )}
      <Line
        onSubmit={(event) => {
          event.preventDefault();
          void does(async () => {
            const { id: call } = await scope.call([
              ...withdrawn,
              { do: 'member.leave', with: { member: one.id, to } },
            ]);
            say(t`${first} has left.`, () => does(() => scope.act('undo', { call })));
            // The server opens no key again that has ended, so together with one of those nothing of it could be undone.
            if (ended.length > 0) await scope.call(ended);
          });
        }}
      >
        <StyledSelect
          aria-label={t`Who takes over`}
          value={to}
          onChange={({ target }) => choose(target.value)}
        >
          <option value="">{t`Who takes over?`}</option>
          {others.map(({ id, name, email }) => (
            <option key={id} value={id}>
              {name ?? email}
            </option>
          ))}
        </StyledSelect>
        <Button
          type="submit"
          color="danger"
          variant="outline"
          disabled={busy || !to}
        >
          {t`${first} leaves now`}
        </Button>
      </Line>
    </Section.Root>
  );
};

/** One colleague. */
export const Member = () => {
  const { t } = useLingui();
  const { member = '' } = useParams();
  const me = useAtomStateValue(profileState);
  const found = useFind('member', {
    fields: ['name', 'given', 'family', 'email', 'title', 'second', 'left_at'],
    where: { field: 'id', is: member },
  });
  const one = found?.[0];
  const roles = useFind('holds', {
    fields: ['role'],
    where: { field: 'member', is: member },
  });
  const known = useFind('role', { fields: ['name', 'words'] });
  const words = (role: string | null) =>
    word(known?.find(({ name }) => name === role)?.words ?? role ?? '');
  const picture = usePicture(member);

  if (found?.length === 0) return <NotFound />;

  return (
    <SettingsPageLayout
      title={one?.name ?? one?.email}
      links={[
        { children: t`Workspace` },
        { children: t`Members`, href: '/settings/members' },
        { children: one?.name ?? one?.email ?? '' },
      ]}
    >
      <SettingsPageContainer>
        {one && (
          <>
            <Section.Root>
              <Section.Header title={t`Picture`} />
              <PictureInput of={one.id} picture={picture} />
            </Section.Root>
            <Facts key={JSON.stringify(one)} one={one} />
            {!one.left_at && (
              <Section.Root>
                <Section.Header title={t`Role`} />
                <Rows>
                  <Row
                    to={`/access?person=${one.id}`}
                    icon={<IconLock size={16} />}
                    title={
                      roles?.map(({ role }) => words(role)).join(', ') ||
                      t`Waiting for a role`
                    }
                  >
                    <IconChevronRight size={16} />
                  </Row>
                </Rows>
              </Section.Root>
            )}
            {one.id !== me?.id && (
              <>
                {one.second && !one.left_at && <Recovery one={one} />}
                <Leaving one={one} words={words} />
              </>
            )}
          </>
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
