import { useCloseAnyOpenDropdown } from '@/ui/layout/dropdown/hooks/useCloseAnyOpenDropdown';

export const useExecuteTasksOnAnyLocationChange = () => {
  const { closeAnyOpenDropdown } = useCloseAnyOpenDropdown();

  // Tasks here must be idempotent: this can run several times per location change.
  return { executeTasksOnAnyLocationChange: closeAnyOpenDropdown };
};
