import { useHotkeys } from 'react-hotkeys-hook';

import { useGlobalHotkeysCallback } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeysCallback';
import { standsAlone } from '@/ui/utilities/hotkey/utils/standsAlone';

/** Listens for two letters that are pressed one after the other. */
export const useGlobalHotkeysSequence = (
  first: string,
  second: string,
  callback: () => void,
) => {
  const callGlobalHotkeysCallback = useGlobalHotkeysCallback();

  useHotkeys(
    second,
    (keyboardEvent, hotkeysEvent) =>
      callGlobalHotkeysCallback({
        keyboardEvent,
        hotkeysEvent,
        containsModifier: false,
        callback: () => standsAlone([first, second], callback),
        preventDefault: false,
      }),
    { enableOnContentEditable: true, enableOnFormTags: true },
    [first, second, callback],
  );
};
