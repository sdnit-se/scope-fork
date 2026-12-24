import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Button, Skeleton, Tabs } from 'twenty-ui/primitives';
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
import { getExample } from '@/settings/mail-sorting/getExampleReview';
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
  const [example] = useState(getExample);
  const { busy, connect } = controls;
  return (
    <>
      <section className={intro}>
        <div>
          <h2>{t`Sort new mail automatically`}</h2>
          <p>{t`Scope checks Gmail every 5 minutes and labels new mail. Labels only by default, CRM contacts and replies stay in your inbox, and you can undo anything.`}</p>
        </div>
        <Button
          variant="solid"
          color="accent"
          loading={busy}
          onClick={() => void connect()}
        >{t`Connect Gmail`}</Button>
      </section>
      <MailSortingPreview example={example} controls={controls} />
    </>
  );
};

export default function SettingsMailSorting() {
  const controls = useMailSorting();
  const { status, notice, setNotice, toast, setToast, dialog, tab } = controls;
  const pending = status?.entries.filter(
    (entry) => entry.state === 'unsure',
  ).length;
  const active = status?.labels.filter((label) => label.on).length;
  // From a preview its own mail can be sorted too, and then the preview asks.
  const ready = tab === 'preview' && !!controls.preview?.readAt;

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
                onClick={() => window.location.reload()}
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
                    disabled={controls.running === 'save'}
                  >
                    {t({ message: 'Preview', context: 'Mail sorting tab' })}
                  </Tabs.Tab>
                  <Tabs.Indicator />
                </Tabs.List>
                <Tabs.Panel value="activity">
                  <MailSortingActivity
                    key={status.connection}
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
        {(controls.plan || (dialog && !(dialog === 'start' && ready))) && (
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
}
