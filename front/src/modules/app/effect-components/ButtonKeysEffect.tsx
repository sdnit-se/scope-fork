import { useAtomValue } from 'jotai';

import { usePressed } from '@/command-menu-item/pressed';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { kindsState } from '@/records/kinds';
import { useGlobalHotkeysSequence } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeysSequence';
import { type Button } from '~/areas/area';
import { allButtons } from '~/areas/buttons';

const Keys = ({ name, keys }: { name: string; keys: string[][] }) => {
  const press = usePressed();
  const [first, then] = keys.map((held) => held.join('+').toLowerCase());
  useGlobalHotkeysSequence(first, then, () =>
    press(name, MAIN_CONTEXT_STORE_INSTANCE_ID),
  );

  return null;
};

const isAnywhere = (button: Button): button is Button & { keys: string[][] } =>
  button.place === 'everywhere' && button.keys?.length === 2;

/** Listens on every page for the keys that are pressed one after the other, such as G and then P. */
export const ButtonKeysEffect = () => {
  // There is a button for each kind of record.
  useAtomValue(kindsState);

  return allButtons()
    .filter(isAnywhere)
    .map(({ name, keys }) => <Keys key={name} name={name} keys={keys} />);
};
