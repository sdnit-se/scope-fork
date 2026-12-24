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

  expect(screen.getByText('This cannot be shown')).toBeVisible();
  expect(screen.getByText('Umeå')).toBeVisible();
});

it('keeps a field that nobody can write under "More" for as long as nothing stands in it', () => {
  const deal = kind('deal', [
    field('place'),
    field('sent_on', { sets: false }),
    field('invoiced', { sets: false }),
  ]);
  const { World } = around([deal]);
  render(
    <World>
      <Block
        block={{
          id: 'fields',
          type: 'fields',
          groups: [{ title: 'Deal', fields: ['place', 'sent_on', 'invoiced'] }],
        }}
        kind={deal}
        row={{ id: 'd1', invoiced: 'In May' }}
        isAlone={false}
      />
    </World>,
  );

  expect(screen.getAllByText('place')[0]).toBeVisible();
  expect(screen.getByText('In May')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Fler (1)' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});
