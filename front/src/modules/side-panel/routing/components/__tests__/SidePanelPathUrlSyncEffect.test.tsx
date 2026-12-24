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
const Here = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  back = () => navigate(-1);

  return <p>{pathname + decodeURIComponent(search)}</p>;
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
