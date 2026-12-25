import { EMPTY_COMMAND_MENU_CONTEXT_API } from '@/command-menu-item/constants/EmptyCommandMenuContextApi';
import { field, kind } from '@/records/__tests__/cell';
import { kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { allButtons } from '~/areas/buttons';

/** What stands on the page of a person leads to something that whoever recruits may not see, or may not make. */
it.each([
  ['deal.start', 'deal'],
  ['forms.of', 'form'],
  ['mail.write.person', 'note'],
  ['mail.log.person', 'note'],
])('offers %s only to whoever may see a %s', (name, sees) => {
  const isOffered = (names: string[]) => {
    jotaiStore.set(
      kindsState,
      names.map((one) => kind(one, [field('name')])),
    );

    return allButtons()
      .find((button) => button.name === name)
      ?.when?.({ ...EMPTY_COMMAND_MENU_CONTEXT_API, numberOfSelectedRecords: 1 });
  };

  expect(isOffered(['person', sees])).toBe(true);
  expect(isOffered(['person'])).toBe(false);
});
