import { useGlobalHotkeys } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeys';
import { standsAlone } from '@/ui/utilities/hotkey/utils/standsAlone';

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
    callback: () => standsAlone([(keys.at(-1) ?? '').toLowerCase()], onPress),
    containsModifier: false,
    dependencies: [onPress],
  });

  return null;
};
