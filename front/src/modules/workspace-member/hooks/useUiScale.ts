import { useCallback } from 'react';
import { scope } from 'scope';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { persistedUiScaleStepState } from '@/ui/theme/states/persistedUiScaleStepState';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { isDefined } from 'twenty-shared/utils';
import { doNotTranslate } from 'twenty-shared/i18n';
import { type UiScale } from '@/ui/theme/types/UiScale';

export const useUiScale = () => {
  const [currentWorkspaceMember, setCurrentWorkspaceMember] = useAtomState(
    currentWorkspaceMemberState,
  );
  const [persistedUiScaleStep, setPersistedUiScaleStep] = useAtomState(
    persistedUiScaleStepState,
  );

  const uiScaleStep =
    currentWorkspaceMember?.uiScale ??
    persistedUiScaleStep ??
    doNotTranslate('Default');

  const setUiScaleStep = useCallback(
    async (step: UiScale) => {
      if (!isDefined(currentWorkspaceMember)) {
        return;
      }

      setPersistedUiScaleStep(step);
      setCurrentWorkspaceMember((current) => {
        if (!isDefined(current)) {
          return current;
        }
        return {
          ...current,
          uiScale: step,
        };
      });
      await scope.act('profile.change', {
        size: step === 'Default' ? '' : step.toLowerCase(),
      });
    },
    [
      currentWorkspaceMember,
      setCurrentWorkspaceMember,
      setPersistedUiScaleStep,
    ],
  );

  return { uiScaleStep, setUiScaleStep };
};
