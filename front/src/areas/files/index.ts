import { type Area } from '~/areas/area';
import { soon } from '~/utils/soon';

export default {
  blocks: {
    files: soon(() => import('./Files')),
    preview: soon(() => import('./Preview')),
  },
  tabs: { file: [{ type: 'preview', title: 'Preview', icon: 'IconEye' }] },
} satisfies Area;
