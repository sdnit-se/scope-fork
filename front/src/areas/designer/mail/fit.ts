import { t } from '../lib/text.ts';
import { bodyOf, lookOf } from './document.ts';
import { MOBILE } from './look.ts';
import type { Doc, Follower, FontId, Look, Net, Page, Part, PartType, Section } from './model.ts';

// Whether every part has room, as in `server/designer/sheet.blood`, which has the last word. `server/designer/room.json` holds what both agree on.

export type Stop = { part: Part; phone: boolean; email: string | undefined };

/** How wide a phone is that everything has to fit on. */
const PHONE = 360;

/** The widest letter of each typeface, in thousandths of its size. That of the brand may be any of them one day. */
const WIDEST: Partial<Record<string, number>> = { helvetica: 1016, arial: 1016, verdana: 1272, trebuchet: 1016, georgia: 1127, times: 1000, courier: 601, inter: 1038 } satisfies Record<FontId, number>;

const letter = (font: string, size: number): number => Math.ceil(((WIDEST[font] ?? 1272) * size) / 1000);

/** What each network is called, in bold Arial, in thousandths of its size. */
const NET_WIDTH: Record<Net, number> = { linkedin: 4114, youtube: 4279, instagram: 4785, facebook: 4672, web: 5060 };

/** The narrowest that a part can be, on a computer and on a phone. */
function least(part: Part, page: Page): [number, number] {
  const both = (width: number): [number, number] => [width, width];

  if (part.type === 'spacer') return [0, 0];

  const air = 2 * (part.box?.px ?? 0);
  const box = air + 2 * (part.box && 'bw' in part.box ? (part.box.bw ?? 0) : 0);

  switch (part.type) {
    case 'heading': {
      const size = part.size ?? { 1: page.h1, 2: page.h2, 3: Math.floor((page.h2 * 82 + 50) / 100) }[part.level];
      const wide = (one: number) => box + letter(page.headFont, one) + Math.ceil(((part.spacing ?? 1) * one) / 100);

      return [wide(size), wide(Math.min(size, MOBILE.heading))];
    }
    case 'text': {
      const size = part.size ?? page.text;

      return both(box + letter(page.textFont, size) + (part.text?.some((block) => block.list) ? Math.ceil((size * 13) / 10) : 0));
    }
    case 'image':
      return both(box + 1);
    case 'video':
      return both(Math.max(box + 1, air + letter(page.textFont, 14)));
    case 'button': {
      const [size, inner] = ({ s: [13, 14], m: [14, 20], l: [16, 26] } as const)[part.size ?? 'm'];

      return both(air + 4 + 2 * inner + letter(page.headFont, size) + ((part.look ?? page.btnLook) === 'raised' ? 4 : 0));
    }
    case 'social':
      return both(box + part.nets.reduce((sum, net) => sum + 10 + (part.badge === 'plain' ? Math.ceil((NET_WIDTH[net] * Math.max(Math.floor((part.size * 9) / 20), 12)) / 1000) : part.size), 0));
    case 'quote':
      return both(box + 22 + letter(page.headFont, 19));
    case 'consultant':
      return both(box + 38 + Math.max(letter(page.headFont, 16), 40));
    case 'event':
      return both(box + 46 + Math.max(76 + letter(page.textFont, 15), 36 + letter(page.headFont, 14)));
    case 'logo':
      return both(air + letter('helvetica', part.size));
    case 'footer':
      return both(air + letter(page.textFont, part.size));
    case 'divider':
      return both(air);
  }
}

/** The room in each column, on a computer and on a phone. */
function rooms(section: Section, page: Page, framed: boolean): [number, number][] {
  const frame = framed ? 2 * page.frameW : 0;
  const side = section.px ?? page.sectionX;
  const gap = Math.floor((section.gap ?? page.gap) / 2);
  const [computer, phone] = [Math.max(0, page.width - frame - 2 * side), Math.max(0, PHONE - frame - 2 * Math.min(side, MOBILE.side))];
  const total = section.cols.reduce((sum, col) => sum + col.share, 0);
  const shares = section.cols.map((col) => Math.floor((col.share * 10_000) / total));
  const last = shares.length - 1;

  shares[last] = 10_000 - shares.slice(0, last).reduce((sum, share) => sum + share, 0);

  return shares.map((share, at) => {
    const gaps = gap * (Number(at > 0) + Number(at < last));
    const room = (whole: number) => Math.max(0, Math.floor((whole * share) / 10_000) - gaps);

    return [room(computer), section.keepMobile && last > 0 ? room(phone) : phone];
  });
}

export function misfitsIn({ page, header, footer }: Look, body: readonly Section[], email?: string): Stop[] {
  const stops = (section: Section, framed: boolean): Stop[] => {
    const room = rooms(section, page, framed);

    return section.cols.flatMap((col, at) =>
      col.parts.flatMap((part) => {
        const [[computer, phone], [wide, narrow]] = [least(part, page), room[at] ?? [0, 0]];

        return computer > wide || (phone > narrow && !section.hideMobile) ? [{ part, phone: computer <= wide, email }] : [];
      }),
    );
  };

  return [...(header ? stops(header, false) : []), ...body.flatMap((one) => stops(one, true)), ...stops(footer, false)];
}

export function newMisfit(before: Doc, after: Doc, followers: readonly Follower[]): Stop | undefined {
  const [was, now] = [lookOf(before), lookOf(after)];
  const theirs = was.page === now.page && was.header === now.header && was.footer === now.footer ? [] : followers;

  const fresh = (sections: readonly Section[], old: readonly Section[], email?: string) => {
    const kept = misfitsIn(was, old);

    return misfitsIn(now, sections, email).find((stop) => !kept.some((one) => one.part.id === stop.part.id));
  };

  return fresh(bodyOf(after), bodyOf(before)) ?? theirs.map((one) => fresh(one.sections, one.sections, one.name)).find((stop) => stop !== undefined);
}

const THE = {
  heading: t('the heading'),
  text: t('the text'),
  image: t('the picture'),
  button: t('the button'),
  divider: t('the divider'),
  spacer: t('the spacer'),
  social: t('the social links'),
  video: t('the video'),
  consultant: t('the consultant card'),
  event: t('the event box'),
  quote: t('the quote'),
  logo: t('the logo'),
  footer: t('the footer text'),
} as const satisfies Record<PartType, string>;

export type Stopped = 'line' | 'link' | 'more' | 'grey' | 'change' | 'stored';

export function say(stop: Stop, at: Stopped): string {
  const [the, phone] = [THE[stop.part.type], stop.phone ? ` ${t('on a phone')}` : ''];
  const part = stop.email === undefined ? the : t('{part} in the email {email}', { part: the, email: stop.email });
  const where = phone || ` ${t('in the column')}`;

  const said = {
    line: () => t('The column cannot get narrower, because then {part} would not fit{where}.', { part, where: phone }),
    link: () => t('Another link does not fit{where}.', { where }),
    more: () => t('No more, because then {part} would not fit{where}.', { part, where: phone }),
    grey: () => t('What is grey cannot be chosen, because then {part} would not fit{where}.', { part, where: phone }),
    change: () => t('That does not work, because then {part} would not fit{where}.', { part, where: phone }),
    stored: () => t('The email does not look like this when it is sent, because {part} does not fit{where}. Make the column wider or the part smaller.', { part, where }),
  } satisfies Record<Stopped, () => string>;

  return said[at]();
}
