import { lazy } from 'react';

import { type Area } from '~/areas/area';

const Timeline = lazy(() => import('@/activities/timeline/Timeline'));
const mail = [{ type: 'mail', title: 'Mail', icon: 'IconMail' }];

const activity: Area = {
  blocks: {
    notes: lazy(() => import('@/activities/notes/Notes')),
    tasks: lazy(() => import('@/activities/tasks/Tasks')),
    timeline: Timeline,
    mail: Timeline,
  },
  tabs: { person: mail, company: mail, deal: mail },
};

export default activity;
