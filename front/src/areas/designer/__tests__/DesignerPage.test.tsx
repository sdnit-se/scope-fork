import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import DesignerPage from '../DesignerPage';
import { show } from '../show';

jest.mock('../show', () => ({
  arrive: jest.fn(),
  renamed: jest.requireActual('../lib/route').renamed,
  show: jest.fn(() => () => undefined),
}));
jest.mock('@/ui/utilities/state/jotai/hooks/useAtomStateValue', () => ({
  useAtomStateValue: () => ({ id: 'm' }),
}));
jest.mock(
  '@/ui/navigation/navigation-drawer/hooks/useNavigationDrawerExpanded',
  () => ({ useNavigationDrawerExpanded: () => true }),
);
jest.mock('@/ui/layout/page/components/PageCardLayout', () => ({
  PageCardLayout: ({ children }: { children: React.ReactNode }) => children,
}));

it('shows its screens at an address from before, which leads to the one of today', () => {
  render(
    <MemoryRouter initialEntries={['/shebang/epost/designer']}>
      <Routes>
        <Route path="/shebang/mail/*" element={<DesignerPage />} />
        <Route path="/shebang/epost/*" element={<DesignerPage />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(show).toHaveBeenCalledTimes(1);
});
