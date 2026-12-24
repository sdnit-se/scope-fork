import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { scope, sentence, useFind } from 'scope';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { InlineBanner } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import { IconPlus, IconRefresh, IconTrash } from 'twenty-ui/icon';
import { Status } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { word } from '~/areas/word';

const Row = styled.div`
  align-items: center;
  border: 1px solid ${theme.border.color.light};
  border-radius: ${theme.border.radius.md};
  display: flex;
  flex-wrap: wrap;
  gap: ${theme.spacing[2]};
  padding: ${theme.spacing[2]} ${theme.spacing[3]};

  > strong {
    flex: 1;
    font-weight: ${theme.font.weight.medium};
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

type Purpose = 'read' | 'send';

/** Where people connect their own Gmail, for each purpose by itself. Other screens send them here when a connection has run out. */
export default function GmailSettings() {
  const { t } = useLingui();
  const [query] = useSearchParams();
  const [sorry, setSorry] = useState('');
  const { openDialog } = useDialog();
  const connections = useFind('connection', {
    fields: ['purpose', 'account', 'ended_at'],
    where: { field: 'over_at', empty: true },
  });

  // Google may have ended one meanwhile, and nobody says so unasked.
  useEffect(() => {
    void scope.act('gmail.check', {}).catch(() => undefined);
  }, []);

  const connect = (purpose: Purpose) =>
    scope.act('gmail.connect', { purpose }).then(
      ({ answer }) => window.location.assign(answer.url),
      (error) => setSorry(word(sentence(error))),
    );

  const outcome = query.get('gmail');
  const chose = query.get('chose') ?? '';
  const needed = query.get('needed') ?? '';
  const said =
    outcome === 'wrong'
      ? t`You chose ${chose}, but you sign in to Scope as ${needed}. Connect again, and choose ${needed} when Google asks which account to use.`
      : outcome === 'cancelled'
        ? t`Nothing was connected.`
        : outcome === 'failed'
          ? t`Gmail could not be connected. Try again, and leave the box for Gmail ticked when Google asks.`
          : '';

  const purposes: { purpose: Purpose; title: string; description: string }[] = [
    {
      purpose: 'read',
      title: t`Gmail (read-only, selected messages)`,
      description: t`To find mail to log, and for your signature and addresses when you write from here. Nothing is kept but what you choose.`,
    },
    {
      purpose: 'send',
      title: t`Gmail (send messages you compose in the CRM)`,
      description: t`To send what you write on a contact, a company or a deal, from your own address and after you have looked it over.`,
    },
  ];

  return (
    <SettingsPageLayout
      title={t`Apps preferences`}
      links={[
        { children: t`User`, href: getSettingsPath(SettingsPath.ProfilePage) },
        { children: t`Apps preferences` },
      ]}
    >
      <SettingsPageContainer>
        {(sorry || said) && (
          <InlineBanner
            layout="compact"
            status={outcome === 'cancelled' && !sorry ? 'info' : 'error'}
            fullWidth
          >
            {sorry || said}
          </InlineBanner>
        )}
        {purposes.map(({ purpose, title, description }) => {
          const one = connections?.find((each) => each.purpose === purpose);
          const dialogId = `gmail-${purpose}`;

          return (
            <Section.Root key={purpose} aria-label={title} role="region">
              <Section.Header title={title} description={description} />
              {connections && (
                <Row>
                  <strong>{one?.account ?? t`Not connected`}</strong>
                  {one && (
                    <Status color={one.ended_at ? 'red' : 'green'}>
                      {one.ended_at ? t`Reconnect needed` : t`Connected`}
                    </Status>
                  )}
                  {(!one || one.ended_at) && (
                    <Button
                      size="sm"
                      variant={one ? 'solid' : 'outline'}
                      color={one ? 'accent' : undefined}
                      startIcon={one ? <IconRefresh /> : <IconPlus />}
                      onClick={() => void connect(purpose)}
                    >
                      {one ? t`Reconnect` : t`Add connection`}
                    </Button>
                  )}
                  {one && (
                    <Button
                      size="sm"
                      variant="ghost"
                      startIcon={<IconTrash />}
                      onClick={() => openDialog(dialogId)}
                    >{t`Disconnect`}</Button>
                  )}
                </Row>
              )}
              {one && (
                <ConfirmationDialog
                  dialogId={dialogId}
                  title={t`Disconnect ${title}?`}
                  subtitle={t`Scope cannot use ${one.account ?? ''} for this from now on. What is logged already stays.`}
                  confirmButtonText={t`Disconnect`}
                  onConfirmClick={() =>
                    scope
                      .act('gmail.disconnect', { connection: one.id })
                      .then(undefined, (error) => setSorry(word(sentence(error))))
                  }
                />
              )}
            </Section.Root>
          );
        })}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
}
