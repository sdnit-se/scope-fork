import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';

import { TabList } from '@/ui/layout/tab-list/components/TabList';

let back = () => {};
const Page = () => {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  back = () => navigate(-1);

  return (
    <>
      <p>{pathname + hash}</p>
      <TabList
        aria-label="Tabs"
        componentInstanceId="tabs"
        tabs={[
          { id: 'one', title: 'One' },
          { id: 'two', title: 'Two' },
        ]}
      />
    </>
  );
};

it('goes back to the page before, and not through the tabs that somebody has read', async () => {
  render(
    <MemoryRouter initialEntries={['/list', '/record']} initialIndex={1}>
      <Page />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('link', { name: 'Two' }));
  await userEvent.click(screen.getByRole('link', { name: 'One' }));
  await waitFor(() => expect(screen.getByText('/record#one')).toBeVisible());
  await act(async () => back());
  expect(screen.getByText('/list')).toBeVisible();
});
