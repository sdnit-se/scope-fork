import { forgetBefore } from '@/start/before';

it('forgets what the old program kept of whoever was signed in, and leaves how they want it to look', () => {
  const gone = jest.fn();
  Object.defineProperty(window, 'indexedDB', {
    configurable: true,
    value: { deleteDatabase: gone },
  });
  localStorage.setItem('currentUserState', '{"email":"sven@example.test"}');
  localStorage.setItem('metadataStoreState__views', '[]');
  localStorage.setItem('navigationDrawerWidthState', '240');

  forgetBefore();

  expect(Object.keys(localStorage)).toEqual(['navigationDrawerWidthState']);
  expect(gone).toHaveBeenCalledWith('twenty-front-metadata-store');
});
