import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Change, scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import { Access } from '~/areas/colleagues/Access';

afterEach(() => jest.restoreAllMocks());

it('goes on showing the one who has just been given a role', async () => {
  const people = ['Anna', 'Nils', 'Per'].map((given) => ({
    id: given.toLowerCase(),
    name: given,
    given,
    email: `${given.toLowerCase()}@example.test`,
    made_at: '2026-12-01T09:00:00Z',
  }));
  const holds = [
    { id: 'h1', member: { id: 'anna' }, role: 'seller' },
    { id: 'h2', member: { id: 'nils' }, role: 'newcomer' },
    { id: 'h3', member: { id: 'per' }, role: 'newcomer' },
  ];
  const roles = [{ name: 'seller', words: 'Seller', all: false, does: [], kinds: [] }];
  jest.spyOn(scope, 'find').mockImplementation((async (kind: string) => ({
    rows: kind === 'member' ? people : [...holds],
    rests: [],
  })) as never);
  jest.spyOn(scope, 'act').mockResolvedValue({ answer: { roles, rests: [] } } as never);
  const again: (() => void)[] = [];
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    const look = () => void ask().then(show);
    again.push(look);
    look();
    return () => {};
  }) as never);
  const given: unknown[] = [];
  jest.spyOn(scope, 'change').mockImplementation((async (changes: Change[]) => {
    for (const { make, id, set } of changes)
      if (make) {
        const { member, role } = set as { member: string; role: string };
        given.push([member, role]);
        holds.push({ id: `${id}`, member: { id: member }, role });
      } else holds.splice(holds.findIndex((one) => one.id === id), 1);
    again.forEach((look) => look());
  }) as never);

  const { World } = around([]);
  render(<Access />, { wrapper: World });
  await userEvent.click(await screen.findByRole('radio', { name: 'Säljare' }));
  await userEvent.click(screen.getByRole('button', { name: /^Ge Nils rollen/ }));
  await waitFor(() => expect(given).toEqual([['nils', 'seller']]));

  await userEvent.click(await screen.findByRole('checkbox'));
  expect(given[1]).toEqual(['nils', 'confidential']);
});
