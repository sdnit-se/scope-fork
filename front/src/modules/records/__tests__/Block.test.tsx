import { render, renderHook, screen } from '@testing-library/react';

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
