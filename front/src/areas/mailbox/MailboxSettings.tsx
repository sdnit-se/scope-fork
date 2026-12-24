import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Row, scope, sentence, useFind } from 'scope';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components/layout';
import { IconCopy, IconPlus, IconTrash } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { word } from '~/areas/word';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

const StyledRow = styled.div`
  align-items: end;
  display: flex;
  flex-wrap: wrap;
  gap: ${theme.spacing[2]};
  margin-bottom: ${theme.spacing[2]};
  & > :first-child {
    flex: 1 1 240px;
  }
`;
const StyledSorry = styled.p`
  color: ${theme.font.color.danger};
`;

type Shared = Row<'mailbox', 'name' | 'address' | 'forwards_to'>;

const Mailbox = ({ one }: { one: Shared }) => {
  const [name, setName] = useState<string>();
  const [sorry, setSorry] = useState<string>();
  const { copyToClipboard } = useCopyToClipboard();
  const { openDialog } = useDialog();
  const dialog = `mailbox-${one.id}`;
  const tried = (what: Promise<unknown>) =>
    what.then(
      () => setSorry(undefined),
      (e) => setSorry(word(sentence(e))),
    );
  const save = async () => {
    if (name !== undefined && name.trim() !== (one.name ?? ''))
      await tried(
        scope.set('mailbox', one.id, { name: name.trim() }, { name: one.name }),
      );
    setName(undefined);
  };

  return (
    <Section.Root>
      <Section.Header
        title={one.name || one.address || ''}
        description={t`Set up forwarding from ${one.address ?? ''} to the forwarding address.`}
      />
      <StyledRow>
        <SettingsTextInput
          instanceId={`${dialog}-name`}
          label={t`Name`}
          value={name ?? one.name ?? ''}
          onChange={setName}
          onBlur={save}
          onInputEnter={save}
          fullWidth
        />
      </StyledRow>
      <StyledRow>
        <SettingsTextInput
          instanceId={`${dialog}-address`}
          label={t`Forwarding address`}
          value={one.forwards_to ?? ''}
          disabled
          fullWidth
        />
        <Button
          startIcon={<IconCopy />}
          onClick={() =>
            copyToClipboard(
              one.forwards_to ?? '',
              t`Forwarding address copied to clipboard`,
            )
          }
        >{t`Copy`}</Button>
        <Button
          startIcon={<IconTrash />}
          variant="outline"
          color="danger"
          onClick={() => openDialog(dialog)}
        >{t`Delete`}</Button>
      </StyledRow>
      {sorry && <StyledSorry role="alert">{sorry}</StyledSorry>}
      <ConfirmationDialog
        dialogId={dialog}
        title={t`Delete shared inbox`}
        subtitle={t`Mail to ${one.address ?? ''} will no longer come to Scope. The conversations that are here stay.`}
        onConfirmClick={() =>
          tried(scope.change([{ kind: 'mailbox', id: one.id, trash: true }]))
        }
        confirmButtonText={t`Delete`}
        confirmButtonColor="danger"
      />
    </Section.Root>
  );
};

/** An address at the place where mail comes in, which nobody can guess. */
const forwarding = (domain: string) =>
  `ch_${Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => byte.toString(16).padStart(2, '0')).join('')}@${domain}`;

const MailboxSettings = () => {
  const mailboxes = useFind('mailbox', {
    fields: ['name', 'address', 'forwards_to'],
    order: ['made_at'],
  });
  const domain = useFind('setting', {
    fields: ['value'],
    where: { field: 'name', is: 'resend.domain' },
  })?.[0]?.value;
  const [address, setAddress] = useState('');
  const [sorry, setSorry] = useState<string>();
  const add = () =>
    scope
      .make('mailbox', { address, forwards_to: forwarding(`${domain}`) })
      .then(
        () => {
          setAddress('');
          setSorry(undefined);
        },
        (e) => setSorry(word(sentence(e))),
      );

  return (
    <SettingsPageLayout
      title={t`Communication`}
      links={[
        {
          children: t`Workspace`,
          href: getSettingsPath(SettingsPath.General),
        },
        { children: t`Communication` },
      ]}
    >
      <SettingsPageContainer>
        {mailboxes?.map((one) => (
          <Mailbox key={one.id} one={one} />
        ))}
        <Section.Root>
          <Section.Header
            title={t`New shared inbox`}
            description={t`An address that customers write to, such as info@example.com. What comes there is read and answered by everybody.`}
          />
          {domain ? (
            <StyledRow>
              <SettingsTextInput
                instanceId="new-mailbox"
                label={t`Shared email`}
                value={address}
                onChange={setAddress}
                onInputEnter={add}
                fullWidth
              />
              <Button
                startIcon={<IconPlus />}
                disabled={!address.trim()}
                onClick={add}
              >{t`Add`}</Button>
            </StyledRow>
          ) : (
            <p>{t`Nobody has said yet where mail comes in. The settings resend, delivery.key and resend.domain say so.`}</p>
          )}
          {sorry && <StyledSorry role="alert">{sorry}</StyledSorry>}
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default MailboxSettings;
