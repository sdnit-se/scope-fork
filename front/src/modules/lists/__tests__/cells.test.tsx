import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type Field } from 'scope';

import { useCells } from '@/lists/cells';
import { around, field, kind } from '@/records/__tests__/cell';
import { Contacts } from '@/records/Contacts';

const opened = jest.fn();
const wrote = jest.fn();

jest.mock('@/records/useOpen', () => ({ useOpen: () => opened }));
jest.mock('~/areas/mail/useWriteTo', () => ({ useWriteTo: () => wrote }));

const show = (one: Field, value: unknown, more = {}) => {
  const deal = kind('deal', [field('name'), one]);
  const { World } = around([deal, kind('company', [field('name')])]);
  const Cell = () => {
    const { draw, ...ears } = useCells();
    return (
      <div data-testid="cell" {...ears}>
        {draw(deal, one, { id: 'd', name: 'Mast', [one.name]: value, ...more })}
      </div>
    );
  };
  render(<Cell />, { wrapper: World });
  return screen.getByTestId('cell').textContent?.replace(/[\s  ]+/g, ' ');
};
const choices = [{ is: 'won', words: 'Vunnen', color: 'green' }, { is: 'lost', words: 'Förlorad' }];
const link = (id: string, name: string) => ({ id, name });

beforeEach(() => jest.clearAllMocks());

it.each([
  ['its name', field('name'), 'Mast', /Mast$/],
  ['a text of several lines', field('x'), 'Åsa\nÖst', 'Åsa Öst'],
  ['what is long in one line and without its marks', field('x', { type: 'prose' }), '\n**First**\n- `Second`', 'First Second'],
  ['an amount', field('x', { type: 'money', shown: { as: 'full' } }), { amount: 150000, currency: 'SEK' }, 'SEK 150,000'],
  ['a share', field('x', { type: 'number', shown: { as: 'percent', decimals: 1 } }), 0.125, '12.5%'],
  ['a day', field('x', { type: 'date' }), '2026-12-24', '2026 dec. 24'],
  ['a choice', field('x', { type: 'choice', choices }), 'won', 'Vunnen'],
  ['choices in their order', field('x', { type: 'choices', choices }), ['lost', 'won'], 'VunnenFörlorad'],
  ['words of one’s own', field('x', { type: 'choices' }), ['1021', '1044'], '10211044'],
  ['a name on the web with its own letters', field('x', { type: 'web' }), 'räksmörgås.example', 'räksmörgås.example'],
  ['some of many links', field('x', { type: 'links', links: 'company' }), { count: 12, first: [link('a', 'Ark'), link('b', 'Bark')] }, /Ark.*Bark\+10$/],
  ['nothing of what is empty', field('x'), null, ''],
])('draws %s', (_, one, value, expected) => {
  const text = show(one, value);
  if (expected instanceof RegExp) expect(text).toMatch(expected);
  else expect(text).toBe(expected);
});

it('says through what a record came when nobody made it', () => {
  expect(show(field('made_by', { type: 'link', links: 'member', common: true }), null, { made_via: 'import' })).toBe('Importen');
});

it('opens a name with a press, and leaves a new tab to the browser', () => {
  show(field('x', { type: 'link', links: 'company' }), link('c', 'Nordkraft'));
  const name = screen.getByRole('link');
  expect(name).toHaveAttribute('href', '/object/company/c');
  fireEvent.mouseDown(name, { ctrlKey: true });
  fireEvent.click(name, { ctrlKey: true, detail: 1 });
  expect(opened).not.toHaveBeenCalled();
  fireEvent.mouseDown(name);
  expect(fireEvent.click(name, { detail: 1 })).toBe(false);
  expect(opened.mock.calls).toEqual([['company', 'c']]);
});

it('opens a name once from the keyboard', () => {
  show(field('x', { type: 'link', links: 'company' }), link('c', 'Nordkraft'));
  fireEvent.click(screen.getByRole('link'), { detail: 0 });
  expect(opened).toHaveBeenCalledTimes(1);
});

it('leaves a colleague to the cell, since they have no page', () => {
  show(field('x', { type: 'link', links: 'member' }), link('m', 'Sven'));
  expect(screen.queryByRole('link')).toBeNull();
});

it('writes to an address from here, and leaves a number to the phone', () => {
  show(field('x', { type: 'email', shown: { more: 'more' } }), 'a@x.example', { more: ['b@x.example'] });
  expect(screen.getByText('b@x.example').closest('a')).toHaveAttribute('href', 'mailto:b@x.example');
  expect(fireEvent.click(screen.getByText('b@x.example'), { detail: 1 })).toBe(false);
  expect(wrote.mock.calls).toEqual([['b@x.example']]);
  cleanup();
  show(field('x', { type: 'phone' }), '+46701234567');
  expect(fireEvent.click(screen.getByRole('link'), { detail: 1 })).toBe(true);
  expect(wrote).toHaveBeenCalledTimes(1);
});

it('writes to an address on a page too', () => {
  const { World } = around([]);
  render(<Contacts way="mail" all={['a@x.example']} />, { wrapper: World });
  expect(fireEvent.click(screen.getByText('a@x.example'))).toBe(false);
  expect(wrote.mock.calls).toEqual([['a@x.example']]);
});
