import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { useRef, useState } from 'react';
import { scope, sentence, type Told } from 'scope';
import { Button } from 'twenty-ui/primitives';

import { kindsState } from '@/records/kinds';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { type Shown } from '~/areas/sheets/exported';
import { pagesOf } from '~/areas/sheets/exported';
import { written } from '~/areas/sheets/written';
import { zipped } from '~/areas/sheets/zip';
import { word } from '~/areas/word';

type Place = {
  write: (bytes: Uint8Array<ArrayBuffer>) => Promise<void>;
  close: () => Promise<void>;
};

/** Where the archive goes: straight to a file where the browser can do that, and else into memory first. */
const placeFor = async (name: string): Promise<Place> => {
  const { showSaveFilePicker: pick } = window as unknown as {
    showSaveFilePicker?: (options: object) => Promise<{
      createWritable: () => Promise<Place>;
    }>;
  };
  if (pick) return (await pick({ suggestedName: name })).createWritable();
  const parts: Uint8Array<ArrayBuffer>[] = [];

  return {
    write: async (bytes) => void parts.push(bytes),
    close: async () => {
      const address = URL.createObjectURL(
        new Blob(parts, { type: 'application/zip' }),
      );
      Object.assign(document.createElement('a'), {
        href: address,
        download: name,
      }).click();
      setTimeout(() => URL.revokeObjectURL(address), 60_000);
    },
  };
};

/** Everything that Scope has, as one archive that any program can read: for a company that moves on, or that wants a copy of its own. */
export default function Everything() {
  const { t } = useLingui();
  const kinds = useAtomValue(kindsState);
  const [now, setNow] = useState<string>();
  const [said, setSaid] = useState<string>();
  const stop = useRef<AbortController>(null);

  const take = async () => {
    const day = new Date().toISOString().slice(0, 10);
    let place: Place;
    try {
      place = await placeFor(`scope-${day}.zip`);
    } catch {
      return; // Nobody chose a file.
    }
    const { signal } = (stop.current = new AbortController());
    setSaid(undefined);
    try {
      const zip = zipped((bytes) => place.write(bytes));
      const words = {
        word: (text: string) => text,
        amount: 'Amount',
        currency: 'Currency',
      };
      const manifest: object[] = [];
      const files: { id: string; name: string }[] = [];
      // Who is signed in where is of no use anywhere else.
      for (const kind of kinds.filter(({ name }) => name !== 'pass')) {
        const fields = kind.fields;
        const list: Shown = { kind: kind.name, fields, ask: {} };
        const lines: string[] = [];
        let count = 0;
        for (const trashed of [false, true])
          for await (const rows of pagesOf(
            { ...list, ask: { trashed } },
            signal,
          )) {
            const [heading, ...more] = written(fields, rows, words);
            if (count === 0) lines.push(heading);
            lines.push(...more);
            count += rows.length;
            setNow(`${word(kind.words)}: ${count}`);
            if (kind.name === 'file')
              files.push(
                ...rows.map(({ id, name }) => ({ id, name: String(name) })),
              );
          }
        if (count > 0) await zip.add(`${kind.name}.csv`, lines.join(''));
        manifest.push({
          kind: kind.name,
          words: kind.words,
          records: count,
          fields: fields.map(({ name, words: called, type, links }) => ({
            name,
            words: called,
            type,
            links,
          })),
        });
      }
      const history: string[] = [];
      let after = 0;
      for (;;) {
        const { answer } = await scope.act('changes', { after });
        const changes = answer.changes as Told[];
        if (changes.length === 0 || signal.aborted) break;
        history.push(...changes.map((line) => `${JSON.stringify(line)}\n`));
        after = changes[changes.length - 1].n;
        setNow(t`History: ${history.length}`);
      }
      await zip.add('history.jsonl', history.join(''));
      const missing: string[] = [];
      for (const [at, { id, name }] of files.entries()) {
        signal.throwIfAborted();
        setNow(t`Files: ${at + 1} of ${files.length}`);
        const answer = await fetch(`/file/${id}`, { signal });
        if (answer.ok)
          await zip.add(
            `files/${id}/${name.replace(/[/\\\0]/g, '_')}`,
            new Uint8Array(await answer.arrayBuffer()),
          );
        else missing.push(id);
      }
      signal.throwIfAborted();
      await zip.add(
        'manifest.json',
        JSON.stringify(
          {
            from: window.location.origin,
            made: new Date().toISOString(),
            kinds: manifest,
            history: history.length,
            files: files.length - missing.length,
            missing,
          },
          null,
          2,
        ),
      );
      await zip.end();
      await place.close();
      setSaid(
        missing.length > 0
          ? t`It is done, but ${missing.length} files could not be read. They are named in manifest.json.`
          : t`It is done.`,
      );
    } catch (error) {
      setSaid(
        signal.aborted
          ? t`It was stopped, and the file is not whole.`
          : word(sentence(error)),
      );
    } finally {
      setNow(undefined);
    }
  };

  return (
    <SettingsPageLayout
      title={t`Take everything with you`}
      links={[
        { children: t`Workspace` },
        { children: t`Take everything with you` },
      ]}
    >
      <SettingsPageContainer>
        <p>{t`One archive with everything that you may see: a table for each kind of record, those in the trash too, all of the history, and every file. Passwords and keys are never in it, nor what others keep for themselves.`}</p>
        <div>
          {now === undefined ? (
            <Button variant="solid" color="accent" onClick={() => void take()}>
              {t`Make the archive`}
            </Button>
          ) : (
            <Button onClick={() => stop.current?.abort()}>{t`Stop`}</Button>
          )}
        </div>
        <p role="status">{now ?? said}</p>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
}
