import { plural, t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { type Kind, scope, sentence, useAnswer } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';
import { IconUserCircle } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';

import { RecordChip } from '@/object-record/components/RecordChip';
import { kindOf, kindsState } from '@/records/kinds';
import { type Row } from '@/records/values';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { placeFor } from '~/areas/sheets/place';
import { zipped } from '~/areas/sheets/zip';
import { word } from '~/areas/word';

import { calledOf, isLink, type Part, readable, saidIn, type Told } from './dossier';
import { last, page, record } from './styles';

type Say = 'erase' | 'keep';

/** What becomes of the records if the person is erased, in the order that somebody has to read them. */
const ends = () => ({
  shared: {
    title: t`About others too`,
    text: t`Read these before you erase anybody. Say of each whether it goes, or open it, take out what is about the person, and keep the rest.`,
  },
  named: {
    title: t`Names the person`,
    text: t`These are not linked to the person but have the name, an address or a number in them. Say of each whether it goes or stays.`,
  },
  goes: {
    title: t`Belongs to the person`,
    text: t`All of this goes if the person is erased, with its files and its history.`,
  },
  loses: {
    title: t`Leads to the person`,
    text: t`These stay, without the person.`,
  },
  stays: { title: t`Stays all the same`, text: '' },
});

type OneProps = {
  kind: Kind | undefined;
  row: Told;
  said?: Say;
  onSay?: (say: Say) => void;
};

const One = ({ kind, row, said, onSay }: OneProps) => (
  <details className={record} open={onSay !== undefined}>
    <summary>
      {isLink(kind) ? (
        <span>{calledOf(kind, row)}</span>
      ) : (
        <RecordChip
          objectNameSingular={kind?.name ?? ''}
          record={{ id: row.id, name: calledOf(kind, row), __typename: kind?.name ?? '' }}
        />
      )}
      {Boolean(row.trashed_at) && <small>{t`In the trash`}</small>}
      {onSay && (
        <fieldset>
          {(['erase', 'keep'] as const).map((say) => (
            <label key={say}>
              <input type="radio" name={row.id} checked={said === say} onChange={() => onSay(say)} />
              {say === 'erase' ? t`Goes` : t`Stays`}
            </label>
          ))}
        </fieldset>
      )}
    </summary>
    <dl>
      {saidIn(kind, row).map(({ words, text }) => (
        <div key={words} style={{ display: 'contents' }}>
          <dt>{words}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  </details>
);

/** Everything that is kept about one person: to read, to give to whoever asks what is known about them, and to erase when they ask for that. */
export default function AllAbout() {
  const { id = '' } = useParams();
  const kinds = useAtomValue(kindsState);
  const navigate = useNavigate();
  const { enqueueToast } = useToast();
  const [said, setSaid] = useState<Record<string, Say>>({});
  const [isSure, setIsSure] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [wrong, setWrong] = useState<string>();

  const { answer: all, sorry } = useAnswer(
    () => scope.act('person.all', { person: id }).then(({ answer }) => answer),
    `about ${id}`,
  );
  const found = (all?.parts ?? []) as unknown as Part[];
  const person = found[0]?.rows.find((row) => row.id === id);
  const name = person ? calledOf(kindOf(kinds, 'person'), person) : '';
  // What is confidential is only opened for those who hold that role, and only where it is asked for by itself.
  const idsOf = (name: string) =>
    kindOf(kinds, 'sealed') ? found.filter(({ kind, ends }) => ends === 'goes' && kind === name).flatMap(({ rows }) => rows.map((row) => row.id)) : [];
  const [people, applications] = [idsOf('person'), idsOf('application')];
  const opening = `sealed ${[...people, ...applications]}`;
  const { answer: sealed, sorry: shut } = useAnswer(async () => {
    const steps = [
      ...[...people, ...applications].map((about) => ({ do: 'sealed.read', with: { about } })),
      ...applications.map((application) => ({ do: 'application.answers', with: { application } })),
    ];
    const { answers } = steps.length > 0 ? await scope.call(steps) : { answers: [] };
    const notes = answers.slice(0, steps.length - applications.length).flatMap(({ notes }) => notes as { id: string; text: string }[]);
    const wrote = applications.map((id, at) => ({ id, text: answers.at(at - applications.length)?.answers?.said }));

    return {
      opening,
      texts: Object.fromEntries([
        ...notes.map(({ id, text }) => [id, text] as const),
        ...wrote.filter(({ text }) => text).map(({ id, text }) => [id, JSON.stringify(text, null, 2)] as const),
      ]),
      rests: ['sealed', 'submission'],
    };
  }, opening);
  // Until these have come there is nothing to say of them, and a file without them would look like all there is.
  const isWhole = sealed?.opening === opening && shut === undefined;
  const texts: Partial<Record<string, string>> = sealed?.texts ?? {};
  const parts = found.map((part): Part => ({ ...part, rows: part.rows.map((row) => ({ ...row, ...(texts[row.id] && { opened: texts[row.id] }) })) }));

  const asked = parts.filter((part) => part.ends === 'shared' || part.ends === 'named').flatMap(({ rows }) => rows.map((row) => row.id));
  const left = asked.filter((one) => said[one] === undefined).length;
  const goes = parts.filter((part) => part.ends === 'goes').reduce((sum, { rows }) => sum + rows.length, 0) + asked.filter((one) => said[one] === 'erase').length;
  const mayErase = kindOf(kinds, 'person')?.may.includes('erase');
  const sayAll = (rows: Row[], say: Say) => setSaid((was) => ({ ...was, ...Object.fromEntries(rows.map((row) => [row.id, say])) }));

  const take = async () => {
    const place = await placeFor(`${name || id}.zip`).catch(() => undefined);
    if (!place || !all) return;
    setWrong(undefined);
    try {
      const zip = zipped((bytes) => place.write(bytes));
      await zip.add('everything.html', readable(name, parts, kinds));
      await zip.add('everything.json', JSON.stringify({ parts, history: all.history }, null, 2));
      for (const { id: file, name: called } of parts.filter(({ kind }) => kind === 'file').flatMap(({ rows }) => rows)) {
        setBusy(String(called));
        const answer = await fetch(`/file/${file}`);
        if (!answer.ok) throw new Error(t`The file ${String(called)} could not be read.`);
        await zip.add(`files/${file}/${String(called).replace(/[/\\\0]/g, '_')}`, new Uint8Array(await answer.arrayBuffer()));
      }
      await zip.end();
      await place.close();
    } catch (error) {
      setWrong(error instanceof Error && !('refusal' in error) ? error.message : sentence(error));
    }
    setBusy(undefined);
  };

  const erase = async () => {
    setBusy(name);
    setWrong(undefined);
    try {
      await scope.act('person.erase', { person: id, erase: asked.filter((one) => said[one] === 'erase'), keep: asked.filter((one) => said[one] === 'keep') });
      enqueueToast({ status: 'success', children: t`${name} is erased for good.` });
      navigate('/objects/people', { replace: true });
    } catch (error) {
      setWrong(sentence(error));
      setIsSure(false);
    }
    setBusy(undefined);
  };

  return (
    <PageCardLayout
      header={
        <PageCardHeader
          icon={<IconUserCircle size={18} />}
          title={name ? t`Everything about ${name}` : t`Everything about this person`}
          actionButton={
            all && (
              <Button size="sm" disabled={busy !== undefined || !isWhole} onClick={() => void take()}>
                {t`Take it as a file`}
              </Button>
            )
          }
        />
      }
    >
      <PageTitle title={t`Everything about ${name}`} />
      <div className={page}>
        {(sorry ?? shut ?? wrong) && <p role="alert">{sorry ?? shut ?? wrong}</p>}
        {all && <p>{t`What is closed to you is not shown here, but it goes too if the person is erased. Let somebody who may see everything take the file that the person is given.`}</p>}
        {Object.entries(ends()).map(([end, { title, text }]) => {
          const those = parts.filter((part) => part.ends === end);
          const isAsked = end === 'shared' || end === 'named';
          const rows = those.flatMap((part) => part.rows);
          if (rows.length === 0) return null;

          return (
            <section key={end}>
              <h2>
                {title}
                {isAsked && mayErase && rows.length > 1 && (
                  <span style={{ display: 'flex', gap: 8 }}>
                    <Button size="sm" onClick={() => sayAll(rows, 'erase')}>{t`All go`}</Button>
                    <Button size="sm" onClick={() => sayAll(rows, 'keep')}>{t`All stay`}</Button>
                  </span>
                )}
              </h2>
              {text && <p>{text}</p>}
              {those.map(({ kind: called, why, rows }) => {
                const kind = kindOf(kinds, called);

                return (
                  <section key={called}>
                    <h3>{`${word(kind?.words ?? called)} (${rows.length})`}</h3>
                    {why && <p>{word(why)}</p>}
                    {rows.map((row) => (
                      <One
                        key={row.id}
                        kind={kind}
                        row={row}
                        said={said[row.id]}
                        {...(isAsked && mayErase && { onSay: (say: Say) => setSaid((was) => ({ ...was, [row.id]: say })) })}
                      />
                    ))}
                  </section>
                );
              })}
            </section>
          );
        })}
        {all && mayErase && (
          <section className={last}>
            <h3 style={{ marginTop: 0 }}>{t`Erase for good`}</h3>
            <p>
              {left > 0
                ? plural(left, { one: 'Say first of # record above whether it goes or stays.', other: 'Say first of # records above whether they go or stay.' })
                : plural(goes, { one: '# record and its history will be gone for good. Nobody can bring it back.', other: '# records and their history will be gone for good. Nobody can bring them back. What stays forgets what it said before.' })}
            </p>
            <div>
              {isSure ? (
                <>
                  <Button variant="solid" color="danger" disabled={busy !== undefined || left > 0} onClick={() => void erase()}>{t`Yes, erase ${name}`}</Button>
                  <Button disabled={busy !== undefined} onClick={() => setIsSure(false)}>{t`Cancel`}</Button>
                </>
              ) : (
                <Button color="danger" disabled={left > 0 || busy !== undefined} onClick={() => setIsSure(true)}>{t`Erase for good`}</Button>
              )}
            </div>
          </section>
        )}
        <p role="status">{busy}</p>
      </div>
    </PageCardLayout>
  );
}
