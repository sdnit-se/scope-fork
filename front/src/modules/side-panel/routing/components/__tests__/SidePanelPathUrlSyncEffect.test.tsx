import { act, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { SidePanelPages } from 'twenty-shared/types';
import { IconList } from 'twenty-ui/icon';

import { WorkspaceRouteObjectsContext } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { SidePanelPathUrlSyncEffect } from '@/side-panel/routing/components/SidePanelPathUrlSyncEffect';
import { toSidePanelLocation } from '@/side-panel/routing/utils/toSidePanelLocation';
import {
  type SidePanelNavigationStackItem,
  sidePanelNavigationStackState,
} from '@/side-panel/states/sidePanelNavigationStackState';

const page = (id: string, hash = ''): SidePanelNavigationStackItem => ({
  page: SidePanelPages.RoutedPage,
  pageId: id,
  pageTitle: id,
  pageIcon: IconList,
  routedLocation: toSidePanelLocation(`/object/company/${id}${hash}`),
});

let back = () => {};
/** Each address that has been drawn. */
const seen: string[] = [];
/** As a tab of the page does, which is no step. */
let turnTo = (_hash: string) => {};
/** Another view of the list, beside which the panel stays open. */
let look = (_view: string) => {};
const Here = () => {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  back = () => navigate(-1);
  turnTo = (to) => navigate({ search, hash: to }, { replace: true, state });
  look = (view) => {
    const next = new URLSearchParams(search);
    next.set('viewId', view);
    navigate({ search: `?${next}` });
  };

  const address = pathname + decodeURIComponent(search) + hash;
  seen.push(address);

  return <p>{address}</p>;
};

const start = () => {
  const store = createStore();
  render(
    <Provider store={store}>
      <MemoryRouter
        initialEntries={['/before', '/objects/companies']}
        initialIndex={1}
      >
        <WorkspaceRouteObjectsContext.Provider
          value={[
            {
              path: '/object/:kind/:id',
              element: null,
              handle: { workspaceSurfaces: ['main', 'side-panel'] },
            },
          ]}
        >
          <SidePanelPathUrlSyncEffect />
          <Here />
        </WorkspaceRouteObjectsContext.Provider>
      </MemoryRouter>
    </Provider>,
  );

  return {
    show: (...pages: SidePanelNavigationStackItem[]) =>
      act(async () => store.set(sidePanelNavigationStackState.atom, pages)),
    isAt: (address: string) =>
      waitFor(() => expect(screen.getByText(address)).toBeVisible()),
    isOpen: () => store.get(sidePanelNavigationStackState.atom).length > 0,
  };
};
const LIST = '/objects/companies';

it('makes each page in the panel a step that the browser goes back over, but not each tab', async () => {
  const { show, isAt } = start();
  await show(page('a'));
  await show(page('a', '#notes'));
  await isAt(`${LIST}?panel=/object/company/a#notes`);
  await show(page('a', '#notes'), page('b'));
  await isAt(`${LIST}?panel=/object/company/b`);
  await act(async () => back());
  await isAt(`${LIST}?panel=/object/company/a#notes`);
  await act(async () => back());
  await isAt(LIST);
  await act(async () => back());
  await isAt('/before');
});

it('leaves no steps behind when the panel is closed, or when somebody goes back in it', async () => {
  const { show, isAt } = start();
  const [a, b, c] = ['a', 'b', 'c'].map((id) => page(id));
  await show(a);
  await show(a, b);
  await show(a, b, c);
  await show(a, b);
  await isAt(`${LIST}?panel=/object/company/b`);
  await show();
  await isAt(LIST);
  await act(async () => back());
  await isAt('/before');
});

it('leaves the page in the tab that somebody has gone to since the panel opened, by no way through the old one', async () => {
  const { show, isAt } = start();
  await act(async () => turnTo('#notes'));
  await show(page('a'));
  await act(async () => turnTo('#tasks'));
  seen.length = 0;
  await show();
  await isAt(`${LIST}#tasks`);
  expect(seen.filter((one) => one.endsWith('#notes'))).toEqual([]);

  // The next one leaves no step behind.
  await show(page('b'));
  await show();
  await isAt(`${LIST}#tasks`);
  await act(async () => back());
  await isAt(`${LIST}#notes`);
  await act(async () => back());
  await isAt('/before');
});

it('leaves it there too when somebody goes back in the panel', async () => {
  const { show, isAt } = start();
  await act(async () => turnTo('#notes'));
  await show(page('a'));
  await show(page('a'), page('b'));
  await act(async () => turnTo('#tasks'));
  await show(page('a'));
  await isAt(`${LIST}?panel=/object/company/a#tasks`);
  await show();
  await isAt(`${LIST}#tasks`);
});

it('closes at once, also when it was open already in the view before', async () => {
  const { show, isAt, isOpen } = start();
  await show(page('a'));
  await act(async () => look('other'));
  await show(page('b'));
  await isAt(`${LIST}?panel=/object/company/b&viewId=other`);
  await show();
  await isAt(`${LIST}?viewId=other`);
  expect(isOpen()).toBe(false);
});
