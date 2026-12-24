import { HeadlessEngineCommandWrapperEffect } from '@/command-menu-item/engine-command/components/HeadlessEngineCommandWrapperEffect';
import { useHeadlessCommandContextApi } from '@/command-menu-item/engine-command/hooks/useHeadlessCommandContextApi';
import { type Button } from '~/areas/area';

export const AreaButtonCommand = ({ usePress }: Button) => {
  const here = useHeadlessCommandContextApi();
  const press = usePress();

  return (
    <HeadlessEngineCommandWrapperEffect execute={async () => press(here)} />
  );
};
