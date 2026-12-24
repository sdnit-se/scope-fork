import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { IconSearch } from 'twenty-ui/icon';

import { CommandMenuButton } from '@/command-menu/components/CommandMenuButton';

it.each(['Search', undefined])(
  'tells its keys when somebody tabs to it, with the text %s',
  async (text) => {
    const user = userEvent.setup();
    render(
      <CommandMenuButton
        label="Search records"
        text={text}
        keys={['G', 'P']}
        Icon={IconSearch}
      />,
      { wrapper: MemoryRouter },
    );
    await user.tab();

    expect(
      screen.getByRole('button', { name: 'Search records' }),
    ).toHaveFocus();
    expect(
      await screen.findByRole('tooltip', {}, { timeout: 2000 }),
    ).toHaveTextContent('Search records (G → P)');
  },
);

it('cannot be pressed again while it is at work', async () => {
  const onClick = jest.fn();
  const button = (isAtWork: boolean) => (
    <CommandMenuButton
      label="Export"
      text="Export"
      Icon={IconSearch}
      isAtWork={isAtWork}
      onClick={onClick}
    />
  );
  const { rerender } = render(button(true), { wrapper: MemoryRouter });
  const shown = screen.getByRole('button', { name: 'Export' });
  expect(shown).toHaveTextContent('Preparing…');
  await userEvent.click(shown);
  expect(onClick).not.toHaveBeenCalled();

  rerender(button(false));
  await userEvent.click(screen.getByRole('button', { name: 'Export' }));
  expect(onClick).toHaveBeenCalledTimes(1);
});
