import { forgetBefore, takeTab } from '@/start/before';

it('forgets what the old program kept of whoever was signed in, and leaves how they want it to look', () => {
  const gone = jest.fn();
  Object.defineProperty(window, 'indexedDB', {
    configurable: true,
    value: { deleteDatabase: gone },
  });
  localStorage.setItem('currentUserState', '{"email":"sven@example.test"}');
  localStorage.setItem('metadataStoreState__views', '[]');
  localStorage.setItem('navigationDrawerWidthState', '240');
  // Scope keeps this too: the view that each list was last seen in.
  localStorage.setItem('lastVisitedViewPerObjectMetadataItemState', '{}');

  forgetBefore();

  expect(Object.keys(localStorage).sort()).toEqual([
    'lastVisitedViewPerObjectMetadataItemState',
    'navigationDrawerWidthState',
  ]);
  expect(gone).toHaveBeenCalledWith('twenty-front-metadata-store');
});

it('leaves what is not sent yet to whoever wrote it, and nobody else who signs in in the same tab', () => {
  expect(takeTab('sven')).toBe(false);
  sessionStorage.setItem('unsent', '{"mail 1":"Dear Kim"}');
  expect(takeTab('sven')).toBe(false);
  expect(sessionStorage.getItem('unsent')).not.toBeNull();
  expect(takeTab('tove')).toBe(true);
  expect(sessionStorage.getItem('unsent')).toBeNull();
  expect(takeTab('tove')).toBe(false);
});
