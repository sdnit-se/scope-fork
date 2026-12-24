import { type Area } from '~/areas/area';

/** Every area, found by its folder. */
export const areas: Area[] = Object.values(
  import.meta.glob<Area>('./*/index.ts', { eager: true, import: 'default' }),
);
