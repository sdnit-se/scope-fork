import { IconPencil } from 'twenty-ui/icon';

import { useEnterLayoutCustomizationMode } from '@/layout-customization/hooks/useEnterLayoutCustomizationMode';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { type Area } from '~/areas/area';

const useArrange = () => {
  const { closeSidePanelMenu } = useSidePanelMenu();
  const { enterLayoutCustomizationMode } = useEnterLayoutCustomizationMode();

  return () => {
    closeSidePanelMenu();
    enterLayoutCustomizationMode();
  };
};

export default {
  buttons: [
    {
      name: 'records.arrange',
      label: 'Edit layout',
      Icon: IconPencil,
      place: 'everywhere',
      usePress: useArrange,
      when: (here) => here.permissionFlags.LAYOUTS && !here.isInSidePanel,
    },
  ],
} satisfies Area;
