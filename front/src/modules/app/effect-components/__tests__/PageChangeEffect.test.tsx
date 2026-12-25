import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type NavigateFunction, useNavigate } from 'react-router-dom';

import { PageChangeEffect } from '@/app/effect-components/PageChangeEffect';
import { fill } from '@/start/start';
import { useGlobalHotkeys } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeys';
import { resetJotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

const pressed = jest.fn();
let go: NavigateFunction;

const Page = () => {
  go = useNavigate();
  useGlobalHotkeys({
    keys: ['/'],
    callback: () => pressed(),
    containsModifier: false,
    dependencies: [],
  });

  return <PageChangeEffect />;
};

it.each(['/inbox', '/mailbox', '/forms', '/shebang/news', '/objects/people'])(
  'hears the keys that work everywhere on %s, also after the settings, where they rest',
  async (address) => {
    pressed.mockClear();
    resetJotaiStore();
    await fill(KNOWN);
    render(
      <Around address="/settings/profile">
        <Page />
      </Around>,
    );
    await userEvent.keyboard('/');
    expect(pressed).not.toHaveBeenCalled();

    await act(async () => go(address));
    await userEvent.keyboard('/');
    expect(pressed).toHaveBeenCalledTimes(1);
  },
);
