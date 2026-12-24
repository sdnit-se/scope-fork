import { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconArchive, IconFileExport, IconFileImport } from 'twenty-ui/icon';

import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { type Area } from '~/areas/area';
import { useExport } from '~/areas/sheets/useExport';
import { PermissionFlagType } from '~/generated-metadata/graphql';

export default {
  addresses: [
    { address: '/import/:kind', page: lazy(() => import('./Import')) },
    {
      address: '/settings/everything',
      page: lazy(() => import('./Everything')),
      may: PermissionFlagType.WORKSPACE,
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Take everything with you',
      Icon: IconArchive,
      address: '/settings/everything',
    },
  ],
  buttons: [
    {
      name: 'sheets.export',
      label: 'Export',
      Icon: IconFileExport,
      place: 'kind',
      group: 'view',
      usePress: useExport,
    },
    {
      name: 'sheets.export-selected',
      label: 'Export',
      Icon: IconFileExport,
      place: 'records',
      usePress: useExport,
    },
    {
      name: 'sheets.import',
      label: 'Import',
      Icon: IconFileImport,
      place: 'kind',
      when: ({ objectMetadataItem }) =>
        objectMetadataItem.isUICreatable === true,
      usePress: () => {
        const navigate = useNavigate();
        const { closeSidePanelMenu } = useSidePanelMenu();

        return ({ objectMetadataItem }) => {
          closeSidePanelMenu();
          navigate(`/import/${objectMetadataItem?.nameSingular}`);
        };
      },
    },
  ],
} satisfies Area;
