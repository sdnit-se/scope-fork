import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { scope, useAnswer, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import {
  IconChevronRight,
  IconLock,
  IconMail,
  IconUserPlus,
  IconUsers,
  IconWorld,
} from 'twenty-ui/icon';
import { Status } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { Face } from '@/file/components/Face';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsTabBar } from '@/settings/components/layout/SettingsTabBar';
import { useSettingsActiveTabId } from '@/settings/components/layout/useSettingsActiveTabId';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { addressesIn } from '@/records/addresses';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { BY_NAME, comesTo, roleOf } from '~/areas/colleagues/access';
import { Line, Row, Rows, useDo } from '~/areas/rows';
import { word } from '~/areas/word';

const TABS = 'members-tab-list';

export const StyledSelect = styled.select`
  background: ${themeCssVariables.background.transparent.lighter};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.font.color.primary};
  font-family: inherit;
  font-size: ${themeCssVariables.font.size.md};
  height: 32px;
  min-width: 0;
  padding: 0 ${themeCssVariables.spacing[2]};
`;

const StyledSmall = styled.p`
  color: ${themeCssVariables.font.color.secondary};
  font-size: ${themeCssVariables.font.size.sm};
  margin: ${themeCssVariables.spacing[2]} 0;
`;

const useRoles = () =>
  useAnswer(
    () => scope.act('roles', {}).then(({ answer }) => answer),
    'roles',
  ).answer?.roles ?? [];

const Team = () => {
  const { t } = useLingui();
  const [words, look] = useState('');
  const roles = useRoles();
  const holdings =
    useFind('holds', { fields: ['member', 'role'], limit: 2000 }) ?? [];
  const everybody =
    useFind('member', {
      fields: ['name', 'email', 'left_at'],
      order: ['name'],
      limit: 2000,
    }) ?? [];
  const found = everybody.filter(({ name, email }) =>
    words
      .toLowerCase()
      .split(/\s+/)
      .every((one) => `${name} ${email}`.toLowerCase().includes(one)),
  );
  const list = (gone: boolean) =>
    found
      .filter(({ left_at }) => (left_at !== null) === gone)
      .map(({ id, name, email }) => {
        const held = roleOf(id, holdings);

        return (
          <Row
            key={id}
            to={`/settings/members/${id}`}
            icon={
              <Face
                name={name ?? email ?? ''}
                colorSeed={id}
                size="md"
                shape="circle"
              />
            }
            title={name ?? email}
            text={email}
          >
            {!gone &&
              (held === null ? (
                <Status color="orange">{t`Waiting for a role`}</Status>
              ) : (
                word(roles.find((one) => one.name === held)?.words ?? held)
              ))}
            <IconChevronRight size={16} />
          </Row>
        );
      });
  const gone = list(true);

  return (
    <>
      <Section.Root>
        <SettingsTextInput
          instanceId="members-search"
          value={words}
          onChange={look}
          placeholder={t`Search a team member...`}
          fullWidth
        />
        <Rows>{list(false)}</Rows>
      </Section.Root>
      {gone.length > 0 && (
        <Section.Root>
          <Section.Header title={t`Those who have left`} />
          <Rows>{gone}</Rows>
        </Section.Root>
      )}
    </>
  );
};

const Invite = () => {
  const { t, i18n } = useLingui();
  const { busy, does } = useDo();
  const [emails, type] = useState('');
  const [role, choose] = useState('seller');
  const [domain, name] = useState('');
  const [proof, prove] = useState('');
  const roles = useRoles().filter(({ name }) => name !== BY_NAME);
  const invitations =
    useFind('invitation', {
      fields: ['email', 'role', 'ends_at'],
      where: { field: 'came', empty: true },
      order: ['-made_at'],
    }) ?? [];
  const domains =
    useFind('domain', { fields: ['name', 'proven_at'], order: ['name'] }) ?? [];
  const given = roles.find(({ name }) => name === role);
  const away = (kind: 'invitation' | 'domain', id: string) =>
    void does(() => scope.change([{ kind, id, trash: true }]));

  const invite = async () => {
    const refused: string[] = [];
    for (const email of addressesIn(emails))
      if (!(await does(() => scope.make('invitation', { email, role }))))
        refused.push(email);
    type(refused.join(', '));
  };

  return (
    <>
      <Section.Root>
        <Section.Header
          title={t`Invite by email`}
          description={t`They get a letter, and come in with the Google account for that address`}
        />
        <Line
          onSubmit={(event) => {
            event.preventDefault();
            void invite();
          }}
        >
          <SettingsTextInput
            instanceId="invite-emails"
            label={t`Email`}
            value={emails}
            onChange={type}
            placeholder="anna@example.com, bo@example.com"
            fullWidth
          />
          <StyledSelect
            aria-label={t`Role`}
            value={role}
            onChange={({ target }) => choose(target.value)}
          >
            {roles.map(({ name, words }) => (
              <option key={name} value={name}>
                {word(words)}
              </option>
            ))}
          </StyledSelect>
          <Button type="submit" disabled={busy || !emails.trim()}>
            {t`Invite`}
          </Button>
        </Line>
        {given && (
          <StyledSmall>
            {t`They can then: ${
              Object.entries(comesTo(given))
                .filter(([, yes]) => yes)
                .map(([line]) => word(line).toLocaleLowerCase())
                .join(', ') || t`nothing until they get another role`
            }.`}
          </StyledSmall>
        )}
        {invitations.length > 0 && (
          <Rows>
            {invitations.map(({ id, email, role, ends_at }) => (
              <Row
                key={id}
                icon={<IconMail size={16} />}
                title={email}
                text={`${word(roles.find((one) => one.name === role)?.words ?? role ?? '')} · ${
                  ends_at && new Date(ends_at) > new Date()
                    ? t`lasts until ${new Date(ends_at).toLocaleDateString(i18n.locale)}`
                    : t`too old`
                }`}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void does(
                      () => scope.set('invitation', id, { ends_at: null }),
                      t`It has been sent again.`,
                    )
                  }
                >
                  {t`Send again`}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => away('invitation', id)}
                >
                  {t`Withdraw`}
                </Button>
              </Row>
            ))}
          </Rows>
        )}
      </Section.Root>
      <Section.Root>
        <Section.Header
          title={t`Approved Domains`}
          description={t`Whoever has an address there may sign in without being invited, and sees nothing until somebody gives them a role`}
        />
        {domains.length > 0 && (
          <Rows>
            {domains.map(({ id, name, proven_at }) => (
              <Row key={id} icon={<IconWorld size={16} />} title={name}>
                <Status color={proven_at ? 'turquoise' : 'orange'}>
                  {proven_at ? t`Active` : t`Waiting for its letter`}
                </Status>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => away('domain', id)}
                >
                  {t`Take away`}
                </Button>
              </Row>
            ))}
          </Rows>
        )}
        <Line
          onSubmit={(event) => {
            event.preventDefault();
            void does(
              () => scope.act('domain.ask', { name: domain, email: proof }),
              t`Open the link in the letter to ${proof} where you are signed in, and it counts.`,
            ).then((went) => {
              if (!went) return;
              name('');
              prove('');
            });
          }}
        >
          <SettingsTextInput
            instanceId="domain-name"
            label={t`Domain`}
            value={domain}
            onChange={name}
            placeholder="example.com"
            fullWidth
          />
          <SettingsTextInput
            instanceId="domain-email"
            label={t`An address there that gets a letter`}
            value={proof}
            onChange={prove}
            placeholder="anna@example.com"
            fullWidth
          />
          <Button type="submit" disabled={busy || !domain || !proof}>
            {t`Add`}
          </Button>
        </Line>
      </Section.Root>
    </>
  );
};

const Roles = () => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const [words, type] = useState('');
  const roles = useRoles();
  const holdings =
    useFind('holds', { fields: ['member', 'role'], limit: 2000 }) ?? [];

  return (
    <Section.Root>
      <Section.Header
        title={t`Roles`}
        description={t`What each role may see and do. Who has which is chosen under Access`}
      />
      <Rows>
        <Row to="/access" icon={<IconUsers size={16} />} title={t`Access`}>
          <IconChevronRight size={16} />
        </Row>
        {roles.map((role) => (
          <Row
            key={role.name}
            to={`/settings/members/roles/${role.name}`}
            icon={<IconLock size={16} />}
            title={word(role.words)}
            text={t`${holdings.filter((one) => one.role === role.name).length} have it`}
          >
            <IconChevronRight size={16} />
          </Row>
        ))}
      </Rows>
      <Line
        onSubmit={(event) => {
          event.preventDefault();
          const name = words
            .toLowerCase()
            .normalize('NFKD')
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
          void does(() => scope.make('role', { name: `c_${name}`, words })).then(
            (went) => went && type(''),
          );
        }}
      >
        <SettingsTextInput
          instanceId="role-words"
          label={t`A new role`}
          value={words}
          onChange={type}
          fullWidth
        />
        <Button type="submit" disabled={busy || !words.trim()}>
          {t`Add`}
        </Button>
      </Line>
    </Section.Root>
  );
};

/** Who works here, who is on their way in, and what each role may do. */
export const Members = () => {
  const { t } = useLingui();
  const tabs = [
    { id: 'team', title: t`Team`, Icon: IconUsers },
    { id: 'invite', title: t`Invite`, Icon: IconUserPlus },
    { id: 'roles', title: t`Roles`, Icon: IconLock },
  ];
  const active = useSettingsActiveTabId(
    TABS,
    tabs.map(({ id }) => id),
  );

  return (
    <SettingsPageLayout
      title={t`Members`}
      secondaryBar={
        <SettingsTabBar
          aria-label={t`Workspace members`}
          tabs={tabs}
          componentInstanceId={TABS}
        />
      }
      links={[{ children: t`Workspace` }, { children: t`Members` }]}
    >
      <SettingsPageContainer>
        {active === 'invite' ? (
          <Invite />
        ) : active === 'roles' ? (
          <Roles />
        ) : (
          <Team />
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
