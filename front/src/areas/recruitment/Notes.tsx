import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Id, scope, useAnswer, useFind } from 'scope';
import { Button } from 'twenty-ui/primitives';

import { ReceivedTime } from '@/website-forms/SubmissionParts';
import { Panel, useDoing } from '~/areas/Panel';
import { useUnsent } from '~/areas/unsent';
import { word } from '~/areas/word';

const LONGEST = 20_000;

const NotesAbout = ({ about }: { about: Id }) => {
  const { t } = useLingui();
  const [text, setText] = useUnsent(`sealed ${about}`, true);
  const [written, setWritten] = useUnsent(`sealed ${about} written`, true);
  const [erasing, setErasing] = useState<Id>();
  // A second try is the same note.
  const next = useRef(crypto.randomUUID());
  const { busy, sorry, does } = useDoing();
  const { answer, sorry: closed } = useAnswer(
    () => scope.act('sealed.read', { about }).then(({ answer: one }) => one),
    about,
  );
  const over =
    useFind('application', {
      fields: ['keeping'],
      where: { field: 'id', is: about },
    })?.[0]?.keeping === 'over';

  const save = async () => {
    const done = await does(() =>
      scope.make(
        'sealed',
        {
          about,
          text: text.trim(),
          written: written ? new Date(written).toISOString() : null,
        },
        next.current,
      ),
    );
    if (!done) return;
    next.current = crypto.randomUUID();
    setText('');
    setWritten('');
  };

  if (closed)
    return (
      <Panel>
        <p role="alert">{word(closed)}</p>
      </Panel>
    );

  return (
    <Panel aria-busy={busy}>
      <p className="muted">{t`Only those who were given confidential recruitment by name read these notes. They are kept sealed. What they say stands in no other note, task, search, export or timeline.`}</p>
      {over ? (
        <p className="notice">{t`The time that this case is kept is over, so nothing is added to it.`}</p>
      ) : (
        <>
          <label className="field">
            {t`New note`}
            <textarea
              rows={6}
              maxLength={LONGEST}
              value={text}
              disabled={busy}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <label className="field">
            {t`First written, only for a note from somewhere else`}
            <input
              type="date"
              value={written}
              disabled={busy}
              onChange={(event) => setWritten(event.target.value)}
            />
          </label>
          <Button
            color="accent"
            variant="solid"
            disabled={busy || !text.trim()}
            onClick={() => void save()}
          >{t`Save note`}</Button>
        </>
      )}
      {sorry && <p role="alert">{sorry}</p>}
      <h3>{t`Notes`}</h3>
      {answer?.notes.length === 0 && (
        <p className="muted">{t`No confidential notes.`}</p>
      )}
      <ul>
        {answer?.notes.map((note) => (
          <li key={note.id}>
            <strong>{note.by ?? t`Nobody knows who`}</strong>{' '}
            <small>
              {note.written && (
                <>
                  {t`first written`} <ReceivedTime value={note.written} exact />
                  {' · '}
                </>
              )}
              <ReceivedTime value={note.made_at} exact />
            </small>
            <p className="long">{note.text}</p>
            <div className="actions">
              {erasing === note.id ? (
                <>
                  <span>{t`Erase this note for good?`}</span>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => setErasing(undefined)}
                  >{t`Keep it`}</Button>
                  <Button
                    size="sm"
                    color="danger"
                    disabled={busy}
                    onClick={() =>
                      void does(() =>
                        scope.act('sealed.erase', { note: note.id }),
                      )
                    }
                  >{t`Erase for good`}</Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setErasing(note.id)}
                >{t`Erase…`}</Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
};

/** The confidential notes about an application or a person. */
export default function Notes() {
  const { id = '' } = useParams<{ id: Id }>();
  return <NotesAbout key={id} about={id} />;
}
