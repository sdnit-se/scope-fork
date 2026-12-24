import { fireEvent, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';

import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';

const focusId = 'editor';
const listen = (keys: string) => {
  const store = createStore();
  store.set(focusStackState.atom, [
    {
      focusId,
      componentInstance: {
        componentType: FocusComponentType.TEXT_INPUT,
        componentInstanceId: focusId,
      },
      globalHotkeysConfig: {
        enableGlobalHotkeysWithModifiers: false,
        enableGlobalHotkeysConflictingWithKeyboard: false,
      },
    },
  ]);
  const callback = jest.fn();
  renderHook(() => useHotkeysOnFocusedElement({ keys, callback, focusId }), {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  });
  return callback;
};

it.each(['Shift', 'Alt', 'Control', 'Meta'])(
  'pressing %s while Enter is held does not submit the newly opened input',
  (key) => {
    const enter = { key: 'Enter', code: 'Enter' };
    fireEvent.keyDown(document, enter);
    const submit = listen('enter');
    const modifier = {
      key,
      code: key + 'Left',
      [key === 'Control' ? 'ctrlKey' : key.toLowerCase() + 'Key']: true,
    };
    fireEvent.keyDown(document, modifier);
    fireEvent.keyUp(document, modifier);
    fireEvent.keyUp(document, enter);
    expect(submit).not.toHaveBeenCalled();
    fireEvent.keyDown(document, enter);
    fireEvent.keyUp(document, enter);
    expect(submit).toHaveBeenCalledTimes(1);
  },
);

it('keeps an explicit modifier binding', () => {
  const callback = listen('shift');
  fireEvent.keyDown(document, {
    key: 'Shift',
    code: 'ShiftLeft',
    shiftKey: true,
  });
  fireEvent.keyUp(document, { key: 'Shift', code: 'ShiftLeft' });
  expect(callback).toHaveBeenCalledTimes(1);
});
