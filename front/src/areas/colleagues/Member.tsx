import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Refused, scope, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { IconChevronRight, IconLock, IconShield } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { PictureInput } from '@/file/components/PictureInput';
import { usePicture } from '@/file/pictures';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { StyledSelect } from '~/areas/colleagues/Members';
import { Line, Row, Rows, useDo, useTyped } from '~/areas/rows';
import { hashOf, newCode } from '~/areas/signin/secret';
import { word } from '~/areas/word';
import { profileState } from '~/areas/signin/standing';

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

const Leaving = ({ one }: { one: Person }) => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const [to, choose] = useState('');
  const others = (
    useFind('member', {
      fields: ['name', 'email'],
      where: { field: 'left_at', empty: true },
      order: ['name'],
      limit: 2000,
    }) ?? []
  ).filter(({ id }) => id !== one.id);

  if (one.left_at)
    return (
      <Section.Root>
        <Section.Header
          title={t`They have left`}
          description={t`They cannot sign in, and history keeps their name`}
        />
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void does(() => scope.set('member', one.id, { left_at: null }))
          }
        >
          {t`Let them back in`}
        </Button>
      </Section.Root>
    );

  return (
    <Section.Root>
      <Section.Header
        title={t`Has them leave`}
        description={t`They are signed out for good, and somebody else gets their companies, contacts, deals, tasks and all else that is theirs to do. History keeps their name`}
      />
      <Line
        onSubmit={(event) => {
          event.preventDefault();
          void does(
            () => scope.act('member.leave', { member: one.id, to }),
            t`${one.name ?? one.email} has left.`,
          );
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
          {t`Has them leave`}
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
  const one = useFind('member', {
    fields: ['name', 'given', 'family', 'email', 'title', 'second', 'left_at'],
    where: { field: 'id', is: member },
  })?.[0];
  const roles = useFind('holds', {
    fields: ['role'],
    where: { field: 'member', is: member },
  });
  const words = useFind('role', { fields: ['name', 'words'] });
  const picture = usePicture(member);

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
            <Section.Root>
              <Section.Header title={t`Role`} />
              <Rows>
                <Row
                  to={`/access?person=${one.id}`}
                  icon={<IconLock size={16} />}
                  title={
                    roles
                      ?.map(({ role }) =>
                        word(
                          words?.find(({ name }) => name === role)?.words ??
                            role ??
                            '',
                        ),
                      )
                      .join(', ') || t`Waiting for a role`
                  }
                >
                  <IconChevronRight size={16} />
                </Row>
              </Rows>
            </Section.Root>
            {one.id !== me?.id && (
              <>
                {one.second && !one.left_at && <Recovery one={one} />}
                <Leaving one={one} />
              </>
            )}
          </>
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
