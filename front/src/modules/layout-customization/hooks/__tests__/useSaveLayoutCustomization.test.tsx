import { act, renderHook, screen } from '@testing-library/react';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { useSaveLayoutCustomization } from '@/layout-customization/hooks/useSaveLayoutCustomization';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { objectColorsDraftState } from '@/layout-customization/states/objectColorsDraftState';
import { navigationMenuItemsDraftState } from '@/navigation-menu-item/common/states/navigationMenuItemsDraftState';
import { around, field, kind } from '@/records/__tests__/cell';
import { draftsState } from '@/records/page/pages';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';

const layout = { tabs: [{ id: 'one', title: 'One', blocks: [] }] };

/** Somebody has arranged the page of a deal, and put deals in the menu with a colour. */
const arranged = (answer: { status: number; body: object }) => {
  const calls: unknown[][] = [];
  globalThis.fetch = jest.fn((address: string, { body }: { body?: string }) => {
    if (!address.endsWith('/do')) return new Promise(() => {});
    const { steps } = JSON.parse(body ?? '{}') as {
      steps: { with: { changes: unknown[] } }[];
    };
    calls.push(...steps.map((step) => step.with.changes));

    return Promise.resolve({
      ok: answer.status === 200,
      status: answer.status,
      json: () => Promise.resolve(answer.body),
    });
  }) as unknown as typeof fetch;

  const { store, World } = around([kind('deal', [field('name')])]);
  store.set(isLayoutCustomizationModeEnabledState.atom, true);
  store.set(draftsState, { 'record.deal': layout });
  store.set(objectColorsDraftState.atom, { deal: 'red' });
  store.set(navigationMenuItemsDraftState.atom, [
    {
      id: 'entry',
      type: NavigationMenuItemType.OBJECT,
      targetObjectMetadataId: 'deal',
      position: 0,
    } as NavigationMenuItem,
  ]);
  const { result } = renderHook(() => useSaveLayoutCustomization(), {
    wrapper: World,
  });

  return { calls, store, save: () => act(() => result.current.save()) };
};

it('saves the menu and the pages in one call, and is done', async () => {
  const { calls, store, save } = arranged({
    status: 200,
    body: { id: '', changes: [], later: [], answers: [{ touched: 2 }] },
  });
  await save();

  expect(calls).toEqual([
    [
      expect.objectContaining({
        kind: 'entry',
        id: 'entry',
        make: true,
        set: expect.objectContaining({ kind: 'deal', color: 'red' }),
      }),
      expect.objectContaining({
        kind: 'page',
        make: true,
        set: { sort: 'record', kind: 'deal', layout },
      }),
    ],
  ]);
  expect(store.get(isLayoutCustomizationModeEnabledState.atom)).toBe(false);
  expect(store.get(draftsState)).toEqual({});
});

it('keeps all of it to be mended when it is refused, and says why', async () => {
  const { store, save } = arranged({
    status: 409,
    body: { code: 'moved', sentence: 'Somebody was first.' },
  });
  await save();

  expect(await screen.findByText('Somebody was first.')).toBeVisible();
  expect(store.get(isLayoutCustomizationModeEnabledState.atom)).toBe(true);
  expect(store.get(draftsState)).toEqual({ 'record.deal': layout });
});
