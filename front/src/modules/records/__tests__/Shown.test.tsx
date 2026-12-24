import { render, screen } from '@testing-library/react';
import { type Field } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Shown } from '@/records/Shown';

const show = (one: Field, row: Record<string, unknown>) => {
  const { World } = around([
    kind('deal', [one]),
    kind('company', [field('name')]),
  ]);

  return render(
    <World>
      <div data-testid="cell">
        <Shown field={one} row={{ id: '1', ...row }} />
      </div>
    </World>,
  );
};
const text = () =>
  screen.getByTestId('cell').textContent?.replace(/[\s  ]+/g, ' ');

it.each([
  ['a text', field('x'), 'Åsa', 'Åsa'],
  [
    'long text',
    field('x', { type: 'prose' }),
    '\n**First**\n- `Second`',
    'First Second',
  ],
  ['a number', field('x', { type: 'number' }), 1200, '1,200'],
  [
    'a share',
    field('x', { type: 'number', shown: { as: 'percent', decimals: 1 } }),
    0.125,
    '12.5%',
  ],
  [
    'an amount',
    field('x', { type: 'money', shown: { as: 'full' } }),
    { amount: 150000, currency: 'SEK' },
    'SEK 150,000',
  ],
  ['a date', field('x', { type: 'date' }), '2026-12-24', '2026 dec. 24'],
  [
    'a time, where the reader is',
    field('x', { type: 'time' }),
    '2026-12-24T23:30:00+00:00',
    /^2026 dec. 25 00:30/,
  ],
  [
    'a choice in its words',
    field('x', { type: 'choice', choices: [{ is: 'won', words: 'Vunnen' }] }),
    'won',
    'Vunnen',
  ],
  [
    'a link by its name',
    field('x', { type: 'link', links: 'company' }),
    { id: 'c', name: 'Nordkraft' },
    /Nordkraft$/,
  ],
  ['nothing of what is empty', field('x', { type: 'link' }), null, ''],
])('shows %s', (_, one, value, expected) => {
  show(one, { x: value });
  if (expected instanceof RegExp) expect(text()).toMatch(expected);
  else expect(text()).toBe(expected);
});

it('makes a link of each address, number and place on the web', () => {
  const email = field('x', { type: 'email', shown: { more: 'more' } });
  const { unmount } = show(email, { x: 'a@x.example', more: ['b@x.example'] });
  expect(screen.getAllByRole('link').map((one) => one.textContent)).toEqual([
    'a@x.example',
    'b@x.example',
  ]);
  unmount();

  const second = show(field('x', { shown: { as: 'phone' } }), {
    x: '+46701234567',
  });
  expect(screen.getByRole('link')).toHaveTextContent('+46 70 123 45 67');
  expect(screen.getByRole('link')).toHaveAttribute('href', 'tel:+46701234567');
  second.unmount();

  show(field('x', { shown: { as: 'web' } }), { x: 'nordkraft.example' });
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    expect.stringContaining('https://nordkraft.example'),
  );
});

it('tells what every record has as somebody would: so long ago, and by whom or by what', () => {
  const common = (name: string, more: Partial<Field>) =>
    field(name, { common: true, sets: false, ...more });
  const ago = show(common('made_at', { type: 'time' }), {
    made_at: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
  });
  expect(text()).toMatch(/två dagar/);
  ago.unmount();

  const by = common('made_by', { type: 'link', links: 'member' });
  const made = show(by, { made_by: null, made_via: 'import' });
  expect(text()).toBe('Importen');
  made.unmount();

  show(by, { made_by: { id: 'm', name: 'Kim Lund' }, made_via: 'web' });
  expect(text()).toMatch(/Kim Lund$/);
});

it('puts a name together while no server has', () => {
  const name = field('name', {
    shown: { as: 'name' },
    reads: ['given', 'family'],
  });
  show(name, { given: 'Åsa', family: 'Öberg' });
  expect(text()).toMatch(/Åsa Öberg$/);
});
