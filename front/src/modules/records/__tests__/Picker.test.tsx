import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, useEffect, useState } from 'react';
import { scope } from 'scope';
import { Dropdown } from 'twenty-ui/components/navigation';

import { around, field, kind } from '@/records/__tests__/cell';
import { type Picked, Picker } from '@/records/Picker';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';

const HIT = { id: 'c1', kind: 'company', name: 'Åre Fjäll' };

let answer = () => {};
beforeEach(() => {
  jest.spyOn(scope, 'call').mockImplementation(async ([first]) => {
    const isSearch = first.do === 'search';
    if (isSearch) await new Promise<void>((go) => (answer = go));
    const rows = [{ id: 'c2', name: 'Fjordbyn' }];

    return {
      id: '',
      changes: [],
      later: [],
      answers: isSearch ? [{ hits: [HIT] }, { rows: [] }] : [{ rows }],
    };
  });
});
afterEach(() => jest.restoreAllMocks());

type OnPick = (one: Picked | null, way?: string) => void;
const Focused = (props: Partial<ComponentProps<typeof Picker>>) => {
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  useEffect(() => {
    pushFocusItemToFocusStack({
      focusId: 'it',
      component: {
        type: FocusComponentType.OPENED_FIELD_INPUT,
        instanceId: 'it',
      },
    });
  }, [pushFocusItemToFocusStack]);

  return (
    <Picker
      kinds={['company']}
      focusId="it"
      none="Ingen"
      onPick={() => {}}
      onLeave={() => {}}
      {...props}
    />
  );
};

const inField = (onPick: OnPick) => (
  <Focused onPick={onPick} />
);
const inDropdown = (onPick: OnPick) => (
  <DropdownRoot dropdownId="it" type="picker">
    <Dropdown.Trigger>Lägg till</Dropdown.Trigger>
    <DropdownContent>
      <Picker
        kinds={['company']}
        focusId="it"
        onPick={onPick}
        onLeave={() => {}}
      />
    </DropdownContent>
  </DropdownRoot>
);

describe.each([
  ['a field', inField],
  ['a dropdown', inDropdown],
])('in %s', (_, shown) => {
  it.each(['before', 'after'])(
    'Enter picks the first that the words find when it comes %s the answer',
    async (when) => {
      const { World } = around([kind('company', [field('name')])]);
      const picked = jest.fn();
      render(shown(picked), { wrapper: World });
      const trigger = screen.queryByText('Lägg till');
      if (trigger) await userEvent.click(trigger);
      expect(await screen.findByText('Fjordbyn')).toBeVisible();
      await userEvent.type(await screen.findByRole('textbox'), 'are');
      if (when === 'before') await userEvent.keyboard('{Enter}');
      expect(picked).not.toHaveBeenCalled();
      await waitFor(() => {
        answer();
        expect(screen.queryByText('Fjordbyn')).toBeNull();
      });
      if (when === 'after') await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(picked).toHaveBeenCalledTimes(1));
      expect(picked).toHaveBeenCalledWith(HIT);
    },
  );
});

it('leaves what is typed after a Tab that waits for the answer to the next field', async () => {
  const { World } = around([kind('company', [field('name')])]);
  const picked = jest.fn();
  const Two = () => {
    const [isPicked, setIsPicked] = useState(false);
    return isPicked ? (
      <input autoFocus aria-label="next" />
    ) : (
      inField((...one) => {
        picked(...one);
        setIsPicked(true);
      })
    );
  };
  render(<Two />, { wrapper: World });
  expect(await screen.findByText('Fjordbyn')).toBeVisible();
  await userEvent.type(screen.getByRole('textbox'), 'are{Tab}');
  expect(document.body).toHaveFocus();
  await userEvent.keyboard('VD');
  await waitFor(() => {
    answer();
    expect(picked).toHaveBeenCalledWith(HIT, 'on');
  });
  await waitFor(() => expect(screen.getByLabelText('next')).toHaveValue('VD'));
});

describe('Enter before the answer', () => {
  const leave = async (
    goes: () => unknown,
    how: Partial<ComponentProps<typeof Picker>> = {},
  ) => {
    const { World } = around([kind('company', [field('name')])]);
    const picked = jest.fn();
    const Shown = () => {
      const [isOpen, setIsOpen] = useState(true);

      return (
        <>
          {isOpen && (
            <Focused
              {...how}
              onPick={(...one) => {
                picked(...one);
                setIsOpen(false);
              }}
              onMake={() => setIsOpen(false)}
              onLeave={() => setIsOpen(false)}
            />
          )}
          <button onClick={() => setIsOpen(false)}>Elsewhere</button>
        </>
      );
    };
    render(<Shown />, { wrapper: World });
    expect(await screen.findByText('Fjordbyn')).toBeVisible();
    await userEvent.type(screen.getByRole('textbox'), 'are{Enter}');
    const asked = jest.mocked(scope.call).mock.calls.length;
    await goes();
    expect(screen.queryByRole('textbox')).toBeNull();

    return { picked, asked };
  };
  const press = () => userEvent.click(screen.getByText('Elsewhere'));

  it('picks also for whoever presses elsewhere meanwhile', async () => {
    const { picked } = await leave(press);
    expect(picked).not.toHaveBeenCalled();
    await waitFor(() => {
      answer();
      expect(picked).toHaveBeenCalledTimes(1);
    });
    expect(picked).toHaveBeenCalledWith(HIT, undefined, true);
  });

  it.each([
    ['Escape', () => userEvent.keyboard('{Escape}'), 0],
    ['a press on a line', () => userEvent.click(screen.getByText('Fjordbyn')), 1],
    ['a new one', () => userEvent.click(screen.getByText('Lägg till ny')), 0],
  ])('is taken back with %s', async (_, goes, times) => {
    const { picked, asked } = await leave(goes);
    await new Promise((next) => setTimeout(next, 200));
    expect(jest.mocked(scope.call)).toHaveBeenCalledTimes(asked);
    expect(picked).toHaveBeenCalledTimes(times);
  });

  it('picks nothing for whoever leaves a list that has stayed', async () => {
    const { picked, asked } = await leave(press, { stays: true });
    await new Promise((next) => setTimeout(next, 200));
    expect(jest.mocked(scope.call)).toHaveBeenCalledTimes(asked);
    expect(picked).not.toHaveBeenCalled();
  });

  it('says what they typed when nothing goes by it', async () => {
    const { picked } = await leave(async () => {
      jest.mocked(scope.call).mockResolvedValue({
        id: '',
        changes: [],
        later: [],
        answers: [{ hits: [] }, { rows: [] }],
      });
      await press();
    });
    expect(await screen.findByText(/Inget heter så/)).toBeVisible();
    expect(screen.getByText('are')).toBeVisible();
    expect(picked).not.toHaveBeenCalled();
  });
});

it('forgets the line that somebody went to when it closes', async () => {
  const { World } = around([kind('company', [field('name')])]);
  const [onPick, onLeave] = [jest.fn(), jest.fn()];
  const list = <Focused onPick={onPick} onLeave={onLeave} />;
  const first = render(list, { wrapper: World });
  expect(await screen.findByText('Fjordbyn')).toBeVisible();
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  first.unmount();
  render(list, { wrapper: World });
  expect(await screen.findByText('Fjordbyn')).toBeVisible();
  await userEvent.keyboard('{Tab}');
  expect(onLeave).toHaveBeenCalledWith('on');
  expect(onPick).not.toHaveBeenCalled();
});

describe('Tab', () => {
  const inPanel = (how: Partial<ComponentProps<typeof Picker>>) => (
    <>
      <Focused onPick={jest.fn()} {...how} />
      <button>Klar</button>
    </>
  );

  it.each([false, true])('leads to the button that makes a new one from a name that nothing goes by (upwards: %s)', async (upwards) => {
    jest.mocked(scope.call).mockResolvedValue({
      id: '',
      changes: [],
      later: [],
      answers: [{ hits: [] }, { rows: [] }],
    });
    const { World } = around([kind('company', [field('name')])]);
    const [onPick, onMake] = [jest.fn(), jest.fn()];
    render(inPanel({ onPick, onMake, upwards }), { wrapper: World });
    await userEvent.type(await screen.findByRole('textbox'), 'Nybolaget');
    expect(await screen.findByText('Inga poster hittades')).toBeVisible();
    await waitFor(() =>
      expect(jest.mocked(scope.call).mock.lastCall?.[0]).toMatchObject([
        { with: { words: 'Nybolaget' } },
        {},
      ]),
    );
    await userEvent.keyboard('{Tab}');
    expect(screen.getByRole('button', { name: 'Lägg till ny' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onMake).toHaveBeenCalledWith('company', 'Nybolaget');
    expect(onPick).not.toHaveBeenCalled();
  });

  it.each(['', 'are'])(
    'goes on in the panel where the list stays, and picks none (%s)',
    async (words) => {
      const { World } = around([kind('company', [field('name')])]);
      const [onPick, onLeave] = [jest.fn(), jest.fn()];
      render(inPanel({ stays: true, onPick, onLeave }), { wrapper: World });
      expect(await screen.findByText('Fjordbyn')).toBeVisible();
      if (words !== '') await userEvent.type(screen.getByRole('textbox'), words);
      for (let n = 0; n < 9; n++) {
        await userEvent.keyboard('{Tab}');
        if (document.activeElement === screen.getByText('Klar')) break;
      }
      expect(screen.getByText('Klar')).toHaveFocus();
      expect(onPick).not.toHaveBeenCalled();
      expect(onLeave).not.toHaveBeenCalled();
    },
  );
});

it('leaves the keyboard to whoever writes in the next field when nothing is found', async () => {
  jest.mocked(scope.call).mockImplementation(async ([first]) => {
    if (first.do === 'search') await new Promise<void>((go) => (answer = go));

    return {
      id: '',
      changes: [],
      later: [],
      answers:
        first.do === 'search'
          ? [{ hits: [] }, { rows: [] }]
          : [{ rows: [{ id: 'c2', name: 'Fjordbyn' }] }],
    };
  });
  const { World } = around([kind('company', [field('name')])]);
  const onPick = jest.fn();
  render(
    <>
      {inField(onPick)}
      <input aria-label="next" />
    </>,
    { wrapper: World },
  );
  expect(await screen.findByText('Fjordbyn')).toBeVisible();
  await userEvent.type(screen.getByPlaceholderText('Sök'), 'nybolaget{Tab}');
  await userEvent.click(screen.getByLabelText('next'));
  await userEvent.keyboard('VD ');
  await waitFor(() => {
    answer();
    expect(screen.getByText('Inga poster hittades')).toBeVisible();
  });
  await userEvent.keyboard('i Umeå');
  expect(screen.getByLabelText('next')).toHaveValue('VD i Umeå');
  expect(onPick).not.toHaveBeenCalled();
});

it('picks none that has only just come under the mouse, and stays open', async () => {
  const { World } = around([kind('company', [field('name')])]);
  const picked = jest.fn();
  // Each option is as high as the browser would have it.
  jest
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      const n = [...document.querySelectorAll('[data-row]')].indexOf(this);
      const box = { left: 0, right: 100, top: n * 20, bottom: n * 20 + 20 };

      return { ...box, height: n < 0 ? 0 : 20, width: 100 } as DOMRect;
    });
  render(inField(picked), { wrapper: World });
  const press = async (name: string) => {
    const target = screen.getByText(name).closest('[data-row]') as HTMLElement;
    const { top } = target.getBoundingClientRect();
    const coords = { clientX: 5, clientY: top + 5 };
    await userEvent.pointer({ keys: '[MouseLeft]', target, coords });
  };
  await screen.findByText('Fjordbyn');
  await userEvent.type(screen.getByRole('textbox'), 'are');
  const beside = jest.fn();
  document.body.addEventListener('mousedown', beside);
  // No time passes between the answer and the press, however busy the machine is.
  const clock = jest
    .spyOn(performance, 'now')
    .mockReturnValue(performance.now());
  await waitFor(() => {
    answer();
    expect(screen.queryByText('Fjordbyn')).toBeNull();
  });
  await press('Åre Fjäll');
  clock.mockRestore();
  expect(picked).not.toHaveBeenCalled();
  expect(beside).not.toHaveBeenCalled();
  document.body.removeEventListener('mousedown', beside);
  await userEvent.keyboard('f');
  expect(screen.getByRole('textbox')).toHaveValue('aref');
  await userEvent.keyboard('{Backspace}');
  await new Promise((then) => setTimeout(then, 400));
  await press('Åre Fjäll');
  expect(picked).toHaveBeenCalledWith(HIT);
});
