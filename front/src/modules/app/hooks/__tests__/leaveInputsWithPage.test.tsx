import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { field, open } from '@/records/__tests__/cell';
import { leaveInputsWithPage } from '@/app/hooks/useCreateWorkspaceAppRouter';
import { useLeaveInput } from '@/ui/input/hooks/useLeaveInput';

type Router = Parameters<typeof leaveInputsWithPage>[0];

const saved = jest.fn();

const Field = () => {
  const [text, setText] = useState('');
  useLeaveInput(() => saved(text));

  return <input value={text} onChange={({ target }) => setText(target.value)} />;
};

const at = (address: string) => {
  const { pathname, search, hash } = new URL(address, 'https://scope.test');

  return { location: { pathname, search, hash } } as Router['state'];
};

/** A router on a page, and what it does when somebody goes to another. `back` tells whether the page stays. */
const on = (address: string) => {
  let goes: (state: Router['state']) => void = () => {};
  let stays: Parameters<Router['getBlocker']>[1] = () => false;
  leaveInputsWithPage({
    state: at(address),
    getBlocker: (_, blocks) => {
      stays = blocks;

      return { state: 'unblocked', proceed: undefined, reset: undefined, location: undefined };
    },
    subscribe: (heard) => {
      goes = (state) => heard(state, {} as never);

      return () => {};
    },
  });

  return {
    goes: (to: string) => goes(at(to)),
    back: (to: string) => {
      const doesStay = stays({
        historyAction: 'POP' as never,
        currentLocation: at(address).location,
        nextLocation: at(to).location,
      });
      if (!doesStay) goes(at(to));

      return doesStay;
    },
  };
};

it('saves what is typed when another page takes the place of its own, and not when a tab or a filter does', async () => {
  const { goes } = on('/object/person/p1');
  render(<Field />);
  await userEvent.type(screen.getByRole('textbox'), 'Driftchef');
  goes('/object/person/p1?view=v1#files');
  expect(saved).not.toHaveBeenCalled();

  goes('/objects/companies');
  goes('/objects/companies?panel=%2Fobject%2Fcompany%2Fc1%23notes');
  goes('/objects/companies?panel=%2Fobject%2Fcompany%2Fc1%23files');
  expect(saved.mock.calls).toEqual([['Driftchef'], ['Driftchef']]);
});

it('leaves the form alone that has taken the place of a record beside the page', async () => {
  saved.mockClear();
  const { goes } = on('/objects/people?panel=%2Fobject%2Fperson%2Fp1');
  render(<Field />);
  await userEvent.type(screen.getByRole('textbox'), 'N');
  goes('/objects/people');
  expect(screen.getByRole('textbox')).toHaveFocus();
  expect(saved).not.toHaveBeenCalled();
  goes('/objects/companies');
  expect(saved).toHaveBeenCalledTimes(1);
});

it('saves what a plain box saves when it is left', async () => {
  const left = jest.fn();
  render(<input type="date" onBlur={left} />);
  await userEvent.click(document.querySelector('input')!);
  window.dispatchEvent(new Event('pagehide'));
  expect(left).toHaveBeenCalledTimes(1);
});

it('stays at the first Back with something that cannot be read, says so, and goes at the next', async () => {
  const { back } = on('/object/deal/1');
  const { box, left } = open(field('hours', { type: 'number' }));
  await userEvent.type(box(), 'fifty');

  expect(await act(async () => back('/objects/deals'))).toBe(true);
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(box()).toHaveFocus();
  expect(left).toEqual([]);

  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + 5_000);
  expect(await act(async () => back('/objects/deals'))).toBe(false);
  expect(left).toEqual([{ by: 'escape' }]);
  jest.restoreAllMocks();
});

it('saves what can be read once at Back', async () => {
  const { back } = on('/object/deal/1');
  const { box, left } = open(field('hours', { type: 'number' }));
  await userEvent.type(box(), '50');
  expect(await act(async () => back('/objects/deals'))).toBe(false);
  expect(left).toEqual([{ by: 'outside', saved: { hours: 50 } }]);
});
