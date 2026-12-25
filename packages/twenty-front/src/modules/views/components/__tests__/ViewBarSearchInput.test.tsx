import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useAtomValue } from 'jotai';

import { RecordFiltersComponentInstanceContext } from '@/object-record/record-filter/states/context/RecordFiltersComponentInstanceContext';
import { anyFieldFilterValueComponentState } from '@/object-record/record-filter/states/anyFieldFilterValueComponentState';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { ViewBarSearchInput } from '@/views/components/ViewBarSearchInput';
import { getJestMetadataAndApolloMocksWrapper } from '~/testing/jest/getJestMetadataAndApolloMocksWrapper';

const BaseWrapper = getJestMetadataAndApolloMocksWrapper({
  apolloMocks: [],
});

const SearchedValue = () => (
  <output>
    {useAtomComponentStateValue(anyFieldFilterValueComponentState, 'list')}
  </output>
);

const FocusStackProbe = () => {
  const focusStack = useAtomValue(focusStackState.atom);
  const top = focusStack.at(-1);

  return (
    <div data-testid="focus-top">
      {top
        ? `${top.componentInstance.componentType}:${String(top.globalHotkeysConfig.enableGlobalHotkeysConflictingWithKeyboard)}`
        : 'empty'}
    </div>
  );
};

describe('ViewBarSearchInput', () => {
  it('is always visible and searches the list once typing pauses', async () => {
    render(
      <BaseWrapper>
        <I18nProvider i18n={i18n}>
          <RecordFiltersComponentInstanceContext.Provider
            value={{ instanceId: 'list' }}
          >
            <ViewBarSearchInput />
            <SearchedValue />
          </RecordFiltersComponentInstanceContext.Provider>
        </I18nProvider>
      </BaseWrapper>,
    );

    const searchBox = screen.getByRole('textbox', { name: 'Search' });

    await userEvent.type(searchBox, 'Granit');

    expect(searchBox).toHaveValue('Granit');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Granit'),
    );
    expect(searchBox).toHaveValue('Granit');
  });

  it('pushes text-input focus while active so j, k and other keys type freely, and on blur removes it and searches at once', async () => {
    render(
      <BaseWrapper>
        <I18nProvider i18n={i18n}>
          <RecordFiltersComponentInstanceContext.Provider
            value={{ instanceId: 'list' }}
          >
            <ViewBarSearchInput />
            <SearchedValue />
            <FocusStackProbe />
            <button type="button">Outside</button>
          </RecordFiltersComponentInstanceContext.Provider>
        </I18nProvider>
      </BaseWrapper>,
    );

    const searchBox = screen.getByRole('textbox', { name: 'Search' });

    expect(screen.getByTestId('focus-top')).toHaveTextContent('empty');

    await userEvent.click(searchBox);

    expect(screen.getByTestId('focus-top')).toHaveTextContent(
      `${FocusComponentType.TEXT_INPUT}:false`,
    );

    await userEvent.type(searchBox, 'Jakob Ax');

    expect(screen.getByRole('status')).not.toHaveTextContent('Jakob Ax');

    await userEvent.click(screen.getByRole('button', { name: 'Outside' }));

    expect(screen.getByRole('status')).toHaveTextContent('Jakob Ax');
    expect(screen.getByTestId('focus-top')).toHaveTextContent('empty');
  });
});
