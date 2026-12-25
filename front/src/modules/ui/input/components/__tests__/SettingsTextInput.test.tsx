import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Around } from '~/testing/Around';

it('saves with Enter what it saves when somebody leaves it, and once', async () => {
  const save = jest.fn();
  render(<SettingsTextInput instanceId="name" onBlur={save} />, {
    wrapper: Around,
  });
  await userEvent.type(screen.getByRole('textbox'), 'Fjell{Enter}');
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('textbox')).not.toHaveFocus();
});
