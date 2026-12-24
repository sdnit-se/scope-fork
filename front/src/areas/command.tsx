import { HeadlessEngineCommandWrapperEffect } from '@/command-menu-item/engine-command/components/HeadlessEngineCommandWrapperEffect';
import { useHeadlessCommandContextApi } from '@/command-menu-item/engine-command/hooks/useHeadlessCommandContextApi';
import { type Button } from '~/areas/area';
import { areaButton } from '~/areas/buttons';

const Press = ({ usePress }: Button) => {
  const here = useHeadlessCommandContextApi();
  const press = usePress();

  return (
    <HeadlessEngineCommandWrapperEffect execute={async () => press(here)} />
  );
};

/** What runs when an area's button is pressed, or nothing if no area has a button with that name. */
export const areaCommand = (name: string) => {
  const button = areaButton(name);

  return button && <Press {...button} />;
};
