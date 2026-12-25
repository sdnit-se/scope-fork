import { useHotkeysOnFocusedElementCallback } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElementCallback';
import { isKeyboardEventComposing } from '@/ui/utilities/hotkey/utils/isKeyboardEventComposing';
import { useHotkeys } from 'react-hotkeys-hook';
import { Key } from 'ts-key-enum';
import {
  type HotkeyCallback,
  type Keys,
  type Options,
} from 'react-hotkeys-hook/dist/types';
import { isDefined } from 'twenty-shared/utils';

type UseHotkeysOptionsWithoutBuggyOptions = Omit<Options, 'enabled'>;

export const useHotkeysOnFocusedElement = ({
  keys,
  callback,
  focusId,
  dependencies,
  options,
}: {
  keys: Keys;
  callback: HotkeyCallback;
  focusId: string;
  dependencies?: unknown[];
  options?: UseHotkeysOptionsWithoutBuggyOptions;
}) => {
  const callScopedHotkeyCallback =
    useHotkeysOnFocusedElementCallback(dependencies);

  const enableOnContentEditable = isDefined(options?.enableOnContentEditable)
    ? options.enableOnContentEditable
    : true;

  const enableOnFormTags = isDefined(options?.enableOnFormTags)
    ? options.enableOnFormTags
    : true;

  const preventDefault = isDefined(options?.preventDefault)
    ? options.preventDefault === true
    : true;

  const ignoreModifiers = isDefined(options?.ignoreModifiers)
    ? options.ignoreModifiers === true
    : false;

  return useHotkeys(
    keys,
    (keyboardEvent, hotkeysEvent) => {
      if (
        isKeyboardEventComposing(keyboardEvent) ||
        (hotkeysEvent.keys?.includes('enter') &&
          keyboardEvent.key !== Key.Enter)
      ) {
        return;
      }

      callScopedHotkeyCallback({
        keyboardEvent,
        hotkeysEvent,
        callback,
        focusId,
        preventDefault,
      });
    },
    {
      enableOnContentEditable,
      enableOnFormTags,
      ignoreModifiers,
      ignoreEventWhen: options?.ignoreEventWhen,
    },
    dependencies,
  );
};
