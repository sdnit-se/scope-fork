import { styled } from '@linaria/react';
import { useRef, useState } from 'react';
import { sentence } from 'scope';
import { themeCssVariables as theme } from 'twenty-ui/theme';


/** The frame of what is done with mail beside a record. */
export const MailPanel = styled.section`
  background: ${theme.background.primary};
  box-sizing: border-box;
  color: ${theme.font.color.primary};
  font: 14px/1.5 ${theme.font.family};
  overflow-wrap: anywhere;
  padding: 12px 16px;

  h2 {
    font-size: 16px;
    font-weight: 600;
    margin: 0 0 8px;
  }

  h3 {
    font-size: 13px;
    font-weight: 600;
    margin: 16px 0 4px;
  }

  p {
    margin: 6px 0;
  }

  small,
  .muted,
  [role='status'] {
    color: ${theme.font.color.secondary};
  }

  ul {
    list-style: none;
    margin: 6px 0;
    padding: 0;
  }

  li {
    border-top: 1px solid ${theme.border.color.light};
    padding: 8px 0;
  }

  fieldset {
    border: 0;
    margin: 12px 0;
    min-width: 0;
    padding: 0;
  }

  legend {
    font-weight: 600;
    padding: 0;
  }

  .field {
    display: grid;
    gap: 4px;
    margin: 12px 0;
  }

  .check {
    align-items: start;
    cursor: pointer;
    display: flex;
    gap: 8px;
    padding: 4px 0;
  }

  .check small {
    display: block;
    font-size: 13px;
  }

  input:not([type='checkbox']),
  textarea,
  select,
  button {
    background: ${theme.background.primary};
    border: 1px solid ${theme.border.color.medium};
    border-radius: 6px;
    box-sizing: border-box;
    color: inherit;
    font: inherit;
    min-height: 36px;
    padding: 6px 8px;
  }

  input:not([type='checkbox']),
  textarea,
  select {
    min-width: 0;
    width: 100%;
  }

  textarea {
    resize: vertical;
  }

  input[type='checkbox'] {
    accent-color: ${theme.color.blue};
    flex: none;
    height: 16px;
    margin: 3px 0 0;
    width: 16px;
  }

  button {
    cursor: pointer;
  }

  button:not(:disabled):hover {
    background: ${theme.background.secondary};
  }

  button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  button.primary {
    background: ${theme.color.blue};
    border-color: transparent;
    color: white;
    font-weight: 600;
    padding-inline: 16px;
  }

  button.primary:not(:disabled):hover {
    background: ${theme.color.blue};
    filter: brightness(1.08);
  }

  button[aria-pressed='true'] {
    background: ${theme.background.tertiary};
    font-weight: 600;
  }

  :focus-visible {
    outline: 2px solid ${theme.color.blue};
    outline-offset: 2px;
  }

  .actions {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 8px 0;
  }

  .last {
    background: ${theme.background.primary};
    border-top: 1px solid ${theme.border.color.light};
    bottom: 0;
    justify-content: flex-end;
    margin: 0;
    padding: 12px 0;
    position: sticky;
  }

  [role='alert'],
  .notice {
    border: 1px solid ${theme.border.color.medium};
    border-radius: 6px;
    padding: 8px 10px;
  }

  dl {
    column-gap: 12px;
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    margin: 12px 0;
    row-gap: 5px;
  }

  dt {
    color: ${theme.font.color.secondary};
  }

  dd {
    margin: 0;
  }

  pre {
    border-block: 1px solid ${theme.border.color.light};
    font: inherit;
    padding: 12px 0;
    white-space: pre-wrap;
  }

  iframe {
    background: white;
    border: 1px solid ${theme.border.color.light};
    border-radius: 6px;
    box-sizing: border-box;
    display: block;
    height: clamp(230px, 39vh, 460px);
    width: 100%;
  }
`;

/** For a line that comes to stand where whoever pressed something may not be looking. A browser gives back a promise, which React would take for more. */
export const intoView = (line: HTMLElement | null) =>
  void line?.scrollIntoView?.({ block: 'nearest' });

/** Has one thing done at a time, and says what went wrong with it. */
export const useOneAtATime = () => {
  const [busy, setBusy] = useState(false);
  const [sorry, setSorry] = useState('');
  const running = useRef(false);

  const run = async (work: () => Promise<unknown>) => {
    if (running.current) {
      return false;
    }
    running.current = true;
    setBusy(true);
    setSorry('');
    try {
      await work();
      return true;
    } catch (error) {
      setSorry(sentence(error));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return { busy, sorry, run };
};
