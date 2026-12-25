import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { Refused, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import NewDeal from '~/areas/customers/NewDeal';

jest.mock('~/hooks/useNavigateApp', () => ({
  useNavigateApp: () => jest.fn(),
}));

type Deal = { id: string; name: string; amount: { amount: number } | null };

/** The deals that the server has. */
let deals: Deal[] = [];
/** Whether its answers come here. */
let answers = true;
/** Asks again what is open, as when the line is there again. */
let ask: (() => void)[] = [];

beforeEach(() => {
  deals = [];
  answers = true;
  ask = [];
  sessionStorage.clear();
  const lost = () =>
    new Refused({ code: 'busy', sentence: 'Scope cannot be reached.' });
  jest.spyOn(scope, 'act').mockImplementation((async (
    _: string,
    { kind, where }: { kind: string; where: { is: string } },
  ) => {
    if (!answers) throw lost();
    const rows =
      kind === 'person'
        ? [{ id: where.is, name: 'Kim Lund', company: null }]
        : deals.filter(({ id }) => id === where.is);

    return { answer: { rows, rests: [] } };
  }) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((
    question: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    const again = () => void question().then(show, () => undefined);
    ask.push(again);
    again();

    return () => {
      ask = ask.filter((one) => one !== again);
    };
  }) as never);
  jest.spyOn(scope, 'make').mockImplementation((async (
    _: string,
    { name, amount }: Deal,
    id: string,
  ) => {
    const was = deals.find((one) => one.id === id);
    if (was && was.name !== name)
      throw new Refused({ code: 'taken', sentence: 'There is one already.' });
    if (!was) deals.push({ id, name, amount });
    if (!answers) throw lost();

    return { answer: {} };
  }) as never);
  jest.spyOn(scope, 'set').mockImplementation((async (
    _: string,
    id: string,
    set: Partial<Deal>,
  ) => {
    deals = deals.map((one) => (one.id === id ? { ...one, ...set } : one));

    return { answer: {} };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const open = () => {
  const { World } = around([
    kind('person', [field('name'), field('company')]),
    kind('deal', [field('name'), field('amount', { type: 'money' })]),
  ]);

  return render(
    <Routes>
      <Route path="*" element={<NewDeal />} />
    </Routes>,
    { wrapper: World },
  );
};
const write = async (name: string, amount: string) => {
  for (const [label, text] of [
    [/^Namn/, name],
    [/^Belopp/, amount],
  ] as const) {
    const box = await screen.findByLabelText(label);
    await userEvent.clear(box);
    await userEvent.type(box, text);
  }
};
const save = () =>
  userEvent.click(screen.getByRole('button', { name: 'Spara affären' }));
const names = () => deals.map(({ name }) => name).sort();

it('makes the next deal beside one that was saved without an answer, and says that it was', async () => {
  const first = open();
  await write('Motor till båten', '150000');
  answers = false;
  await save();
  await screen.findByText('Scope cannot be reached.');
  first.unmount();

  answers = true;
  open();
  expect(
    await screen.findByText(/^Motor till båten är redan sparad/),
  ).toBeVisible();
  expect(screen.getByLabelText(/^Namn/)).toHaveValue('');
  await write('Service varje vår', '20000');
  await save();
  await waitFor(() => expect(names()).toHaveLength(2));
  expect(names()).toEqual(['Motor till båten', 'Service varje vår']);
});

it('keeps what was written since in a panel that stays open, for another deal', async () => {
  open();
  await write('Motor till båten', '150000');
  answers = false;
  await save();
  await screen.findByText('Scope cannot be reached.');
  await write('Service varje vår', '20000');

  answers = true;
  ask.forEach((again) => again());
  expect(
    await screen.findByText(/^Motor till båten är redan sparad/),
  ).toBeVisible();
  expect(screen.queryByText('Scope cannot be reached.')).toBeNull();
  expect(screen.getByLabelText(/^Namn/)).toHaveValue('Service varje vår');
  await save();
  await waitFor(() => expect(names()).toHaveLength(2));
});

it('saves one deal when the first try never came there', async () => {
  const first = open();
  await write('Motor till båten', '150000');
  jest
    .mocked(scope.make)
    .mockRejectedValueOnce(
      new Refused({ code: 'busy', sentence: 'Scope cannot be reached.' }),
    );
  await save();
  await screen.findByText('Scope cannot be reached.');
  first.unmount();

  open();
  expect(await screen.findByLabelText(/^Namn/)).toHaveValue('Motor till båten');
  await save();
  await waitFor(() => expect(names()).toEqual(['Motor till båten']));
  const [[, , tried], [, , again]] = jest.mocked(scope.make).mock.calls;
  expect(again).toBe(tried);
});
