import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Button, Skeleton, Tabs } from 'twenty-ui/primitives';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { clientConfigApiStatusState } from '@/client-config/states/clientConfigApiStatusState';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import {
  AccountMenu,
  Confirmation,
  StatusBar,
} from '@/settings/mail-sorting/MailSortingConnection';
import { MailSortingActivity } from '@/settings/mail-sorting/MailSortingActivity';
import { MailSortingLabels } from '@/settings/mail-sorting/MailSortingLabels';
import {
  MailSortingPreview,
  PreviewTab,
} from '@/settings/mail-sorting/MailSortingPreview';
import { Notice, Toast } from '@/settings/mail-sorting/MailSortingParts';
import {
  defaultLabels,
  getExampleReview,
} from '@/settings/mail-sorting/getExampleReview';
import {
  type Controls,
  type Tab,
  useMailSorting,
} from '@/settings/mail-sorting/useMailSorting';
import {
  intro,
  loading,
  page,
  tabs,
} from '@/settings/mail-sorting/mailSortingStyles';

const Example = ({ controls }: { controls: Controls }) => {
  const [review] = useState(getExampleReview);
  const { status, busy, run } = controls;
  return (
    <>
      <section className={intro}>
        <div>
          <h2>{t`Sort new mail automatically`}</h2>
          <p>{t`Scope checks Gmail every 5 minutes and labels new mail. Labels only by default, CRM contacts and replies stay in your inbox, and you can undo anything.`}</p>
        </div>
        {status?.available ? (
          <Button
            variant="solid"
            color="accent"
            loading={busy}
            onClick={() => void run('connect')}
          >{t`Connect Gmail`}</Button>
        ) : (
          <small>{t`Gmail sorting isn’t available in this workspace.`}</small>
        )}
      </section>
      <MailSortingPreview review={review} controls={controls} />
    </>
  );
};

const Page = ({ enabled }: { enabled: boolean }) => {
  const controls = useMailSorting(enabled ? undefined : { available: false });
  const { status, notice, setNotice, toast, setToast, dialog, tab } = controls;
  const entries = status?.history?.entries ?? [];
  const pending = entries.filter((entry) => entry.pending).length;
  const active = (status?.config?.labels ?? defaultLabels()).filter(
    (label) => label.on,
  ).length;
  return (
    <SettingsPageLayout
      title={t`Mail sorting`}
      links={[
        { children: t`User`, href: getSettingsPath(SettingsPath.ProfilePage) },
        { children: t`Mail sorting` },
      ]}
      actionButton={<AccountMenu controls={controls} />}
    >
      <div className={page}>
        {notice && <Notice onDismiss={() => setNotice('')}>{notice}</Notice>}
        {status === undefined ? (
          <div className={loading} aria-busy="true">
            <div>
              <Skeleton width={8} height={8} borderRadius="50%" />
              <span>
                <Skeleton width={132} height={13} />
                <Skeleton width={196} height={11} />
              </span>
            </div>
            <div>
              {[64, 56, 60].map((width) => (
                <Skeleton key={width} width={width} height={14} />
              ))}
            </div>
            {[30, 22, 26, 18, 24, 28].map((width) => (
              <div key={width}>
                <Skeleton width={`${width}%`} height={12} />
                <Skeleton width={`${70 - width}%`} height={12} />
                <Skeleton width={72} height={18} borderRadius={4} />
              </div>
            ))}
          </div>
        ) : !status ? (
          <Notice
            tone="warning"
            action={
              <Button
                size="sm"
                onClick={() => void controls.refreshHistory()}
              >{t`Try again`}</Button>
            }
          >
            {t`Could not load sorting settings.`}
          </Notice>
        ) : !status.account ? (
          <Example controls={controls} />
        ) : (
          <>
            <StatusBar controls={controls} />
            <div className={tabs}>
              <Tabs.Root
                value={tab}
                onValueChange={(next) => controls.showTab(next as Tab)}
              >
                <Tabs.List aria-label={t`Mail sorting`}>
                  <Tabs.Tab
                    value="activity"
                    badge={pending ? <b data-hot="">{pending}</b> : undefined}
                  >{t`Activity`}</Tabs.Tab>
                  <Tabs.Tab value="labels" badge={<b>{active}</b>}>
                    {t`Labels`}
                  </Tabs.Tab>
                  <Tabs.Tab
                    value="preview"
                    disabled={
                      controls.running === 'save' ||
                      controls.running === 'status'
                    }
                  >
                    {t({ message: 'Preview', context: 'Mail sorting tab' })}
                  </Tabs.Tab>
                  <Tabs.Indicator />
                </Tabs.List>
                <Tabs.Panel value="activity">
                  <MailSortingActivity
                    key={status.connectionId ?? status.account}
                    controls={controls}
                  />
                </Tabs.Panel>
                <Tabs.Panel value="labels">
                  <MailSortingLabels controls={controls} />
                </Tabs.Panel>
                <Tabs.Panel value="preview">
                  <PreviewTab controls={controls} />
                </Tabs.Panel>
              </Tabs.Root>
            </div>
          </>
        )}
        {(status?.plan || (dialog && dialog !== 'start')) && (
          <Confirmation controls={controls} />
        )}
        {toast && (
          <Toast key={toast} onDone={() => setToast(undefined)}>
            {toast}
          </Toast>
        )}
      </div>
    </SettingsPageLayout>
  );
};

export const SettingsMailSorting = () => {
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const { data } = useAtomStateValue(clientConfigApiStatusState);
  const id = currentWorkspaceMember?.userWorkspaceId;
  const enabled = !!id && !!data?.clientConfig.isMailSortingConfigured;
  return <Page key={String(id) + enabled} enabled={enabled} />;
};
