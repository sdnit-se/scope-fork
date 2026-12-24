import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';
import { Refused, scope, type SigninNewSecond, useAnswer } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { IconDeviceDesktop, IconRobot, IconShield } from 'twenty-ui/icon';
import { Status } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';

import { PictureInput } from '@/file/components/PictureInput';
import { usePicture } from '@/file/pictures';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Line, Row, Rows, useDo } from '~/areas/rows';
import { device } from '~/areas/signin/device';
import { signOut } from '~/areas/signin/doors';
import { NewSecond } from '~/areas/signin/NewSecond';
import { type Myself } from '~/areas/signin/standing';
import { word } from '~/areas/word';

type Me = { me: Myself };

const Names = ({ me }: Me) => {
  const { t } = useLingui();
  const { does } = useDo();
  const [typed, type] = useState({
    given: me.given ?? '',
    family: me.family ?? '',
    title: me.title ?? '',
  });
  const field = (name: keyof typeof typed, label: string) => (
    <SettingsTextInput
      instanceId={`me-${name}`}
      label={label}
      value={typed[name]}
      onChange={(value) => type({ ...typed, [name]: value })}
      onBlur={() =>
        typed[name] !== (me[name] ?? '') &&
        void does(() => scope.act('profile.change', { [name]: typed[name] }))
      }
      fullWidth
    />
  );

  return (
    <Line onSubmit={(event) => event.preventDefault()}>
      {field('given', t`First Name`)}
      {field('family', t`Last Name`)}
      {field('title', t`Job Title`)}
    </Line>
  );
};

const Email = ({ me }: Me) => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const [email, type] = useState(me.email);

  return (
    <Line
      onSubmit={(event) => {
        event.preventDefault();
        void does(
          () => scope.act('email.ask', { email }),
          t`Open the link in the letter to ${email}, and it is yours.`,
        );
      }}
    >
      <SettingsTextInput
        instanceId="me-email"
        type="email"
        value={email}
        onChange={type}
        fullWidth
      />
      <Button
        type="submit"
        variant="outline"
        disabled={busy || email.trim().toLowerCase() === me.email}
      >
        {t`Change address`}
      </Button>
    </Line>
  );
};

const Second = ({ me }: Me) => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const [made, make] = useState<SigninNewSecond>();
  const [dropping, drop] = useState(false);
  const [code, write] = useState('');

  const give = (event: FormEvent) => {
    event.preventDefault();
    void does(async () => {
      if (made) await scope.act('second.prove', { kept: made.kept, code });
      else {
        const { answer } = await scope.act('second.drop', { code });
        if (answer.sorry)
          throw new Refused({ code: 'invalid', sentence: answer.sorry });
      }
      make(undefined);
      drop(false);
    }).finally(() => write(''));
  };

  return (
    <>
      <Rows>
        <Row icon={<IconShield size={16} />} title={t`Authenticator App`}>
          <Status color={me.second ? 'turquoise' : 'gray'}>
            {me.second ? t`Active` : t`Deactivated`}
          </Status>
          {me.second ? (
            !me.second_needed && (
              <Button variant="outline" size="sm" onClick={() => drop(!dropping)}>
                {t`Take away`}
              </Button>
            )
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                void does(() =>
                  scope
                    .act('second.begin', {})
                    .then(({ answer }) => make(answer)),
                )
              }
            >
              {t`Connect an app`}
            </Button>
          )}
        </Row>
      </Rows>
      {made && !me.second && <NewSecond {...made} />}
      {((made && !me.second) || dropping) && (
        <Line onSubmit={give}>
          <SettingsTextInput
            instanceId="me-code"
            label={t`Six digits from the app`}
            value={code}
            onChange={write}
            autoFocusOnMount
          />
          <Button type="submit" disabled={busy || code.trim().length < 6}>
            {t`Continue`}
          </Button>
        </Line>
      )}
    </>
  );
};

const Ways = () => {
  const { t, i18n } = useLingui();
  const { busy, does } = useDo();
  const { answer } = useAnswer(
    () => scope.act('ways', {}).then(({ answer }) => answer),
    'ways',
  );
  const ways = answer?.ways ?? [];
  const browsers = ways.filter(({ name }) => name === null);
  const agents = ways.filter(({ name }) => name !== null);
  const others = browsers.filter((one) => !one.this);
  const at = (time?: string | null) =>
    time
      ? new Date(time).toLocaleString(i18n.locale, {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : '';
  const end = (all: typeof ways) =>
    void does(() => scope.act('ways.end', { ways: all.map(({ id }) => id) }));

  return (
    <>
      <Section.Root>
        <Section.Header
          title={t`Devices`}
          description={t`Where you are signed in`}
          actions={
            others.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => end(others)}
              >
                {t`Sign out all others`}
              </Button>
            )
          }
        />
        <Rows>
          {browsers.map((one) => (
            <Row
              key={one.id}
              icon={<IconDeviceDesktop size={16} />}
              title={device(one.browser) || t`Unknown device`}
              text={[one.address?.replace('::ffff:', ''), at(one.used_at)]
                .filter(Boolean)
                .join(' · ')}
            >
              {one.this ? (
                <Status color="turquoise">{t`This device`}</Status>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => end([one])}
                >
                  {t`Sign out`}
                </Button>
              )}
            </Row>
          ))}
          <Row title={t`Sign out of this browser`}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void signOut()}
            >
              {t`Sign out`}
            </Button>
          </Row>
        </Rows>
      </Section.Root>
      {agents.length > 0 && (
        <Section.Root>
          <Section.Header
            title={t`Agents you have let in`}
            description={t`They do what you may do, in both your names`}
          />
          <Rows>
            {agents.map((one) => (
              <Row
                key={one.id}
                icon={<IconRobot size={16} />}
                title={one.name}
                text={[
                  one.role === 'looks' ? t`Only looks` : t`Does what you may do`,
                  t`last used ${at(one.used_at)}`,
                ].join(' · ')}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => end([one])}
                >
                  {t`End`}
                </Button>
              </Row>
            ))}
          </Rows>
        </Section.Root>
      )}
    </>
  );
};

/** One's own name, address, second factor, devices and agents. */
export const Profile = () => {
  const { t } = useLingui();
  const { answer: me, sorry } = useAnswer(
    () => scope.act('profile', {}).then(({ answer }) => answer as Myself),
    'profile',
  );

  const picture = usePicture(me?.id);

  return (
    <SettingsPageLayout
      title={t`Profile`}
      links={[{ children: t`User` }, { children: t`Profile` }]}
    >
      <SettingsPageContainer>
        {sorry && word(sorry)}
        {me && (
          <>
            <Section.Root>
              <Section.Header title={t`Picture`} />
              <PictureInput of={me.id} picture={picture} />
            </Section.Root>
            <Section.Root>
              <Section.Header
                title={t`Name`}
                description={t`Your name as it will be displayed`}
              />
              <Names key={me.id} me={me} />
            </Section.Root>
            <Section.Root>
              <Section.Header
                title={t`Email`}
                description={t`You sign in with the Google account for this address, and mail from Scope goes there`}
              />
              <Email key={me.email} me={me} />
            </Section.Root>
            <Section.Root>
              <Section.Header
                title={t`Two Factor Authentication`}
                description={t`Asks for a code from your phone after Google`}
              />
              <Second me={me} />
            </Section.Root>
            <Ways />
          </>
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
