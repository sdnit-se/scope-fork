import { type Area } from '~/areas/area';
import { soon } from '~/utils/soon';

export default {
  blocks: { files: soon(() => import('./Files')) },
} satisfies Area;
