import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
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
const Focused = ({ onPick }: { onPick: OnPick }) => {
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
      onPick={onPick}
      onLeave={() => {}}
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
