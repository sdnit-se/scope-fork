import { styled } from '@linaria/react';
import { useRef, useState } from 'react';
import { sentence } from 'scope';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { word } from '~/areas/word';

/** The frame of what is shown or done beside a record. */
export const Panel = styled.section`
  background: ${theme.background.primary};
  box-sizing: border-box;
  color: ${theme.font.color.primary};
  font: 14px/1.5 ${theme.font.family};
  overflow-wrap: anywhere;
  padding: 12px 16px;

  h2 {
    font-size: 16px;
    font-weight: 600;
    margin: 0 0 4px;
  }

  h3,
  dt {
    font-size: 13px;
    font-weight: 600;
    margin: 16px 0 4px;
  }

  p {
    margin: 6px 0;
  }

  p.long,
  dd {
    margin-left: 0;
    white-space: pre-wrap;
  }

  small,
  .muted,
  [role='status'] {
    color: ${theme.font.color.secondary};
  }

  a {
    color: ${theme.tag.text.blue};
    text-decoration: none;
  }

  ul,
  ol {
    list-style: none;
    margin: 6px 0;
    padding: 0;
  }

  li {
    border-top: 1px solid ${theme.border.color.light};
    padding: 8px 0;
  }

  .field {
    display: grid;
    gap: 4px;
    margin: 12px 0;
  }

  .actions {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 8px 0;
  }

  .notice,
  [role='alert'] {
    background: ${theme.tag.background.amber};
    border-radius: ${theme.border.radius.md};
    color: ${theme.tag.text.amber};
    padding: 8px 12px;
  }

  input,
  textarea {
    background: ${theme.background.primary};
    border: 1px solid ${theme.border.color.medium};
    border-radius: ${theme.border.radius.sm};
    box-sizing: border-box;
    color: inherit;
    font: inherit;
    min-width: 0;
    padding: 6px 8px;
    width: 100%;
  }

  textarea {
    resize: vertical;
  }
`;

/** Has one thing done at a time, and keeps the sentence of one that was refused. */
export const useDoing = () => {
  const [busy, setBusy] = useState(false);
  const [sorry, setSorry] = useState('');
  const running = useRef(false);

  const does = async (work: () => Promise<unknown>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setSorry('');
    try {
      await work();

      return true;
    } catch (error) {
      setSorry(word(sentence(error)));

      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return { busy, sorry, does };
};
