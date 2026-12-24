import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { scope, sentence } from 'scope';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';

import { many } from '@/records/kinds';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SaveAndCancelButtons } from '@/settings/components/SaveAndCancelButtons/SaveAndCancelButtons';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { word } from '~/areas/word';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { type About, KindAbout } from './KindAbout';
import { nameOf, useShape } from './shape';

/** A kind of one's own. It has a name to be called by, and those who work with companies can work with it at once. */
const NewKind = () => {
  const { t } = useLingui();
  const navigate = useNavigateSettings();
  const { enqueueToast } = useToast();
  const shape = useShape();
  const [about, setAbout] = useState<About>({
    icon: 'IconListNumbers',
    single: '',
    words: '',
    description: '',
  });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const name = nameOf(
      about.single,
      shape?.kinds.map((one) => one.name) ?? [],
    );
    try {
      const rights = await scope.find('rights', {
        fields: ['role', 'may'],
        where: { field: 'kind', is: 'company' },
      });
      await scope.change([
        {
          kind: 'kind',
          id: crypto.randomUUID(),
          make: true,
          set: { ...about, name, label: 'c_name' },
        },
        {
          kind: 'field',
          id: crypto.randomUUID(),
          make: true,
          set: {
            kind: name,
            name: 'c_name',
            words: t`Name`,
            type: 'text',
            closed: false,
            searched: true,
          },
        },
        ...rights.rows.map(({ role, may }) => ({
          kind: 'rights',
          id: crypto.randomUUID(),
          make: true,
          set: { role, kind: name, may },
        })),
      ]);
      navigate(SettingsPath.ObjectDetail, { objectNamePlural: many(name) });
    } catch (e) {
      enqueueToast({ status: 'error', children: word(sentence(e)) });
      setBusy(false);
    }
  };

  return (
    <SettingsPageLayout
      title={t`New Object`}
      links={[
        { children: t`Workspace`, href: getSettingsPath(SettingsPath.General) },
        { children: t`Objects`, href: getSettingsPath(SettingsPath.Objects) },
        { children: t`New` },
      ]}
      actionButton={
        <SaveAndCancelButtons
          isLoading={busy}
          isSaveDisabled={
            busy || !shape || !about.single.trim() || !about.words.trim()
          }
          onCancel={() => navigate(SettingsPath.Objects)}
          onSave={() => void save()}
        />
      }
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header
            title={t`About`}
            description={t`Name in both singular (e.g., 'Invoice') and plural (e.g., 'Invoices') forms.`}
          />
          <KindAbout value={about} onChange={setAbout} />
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default NewKind;
