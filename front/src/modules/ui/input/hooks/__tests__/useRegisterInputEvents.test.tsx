import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';

import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { DEFAULT_GLOBAL_HOTKEYS_CONFIG } from '@/ui/utilities/hotkey/constants/DefaultGlobalHotkeysConfig';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';

const ID = 'field-input';
const onEnter = jest.fn();
const onEscape = jest.fn();
const onClickOutside = jest.fn();
const onCopy = jest.fn();

const Field = () => {
  const inputRef = useRef<HTMLDivElement>(null);
  useRegisterInputEvents({
    focusId: ID,
    inputRef,
    inputValue: 'Fjell',
    onEnter,
    onEscape,
    onClickOutside,
  });

  return (
    <div ref={inputRef}>
      <input aria-label="Name" defaultValue="Fjell" />
      <button onClick={onCopy}>Copy</button>
      <div role="button" tabIndex={0}>
        Country
      </div>
      <a href="#website">Website</a>
    </div>
  );
};

const press = async (role: string, name: string, key: string) => {
  act(() => screen.getByRole(role, { name }).focus());
  await userEvent.keyboard(key);
};

beforeEach(() => {
  jest.clearAllMocks();
  resetJotaiStore();
  jotaiStore.set(focusStackState.atom, [
    {
      focusId: ID,
      componentInstance: {
        componentType: FocusComponentType.OPENED_FIELD_INPUT,
        componentInstanceId: ID,
      },
      globalHotkeysConfig: DEFAULT_GLOBAL_HOTKEYS_CONFIG,
    },
  ]);
  render(<Field />, { wrapper: Around });
});

it('saves with Enter from where somebody writes', async () => {
  await press('textbox', 'Name', '{Enter}');
  expect(onEnter).toHaveBeenCalledWith('Fjell');
});

it('leaves Enter to a button beside it', async () => {
  await press('button', 'Copy', '{Enter}');
  expect(onCopy).toHaveBeenCalledTimes(1);
  expect(onEnter).not.toHaveBeenCalled();
});

it.each([
  ['button', 'Country'],
  ['link', 'Website'],
])('does not save with Enter on a %s', async (role, name) => {
  await press(role, name, '{Enter}');
  expect(onEnter).not.toHaveBeenCalled();
});

it('closes with Escape wherever somebody stands in it', async () => {
  await press('button', 'Copy', '{Escape}');
  expect(onEscape).toHaveBeenCalledWith('Fjell');
});

it.each(['popstate', 'pagehide'])(
  'is left as by a click beside it on %s, which takes the page away',
  (event) => {
    act(() => void window.dispatchEvent(new Event(event)));
    expect(onClickOutside).toHaveBeenCalledWith(expect.anything(), 'Fjell');
  },
);

it('is left as soon as the mouse is down on a link or another box beside it, which take the page or the keyboard away then', () => {
  render(
    <>
      <a href="#people">People</a>
      <input aria-label="Search" />
      <button>Create</button>
    </>,
  );
  fireEvent.mouseDown(screen.getByRole('link', { name: 'Website' }));
  fireEvent.mouseDown(screen.getByRole('button', { name: 'Create' }));
  expect(onClickOutside).not.toHaveBeenCalled();
  fireEvent.mouseDown(screen.getByRole('link', { name: 'People' }));
  fireEvent.mouseDown(screen.getByRole('textbox', { name: 'Search' }));
  expect(onClickOutside).toHaveBeenCalledTimes(2);
});
