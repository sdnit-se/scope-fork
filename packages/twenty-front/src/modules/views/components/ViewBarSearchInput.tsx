import { anyFieldFilterValueComponentState } from '@/object-record/record-filter/states/anyFieldFilterValueComponentState';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';
import { viewBarSearchDraftComponentState } from '@/views/states/viewBarSearchDraftComponentState';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useId } from 'react';
import { SearchInput } from 'twenty-ui/components/input';
import { useDebouncedCallback } from 'use-debounce';

const StyledContainer = styled.div`
  width: 220px;
`;

export const ViewBarSearchInput = () => {
  const { t } = useLingui();
  const focusId = `view-bar-search-input-${useId()}`;

  const [anyFieldFilterValue, setAnyFieldFilterValue] = useAtomComponentState(
    anyFieldFilterValueComponentState,
  );

  const [viewBarSearchDraft, setViewBarSearchDraft] = useAtomComponentState(
    viewBarSearchDraftComponentState,
  );

  const applyTypedValue = useDebouncedCallback((value: string) => {
    setAnyFieldFilterValue(value);
    setViewBarSearchDraft(null);
  }, 300);

  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } =
    useRemoveFocusItemFromFocusStackById();

  useEffect(
    () => () => {
      setViewBarSearchDraft(null);
      removeFocusItemFromFocusStackById({ focusId });
    },
    [focusId, removeFocusItemFromFocusStackById, setViewBarSearchDraft],
  );

  const handleFocus = () => {
    pushFocusItemToFocusStack({
      focusId,
      component: {
        type: FocusComponentType.TEXT_INPUT,
        instanceId: focusId,
      },
      globalHotkeysConfig: {
        enableGlobalHotkeysConflictingWithKeyboard: false,
      },
    });
  };

  const handleBlur = () => {
    applyTypedValue.flush();
    removeFocusItemFromFocusStackById({ focusId });
  };

  return (
    <StyledContainer>
      <SearchInput
        size="sm"
        value={viewBarSearchDraft ?? anyFieldFilterValue}
        placeholder={t`Search`}
        onChange={(event) => {
          setViewBarSearchDraft(event.target.value);
          applyTypedValue(event.target.value);
        }}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    </StyledContainer>
  );
};
