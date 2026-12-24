import { render, screen } from '@testing-library/react';

import { around, field, kind } from '@/records/__tests__/cell';
import { Block } from '@/records/page/Block';

const Broken = () => {
  throw new Error('no such chart');
};

jest.mock('~/areas/all', () => ({
  areas: [{ blocks: { broken: () => <Broken /> } }],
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
