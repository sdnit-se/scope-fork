import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { SomethingWrong } from '~/areas/production/wrong';
import { Around } from '~/testing/Around';

const answer = (status: number, body: unknown) => ({
  ok: status === 200,
  status,
  json: async () => body,
});

it('says in one press where it is wrong and which calls came to nothing, and nothing of what somebody looks for', async () => {
  const [act, answers] = [jest.spyOn(scope, 'act'), jest.fn()];
  global.fetch = answers;
  answers.mockResolvedValue(
    answer(400, { code: 'broken', sentence: 'This went wrong here.' }),
  );
  await expect(scope.act('kinds', {})).rejects.toThrow('This went wrong here.');

  window.history.pushState({}, '', '/objects/companies?words=Eva');
  answers.mockResolvedValueOnce(answer(200, { revision: '4bf1' }));
  act.mockResolvedValueOnce({ answer: {} } as never);
  render(<SomethingWrong />, { wrapper: Around });
  await userEvent.click(screen.getByText('Something is wrong'));

  expect(await screen.findByText(/^Thank you\./)).toBeInTheDocument();
  expect(act).toHaveBeenLastCalledWith('wrong.tell', {
    page: '/objects/companies',
    version: expect.stringMatching(/^4bf1/),
    browser: expect.any(String),
    lost: [
      {
        at: expect.any(String),
        call: expect.any(String),
        does: 'kinds',
        code: 'broken',
      },
    ],
  });
});
