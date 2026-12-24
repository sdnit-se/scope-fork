import { useGlobalHotkeys } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeys';

const HELD: Record<string, string> = { '⇧': 'shift' };

/** Presses the button in sight with its keys, but never while somebody writes. */
export const CommandMenuItemButtonHotkeyEffect = ({
  keys,
  onPress,
}: {
  keys: string[];
  onPress: () => void;
}) => {
  useGlobalHotkeys({
    keys: [keys.map((key) => HELD[key] ?? key.toLowerCase()).join('+')],
    callback: onPress,
    containsModifier: false,
    dependencies: [onPress],
    options: { enableOnFormTags: false, enableOnContentEditable: false },
  });

  return null;
};
