import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type WebsiteSubmissionsPage } from 'twenty-shared/types';
import { MemberSelect } from './SubmissionParts';
import { websiteFormsApi } from './websiteFormsApi';
import { activeForms } from './websiteFormsStyles';

const kindName = (kind: string | null) => {
  switch (kind) {
    case 'CONTACT_REQUEST':
      return t`Contact request`;
    case 'DEMO_REQUEST':
      return t`Demo request`;
    case 'EVENT_REGISTRATION':
      return t`Event registration`;
    case 'NEWSLETTER_SIGNUP':
      return t`Newsletter signup`;
    case 'RECRUITMENT':
      return t`Job application`;
    case 'DOWNLOAD':
      return t({ message: 'Download', context: 'Website forms' });
    default:
      return t`Other`;
  }
};

type ActiveFormsProps = {
  data: WebsiteSubmissionsPage;
  changeOwner: (formId: string, followUpOwnerId: string | null) => void;
};
type FormRowProps = ActiveFormsProps & {
  form: WebsiteSubmissionsPage['activeForms'][number];
};
const FormRow = ({ form, data, changeOwner }: FormRowProps) => {
  const ownerId = form.followUpOwnerId;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async (value: string) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await websiteFormsApi.owner(form.id, value || null);
      changeOwner(form.id, result.followUpOwnerId);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const count = form.sourceFormId
    ? (data.counts.byForm[form.sourceFormId] ?? 0)
    : 0;
  return (
    <section>
      <div>
        <strong>{form.name}</strong>
        <small>{kindName(form.kind)}</small>
      </div>
      <span>{form.kind === 'RECRUITMENT' ? t`Recruitment` : count}</span>
      {data.canUpdateFormOwner ? (
        <MemberSelect
          members={data.members}
          clearable
          label={t`Follow-up owner` + ' · ' + form.name}
          value={ownerId}
          disabled={busy}
          onSelect={(value) => void save(value)}
        />
      ) : (
        <span>
          {data.members.find((member) => member.id === ownerId)?.name ||
            t`Unassigned`}
        </span>
      )}
      {failed && (
        <small role="alert">{t`Could not update the owner. Try again.`}</small>
      )}
    </section>
  );
};

export const ActiveForms = ({ data, changeOwner }: ActiveFormsProps) => (
  <div className={activeForms}>
    <header>
      <span>{t`Form`}</span>
      <span>{t`Submissions`}</span>
      <span>{t`Follow-up owner`}</span>
    </header>
    {data.activeForms.map((form) => (
      <FormRow
        key={form.id}
        form={form}
        data={data}
        changeOwner={changeOwner}
      />
    ))}
    {!data.activeForms.length && <p>{t`No active website forms.`}</p>}
  </div>
);
