import { lazy } from 'react';

import { type Area } from '~/areas/area';

const activity: Area = {
  blocks: {
    notes: lazy(() => import('@/activities/notes/Notes')),
    tasks: lazy(() => import('@/activities/tasks/Tasks')),
    timeline: lazy(() => import('@/activities/timeline/Timeline')),
  },
};

export default activity;
