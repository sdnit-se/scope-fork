import { createStore } from 'jotai';

const KEY = 'lastVisitedViewPerObjectMetadataItemState';

/** As a tab has it that opens now. */
const opened = () => {
  let state!: typeof import('@/navigation/states/lastVisitedViewPerObjectMetadataItemState');
  jest.isolateModules(() => {
    state = require('@/navigation/states/lastVisitedViewPerObjectMetadataItemState');
  });

  return state[KEY].atom;
};

it('is known before anything is drawn, or the first view would be written over it', () => {
  localStorage.setItem(KEY, '{"deal":"mine"}');
  expect(createStore().get(opened())).toEqual({ deal: 'mine' });
});

it('stays as it is in this tab when somebody opens another view in the next one', () => {
  localStorage.setItem(KEY, '{"deal":"mine"}');
  const store = createStore();
  const last = opened();
  const stop = store.sub(last, () => {});
  localStorage.setItem(KEY, '{"deal":"theirs"}');
  window.dispatchEvent(
    new StorageEvent('storage', {
      key: KEY,
      newValue: '{"deal":"theirs"}',
      storageArea: localStorage,
    }),
  );
  expect(store.get(last)).toEqual({ deal: 'mine' });
  stop();
});
