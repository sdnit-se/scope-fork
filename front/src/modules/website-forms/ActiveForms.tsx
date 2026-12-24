import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Id, scope, sentence, useFind, useTotal } from 'scope';

import { useKind } from '@/records/kinds';
import { Notice } from '@/settings/mail-sorting/MailSortingParts';
import { word } from '~/areas/word';
import { MemberSelect } from './SubmissionParts';
import { useActiveForms } from './useSubmissions';
import { activeForms } from './websiteFormsStyles';

const sortName = (sort: string | null) => {
  switch (sort) {
    case 'contact':
      return t`Contact request`;
    case 'demo':
      return t`Demo request`;
    case 'event':
      return t`Event registration`;
    case 'newsletter':
      return t`Newsletter signup`;
    case 'download':
      return t({ message: 'Download', context: 'Website forms' });
    default:
      return t`Other`;
  }
};

type FormRowProps = {
  form: NonNullable<ReturnType<typeof useActiveForms>>[number];
  mayChange: boolean;
};

const FormRow = ({ form, mayChange }: FormRowProps) => {
  const [busy, setBusy] = useState(false);
  const [sorry, setSorry] = useState('');
  const count = useTotal({
    kind: 'submission',
    where: {
      all: [
        { field: 'form', is: form.id },
        { field: 'state', not: 'spam' },
      ],
    },
  })?.[0]?.count;
  const save = async (owner: Id) => {
    setBusy(true);
    setSorry('');
    await scope
      .set(
        'form',
        form.id,
        { owner: owner || null },
        { owner: form.owner?.id ?? null },
      )
      .catch((error: unknown) => setSorry(word(sentence(error))));
    setBusy(false);
  };
  return (
    <section>
      <div>
        <strong>{form.name}</strong>
        <small>{sortName(form.sort)}</small>
      </div>
      <span>{Number(count ?? 0)}</span>
      {mayChange ? (
        <MemberSelect
          clearable
          label={t`Follow-up owner` + ' · ' + form.name}
          value={form.owner?.id ?? null}
          disabled={busy}
          onSelect={(owner) => void save(owner)}
        />
      ) : (
        <span>{form.owner?.name || t`Unassigned`}</span>
      )}
      {sorry && <small role="alert">{sorry}</small>}
    </section>
  );
};

/** Without a key everything that the website sends is turned away, which nobody sees who only waits for forms. */
const NoKey = () => {
  const keys = useFind('setting', {
    fields: ['name'],
    where: {
      all: [
        { field: 'name', has: 'form.key.' },
        { field: 'secret', empty: false },
      ],
    },
  });
  return (
    keys?.length === 0 && (
      <Notice tone="warning">
        {t`The website cannot send any forms yet: no key that it signs with is set up.`}
      </Notice>
    )
  );
};

export const ActiveForms = () => {
  const forms = useActiveForms();
  const mayChange = useKind('form')?.may.includes('change') ?? false;
  return (
    <div className={activeForms}>
      {mayChange && <NoKey />}
      <header>
        <span>{t`Form`}</span>
        <span>{t`Submissions`}</span>
        <span>{t`Follow-up owner`}</span>
      </header>
      {forms?.map((form) => (
        <FormRow key={form.id} form={form} mayChange={mayChange} />
      ))}
      {forms?.length === 0 && <p>{t`No active website forms.`}</p>}
    </div>
  );
};
