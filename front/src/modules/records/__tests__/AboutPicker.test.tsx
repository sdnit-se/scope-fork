import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Find, scope } from 'scope';

import { useTakeBack } from '@/lists/useTakeBack';
import { AboutPicker } from '@/records/AboutPicker';
import { around, field, kind } from '@/records/__tests__/cell';

afterEach(() => jest.restoreAllMocks());

it('closes once one has been made of what was typed, so that nobody makes it twice', async () => {
  jest.spyOn(scope, 'act').mockResolvedValue({ answer: { rows: [], rests: [] } } as never);
  jest.spyOn(scope, 'call').mockResolvedValue({ id: '', changes: [], later: [], answers: [{ hits: [] }, { rows: [] }] });
  const changed = jest
    .spyOn(scope, 'change')
    .mockResolvedValue({ id: '', changes: [], later: [], answer: { touched: 2 } });
  const { World } = around([kind('company', [field('name')]), kind('about', [field('target')])]);
  const left = jest.fn();
  render(<AboutPicker item="n1" focusId="it" onLeave={left} />, { wrapper: World });
  await userEvent.type(await screen.findByRole('textbox'), 'Fjordkraft');
  await userEvent.click(await screen.findByText('Lägg till ny'));
  expect(left).toHaveBeenCalledTimes(1);
  expect(changed.mock.calls[0][0]).toMatchObject([
    { kind: 'company', make: true, set: { name: 'Fjordkraft' } },
    { kind: 'about', make: true, set: { item: 'n1' } },
  ]);
});

it('has what somebody links taken back first, and not what they did before it', async () => {
  const asked = jest
    .spyOn(scope, 'act')
    .mockImplementation((async (_: string, { kind: of }: Find) => ({
      answer: { rows: of === 'company' ? [{ id: 'c1', name: 'Fjordbyn' }] : [], rests: [] },
    })) as unknown as typeof scope.act);
  jest.spyOn(scope, 'call').mockResolvedValue({ id: '', changes: [], later: [], answers: [{ rows: [{ id: 'c1', name: 'Fjordbyn' }] }] });
  const changed = jest
    .spyOn(scope, 'change')
    .mockResolvedValue({ id: 'the link', changes: [], later: [], answer: { touched: 1 } });
  const { World } = around([kind('company', [field('name')]), kind('about', [field('target')])]);
  const Beside = () => {
    const takeBack = useTakeBack('note', 'notes');

    return <button onClick={() => void takeBack()}>Take back</button>;
  };
  render(
    <>
      <AboutPicker item="n1" focusId="it" onLeave={() => {}} />
      <Beside />
    </>,
    { wrapper: World },
  );
  await userEvent.click(await screen.findByText('Fjordbyn'));
  await waitFor(() => expect(changed).toHaveBeenCalled());
  await userEvent.click(screen.getByText('Take back'));
  await waitFor(() => expect(asked).toHaveBeenCalledWith('undo', { call: 'the link' }));
});
