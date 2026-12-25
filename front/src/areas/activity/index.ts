import { type Area } from '~/areas/area';
import { soon } from '~/utils/soon';

const Timeline = soon(() => import('@/activities/timeline/Timeline'));
const mail = [{ type: 'mail', title: 'Mail', icon: 'IconMail' }];

const activity: Area = {
  blocks: {
    notes: soon(() => import('@/activities/notes/Notes')),
    tasks: soon(() => import('@/activities/tasks/Tasks')),
    timeline: Timeline,
    mail: Timeline,
  },
  tabs: { person: mail, company: mail, deal: mail },
};

export default activity;
