import { t } from '../lib/text.ts';
import { BRAND_COLOURS, type Brand, type BrandColourId, type Colour, FONTS, type FontId, type Page, type Part, type Section } from './model.ts';
import { bodyText, isEmpty, lineText, wordsOf } from './richtext.ts';

const brandColour = (value: string): BrandColourId | undefined => BRAND_COLOURS.find((one) => `@${one.id}` === value)?.id;

export function colour(value: Colour | null | undefined, brand: Brand): string {
  if (value === undefined || value === null || value === '') return '';

  const named = brandColour(value);

  return value.startsWith('@') ? (named ? brand.colors[named] : '#000000') : value;
}

export function colourName(value: Colour | null | undefined, brand: Brand): string {
  if (value === undefined || value === null || value === '') return t('None');

  return value.startsWith('@') ? (BRAND_COLOURS.find((one) => `@${one.id}` === value)?.name ?? value) : colour(value, brand).toUpperCase();
}

const isFont = (choice: string): choice is FontId => choice in FONTS;

/**
 * The colour that somebody typed or pasted the code of, with or without its #, or nothing when it is none. Three signs are one too, but while
 * somebody `types` they are the beginning of six.
 */
export function colourIn(text: string, types = false): string | undefined {
  const code = text.trim().toLowerCase().replace(/^#/, '');

  if (!types && /^[0-9a-f]{3}$/.test(code)) return `#${code.replace(/./g, '$&$&')}`;

  return /^[0-9a-f]{6}$/.test(code) ? `#${code}` : undefined;
}

export const fontOf = (choice: string, brand: Brand) => FONTS[choice === '@head' ? brand.headFont : choice === '@text' ? brand.textFont : isFont(choice) ? choice : brand.textFont];

const channels = (hex: string): number[] => {
  const digits = hex.replace('#', '').padEnd(6, 'f');

  return [0, 2, 4].map((at) => Number.parseInt(digits.slice(at, at + 2), 16));
};

export function over(top: string, under: string, percent: number): string {
  const [above, below] = [channels(top), channels(under)];

  return `#${above.map((channel, at) => Math.round((channel * percent + (below[at] ?? 255) * (100 - percent)) / 100).toString(16).padStart(2, '0')).join('')}`;
}

export function isLight(hex: string): boolean {
  const [red = 1, green = 1, blue = 1] = channels(hex)
    .map((channel) => channel / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.4;
}

export const LINE_HEIGHT = { tight: 1.35, normal: 1.55, airy: 1.8 } as const;

export const BUTTON_LOOKS = [
  { value: 'fill', label: t('Filled'), filled: true, boxed: false, raised: false },
  { value: 'outline', label: t('Outline'), filled: false, boxed: false, raised: false },
  { value: 'boxed', label: t('Box'), filled: true, boxed: true, raised: false },
  { value: 'raised', label: t('Raised'), filled: true, boxed: true, raised: true },
] as const satisfies readonly { value: Page['btnLook']; label: string; filled: boolean; boxed: boolean; raised: boolean }[];

export const buttonLook = (look: Page['btnLook']) => BUTTON_LOOKS.find((each) => each.value === look) ?? BUTTON_LOOKS[0];

export const BUTTON_SIZE = { s: { font: 13, padding: '8px 14px' }, m: { font: 14, padding: '11px 20px' }, l: { font: 16, padding: '14px 26px' } } as const;

export const MOBILE = { width: 375, side: 20, between: 16, small: 280, heading: 34 } as const;

export function sectionAir(part: Section, page: Page, mobile = false) {
  const side = part.px ?? page.sectionX;

  return { pt: part.pt ?? page.sectionY, pb: part.pb ?? page.sectionY, px: mobile ? Math.min(MOBILE.side, side) : side, gap: part.gap ?? page.gap };
}

export function percents(part: Section): number[] {
  const total = part.cols.reduce((sum, col) => sum + col.share, 0);
  const widths = part.cols.map((col) => Math.floor((col.share * 10_000) / total));

  return widths.map((width, at) => (at === widths.length - 1 ? 10_000 - widths.slice(0, -1).reduce((sum, one) => sum + one, 0) : width) / 100);
}

export function columnWidths(part: Section, page: Page, body: boolean): number[] {
  const air = sectionAir(part, page);
  const inner = page.width - (body ? 2 * page.frameW : 0) - 2 * air.px;

  return percents(part).map((percent, at) => Math.floor((inner * Math.round(percent * 100)) / 10_000) - (at > 0 ? Math.floor(air.gap / 2) : 0) - (at < part.cols.length - 1 ? Math.floor(air.gap / 2) : 0));
}

export const CARD_PAPER = '#fffdf8';

export const LABEL = { consultant: t('email: Book a call'), event: t('email: Sign up') } as const;

export const STAND_IN = {
  h1: t('The heading goes here'),
  h2: t('A subheading'),
  h3: t('A small heading'),
  text: t("The email's text goes here. The words are written in each email. What you see here is only an example of how the text looks in the design's font, size and colour."),
  button: t("The button's text"),
  quote: t('A quote from a customer goes here.'),
  who: t('Name, title'),
  role: t("The consultant's role"),
  skills: t('Skills'),
  when: t('Available from'),
  eventWhen: t('Day and time'),
  eventWhere: t('Place'),
  eventSeats: t('Number of seats'),
} as const;

export const PROMPT = {
  heading: t('Write a heading'),
  text: t('Write your text here'),
  button: t("The button's text"),
  quote: t('Write the quote'),
  who: t('Who said it?'),
  role: t('Role'),
  skills: t('Skills'),
  when: t('Available from'),
  eventWhen: t('Day and time'),
  eventWhere: t('Place'),
  eventSeats: t('Number of seats'),
} as const;

export const NETS = {
  linkedin: { name: 'LinkedIn', badge: 'in' },
  youtube: { name: 'YouTube', badge: '▶' },
  instagram: { name: 'Instagram', badge: 'ig' },
  facebook: { name: 'Facebook', badge: 'f' },
  web: { name: t('email: Website'), badge: 'w' },
} as const;

export function examplePicture(brand: Brand): string {
  const { ink, paper, accent, button, accent2 } = brand.colors;
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675"><rect width="1200" height="675" fill="${paper}"/><circle cx="880" cy="230" r="86" fill="${button}"/><path d="M0 675 L300 290 L520 540 L760 230 L1200 675 Z" fill="${accent}"/><path d="M0 675 L220 460 L420 610 L640 410 L900 630 L1040 520 L1200 675 Z" fill="${ink}"/><circle cx="250" cy="170" r="34" fill="${accent2}"/></svg>`;

  return `data:image/svg+xml,${encodeURIComponent(drawing)}`;
}

export function firstWords(section: Section): string {
  for (const part of section.cols.flatMap((col) => col.parts)) {
    const words = part.type === 'text' ? wordsOf(bodyText(part.text).rich) : part.type === 'heading' || part.type === 'quote' ? wordsOf(lineText(part.text).rich) : 'role' in part ? (part.role ?? '') : 'label' in part ? (part.label ?? '') : '';
    const line = words.split('\n')[0]?.trim() ?? '';

    if (line !== '') return line.length > 34 ? `${line.slice(0, 32)}…` : line;
  }

  return section.cols.length > 1 ? t('Section with {columns} columns', { columns: section.cols.length }) : t('Section');
}

export const says = (part: Part): boolean =>
  part.type === 'heading' || part.type === 'quote' ? !isEmpty(lineText(part.text).rich) : part.type === 'text' ? !isEmpty(bodyText(part.text).rich) : part.type === 'button' ? Boolean(part.label) : part.type === 'consultant' ? Boolean(part.role || part.skills || part.when) : part.type === 'event' ? Boolean(part.when || part.where || part.seats) : part.type !== 'social' || part.nets.length > 0;
