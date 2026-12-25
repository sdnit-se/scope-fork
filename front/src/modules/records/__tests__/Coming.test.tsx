import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Field } from 'scope';

import { field, open } from '@/records/__tests__/cell';

// It fetches its library when it shows, which nothing here can.
jest.mock(
  '@/ui/input/components/internal/date/components/DatePickerCalendar',
  () => ({ DatePickerCalendar: () => <p>December</p> }),
);

/** The parts that have been asked for, and how they come. */
const mockAsked: { part: string; come: () => void }[] = [];
let mockHasBegun = false;
beforeAll(() => {
  mockHasBegun = true;
});
// A line on which nothing comes before the test says so.
jest.mock('~/utils/soon', () => {
  const { soon, ...rest } = jest.requireActual('~/utils/soon');

  return {
    ...rest,
    soon: (load: () => Promise<unknown>, ...more: unknown[]) =>
      soon(
        () =>
          new Promise<void>((come, fail) => {
            if (!mockHasBegun) fail(new Error('None is there from the start'));
            mockAsked.push({ part: String(load), come });
          }).then(load),
        ...more,
      ),
  };
});

const come = (part: string) =>
  act(async () => {
    const asked = mockAsked.filter((one) => one.part.includes(part));
    expect(asked).not.toEqual([]);
    asked.forEach((one) => one.come());
  });

const amount = field('amount', { type: 'money' });
const closes = field('closes', { type: 'date' });
const due = field('due', { type: 'time' });
const phone = field('phone', { type: 'phone', country: 'SE' });
const text = field('body', { type: 'prose' });

const krona = { amount: { amount: 5, currency: 'NOK' } };

const TYPED: [string, Field, string, unknown][] = [
  ['an amount', amount, '1500', { amount: 1500, currency: 'NOK' }],
  ['a day', closes, '2026-12-24', '2026-12-24'],
  ['a time', due, '2026-12-24 08:30', '2026-12-24T07:30:00Z'],
  ['a number', phone, '070-123 45 67', '+46701234567'],
  ['a long text', text, 'Ring Åsa', 'Ring Åsa'],
];

it.each(TYPED)(
  'saves %s that was typed before all of its box had come, also for whoever clicks elsewhere',
  async (_, one, typed, saved) => {
    const row = one === amount ? krona : {};
    const { box, left, elsewhere } = open(one, row);
    expect(box()).toHaveFocus();
    await userEvent.clear(box());
    await userEvent.keyboard(typed);
    await elsewhere();
    expect(left).toEqual([{ by: 'outside', saved: { [one.name]: saved } }]);
  },
);

it.each([
  ['currencies', amount, krona, () => screen.getByText('NOK')],
  [
    'calendar',
    closes,
    {},
    () => document.querySelector('[style*="height"]') as Element,
  ],
] as const)(
  'keeps the keyboard in the box when somebody presses where the %s will be',
  async (_, one, row, place) => {
    const { box, left } = open(one, row);
    await userEvent.dblClick(place());
    expect(box()).toHaveFocus();
    expect(left).toEqual([]);
  },
);

it('says so of what is no number, and takes nothing out of it', async () => {
  const { box, left } = open(phone);
  await userEvent.type(box(), '070-123 45 67 Åsa{Enter}');
  expect(left).toEqual([]);
  expect(screen.getByRole('alert')).toBeVisible();
  expect(box()).toHaveValue('070-123 45 67 Åsa');
});

it('leaves the text of a note with Escape also before its editor has come', async () => {
  const { left } = open(text, {}, { of: 'note' });
  expect(screen.queryByRole('textbox')).toBeNull();
  await userEvent.keyboard('{Escape}');
  expect(left).toEqual([{ by: 'cancel' }]);
});

it.each([
  ['currencies have', 'CurrencyChoice', amount, '1500', '15300'],
  ['calendar has', 'DatePicker', closes, '2026-12', '2026-312'],
  ['countries have', 'PhonesFieldPhoneInput', phone, '070-12', '070-312'],
])(
  'leaves the box as it is when the %s come while somebody types',
  async (_, part, one, typed, now) => {
    const { box } = open(one, one === amount ? krona : {});
    const before = box() as HTMLInputElement;
    await userEvent.clear(before);
    await userEvent.keyboard(typed);
    before.setSelectionRange(typed.length - 2, typed.length - 2);
    await come(part);
    if (one === amount)
      expect(await screen.findByRole('button', { name: /NOK/ })).toBeVisible();
    if (one === closes)
      expect(await screen.findByText('December')).toBeVisible();
    expect(box()).toBe(before);
    expect(before).toHaveFocus();
    expect(before.selectionStart).toBe(typed.length - 2);
    await userEvent.keyboard('3');
    expect(before).toHaveValue(now);
  },
);
