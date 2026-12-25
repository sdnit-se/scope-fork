import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { NumberFormat } from '@/localization/constants/NumberFormat';

import { field, kind, open } from '@/records/__tests__/cell';

// It fetches its library when it shows, which nothing here can.
jest.mock(
  '@/ui/input/components/internal/date/components/DatePickerCalendar',
  () => ({ DatePickerCalendar: () => null }),
);

const mockGoTo = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockGoTo,
}));

const name = field('name');
const chance = field('chance', { type: 'number', shown: { as: 'percent' } });
const amount = field('amount', { type: 'money' });
const closes = field('closes', { type: 'date' });
const due = field('due', { type: 'time' });
const email = field('email', { type: 'email', shown: { more: 'more_emails' } });
const phone = field('phone', { shown: { as: 'phone' }, country: 'SE' });
const words = field('skills', { type: 'choices' });
const stage = field('stage', {
  type: 'choice',
  choices: [
    { is: 'won', words: 'Vunnen' },
    { is: 'lost', words: 'Förlorad' },
    { is: 'old', words: 'Gammal', retired: true },
  ],
});

describe('a text', () => {
  it('is saved without the spaces around it, with its letters', async () => {
    const { box, left } = open(name);
    await userEvent.type(box(), ' Åsa Öberg {Enter}');
    expect(left).toEqual([{ by: 'enter', saved: { name: 'Åsa Öberg' } }]);
  });

  it('is left alone until somebody changes it, and can be emptied', async () => {
    const first = open(name, { name: '  Nordkraft ' });
    await first.elsewhere();
    expect(first.left).toEqual([{ by: 'outside' }]);
    first.unmount();

    const { box, left } = open(name, { name: 'Nordkraft' });
    await userEvent.clear(box());
    await userEvent.tab();
    expect(left).toEqual([{ by: 'tab', saved: { name: null } }]);
  });

  it('begins with what was typed on the cell', async () => {
    const { box, left } = open(name, { name: 'Nordkraft' }, { typed: 'F' });
    await userEvent.type(box(), 'jord{Enter}');
    expect(left).toEqual([{ by: 'enter', saved: { name: 'Fjord' } }]);
  });
});

describe('a number', () => {
  it('is typed as a percentage and saved as a share', async () => {
    const { box, left } = open(chance, { chance: 0.07 });
    expect(box()).toHaveValue('7');
    await userEvent.clear(box());
    await userEvent.type(box(), '12,5{Enter}');
    expect(left).toEqual([{ by: 'enter', saved: { chance: 0.125 } }]);
  });

  it('stays in the box and says so when it is none', async () => {
    const { box, left } = open(chance, { chance: 0.5 });
    await userEvent.clear(box());
    await userEvent.type(box(), 'half{Enter}');
    expect(screen.getByRole('alert')).toBeVisible();
    await userEvent.tab();
    expect(left).toEqual([]);
    await userEvent.keyboard('{Escape}');
    expect(left).toEqual([{ by: 'escape' }]);
  });
});

describe('a day', () => {
  beforeAll(() => {
    jest.useFakeTimers({
      doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'],
      now: new Date('2026-12-25T12:00:00Z'),
    });
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  it.each(['{Enter}', '{Tab}', '{Escape}'])(
    'is typed as soon as the box opens, and left with %s',
    async (key) => {
      const { left } = open(closes, { closes: '2026-11-01' });
      await userEvent.keyboard(`15/1${key}`);
      expect(left[0].saved).toEqual({ closes: '2027-01-15' });
    },
  );

  it('begins with what was typed on the cell', async () => {
    const { box, left } = open(closes, {}, { typed: '2' });
    await userEvent.type(box(), '4 dec{Enter}');
    expect(left[0].saved).toEqual({ closes: '2026-12-24' });
  });

  it('is empty in the box while it is, and stays so', async () => {
    const { box, left } = open(closes);
    expect(box()).toHaveValue('');
    await userEvent.keyboard('{Enter}');
    expect(left).toEqual([{ by: 'enter', saved: { closes: null } }]);
  });

  it('stays in the box and says so when it is none', async () => {
    const { left, elsewhere } = open(closes);
    await userEvent.keyboard('31/2');
    await elsewhere();
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('has a time, of which only that may be typed', async () => {
    const { left } = open(due, { due: '2026-12-28T13:37:12Z' });
    await userEvent.keyboard('0830{Enter}');
    expect(left[0].saved).toEqual({ due: '2026-12-28T07:30:00Z' });
  });

  it('keeps its seconds when nobody changes it', async () => {
    const { left } = open(due, { due: '2026-12-28T13:37:12Z' });
    await userEvent.keyboard('{Enter}');
    expect(left[0].saved).toEqual({ due: '2026-12-28T13:37:12Z' });
  });

  it('is not replaced by the time alone while it cannot be read', async () => {
    const { box, left } = open(due, { due: '2026-12-28T13:37:12Z' });
    await userEvent.clear(box());
    await userEvent.type(box(), '26-12-24');
    await userEvent.type(screen.getAllByRole('textbox')[1], '0830{Enter}');
    expect(box()).toHaveValue('26-12-24');
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('is the one that has been, for a note, and the one to come for a deal', async () => {
    const happened = field('happened', { type: 'time' });
    for (const [one, is] of [
      [happened, /^2026-06-30/],
      [closes, /^2027-06-30$/],
    ] as const) {
      const { left, unmount } = open(one);
      await userEvent.keyboard('30/6{Enter}');
      expect(left[0].saved?.[one.name]).toMatch(is);
      unmount();
    }
  });

  it('is not left with a time that is none', async () => {
    const { left } = open(due, { due: '2026-12-28T13:37:12Z' });
    const time = screen.getAllByRole('textbox')[1];
    await userEvent.clear(time);
    await userEvent.type(time, '25:00{Enter}');
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
  });
});

describe('an amount', () => {
  it('is pasted the way a Swede writes it, and is in kronor from the start', async () => {
    const { box, left } = open(amount);
    await userEvent.click(box());
    await userEvent.paste('150 000,50');
    await userEvent.keyboard('{Enter}');
    expect(left).toEqual([
      {
        by: 'enter',
        saved: { amount: { amount: 150000.5, currency: 'SEK' } },
      },
    ]);
  });

  it.each([
    ['125 000,50', 125000.5],
    ['1.250.000', 1250000],
    ['75.50', 75.5],
    ['150000 kr', 150000],
    ['850 tkr', 850000],
    ['1,25 mkr', 1250000],
    ['950 000:-', 950000],
  ])('is read when somebody types %s', async (typed, amountOf) => {
    const { box, left } = open(amount);
    await userEvent.type(box(), `${typed}{Enter}`);
    expect(left[0].saved).toEqual({
      amount: { amount: amountOf, currency: 'SEK' },
    });
  });

  it('stays in the box when it could be two', async () => {
    const { box, left } = open(amount);
    await userEvent.type(box(), '150.000{Enter}');
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(left).toEqual([{ by: 'escape' }]);
  });

  it('is not read in another currency than the box is in', async () => {
    const { box, left } = open(amount);
    await userEvent.type(box(), '850 EUR{Enter}');
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toHaveTextContent(/EUR.*SEK/);
  });

  it('is read once the currency that Scope asks for has been chosen, however long that takes', async () => {
    const { box, left } = open(amount);
    await userEvent.type(box(), '850 EUR{Enter}');
    expect(screen.getByRole('alert')).toBeVisible();
    const later = Date.now() + 5_000;
    jest.spyOn(Date, 'now').mockReturnValue(later);
    await userEvent.click(screen.getByRole('button', { name: /SEK/ }));
    await userEvent.click(await screen.findByText(/\(EUR\)/));
    expect(left).toEqual([]);
    expect(box()).toHaveValue('850 EUR');
    await userEvent.type(box(), '{Enter}');
    expect(left).toEqual([
      { by: 'enter', saved: { amount: { amount: 850, currency: 'EUR' } } },
    ]);
    jest.mocked(Date.now).mockRestore();
  });

  it('holds a press on a link while it cannot be read, also when the list of currencies is open', async () => {
    const { box, left } = open(amount);
    await userEvent.type(box(), '850 EUR');
    await userEvent.click(screen.getByRole('button', { name: /SEK/ }));
    expect(await screen.findByText(/\(EUR\)/)).toBeVisible();
    const link = document.createElement('a');
    link.href = '#elsewhere';
    document.body.append(link);
    // As the list closes only at the click, the menu has led elsewhere by then.
    expect(fireEvent.mouseDown(link)).toBe(false);
    expect(left).toEqual([]);
    expect(screen.getByText(/EUR.*SEK/)).toBeInTheDocument();
    link.remove();
  });

  it('keeps its currency, and is nothing when it is emptied', async () => {
    const euros = { amount: { amount: 1200, currency: 'EUR' } };
    const { box, left, unmount } = open(amount, euros);
    await userEvent.type(box(), '5{Enter}');
    expect(left[0].saved).toEqual({
      amount: { amount: 12005, currency: 'EUR' },
    });
    unmount();

    const emptied = open(amount, euros);
    await userEvent.clear(emptied.box());
    await userEvent.keyboard('{Enter}');
    expect(emptied.left[0].saved).toEqual({ amount: null });
  });
});

describe('the digits of an amount', () => {
  /** As a browser does it. The cursor of user-event stays where it was when the text of a box is changed, and a real one goes to the end. */
  const write = (box: HTMLInputElement, text: string, taken = 0) => {
    const at = box.selectionStart ?? 0;
    box.setRangeText(text, Math.max(0, at - taken), at, 'end');
    fireEvent.input(box);
  };
  const opened = async (is: number) => {
    const { box, left, unmount } = open(
      amount,
      { amount: { amount: is, currency: 'SEK' } },
      { numberFormat: NumberFormat.SPACES_AND_COMMA },
    );
    await waitFor(() => expect(box()).toHaveFocus());

    return { box: box() as HTMLInputElement, left, unmount };
  };

  it.each([
    ['typed', ['1', '2'], 0],
    ['pasted', ['1200'], 0],
    ['taken away', ['', ''], 1],
  ])('stay where they are %s, at any place of it', async (_, texts, taken) => {
    for (const is of [5, 100_000, 62_500.5]) {
      const first = await opened(is);
      const places = first.box.value.length;
      first.unmount();
      for (let at = 0; at <= places; at++) {
        const { box, left, unmount } = await opened(is);
        const was = box.value;
        box.setSelectionRange(at, at);
        for (const text of texts) write(box, text, taken);
        const meant =
          was.slice(0, Math.max(0, at - taken * texts.length)) +
          texts.join('') +
          was.slice(at);
        fireEvent.keyDown(box, { key: 'Enter', code: 'Enter' });
        const number = meant.replace(/\s/g, '').replace(',', '.');
        expect([was, at, left[0]?.saved]).toEqual([
          was,
          at,
          {
            amount:
              number === '' ? null : { amount: Number(number), currency: 'SEK' },
          },
        ]);
        unmount();
      }
    }
  });

  it('are put in threes as they come', async () => {
    const { box } = await opened(5);
    box.setSelectionRange(1, 1);
    for (const digit of '000000') write(box, digit);
    expect(box.value).toBe('5 000 000');
  });
});

describe('a number that stands in the box when it opens', () => {
  const numbers = field('points', { type: 'number' });

  it.each([
    [amount, { amount: 62500, currency: 'SEK' }, { amount: 81000, currency: 'SEK' }],
    [numbers, 62500, 81000],
  ] as const)(
    'is marked, and the next press puts the cursor in it',
    async (one, was, is) => {
      const first = open(one, { [one.name]: was });
      await waitFor(() => expect(first.box()).toHaveFocus());
      await userEvent.keyboard('81 000{Enter}');
      expect(first.left[0].saved).toEqual({ [one.name]: is });
      first.unmount();

      const { box, left } = open(one, { [one.name]: was });
      await userEvent.click(box());
      await userEvent.keyboard('{End}0{Enter}');
      expect(left[0].saved).toEqual({
        [one.name]:
          typeof was === 'number'
            ? 625000
            : { amount: 625000, currency: 'SEK' },
      });
    },
  );

  it('stays marked when the second press of a double one falls on the currency', async () => {
    const { left } = open(amount, { amount: { amount: 62500, currency: 'SEK' } });
    const currency = await screen.findByRole('button', { name: /SEK/ });
    fireEvent.mouseDown(currency, { detail: 2 });
    fireEvent.click(currency, { detail: 2 });
    await userEvent.keyboard('81 000{Enter}');
    expect(left[0].saved).toEqual({
      amount: { amount: 81000, currency: 'SEK' },
    });
  });

  it('leaves what somebody typed to open it, and a text', async () => {
    const typed = open(amount, { amount: { amount: 5, currency: 'SEK' } }, { typed: '8' });
    await waitFor(() => expect(typed.box()).toHaveFocus());
    await userEvent.keyboard('1{Enter}');
    expect(typed.left[0].saved).toEqual({
      amount: { amount: 81, currency: 'SEK' },
    });
    typed.unmount();

    const { box, left } = open(name, { name: 'Nord' });
    await waitFor(() => expect(box()).toHaveFocus());
    await userEvent.keyboard('kraft{Enter}');
    expect(left[0].saved).toEqual({ name: 'Nordkraft' });
  });
});

describe('addresses', () => {
  const row = { email: 'asa@fjell.example', more_emails: ['a@old.example'] };

  it('are shown with the further ones, and another can become the main one', async () => {
    const { left } = open(email, row);
    await userEvent.hover(screen.getByText('a@old.example'));
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Fler alternativ' })[1],
    );
    await userEvent.click(await screen.findByText('Ange som primär'));
    expect(left).toEqual([
      {
        by: 'submit',
        stays: true,
        saved: { email: 'a@old.example', more_emails: ['asa@fjell.example'] },
      },
    ]);
  });

  it('are taken out of what was pasted, and refused when they are none', async () => {
    const { box, left } = open(email);
    await userEvent.type(box(), 'asa@fjell{Enter}');
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
    await userEvent.clear(box());
    await userEvent.type(box(), 'Åsa Öberg <asa@fjell.example>{Enter}');
    expect(left).toEqual([
      {
        by: 'submit',
        stays: true,
        saved: { email: 'asa@fjell.example', more_emails: null },
      },
    ]);
  });

  it('are kept when somebody goes on with Tab or Escape, and half an address stays until they have seen that', async () => {
    const saved = { email: 'asa@fjell.example', more_emails: null };
    const { box, left, unmount } = open(email);
    await userEvent.type(box(), 'asa@fjell');
    await userEvent.tab();
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
    await userEvent.type(box(), '.example');
    await userEvent.tab();
    expect(left).toEqual([{ by: 'tab', saved }]);
    unmount();

    const other = open(email);
    await userEvent.type(other.box(), 'asa@fjell.example{Escape}');
    expect(other.left).toEqual([{ by: 'escape', saved }]);
    other.unmount();

    const half = open(email);
    await userEvent.type(half.box(), 'asa@fjell{Escape}');
    expect(half.left).toEqual([]);
    await userEvent.keyboard('{Escape}');
    expect(half.left).toEqual([{ by: 'escape' }]);
  });

  it.each([
    ['mailto:asa@fjell.example', 'asa@fjell.example', null],
    ['asa@fjell.example.', 'asa@fjell.example', null],
    [
      '"Lund, Åsa" <asa@fjell.example>; Bo <bo@fjell.example>',
      'asa@fjell.example',
      ['bo@fjell.example'],
    ],
  ])('are read in %s', async (typed, first, more_emails) => {
    const { box, left } = open(email);
    await userEvent.type(box(), `${typed}{Enter}`);
    expect(left[0].saved).toEqual({ email: first, more_emails });
  });

  it('do not let a press beside them through while one is wrong', async () => {
    const { box, left, elsewhere } = open(email);
    const pressed = jest.fn();
    document.addEventListener('click', pressed);
    await userEvent.type(box(), 'asa@fjell');
    pressed.mockClear();
    await elsewhere();
    await elsewhere();
    document.removeEventListener('click', pressed);
    expect(left).toEqual([]);
    expect(pressed).not.toHaveBeenCalled();
  });

  it.each([
    [email, 'asa@fjell'],
    [field('chance', { type: 'number' }), 'some'],
  ])('let go of what is wrong when somebody has seen that and presses beside it again', async (one, typed) => {
    const { box, left, elsewhere } = open(one);
    await userEvent.type(box(), typed);
    await elsewhere();
    const later = Date.now() + 2_000;
    const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
    await elsewhere();
    clock.mockRestore();
    expect(left).toEqual([{ by: 'escape' }]);
  });

  it('go on with the keyboard after each of them', async () => {
    const { box, left } = open(email);
    await userEvent.type(box(), 'asa@fjell.example{Enter}');
    await userEvent.keyboard('bo@fjell.example{Enter}');
    expect(left.at(-1)?.saved).toEqual({
      email: 'asa@fjell.example',
      more_emails: ['bo@fjell.example'],
    });
    await userEvent.keyboard('{Tab}');
    expect(left.at(-1)).toEqual({ by: 'tab' });
  });

  it('are added to by whoever types or pastes on those that are there', async () => {
    const { left } = open(email, row);
    await userEvent.paste('bo@fjell.example');
    await userEvent.keyboard('{Enter}');
    expect(left.at(-1)?.saved).toEqual({
      email: 'asa@fjell.example',
      more_emails: ['a@old.example', 'bo@fjell.example'],
    });
  });

  it.each([
    ['Ta bort', 0, ['a@old.example', 'bo@fjell.example']],
    ['Ange som primär', 1, ['a@old.example', 'asa@fjell.example', 'bo@fjell.example']],
    ['Redigera', 0, ['asa@fjell.example', 'a@old.example', 'bo@fjell.example']],
  ])('keep one that is typed and not yet entered when somebody presses "%s" at another', async (does, at, [first, ...others]) => {
    const { box, left } = open(email, row);
    await userEvent.keyboard('bo@fjell.example');
    await userEvent.click(screen.getAllByRole('button', { name: 'Fler alternativ' })[at]);
    await userEvent.click(await screen.findByText(does));
    expect(left).toEqual([{ by: 'submit', stays: true, saved: { email: first, more_emails: others } }]);
    if (does === 'Redigera') expect(box()).toHaveValue('asa@fjell.example');
  });

  it('go one at a time, also when another one is the same', async () => {
    const away = async (at: number) => {
      await userEvent.click(screen.getAllByRole('button', { name: 'Fler alternativ' })[at]);
      await userEvent.click(await screen.findByText('Ta bort'));
    };
    const twice = open(email, { email: 'asa@fjell.example', more_emails: ['asa@fjell.example'] });
    await away(1);
    expect(twice.left.at(-1)?.saved).toEqual({ email: 'asa@fjell.example', more_emails: null });
    twice.unmount();

    // The first is corrected into the second, which is then one too many.
    const { box, left } = open(email, row);
    await userEvent.click(screen.getAllByRole('button', { name: 'Fler alternativ' })[0]);
    await userEvent.click(await screen.findByText('Redigera'));
    await userEvent.clear(box());
    await userEvent.type(box(), 'a@old.example');
    await away(0);
    expect(left.at(-1)?.saved).toEqual({ email: 'a@old.example', more_emails: null });
  });

  it('do not go while half of another one is typed', async () => {
    const { left } = open(email, row);
    await userEvent.keyboard('bo@fjell');
    await userEvent.click(screen.getAllByRole('button', { name: 'Fler alternativ' })[0]);
    await userEvent.click(await screen.findByText('Ta bort'));
    expect(left).toEqual([]);
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('are left as they are when nothing was typed', async () => {
    const { left, elsewhere } = open(email, row);
    await elsewhere();
    expect(left).toEqual([{ by: 'outside' }]);
  });
});

it('reads a phone number the way the company’s own country writes it, whatever the reader’s language', async () => {
  const norwegian = open(field('phone', { type: 'phone', country: 'NO' }));
  await userEvent.type(norwegian.box(), '22 12 34 56{Enter}');
  expect(norwegian.left[0].saved).toEqual({ phone: '+4722123456' });
  norwegian.unmount();

  const { box, left } = open(phone);
  await userEvent.type(box(), '070-123 45 67{Enter}');
  expect(left).toEqual([{ by: 'enter', saved: { phone: '+46701234567' } }]);
});

it('reads a phone number from its first digit on, also when that opened the cell', async () => {
  const several = field('phone', {
    type: 'phone',
    country: 'SE',
    shown: { more: 'more_phones' },
  });
  for (const [typed, rest, saved] of [
    ['0', '70-123 45 67', '+46701234567'],
    ['+', '45 32 12 34 56', '+4532123456'],
  ]) {
    const first = open(several, {}, { typed });
    await userEvent.keyboard(rest);
    await waitFor(() => expect(first.box()).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    expect(first.left[0].saved).toMatchObject({ phone: saved });
    first.unmount();
  }

  const { box, left } = open(several, { phone: '+46701234567' });
  await userEvent.keyboard('08-123 456 78');
  await waitFor(() => expect(box()).toHaveFocus());
  await userEvent.keyboard('{Enter}');
  expect(left[0].saved).toMatchObject({ more_phones: ['+46812345678'] });
});

it('adds a word to those that are there without a press', async () => {
  const { left } = open(words, { skills: ['Go'] });
  await userEvent.keyboard('Rust{Enter}');
  expect(left.at(-1)?.saved).toEqual({ skills: ['Go', 'Rust'] });
});

it('takes two numbers that are pasted in one line', async () => {
  const several = field('phone', {
    type: 'phone',
    country: 'SE',
    shown: { more: 'more_phones' },
  });
  const { box, left } = open(several);
  await userEvent.click(box());
  await userEvent.paste('070-123 45 67 / 08-123 456 78');
  expect(left[0].saved).toEqual({
    phone: '+46701234567',
    more_phones: ['+46812345678'],
  });
});

it('refuses an address of somebody as a place on the web', async () => {
  const { box, left } = open(field('domain', { type: 'web' }));
  await userEvent.type(box(), 'info@fjell.example{Enter}');
  expect(left).toEqual([]);
  expect(screen.getByRole('alert')).toBeVisible();
});

it('takes words of one’s own, one after the other', async () => {
  const { box, left } = open(words, { skills: ['Go'] });
  await userEvent.click(screen.getByText('Lägg till objekt'));
  await userEvent.type(box(), 'Blood, Rust{Enter}');
  expect(left.at(-1)).toMatchObject({
    stays: true,
    saved: { skills: ['Go', 'Blood', 'Rust'] },
  });
});

it.each([
  ['choice', 'lost'],
  ['choices', ['won', 'lost']],
] as const)('goes on with Tab from a %s that somebody has typed a word of', async (type, now) => {
  const { left } = open(
    { ...stage, type },
    { stage: type === 'choice' ? 'won' : ['won'] },
  );
  await userEvent.type(await screen.findByRole('searchbox'), 'förl');
  await userEvent.tab();
  expect(left).toEqual([{ by: 'tab', saved: { stage: now } }]);
});

it('offers the choices that are not retired, and none', async () => {
  const { left } = open(stage, { stage: 'won' });
  expect(await screen.findByText('Förlorad')).toBeInTheDocument();
  expect(screen.queryByText('Gammal')).toBeNull();
  await userEvent.click(screen.getByText('Förlorad'));
  expect(left).toEqual([{ by: 'submit', saved: { stage: 'lost' } }]);
});

it.each([
  ['a choice', stage, 'lost'],
  ['several choices', field('stage', { ...stage, type: 'choices' }), ['lost']],
])('%s is looked for by all that was typed on the cell', async (_, one, saved) => {
  const { left } = open(one, {}, { typed: 'f' });
  expect(await screen.findByRole('searchbox')).toHaveValue('f');
  expect(screen.queryByText('Vunnen')).toBeNull();
  await userEvent.click(screen.getByText('Förlorad'));
  if (one.type === 'choices') await userEvent.tab();
  expect(left.at(-1)?.saved).toEqual({ stage: saved });
});

describe('the choice that is marked', () => {
  const step = field('step', {
    type: 'choice',
    choices: [
      { is: 'booked', words: 'Möte bokat' },
      { is: 'held', words: 'Möte hållet' },
    ],
  });

  it.each([
    ['is the first that the words find', {}, 'möte', 'booked'],
    ['is the one that the arrows went to', {}, 'möte{ArrowDown}{ArrowDown}', 'held'],
    ['is the one that is there already', { step: 'held' }, 'möte', 'held'],
    ['is none, for whoever looks for that', { step: 'held' }, 'inget', null],
    ['needs no words', { step: 'held' }, '{ArrowDown}{ArrowDown}{ArrowDown}', 'booked'],
  ])('%s, with Enter and with Tab', async (_, row, keys, is) => {
    for (const [key, by] of [
      ['{Enter}', 'submit'],
      ['{Tab}', 'tab'],
    ]) {
      const { left, unmount } = open(step, row);
      await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus());
      await userEvent.keyboard(`${keys}${key}`);
      expect(left).toEqual([{ by, saved: { step: is } }]);
      unmount();
    }
  });

  it('stays as it was when nobody has looked for one', async () => {
    const { left } = open(step, { step: 'held' });
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus());
    await userEvent.keyboard('{Tab}');
    expect(left).toEqual([{ by: 'tab' }]);
  });

  it('is not left for one that no choice goes by', async () => {
    const { left } = open(step, { step: 'held' });
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus());
    await userEvent.keyboard('möta{Tab}');
    expect(left).toEqual([]);
    expect(screen.getByRole('searchbox')).toHaveValue('möta');
  });

  it('is ticked with those that are, where there may be several', async () => {
    const { left } = open(
      { ...step, name: 'steps', type: 'choices' },
      { steps: ['booked'] },
    );
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus());
    await userEvent.keyboard('möte{ArrowDown}{ArrowDown}{Tab}');
    expect(left).toEqual([{ by: 'tab', saved: { steps: ['booked', 'held'] } }]);
  });
});

it('splits a name, and keeps it as it is when nobody touched it', async () => {
  const full = field('name', {
    shown: { as: 'name' },
    reads: ['given', 'family'],
    sets: false,
  });
  const row = { name: ' Eva Maria Öst', given: ' Eva Maria', family: 'Öst' };
  const first = open(full, row);
  await first.elsewhere();
  expect(first.left).toEqual([{ by: 'outside' }]);
  first.unmount();

  const { box, left } = open(full, row);
  await userEvent.clear(box());
  await userEvent.type(box(), 'Åsa von Öberg{Enter}');
  expect(left).toEqual([
    { by: 'enter', saved: { given: 'Åsa', family: 'von Öberg' } },
  ]);
});

it.each([
  field('for', { type: 'link', links: 'company', words: 'For' }),
  field('stage', { type: 'choice', words: 'Goes to', choices: [] }),
])('that holds one thing can hold none, in words that fit whatever it is called', async (one) => {
  jest.spyOn(scope, 'call').mockResolvedValue({
    id: '',
    changes: [],
    later: [],
    answers: [{ rows: [], rests: [] }],
  });
  const { left } = open(one, {}, { others: [kind('company', [field('name')])] });
  await userEvent.click(await screen.findByText('Inget valt'));
  expect(left).toEqual([{ by: 'submit', saved: { [one.name]: null } }]);
});

describe('a link', () => {
  const company = field('company', { type: 'link', links: 'company' });
  const others = [kind('company', [field('name')])];

  it('is looked for by what was typed on the cell', async () => {
    const call = jest.spyOn(scope, 'call').mockResolvedValue({
      id: '',
      changes: [],
      later: [],
      answers: [{ hits: [] }, { rows: [], rests: [] }],
    });
    const { box } = open(company, {}, { others, typed: 'å' });
    expect(box()).toHaveValue('å');
    await waitFor(() =>
      expect(call.mock.lastCall?.[0][0]).toMatchObject({ with: { words: 'å' } }),
    );
  });

  it.each([
    ['{Enter}', 'submit'],
    ['{Tab}', 'tab'],
  ])('is what was found when %s follows the words', async (key, by) => {
    jest.spyOn(scope, 'call').mockImplementation(async (steps) => ({
      id: '',
      changes: [],
      later: [],
      answers: steps.map((step) =>
        step.do === 'search'
          ? { hits: [{ id: 'c1', kind: 'company', name: 'Åre Fjäll' }] }
          : { rows: [{ id: 'c2', name: 'Fjordbyn' }], rests: [] },
      ),
    }));
    const { box, left } = open(company, {}, { others });
    expect(await screen.findByText('Fjordbyn')).toBeVisible();
    await userEvent.type(box(), `are${key}`);
    await waitFor(() =>
      expect(left).toEqual([
        { by, saved: { company: { id: 'c1', name: 'Åre Fjäll' } } },
      ]),
    );
  });

  it.each([
    ['{Enter}', 'submit'],
    ['{Tab}', 'tab'],
  ])('is the one that the arrows went to when %s follows', async (key, by) => {
    jest.spyOn(scope, 'call').mockImplementation(async (steps) => ({
      id: '',
      changes: [],
      later: [],
      answers: steps.map((step) =>
        step.do === 'search'
          ? {
              hits: ['Nord Ett', 'Nord Två'].map((name) => ({
                id: name,
                kind: 'company',
                name,
              })),
            }
          : { rows: [], rests: [] },
      ),
    }));
    const { box, left } = open(company, {}, { others });
    await userEvent.type(box(), 'nord');
    expect(await screen.findByText('Nord Två')).toBeVisible();
    await userEvent.keyboard(`{ArrowDown}${key}`);
    expect(left).toEqual([
      { by, saved: { company: { id: 'Nord Två', name: 'Nord Två' } } },
    ]);
  });

  it.each([
    ['stays as it was when nobody has looked for one', '', undefined],
    ['is the one that the arrows went to without words', '{ArrowDown}{ArrowDown}{ArrowDown}', { id: 'c2', name: 'Fjordbyn' }],
    ['is taken away by the line for none', '{ArrowDown}', null],
  ])('%s, with Tab', async (_, keys, is) => {
    jest.spyOn(scope, 'call').mockResolvedValue({
      id: '',
      changes: [],
      later: [],
      answers: [{ rows: [{ id: 'c2', name: 'Fjordbyn' }], rests: [] }],
    });
    for (const needed of is === null ? [false] : [false, true]) {
      const { left, unmount } = open(
        { ...company, needed },
        { company: { id: 'c9', name: 'Nordkraft' } },
        { others },
      );
      expect(await screen.findByText('Fjordbyn')).toBeVisible();
      // Where there has to be one, the first line is marked from the start.
      await userEvent.keyboard(
        `${needed ? keys.replace('{ArrowDown}{ArrowDown}', '') : keys}{Tab}`,
      );
      expect(left).toEqual([
        { by: 'tab', ...(is !== undefined && { saved: { company: is } }) },
      ]);
      unmount();
    }
  });

  it('is found by words and picked', async () => {
    const call = jest
      .spyOn(scope, 'call')
      .mockImplementation(async (steps) => ({
        id: '',
        changes: [],
        later: [],
        answers: steps.map((step) =>
          step.do === 'search'
            ? { hits: [{ id: 'c1', kind: 'company', name: 'Åre Fjäll' }] }
            : { rows: [{ id: 'c2', name: 'Fjordbyn' }], rests: [] },
        ),
      }));
    const { box, left } = open(
      company,
      { company: { id: 'c9', name: 'Nordkraft' } },
      { others },
    );
    expect(await screen.findByText('Nordkraft')).toBeVisible();
    expect(await screen.findByText('Fjordbyn')).toBeVisible();
    await userEvent.type(box(), 'are');
    await userEvent.click(await screen.findByText('Åre Fjäll'));
    expect(call.mock.lastCall?.[0][0]).toEqual({
      do: 'search',
      with: { words: 'are', kinds: ['company'], limit: 30, whole: true },
    });
    expect(left).toEqual([
      { by: 'submit', saved: { company: { id: 'c1', name: 'Åre Fjäll' } } },
    ]);
  });

  it.each([true, false])(
    'is the best that is found when Enter is pressed before the answer has come, and never what stood there before (needed: %s)',
    async (needed) => {
      let answer = () => {};
      jest.spyOn(scope, 'call').mockImplementation(async ([first]) => {
        const isSearch = first.do === 'search';
        if (isSearch) await new Promise<void>((go) => (answer = go));
        const rows = [{ id: 'c2', name: 'Fjordbyn' }];
        const hits = [
          { id: 'c1', kind: 'company', name: 'Åre Fjäll' },
          { id: 'c2', kind: 'company', name: 'Fjordbyn' },
        ];

        return {
          id: '',
          changes: [],
          later: [],
          answers: isSearch ? [{ hits }, { rows: [] }] : [{ rows }],
        };
      });
      const { box, left } = open({ ...company, needed }, {}, { others });
      expect(await screen.findByText('Fjordbyn')).toBeVisible();
      await userEvent.type(box(), 'are{Enter}');
      expect(left).toEqual([]);

      await waitFor(() => {
        answer();
        expect(left).toEqual([
          { by: 'submit', saved: { company: { id: 'c1', name: 'Åre Fjäll' } } },
        ]);
      });
    },
  );
});

it('an address is written in its parts, and only what was changed is saved', async () => {
  const parts = ['street', 'postcode', 'city'].map((name) => field(name));
  const address = field('address', {
    sets: false,
    shown: { as: 'parts' },
    reads: parts.map(({ name }) => name),
  });
  const { left } = open(
    address,
    { address: 'Storgatan 1, Umeå', street: 'Storgatan 1', city: 'Umeå' },
    { parts },
  );
  const [street, postcode, city] = screen.getAllByRole('textbox');
  expect(street).toHaveValue('Storgatan 1');
  await userEvent.click(postcode);
  await userEvent.keyboard('903 26');
  await userEvent.tab();
  expect(city).toHaveFocus();
  await userEvent.clear(city);
  await userEvent.type(city, 'Örnsköldsvik{Enter}');

  expect(left).toEqual([
    { by: 'enter', saved: { postcode: '903 26', city: 'Örnsköldsvik' } },
  ]);
});

it('reads a number as whoever types it writes numbers', async () => {
  const heads = field('heads', { type: 'number' });
  for (const [numberFormat, typed, is] of [
    [NumberFormat.COMMAS_AND_DOT, '45,000', 45_000],
    [NumberFormat.SPACES_AND_COMMA, '45,5', 45.5],
  ] as const) {
    const { box, left, unmount } = open(heads, {}, { numberFormat });
    await userEvent.type(box(), `${typed}{Enter}`);
    expect(left).toEqual([{ by: 'enter', saved: { heads: is } }]);
    unmount();
  }
});

it('leads whoever may change the choices to the page of the field with a new one', async () => {
  open(stage, {}, { typed: 'Vilande', others: [kind('field', [])] });
  await userEvent.click(await screen.findByText('Lägg till "Vilande" i alternativ'));
  // The page finds a kind by the address of its list.
  expect(mockGoTo.mock.lastCall?.[0]).toBe('/settings/objects/deals/stage?newOption=Vilande');
});
