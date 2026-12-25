import { act, fireEvent, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';

import { useGlobalHotkeysSequence } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeysSequence';

const listen = () => {
  const go = jest.fn();
  renderHook(() => useGlobalHotkeysSequence('g', 'c', go), {
    wrapper: ({ children }) => (
      <Provider store={createStore()}>{children}</Provider>
    ),
  });
  return go;
};
const type = (text: string, pace = 100) => {
  for (const key of text) {
    fireEvent.keyDown(document.body, { key, code: `Key${key.toUpperCase()}` });
    fireEvent.keyUp(document.body, { key, code: `Key${key.toUpperCase()}` });
    act(() => void jest.advanceTimersByTime(pace));
  }
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.advanceTimersByTime(60_000);
});
afterEach(() => jest.useRealTimers());

it('hears two letters that are pressed one after the other', () => {
  const go = listen();
  type('gc');
  act(() => void jest.advanceTimersByTime(1_000));
  expect(go).toHaveBeenCalledTimes(1);
});

it.each(['gick', 'gcm', 'mgc', 'g', 'c'])(
  'leaves somebody who writes %s with nowhere to write where they are',
  (text) => {
    const go = listen();
    type(text);
    act(() => void jest.advanceTimersByTime(1_000));
    expect(go).not.toHaveBeenCalled();
  },
);

it('forgets a letter that was pressed long ago', () => {
  const go = listen();
  type('g', 5_000);
  type('c', 5_000);
  expect(go).not.toHaveBeenCalled();
});
