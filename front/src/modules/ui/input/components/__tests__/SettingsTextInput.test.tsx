import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Around } from '~/testing/Around';
import '@/ui/input/hooks/useLeaveInput';

it('saves with Enter what it saves when somebody leaves it, and once', async () => {
  const save = jest.fn();
  render(<SettingsTextInput instanceId="name" onBlur={save} />, {
    wrapper: Around,
  });
  await userEvent.type(screen.getByRole('textbox'), 'Fjell{Enter}');
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('textbox')).not.toHaveFocus();
});

it('puts back with Escape what stood there, and saves nothing', async () => {
  const save = jest.fn();
  const Box = () => {
    const [typed, type] = useState('Fjell');

    return (
      <SettingsTextInput
        instanceId="name"
        value={typed}
        onChange={type}
        onBlur={() => save(typed)}
      />
    );
  };
  render(<Box />, { wrapper: Around });
  const box = screen.getByRole('textbox');
  await userEvent.type(box, ' AB{Escape}');
  expect(box).toHaveValue('Fjell');
  expect(box).not.toHaveFocus();
  expect(save).not.toHaveBeenCalled();

  // It is only let be that once.
  await userEvent.type(box, ' HB');
  await userEvent.tab();
  expect(save.mock.calls).toEqual([['Fjell HB']]);
});

it('saves what is typed also when the page goes away', async () => {
  const save = jest.fn();
  render(<SettingsTextInput instanceId="name" onBlur={save} />, {
    wrapper: Around,
  });
  await userEvent.type(screen.getByRole('textbox'), 'Fjell');
  act(() => void window.dispatchEvent(new Event('pagehide')));
  expect(save).toHaveBeenCalledTimes(1);
});
