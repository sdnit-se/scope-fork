import { lazy } from 'react';

import { type Area } from '~/areas/area';

const area: Area = {
  addresses: [
    {
      address: '/settings/experience',
      page: lazy(() =>
        import('~/pages/settings/profile/appearance/components/SettingsExperience').then(
          ({ SettingsExperience }) => ({ default: SettingsExperience }),
        ),
      ),
    },
    {
      address: '/settings/profile',
      page: lazy(() =>
        import('./Profile').then(({ Profile }) => ({ default: Profile })),
      ),
    },
  ],
};

export default area;
