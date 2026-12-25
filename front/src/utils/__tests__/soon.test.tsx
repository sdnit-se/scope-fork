import { act, render, screen } from '@testing-library/react';

import { soon } from '~/utils/soon';

afterEach(() => jest.restoreAllMocks());

it('leaves the page as it is while the line is gone, and shows the part when it is back', async () => {
  const line = jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const load = jest
    .fn()
    .mockRejectedValueOnce(
      new TypeError('Failed to fetch dynamically imported module'),
    )
    .mockResolvedValue({ default: () => <p>the search</p> });
  const Search = soon(load, null);
  await act(async () => {
    render(
      <>
        <p>what somebody reads</p>
        <Search />
      </>,
    );
  });
  expect(screen.getByText('what somebody reads')).toBeVisible();
  expect(screen.queryByText('the search')).toBeNull();

  line.mockReturnValue(true);
  await act(async () => {
    window.dispatchEvent(new Event('online'));
  });
  expect(await screen.findByText('the search')).toBeVisible();
  expect(screen.getByText('what somebody reads')).toBeVisible();
});
