import { css } from '@linaria/core';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Row, scope, sentence, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';

import { TextInput } from '@/ui/input/components/TextInput';
import { word } from '~/areas/word';

type Pause = Row<'pause', 'starts_at' | 'ends_at' | 'link'>;

/** Pauses that are not over yet, the next one first. Everybody sees the first in a line at the top. */
export const usePauses = (): Pause[] | undefined =>
  useFind('pause', {
    fields: ['starts_at', 'ends_at', 'link'],
    order: ['starts_at'],
    limit: 20,
  })?.filter(({ ends_at }) => Date.parse(ends_at ?? '') > Date.now());

/** A time as a field for day and time takes it, on the clock of this computer. */
const local = (iso?: string | null) => {
  if (!iso) return '';
  const at = new Date(iso);

  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

export const PlannedPause = () => {
  const pause = usePauses()?.[0];

  return (
    <Section.Root>
      <Section.Header
        title={t`Planned pause`}
        description={t`Everybody sees it at the top of the page, in their own time, until they close it. When you change it they see it again.`}
      />
      <Planned key={JSON.stringify(pause)} pause={pause} />
    </Section.Root>
  );
};

const Planned = ({ pause }: { pause?: Pause }) => {
  const [starts, setStarts] = useState(local(pause?.starts_at));
  const [ends, setEnds] = useState(local(pause?.ends_at));
  const [link, setLink] = useState(pause?.link ?? '');
  const { enqueueToast } = useToast();
  const say = (error: unknown) =>
    enqueueToast({ status: 'error', children: word(sentence(error)) });

  const plan = () => {
    const set = {
      starts_at: new Date(starts).toISOString(),
      ends_at: new Date(ends).toISOString(),
      link: link.trim() || null,
    };

    scope
      .change([
        pause
          ? { kind: 'pause', id: pause.id, set }
          : { kind: 'pause', id: crypto.randomUUID(), make: true, set },
      ])
      .catch(say);
  };

  return (
    <div className={form}>
      <TextInput
        type="datetime-local"
        label={t`Begins`}
        value={starts}
        onChange={setStarts}
      />
      <TextInput
        type="datetime-local"
        label={t`Ends`}
        value={ends}
        onChange={setEnds}
      />
      <TextInput
        label={t`Read more at`}
        placeholder="https://"
        value={link}
        onChange={setLink}
      />
      <div>
        <Button
          size="sm"
          variant="solid"
          color="accent"
          disabled={!starts || !ends}
          onClick={plan}
        >
          {pause ? t`Change it` : t`Tell everybody`}
        </Button>
        {pause && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              scope
                .change([{ kind: 'pause', id: pause.id, trash: true }])
                .catch(say)
            }
          >{t`Take it away`}</Button>
        )}
      </div>
    </div>
  );
};

const form = css`
  align-items: end;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  & > div:last-child {
    display: flex;
    gap: 8px;
  }
`;
