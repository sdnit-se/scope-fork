import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { leaveInputsWithPage } from '@/app/hooks/useCreateWorkspaceAppRouter';
import { useLeaveInput } from '@/ui/input/hooks/useLeaveInput';

type Router = Parameters<typeof leaveInputsWithPage>[0];

const saved = jest.fn();

const Field = () => {
  const [text, setText] = useState('');
  useLeaveInput(() => saved(text));

  return <input value={text} onChange={({ target }) => setText(target.value)} />;
};

it('saves what is typed when another page takes the place of its own, and not when a tab or a filter does', async () => {
  const at = (address: string) => {
    const { pathname, search, hash } = new URL(address, 'https://scope.test');

    return { location: { pathname, search, hash } } as Router['state'];
  };
  let goes: (state: Router['state']) => void = () => {};
  leaveInputsWithPage({
    state: at('/object/person/p1'),
    subscribe: (heard) => {
      goes = (state) => heard(state, {} as never);

      return () => {};
    },
  });
  render(<Field />);
  await userEvent.type(screen.getByRole('textbox'), 'Driftchef');
  goes(at('/object/person/p1?view=v1#files'));
  expect(saved).not.toHaveBeenCalled();

  goes(at('/objects/companies'));
  goes(at('/objects/companies?panel=%2Fobject%2Fcompany%2Fc1%23notes'));
  goes(at('/objects/companies?panel=%2Fobject%2Fcompany%2Fc1%23files'));
  expect(saved.mock.calls).toEqual([['Driftchef'], ['Driftchef']]);
});

it('saves what a plain box saves when it is left', async () => {
  const left = jest.fn();
  render(<input type="date" onBlur={left} />);
  await userEvent.click(document.querySelector('input')!);
  window.dispatchEvent(new Event('pagehide'));
  expect(left).toHaveBeenCalledTimes(1);
});
