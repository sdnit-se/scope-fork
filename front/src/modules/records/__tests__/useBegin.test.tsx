import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { mayBegin } from '@/records/kinds';
import { useBegin } from '@/records/useBegin';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';

// A press right after another one is the second of a double click.
let clock = 0;
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue((clock += 1_000));
});

const news = kind('news', [
  field('name', { needed: true }),
  field('day', { type: 'date', needed: true }),
]);

it('offers nothing that has to hold what only Scope writes', () => {
  const mailing = kind('mailing', [
    field('name', { needed: true, sets: false }),
  ]);

  expect([news, mailing, { ...news, may: ['see'] }].map(mayBegin)).toEqual([
    true,
    false,
    false,
  ]);
});

it('asks for what a record cannot be without, and does not make it before', async () => {
  globalThis.fetch = jest.fn(() => new Promise<Response>(() => {}));
  const { store, World } = around([news]);
  const Begin = () => {
    const begin = useBegin();

    return <button onClick={() => void begin('news')}>begin</button>;
  };
  render(<Begin />, { wrapper: World });
  await userEvent.click(screen.getByText('begin'));

  expect(
    store.get(sidePanelNavigationStackState.atom).map(({ page }) => page),
  ).toEqual(['record-creation-form']);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it('leaves the keyboard alone once a record is there whose name was given', async () => {
  jest
    .spyOn(scope, 'call')
    .mockResolvedValue({ answers: [{}], changes: [], later: [] } as never);
  const { World } = around([kind('deal', [field('name')])]);
  const Begin = () => {
    const begin = useBegin();

    return (
      <button onClick={() => void begin('deal', { name: 'Molnflytt' }, true)}>
        begin
      </button>
    );
  };
  render(<Begin />, { wrapper: World });
  await userEvent.click(screen.getByText('begin'));
  const heard = jest.fn();
  document.addEventListener('keydown', heard);
  await waitFor(async () => {
    await userEvent.keyboard('/');
    expect(heard).toHaveBeenCalled();
  });
  document.removeEventListener('keydown', heard);
});
