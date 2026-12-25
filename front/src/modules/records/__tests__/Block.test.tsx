import { render, renderHook, screen } from '@testing-library/react';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Block, useIsShown } from '@/records/page/Block';

const Broken = () => {
  throw new Error('no such chart');
};

jest.mock('~/areas/all', () => ({
  areas: [
    {
      blocks: { broken: () => <Broken />, notes: () => null, mail: () => null },
    },
  ],
}));

const heard = jest.fn();
jest.mock('@/error-handler/utils/handleAppError', () => ({
  handleAppError: (one: unknown) => heard(one),
}));

it('leaves the rest of the page alone when one block cannot be shown', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const deal = kind('deal', [field('place')]);
  const { World } = around([deal]);
  const block = (id: string, more: object) => (
    <Block
      block={{ id, type: 'field', title: id, ...more }}
      kind={deal}
      row={{ id: 'd1', place: 'Umeå' }}
      isAlone={false}
    />
  );
  render(
    <World>
      {block('chart', { type: 'broken' })}
      {block('where', { field: 'place' })}
    </World>,
  );

  expect(screen.getByText('Det här kan inte visas')).toBeVisible();
  // After a release its part of the program may be gone, and then the page is loaded anew.
  expect(heard).toHaveBeenCalledWith({
    error: expect.objectContaining({ message: 'no such chart' }),
  });
  expect(screen.getByText('Umeå')).toBeVisible();
});

it('leaves out the notes and the mail for whoever may not see them, and does not say that there are none', () => {
  const company = kind('company', [field('name')]);
  const shown = (kinds: string[]) => {
    const { World } = around([company, ...kinds.map((name) => kind(name, []))]);
    const { current: isShown } = renderHook(() => useIsShown(company), {
      wrapper: World,
    }).result;

    return ['notes', 'mail'].filter((type) => isShown({ id: type, type }));
  };

  expect(shown(['note'])).toEqual(['notes', 'mail']);
  expect(shown(['message'])).toEqual(['mail']);
  expect(shown(['task'])).toEqual([]);
});

it('has a table of linked records as wide as its columns, whatever stands in them, with an icon before each name', async () => {
  const person = kind('person', [
    field('name'),
    field('title'),
    field('company', { type: 'link', links: 'company' }),
  ]);
  const company = kind('company', [
    field('name'),
    field('people', { type: 'links', links: 'person', reads: ['person.company'] }),
  ]);
  const rows = [{ id: 'p1', name: 'Sven', title: 'Head of boats' }];
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    hear: (answer: unknown) => void,
  ) => {
    void ask().then(hear);
    return () => {};
  }) as unknown as typeof scope.watch);
  jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { rows, rests: [] } } as never);
  const { World } = around([company, person]);
  render(
    <World>
      <Block
        block={{
          id: 'people',
          type: 'field',
          field: 'people',
          title: 'People',
          looks: 'table',
          columns: [{ field: 'title', width: 180 }],
        }}
        kind={company}
        row={{ id: 'c1', name: 'Nordkraft', people: { count: 1 } }}
        isAlone={false}
      />
    </World>,
  );
  expect(await screen.findByText('Head of boats')).toBeVisible();
  expect(screen.getByRole('table')).toHaveStyle({ width: '400px' });
  for (const head of screen.getAllByRole('columnheader'))
    expect(head.querySelector('svg')).not.toBeNull();
});
