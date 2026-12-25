import { EMPTY_COMMAND_MENU_CONTEXT_API } from '@/command-menu-item/constants/EmptyCommandMenuContextApi';
import { field, kind } from '@/records/__tests__/cell';
import { kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import customers from '~/areas/customers';

it.each([
  ['a seller', [kind('deal', [field('name')])], true],
  ['a recruiter, who may see no deals,', [], false],
])('offers %s a new deal or not', (_, kinds, isOffered) => {
  jotaiStore.set(kindsState, kinds);
  const here = { ...EMPTY_COMMAND_MENU_CONTEXT_API, numberOfSelectedRecords: 1 };
  const [button] = customers.buttons as { when: (at: typeof here) => boolean }[];

  expect(button.when(here)).toBe(isOffered);
});
