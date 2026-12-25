import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { loadTheRest, soon } from '~/utils/soon';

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

it('leaves what stands in for a part before whoever writes in it, and has the part there the next time', async () => {
  const Box = soon(
    async () => ({ default: () => <input aria-label="with countries" /> }),
    undefined,
    { StandIn: () => <input aria-label="plain" /> },
  );
  const { unmount } = render(<Box />);
  await userEvent.type(screen.getByLabelText('plain'), '070');
  expect(screen.getByLabelText('plain')).toHaveValue('070');
  unmount();
  render(<Box />);
  expect(screen.getByLabelText('with countries')).toBeVisible();
});

it('loads what somebody writes with before the rest', async () => {
  const order: string[] = [];
  const load = (name: string) => async () => {
    order.push(name);

    return { default: () => null };
  };
  soon(load('the settings'));
  soon(load('the calendar'), undefined, { isFirst: true });
  await loadTheRest();
  expect(order).toEqual(['the calendar', 'the settings']);
});
