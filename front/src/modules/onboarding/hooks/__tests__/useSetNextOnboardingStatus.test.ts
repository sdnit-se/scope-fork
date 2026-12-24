import { act, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { Provider as JotaiProvider } from 'jotai';

import { currentUserState } from '@/auth/states/currentUserState';
import { currentUserWorkspaceState } from '@/auth/states/currentUserWorkspaceState';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { useSetNextOnboardingStatus } from '@/onboarding/hooks/useSetNextOnboardingStatus';
import { type OnboardingStepHistoryEffect } from '@/onboarding/types/OnboardingStepHistoryEffect';
import { isWelcomeAnimationVisibleState } from '@/onboarding/states/isWelcomeAnimationVisibleState';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';

import { OnboardingStatus } from '~/generated-metadata/graphql';
import {
  mockCurrentWorkspace,
  mockedUserData,
} from '~/testing/mock-data/users';

const Wrapper = ({ children }: { children: React.ReactNode }) =>
  createElement(JotaiProvider, { store: jotaiStore }, children);

type RenderHooksOptions = {
  withOneWorkspaceMember?: boolean;
  stepHistoryEffect?: OnboardingStepHistoryEffect;
  isWorkspaceCreator?: boolean;
};

const renderHooks = (
  onboardingStatus: OnboardingStatus | null,
  {
    withOneWorkspaceMember = true,
    stepHistoryEffect = 'leaveUnchanged',
    isWorkspaceCreator = true,
  }: RenderHooksOptions = {},
) => {
  const { result } = renderHook(
    () => {
      const [currentUser, setCurrentUser] = useAtomState(currentUserState);
      const setCurrentUserWorkspace = useSetAtomState(
        currentUserWorkspaceState,
      );
      const setCurrentWorkspace = useSetAtomState(currentWorkspaceState);
      const setNextOnboardingStatus = useSetNextOnboardingStatus();
      const isWelcomeAnimationVisible = useAtomStateValue(
        isWelcomeAnimationVisibleState,
      );
      return {
        currentUser,
        setCurrentUser,
        setCurrentWorkspace,
        setCurrentUserWorkspace,
        setNextOnboardingStatus,
        isWelcomeAnimationVisible,
      };
    },
    {
      wrapper: Wrapper,
    },
  );
  act(() => {
    result.current.setCurrentUser({
      ...mockedUserData,
      onboardingStatus,
      isWorkspaceCreator,
    });
    result.current.setCurrentUserWorkspace(mockedUserData.currentUserWorkspace);
    result.current.setCurrentWorkspace({
      ...mockCurrentWorkspace,
      workspaceMembersCount: withOneWorkspaceMember ? 1 : 2,
    });
  });
  act(() => {
    result.current.setNextOnboardingStatus({ stepHistoryEffect });
  });
  return {
    nextOnboardingStatus: result.current.currentUser?.onboardingStatus,
    previousOnboardingStatus:
      result.current.currentUser?.previousOnboardingStatus,
    isWelcomeAnimationVisible: result.current.isWelcomeAnimationVisible,
  };
};

describe('useSetNextOnboardingStatus', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    resetJotaiStore();
  });

  it('should sync emails right after workspace activation', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.WORKSPACE_ACTIVATION,
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.SYNC_EMAIL);
    expect(isWelcomeAnimationVisible).toBe(false);
  });

  it('should create profile after syncing emails', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.SYNC_EMAIL,
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.PROFILE_CREATION);
    expect(isWelcomeAnimationVisible).toBe(false);
  });

  it('should invite the team right after profile creation', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.PROFILE_CREATION,
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.INVITE_TEAM);
    expect(isWelcomeAnimationVisible).toBe(false);
  });

  it('should complete after profile creation when more than 1 workspaceMember exist', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.PROFILE_CREATION,
      {
        withOneWorkspaceMember: false,
      },
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.COMPLETED);
    expect(isWelcomeAnimationVisible).toBe(true);
  });

  it('should complete after inviting the team', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.INVITE_TEAM,
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.COMPLETED);
    expect(isWelcomeAnimationVisible).toBe(true);
  });

  it('should complete after booking a call', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.BOOK_CALL,
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.COMPLETED);
    expect(isWelcomeAnimationVisible).toBe(true);
  });

  it('should not show the welcome animation when the onboarding was already completed', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.COMPLETED,
    );
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.COMPLETED);
    expect(isWelcomeAnimationVisible).toBe(false);
  });

  it('should not show the welcome animation when the onboarding status is unknown', () => {
    const { nextOnboardingStatus, isWelcomeAnimationVisible } =
      renderHooks(null);
    expect(nextOnboardingStatus).toEqual(OnboardingStatus.COMPLETED);
    expect(isWelcomeAnimationVisible).toBe(false);
  });

  it('should show the welcome animation after the last step', () => {
    const { isWelcomeAnimationVisible } = renderHooks(
      OnboardingStatus.INVITE_TEAM,
    );
    expect(isWelcomeAnimationVisible).toBe(true);
  });

  it('should make the left step the one to go back to when it was reversible', () => {
    const { previousOnboardingStatus } = renderHooks(
      OnboardingStatus.SYNC_EMAIL,
      { stepHistoryEffect: 'recordAsReversible' },
    );
    expect(previousOnboardingStatus).toEqual(OnboardingStatus.SYNC_EMAIL);
  });

  it('should keep the earlier reversible step when the left step was not reversible', () => {
    const { previousOnboardingStatus } = renderHooks(
      OnboardingStatus.SYNC_EMAIL,
      { stepHistoryEffect: 'leaveUnchanged' },
    );
    expect(previousOnboardingStatus).toBeUndefined();
  });

  it('should drop every step to go back to after an irreversible step', () => {
    const { previousOnboardingStatus } = renderHooks(
      OnboardingStatus.INVITE_TEAM,
      { stepHistoryEffect: 'clearAfterIrreversibleStep' },
    );
    expect(previousOnboardingStatus).toBeNull();
  });

  it('should still sync emails when the server status landed before advancing', () => {
    jotaiStore.set(currentUserState.atom, {
      ...mockedUserData,
      onboardingStatus: OnboardingStatus.WORKSPACE_ACTIVATION,
    });
    jotaiStore.set(currentWorkspaceState.atom, {
      ...mockCurrentWorkspace,
      workspaceMembersCount: 1,
    });

    const { result } = renderHook(() => useSetNextOnboardingStatus(), {
      wrapper: Wrapper,
    });

    const advanceCapturedBeforeActivation = result.current;

    act(() => {
      jotaiStore.set(currentUserState.atom, {
        ...mockedUserData,
        onboardingStatus: OnboardingStatus.SYNC_EMAIL,
      });
      advanceCapturedBeforeActivation({ stepHistoryEffect: 'leaveUnchanged' });
    });

    expect(jotaiStore.get(currentUserState.atom)?.onboardingStatus).toEqual(
      OnboardingStatus.SYNC_EMAIL,
    );
  });
});
