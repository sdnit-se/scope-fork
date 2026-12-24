import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { scope, sentence, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';

import { word } from '~/areas/word';

type Lost = { at: string; call: string; does: string; code: string };

const moment = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString(i18n.locale, {
        dateStyle: 'medium',
        timeStyle: 'medium',
      })
    : '';

/** What colleagues have said is wrong, until somebody has looked. It is not there when there is none. */
export const Told = ({ className }: { className: string }) => {
  const told = useFind('wrong', {
    fields: ['page', 'version', 'browser', 'lost', 'made_at', 'made_by'],
    where: { field: 'looked_at', empty: true },
    order: ['-made_at'],
    limit: 50,
  });
  const { enqueueToast } = useToast();

  if (!told?.length) return null;

  const looked = (id: string) => () =>
    void scope
      .set('wrong', id, { looked_at: new Date().toISOString() })
      .catch((error) =>
        enqueueToast({ status: 'error', children: word(sentence(error)) }),
      );

  return (
    <Section.Root>
      <Section.Header
        title={t`What colleagues say is wrong`}
        description={t`Each call stands in the log of the server under its id.`}
      />
      <ul className={className}>
        {told.map(({ id, page, version, browser, lost, made_at, made_by }) => (
          <li key={id}>
            <div>
              <strong>{made_by?.name}</strong> <a href={page ?? '/'}>{page}</a>
              <p>
                {moment(made_at)}
                {' · '}
                {version} {' · '}
                {browser}
              </p>
              {((lost ?? []) as Lost[]).map(({ at, call, does, code }) => (
                <p key={call}>
                  {moment(at)} {does}: {code} <code>{call}</code>
                </p>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={looked(id)}
            >{t`I have looked`}</Button>
          </li>
        ))}
      </ul>
    </Section.Root>
  );
};
