import { i18n } from '@lingui/core';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { Refused, scope, useAnswer, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { Switch as Toggle } from 'twenty-ui/primitives/input';

import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { MailPanel, useOneAtATime } from '~/areas/mail/MailPanel';
import { Row, Rows, useDo } from '~/areas/rows';
import { word } from '~/areas/word';

type Mode = 'off' | 'test' | 'on';
const MODES: Mode[] = ['off', 'test', 'on'];

/** Who turned it last, and when, stands in the history. */
const standing = async () => {
  const { answer } = await scope.act('mailings.standing', {});

  return { ...answer, rests: ['setting', 'mailing', 'mailed', 'letter', 'job'] };
};

/** The one switch for opens and clicks. Whoever may not see how Scope is set up is not shown it. */
const Measuring = () => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const setting = useFind('setting', {
    fields: ['value'],
    where: { field: 'name', is: 'measuring' },
  })?.[0];

  return (
    setting && (
      <Section.Root>
        <Section.Header
          title={t`Opens and clicks`}
          description={t`Counted only for those who have agreed to it: in mailings, and in mail that a colleague writes to them. What is known of a person goes after 90 days, or as soon as they say no. Links in mail go on working when this is off.`}
        />
        <Rows>
          <Row title={t`Count opens and clicks`}>
            <Toggle
              aria-label={t`Count opens and clicks`}
              checked={setting.value !== false}
              disabled={busy}
              onCheckedChange={(value) =>
                void does(() => scope.set('setting', setting.id, { value }))
              }
            />
          </Row>
        </Rows>
      </Section.Root>
    )
  );
};

/** Whether anything goes to many at all, only to ourselves, or to customers too. */
export default function Switch() {
  const { t } = useLingui();
  const { answer, sorry: unread } = useAnswer(standing, 'mailings.standing');
  const { busy, sorry, run } = useOneAtATime();
  const [asked, setAsked] = useState<{ to: Mode; waiting?: string }>();

  const words: Record<Mode, string> = {
    off: t`Off`,
    test: t`Only tests`,
    on: t`On`,
  };
  const turn = (to: Mode, waiting?: 'send' | 'cancel') =>
    run(async () => {
      try {
        await scope.act('mailings.turn', { to, waiting });
        setAsked(undefined);
      } catch (error) {
        // Some copies wait and would go now, and somebody has to say what becomes of them.
        if (!(error instanceof Refused) || error.refusal.field !== 'waiting')
          throw error;
        setAsked({ to, waiting: error.message });
      }
    });
  const press = (to: Mode) =>
    to === 'on' ? setAsked({ to }) : void turn(to);

  const mode = answer?.mode as Mode | undefined;
  const tests = answer?.tests ?? 0;
  const when =
    answer?.turned_at &&
    new Date(answer.turned_at).toLocaleString(i18n.locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  const who = word(answer?.turned_by ?? 'Scope');

  return (
    <SettingsPageLayout
      title={t`Mail to many`}
      links={[{ children: t`Workspace` }, { children: t`Mail to many` }]}
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header
            title={t`The main switch`}
            description={t`For newsletters and mailings to business contacts. Replies from the shared inbox, personal mail and letters to colleagues go whatever it says.`}
          />
          <MailPanel aria-label={t`The main switch`}>
            {(unread ?? sorry) && <p role="alert">{unread ?? sorry}</p>}
            <div
              className="actions"
              role="radiogroup"
              aria-label={t`The main switch`}
            >
              {MODES.map((one) => (
                <button
                  key={one}
                  type="button"
                  role="radio"
                  aria-checked={mode === one}
                  aria-pressed={mode === one}
                  disabled={
                    busy ||
                    mode === undefined ||
                    (one === 'on' && mode !== 'on' && !answer?.may_turn_on)
                  }
                  onClick={() => mode !== one && press(one)}
                >
                  {mode === one ? `✓ ${words[one]}` : words[one]}
                </button>
              ))}
            </div>
            {mode && (
              <p>
                {
                  {
                    off: t`Nothing goes to many. What waits is held back when its turn comes, and tests are refused.`,
                    test: t`Mailings only go to yourself and to the ${tests} addresses that are set up for tests. Nothing reaches a customer.`,
                    on: t`Mailings go to customers who may get them.`,
                  }[mode]
                }
              </p>
            )}
            {when && (
              <p className="muted">{t`Turned ${when} by ${who}`}</p>
            )}
            {answer && !answer.may_turn_on && (
              <p className="muted">{t`Your role may turn it off, or to tests, but not on for customers.`}</p>
            )}
            {answer && answer.waiting > 0 && (
              <p>{t`${answer.waiting} copies wait to go.`}</p>
            )}
            {asked && (
              <div className="notice" role="dialog" aria-label={words[asked.to]}>
                {asked.waiting ? (
                  <>
                    <p>
                      {t`Copies that waited would go now. Should they be sent, or not go at all?`}
                    </p>
                    <div className="actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void turn(asked.to, 'send')}
                      >{t`Send those that wait`}</button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void turn(asked.to, 'cancel')}
                      >{t`Stop those that wait`}</button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setAsked(undefined)}
                      >{t`Cancel`}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>{t`From here on mailings reach customers. See first that nothing else sends the same mail, so that nobody gets it twice.`}</p>
                    <div className="actions">
                      <button
                        type="button"
                        className="primary"
                        disabled={busy}
                        onClick={() => void turn(asked.to)}
                      >{t`Turn it on`}</button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setAsked(undefined)}
                      >{t`Cancel`}</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </MailPanel>
        </Section.Root>
        <Measuring />
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
}
