import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useEffect, useRef, useState } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import { type Id } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';
import { formatShortcut } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';
import { v4 } from 'uuid';

import { useTyping } from '@/activities/useTyping';
import {
  forget,
  inBox,
  send,
  settled,
  type Sort,
  SORTS,
  useWords,
  wordsOf,
  write,
} from '@/activities/words';

const StyledBox = styled.div`
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  padding: ${themeCssVariables.spacing[3]};

  &:focus-within {
    border-color: ${themeCssVariables.border.color.blue};
  }
`;

const StyledText = styled(TextareaAutosize)`
  background: transparent;
  border: none;
  color: ${themeCssVariables.font.color.primary};
  font-family: inherit;
  font-size: ${themeCssVariables.font.size.md};
  line-height: 1.5;
  outline: none;
  resize: none;
  width: 100%;

  &::placeholder {
    color: ${themeCssVariables.font.color.light};
  }
`;

const StyledFooter = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
  justify-content: space-between;
`;

const StyledSorts = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[1]};
`;

const StyledActions = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[3]};
`;

const StyledStatus = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
`;

type NoteBoxProps = {
  /** The record that is written about. */
  about: Id;
  /** Hears which note is in the box now. */
  onNote: (id: Id | undefined) => void;
};

/** A box that is always ready to write in. What is typed saves itself, and the first line is what the note is called. */
export const NoteBox = ({ about, onNote }: NoteBoxProps) => {
  const [id, setId] = useState(() => inBox(about));
  const [picked, setPicked] = useState<Sort>('note');
  const [filing, setFiling] = useState<Id>();
  const { enqueueToast } = useToast();
  const [isFiled, setIsFiled] = useState(false);
  const typing = useTyping(`note-box-${about}`);
  const state = useWords(id);
  const words = state?.words;
  const sort = words?.sort ?? picked;
  const note = words?.id ?? filing;

  useEffect(() => onNote(note), [note, onNote]);

  const here = useRef(false);
  useEffect(() => {
    here.current = true;

    return () => {
      here.current = false;
      // React closes and opens a page once more while it is being built.
      setTimeout(() => {
        const last = inBox(about);
        if (!here.current && last !== undefined) forget(last);
      });
    };
  }, [about]);

  const change = (next: { body?: string; sort?: Sort }) => {
    const now = words ?? {
      id: v4(),
      link: v4(),
      kind: 'note',
      about,
      body: '',
      sort,
      made: false,
    };
    setIsFiled(false);
    setId(now.id);
    write({ ...now, ...next });
  };

  const pick = (next: Sort) => {
    if (words === undefined) setPicked(next);
    else change({ sort: next });
  };

  /** Files the note and has the box ready for the next one at once, since whoever writes on does not wait for an answer. */
  const file = async () => {
    if (words === undefined || words.body.trim() === '') return;
    const filed = words.id;
    setId(undefined);
    setPicked('note');
    setIsFiled(false);
    setFiling(filed);
    await send(filed);
    setFiling((last) => (last === filed ? undefined : last));
    const now = wordsOf(filed)?.words;
    if (now?.sent === true) {
      forget(filed);
      setIsFiled(true);

      return;
    }
    if (inBox(about) === now?.id) return setId(filed);
    // Something else is in the box by now. This one goes on being sent by itself, so it is told of only when it is refused.
    await settled(filed);
    const state = wordsOf(filed);
    if (state?.isRefused)
      enqueueToast({
        status: 'error',
        children: state.sorry,
        description: state.words.body,
        duration: 0,
      });
    else forget(filed);
  };

  const names: Record<Sort, string> = {
    note: t`Note`,
    call: t`Call`,
    meeting: t`Meeting`,
    email: t`Mail`,
  };

  // It is another one on a Mac, and a phone has none.
  const isMobile = useIsMobile();
  const keys = formatShortcut({ shortcut: ['Mod', 'Enter'] });

  return (
    <StyledBox>
      <StyledText
        aria-label={t`Write a note…`}
        placeholder={t`Write a note…`}
        value={words?.body ?? ''}
        minRows={3}
        onChange={({ target }) => change({ body: target.value })}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey))
            return;
          event.preventDefault();
          void file();
        }}
        onFocus={typing.onFocus}
        onBlur={typing.onBlur}
      />
      <StyledFooter>
        <StyledSorts>
          {SORTS.map((one) => (
            <Button
              key={one}
              size="sm"
              variant={sort === one ? 'soft' : 'ghost'}
              color={sort === one ? 'accent' : 'neutral'}
              aria-pressed={sort === one}
              onClick={() => pick(one)}
            >
              {names[one]}
            </Button>
          ))}
        </StyledSorts>
        <StyledActions>
          <StyledStatus aria-live="polite">
            {state?.sorry ??
              (words?.sent === true || (words === undefined && isFiled)
                ? t`Saved ✓`
                : filing !== undefined ||
                    (words !== undefined && words.body.trim() !== '')
                  ? t`Saving…`
                  : !isMobile && t`${keys} saves`)}
          </StyledStatus>
          <Button
            size="md"
            variant="solid"
            color="accent"
            onClick={() => void file()}
          >
            {t`Save`}
          </Button>
        </StyledActions>
      </StyledFooter>
    </StyledBox>
  );
};
