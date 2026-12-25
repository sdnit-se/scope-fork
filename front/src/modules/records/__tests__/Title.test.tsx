import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { around, field, kind } from '@/records/__tests__/cell';
import { Title } from '@/records/page/Title';
import { see } from '@/records/seen';
import { type Row } from '@/records/values';

const task = kind('task', [field('name')]);

/** The title of a record on its page, and the names that were saved. */
const show = (row: Row, { store, World } = around([task])) => {
  const saved: unknown[] = [];
  jest.spyOn(scope, 'call').mockImplementation((async (steps: {
    with: { changes: { set: unknown }[] };
  }[]) => {
    saved.push(steps[0].with.changes[0].set);

    return { answers: [{}], changes: [], later: [] };
  }) as unknown as typeof scope.call);
  see(store, 'task', [row]);
  const { unmount } = render(
    <Title
      kind={task}
      row={row}
      size="sm"
      place={RecordTitleCellContainerType.ShowPage}
    />,
    { wrapper: World },
  );

  return { saved, unmount };
};

afterEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
});

it('keeps the first name that somebody types when they press Escape', async () => {
  const { saved } = show({ id: 'a' });
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getByRole('textbox'), 'Ring Kim{Escape}');
  await waitFor(() => expect(saved).toEqual([{ name: 'Ring Kim' }]));
});

it('leaves a name as it was when somebody presses Escape', async () => {
  const { saved } = show({ id: 'b', name: 'Ring Kim' });
  await userEvent.click(screen.getByText('Ring Kim'));
  await userEvent.type(screen.getByRole('textbox'), ' i morgon{Escape}');
  expect(screen.getByText('Ring Kim')).toBeVisible();
  expect(saved).toEqual([]);
});

it('is open with what was typed when the page was closed before that was saved', async () => {
  const world = around([task]);
  const { unmount } = show({ id: 'c' }, world);
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getByRole('textbox'), 'Ring Kim');
  unmount();
  const { saved } = show({ id: 'c' }, world);
  expect(await screen.findByRole('textbox')).toHaveValue('Ring Kim');
  await userEvent.type(screen.getByRole('textbox'), ' snart{Enter}');
  await waitFor(() => expect(saved.at(-1)).toEqual({ name: 'Ring Kim snart' }));
});

it('has whoever names a new note write on in its text after Enter', async () => {
  const { saved } = show({ id: 'd' });
  const text = document.createElement('div');
  text.innerHTML = '<div contenteditable="true" tabindex="0"></div>';
  text.dataset.textOf = 'd';
  document.body.append(text);
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getByRole('textbox'), 'Ring Kim{Enter}');
  expect(text.firstElementChild).toHaveFocus();
  await waitFor(() => expect(saved).toEqual([{ name: 'Ring Kim' }]));
  text.remove();
});
