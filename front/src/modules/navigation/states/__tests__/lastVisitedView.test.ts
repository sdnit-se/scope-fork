import { createStore } from 'jotai';

const KEY = 'lastVisitedViewPerObjectMetadataItemState';

it('is known before anything is drawn, or the first view would be written over it', () => {
  localStorage.setItem(KEY, '{"deal":"mine"}');
  jest.isolateModules(() => {
    const state: typeof import('@/navigation/states/lastVisitedViewPerObjectMetadataItemState') = require('@/navigation/states/lastVisitedViewPerObjectMetadataItemState');
    expect(createStore().get(state[KEY].atom)).toEqual({ deal: 'mine' });
  });
});
