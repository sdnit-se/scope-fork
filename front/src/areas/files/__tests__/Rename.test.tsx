import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import { FileRow } from '~/areas/files/FileRow';

it('lets a name be with Escape, and saves one with Enter', async () => {
  const set = jest.spyOn(scope, 'set').mockResolvedValue({} as never);
  const { World } = around([]);
  render(
    <FileRow
      file={{ id: 'f1', name: 'Avtal.pdf', made_at: '2026-12-01T09:00:00Z' } as never}
      canChange
      divider={false}
      onShow={() => {}}
    />,
    { wrapper: World },
  );
  const write = async (text: string) => {
    await userEvent.click(screen.getByRole('button', { name: 'Fler alternativ' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Byt namn' }));
    await userEvent.type(await screen.findByRole('textbox'), text);
  };

  await write(' 2{Escape}');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(set).not.toHaveBeenCalled();

  await write(' 3{Enter}');
  expect(set).toHaveBeenCalledWith('file', 'f1', { name: 'Avtal 3.pdf' }, { name: 'Avtal.pdf' });
});
