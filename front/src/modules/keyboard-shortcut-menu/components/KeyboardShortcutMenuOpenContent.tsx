import { useLingui } from '@lingui/react/macro';
import { doNotTranslate } from 'twenty-shared/i18n';

import { useKeyboardShortcutMenu } from '@/keyboard-shortcut-menu/hooks/useKeyboardShortcutMenu';
import { isKeyboardShortcutMenuOpenedState } from '@/keyboard-shortcut-menu/states/isKeyboardShortcutMenuOpenedState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type Button } from '~/areas/area';
import { allButtons } from '~/areas/buttons';
import { word } from '~/areas/word';
import { KeyboardMenuDialog } from './KeyboardShortcutMenuDialog';
import { KeyboardMenuGroup } from './KeyboardShortcutMenuGroup';
import { KeyboardMenuItem } from './KeyboardShortcutMenuItem';

const ofButtons = (buttons: Button[]) =>
  buttons.map(({ name, label, keys = [] }) => (
    <KeyboardMenuItem key={name} label={word(label)} shortcuts={[keys]} />
  ));

/** The keys there are. Those of the buttons are asked of the buttons, so none is promised that does nothing. */
export const KeyboardShortcutMenuOpenContent = () => {
  const { t } = useLingui();
  const { closeKeyboardShortcutMenu } = useKeyboardShortcutMenu();
  const isOpen = useAtomStateValue(isKeyboardShortcutMenuOpenedState);
  const withKeys = isOpen ? allButtons().filter(({ keys }) => keys) : [];

  return (
    <KeyboardMenuDialog open={isOpen} onClose={closeKeyboardShortcutMenu}>
      <KeyboardMenuGroup heading={t`Table`}>
        <KeyboardMenuItem label={t`Move right`} shortcuts={[['→']]} />
        <KeyboardMenuItem label={t`Move left`} shortcuts={[['←']]} />
        <KeyboardMenuItem label={t`Clear selection`} shortcuts={[['esc']]} />
      </KeyboardMenuGroup>
      <KeyboardMenuGroup heading={t`Side Panel`}>
        <KeyboardMenuItem
          label={t`Clear search, go back, or close`}
          shortcuts={[['esc']]}
        />
        <KeyboardMenuItem
          label={t`Go back when search is empty`}
          shortcuts={[['⌫']]}
        />
        <KeyboardMenuItem
          label={t`Move through list items`}
          shortcuts={[['↑'], ['↓']]}
        />
        <KeyboardMenuItem
          label={t`Open selected list item`}
          shortcuts={[['↵']]}
        />
      </KeyboardMenuGroup>
      <KeyboardMenuGroup heading={t`General`}>
        <KeyboardMenuItem
          label={t`Open search`}
          shortcuts={[doNotTranslate(['Mod', 'K']), ['/']]}
        />
        {ofButtons(withKeys.filter(({ keys }) => keys?.length === 1))}
      </KeyboardMenuGroup>
      <KeyboardMenuGroup heading={t`Go to`}>
        {ofButtons(withKeys.filter(({ keys }) => keys?.length === 2))}
      </KeyboardMenuGroup>
    </KeyboardMenuDialog>
  );
};
