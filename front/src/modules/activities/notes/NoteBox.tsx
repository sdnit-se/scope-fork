import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useEffect, useRef, useState } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import { type Id } from 'scope';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import { v4 } from 'uuid';

import { useTyping } from '@/activities/useTyping';
import {
  forget,
  inBox,
  send,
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
  const [isFiling, setIsFiling] = useState(false);
  const [isFiled, setIsFiled] = useState(false);
  const typing = useTyping(`note-box-${about}`);
  const state = useWords(id);
  const words = state?.words;
  const sort = words?.sort ?? picked;
  const note = words?.id;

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

  const file = async () => {
    if (isFiling || note === undefined) return;
    setIsFiling(true);
    await send(note);
    setIsFiling(false);
    if (wordsOf(note)?.words.sent !== true) return;
    forget(note);
    setId(undefined);
    setPicked('note');
    setIsFiled(true);
  };

  const names: Record<Sort, string> = {
    note: t`Note`,
    call: t`Call`,
    meeting: t`Meeting`,
    email: t({ message: 'Email', context: 'note type' }),
  };

  return (
    <StyledBox>
      <StyledText
        aria-label={t`Write a note…`}
        placeholder={t`Write a note…`}
        value={words?.body ?? ''}
        minRows={3}
        readOnly={isFiling}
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
              disabled={isFiling}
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
                : words !== undefined && words.body.trim() !== ''
                  ? t`Saving…`
                  : t`Ctrl+Enter saves`)}
          </StyledStatus>
          <Button
            size="md"
            variant="solid"
            color="accent"
            disabled={isFiling}
            onClick={() => void file()}
          >
            {t`Save`}
          </Button>
        </StyledActions>
      </StyledFooter>
    </StyledBox>
  );
};
