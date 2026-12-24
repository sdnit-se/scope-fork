import { t } from '../lib/text.ts';
import type { IconName } from '../ui/icons.ts';
import { type Page, type Part, type PartOf, type PartType, newId } from './model.ts';

type Kind<Type extends PartType> = {
  name: string;
  icon: IconName;
  group: 'basic' | 'brand' | 'design';
  start: Omit<PartOf<Type>, 'id'>;
  words: readonly (keyof PartOf<Type>)[];
  follows: readonly (keyof PartOf<Type>)[];
  box: 'frame' | 'air' | null;
  flush: boolean;
};

export const KINDS = {
  heading: { name: t('Heading'), icon: 'heading', group: 'basic', start: { type: 'heading', level: 2 }, words: ['text'], follows: ['size', 'color', 'case'], box: 'frame', flush: false },
  text: { name: t('Text'), icon: 'align-left', group: 'basic', start: { type: 'text' }, words: ['text'], follows: ['size', 'color', 'lh'], box: 'frame', flush: false },
  image: { name: t('Picture'), icon: 'photo', group: 'basic', start: { type: 'image', width: 100, align: 'center' }, words: ['src', 'alt', 'link', 'crop'], follows: [], box: 'frame', flush: true },
  button: { name: t('Button'), icon: 'hand-click', group: 'basic', start: { type: 'button', align: 'left' }, words: ['label', 'link'], follows: ['look', 'bg', 'color', 'radius'], box: 'air', flush: false },
  divider: { name: t('Divider'), icon: 'separator-horizontal', group: 'basic', start: { type: 'divider', thick: 1, width: 100, line: 'solid' }, words: [], follows: [], box: 'air', flush: false },
  spacer: { name: t('Spacer'), icon: 'spacing-vertical', group: 'basic', start: { type: 'spacer', h: 32 }, words: [], follows: [], box: null, flush: true },
  social: { name: t('Social links'), icon: 'share', group: 'basic', start: { type: 'social', nets: ['linkedin', 'youtube', 'web'], look: 'dark', size: 32, align: 'center' }, words: [], follows: [], box: 'frame', flush: false },
  video: { name: t('Video'), icon: 'player-play', group: 'basic', start: { type: 'video' }, words: ['src', 'alt', 'link'], follows: [], box: 'frame', flush: true },
  consultant: { name: t('Consultant card'), icon: 'id-badge-2', group: 'brand', start: { type: 'consultant' }, words: ['role', 'skills', 'when', 'label', 'link'], follows: ['hue', 'bc'], box: 'frame', flush: false },
  event: { name: t('Event box'), icon: 'calendar-event', group: 'brand', start: { type: 'event' }, words: ['when', 'where', 'seats', 'label', 'link'], follows: ['bc', 'btnBg'], box: 'frame', flush: false },
  quote: { name: t('Customer quote'), icon: 'quote', group: 'brand', start: { type: 'quote' }, words: ['text', 'who'], follows: ['accent'], box: 'frame', flush: false },
  logo: { name: t('Logo'), icon: 'tag', group: 'design', start: { type: 'logo', size: 22, align: 'left' }, words: [], follows: [], box: 'air', flush: true },
  footer: { name: t('Footer text'), icon: 'layout-bottombar', group: 'design', start: { type: 'footer', align: 'center', size: 12 }, words: [], follows: [], box: 'air', flush: true },
} satisfies { [Type in PartType]: Kind<Type> };

export const isPartType = (type: string): type is PartType => Object.hasOwn(KINDS, type);

export const PART_TYPES = Object.keys(KINDS).filter(isPartType);

type ValuesOf<Type extends PartType> = Partial<Omit<PartOf<Type>, 'id' | 'type'>>;

export type PartSeed = { [Type in PartType]: { type: Type; values?: ValuesOf<Type> } }[PartType];

export function newPart<Type extends PartType>(type: Type, values?: ValuesOf<Type>): PartOf<Type>;
export function newPart<Type extends PartType>(type: Type, values: ValuesOf<Type> = {}): Part {
  return { ...structuredClone(KINDS[type].start), ...values, id: newId() };
}

export type Resolved<Of extends Part> = Of & { [Key in (typeof KINDS)[Of['type']]['follows'][number] & keyof Of]-?: NonNullable<Of[Key]> };

const headingSize = (level: PartOf<'heading'>['level'], page: Page) => (level === 1 ? page.h1 : level === 2 ? page.h2 : Math.round(page.h2 * 0.82));

export const RESOLVED = {
  heading: (part, page) => ({ ...part, size: part.size ?? headingSize(part.level, page), color: part.color ?? page.headColor, case: part.case ?? page.headCase }),
  text: (part, page) => ({ ...part, size: part.size ?? page.text, color: part.color ?? page.textColor, lh: part.lh ?? page.lh }),
  button: (part, page) => ({ ...part, look: part.look ?? page.btnLook, bg: part.bg ?? page.btnBg, color: part.color ?? ((part.look ?? page.btnLook) === 'outline' ? page.textColor : page.btnColor), radius: part.radius ?? page.btnRadius }),
  consultant: (part) => ({ ...part, hue: part.hue ?? '@accent', bc: part.bc ?? '@ink' }),
  event: (part, page) => ({ ...part, bc: part.bc ?? '@ink', btnBg: part.btnBg ?? page.btnBg }),
  quote: (part) => ({ ...part, accent: part.accent ?? '@accent2' }),
} satisfies { [Type in 'heading' | 'text' | 'button' | 'consultant' | 'event' | 'quote']: (part: PartOf<Type>, page: Page) => Resolved<PartOf<Type>> };

export const followed = (type: PartType): readonly string[] => KINDS[type].follows;

export const strays = (part: Part): boolean => Object.entries(part).some(([key, value]) => followed(part.type).includes(key) && value !== null && value !== undefined);

export const boxOf = (part: Part): NonNullable<PartOf<'heading'>['box']> => ('box' in part ? (part.box ?? {}) : {});

export function airOf(part: Part, page: Page) {
  const usual = KINDS[part.type].flush ? 0 : page.partY;
  const box = boxOf(part);

  return { pt: box.pt ?? usual, pb: box.pb ?? usual };
}
