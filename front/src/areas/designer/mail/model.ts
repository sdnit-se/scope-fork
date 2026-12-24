import type { Id } from 'scope';

import { t } from '../lib/text.ts';

/** `#rrggbb`, or one of the brand's own: `@ink`, `@paper`, `@accent`, `@button`, `@accent2`. */
export type Colour = string;

/** A picture by the SHA-256 of its bytes. */
export type Sha = string;

type Paint = Colour | null;

export type Align = 'left' | 'center' | 'right';

export type FontId = 'helvetica' | 'arial' | 'verdana' | 'trebuchet' | 'georgia' | 'times' | 'courier' | 'inter';

export type FontChoice = FontId | '@head' | '@text';

export type Net = 'linkedin' | 'youtube' | 'instagram' | 'facebook' | 'web';

export type FieldId = 'firstName' | 'company' | 'title' | 'ownerName' | 'month' | 'bookingLink';

export type FieldValues = { [Field in FieldId]?: string | null };

export type Marks = { bold: boolean; italic: boolean; link: string | null };

export type Inline = { t: 'text'; text: string; marks: Marks } | { t: 'field'; field: FieldId; fallback: string; marks: Marks } | { t: 'break' };

export type Block = { list: boolean; inline: Inline[] };

type Air = { pt?: number | null; pb?: number | null; px?: number };

type Frame = Air & { bg?: Paint; bw?: number; bc?: Paint; br?: number };

export type Crop = { of: Sha; x: number; y: number; w: number; h: number };

type ButtonLook = 'fill' | 'outline' | 'boxed' | 'raised';

type LineHeight = 'tight' | 'normal' | 'airy';

type Case = 'none' | 'upper';

type Link = string | null;

type Parts = {
  heading: { box?: Frame; text?: Inline[]; level: 1 | 2 | 3; align?: Align | null; size?: number | null; color?: Paint; case?: Case | null; spacing?: number | null };
  text: { box?: Frame; text?: Block[]; align?: Align | null; size?: number | null; lh?: LineHeight | null; color?: Paint };
  image: { box?: Frame; src?: Sha | null; alt?: string; link?: Link; width: number; align?: Align; radius?: number; crop?: Crop | null };
  button: { box?: Air; label?: string; link?: Link; align?: Align; size?: 's' | 'm' | 'l'; full?: boolean; look?: ButtonLook | null; bg?: Paint; color?: Paint; radius?: number | null };
  divider: { box?: Air; color?: Paint; thick: number; width: number; line?: 'solid' | 'dashed' | 'dotted'; align?: Align };
  spacer: { h: number };
  social: { box?: Frame; nets: Net[]; look?: 'dark' | 'accent' | 'light'; badge?: 'round' | 'plain'; size: number; align?: Align };
  video: { box?: Frame; src?: Sha | null; alt?: string; link?: Link; radius?: number };
  consultant: { box?: Frame; role?: string; skills?: string; when?: string; label?: string; link?: Link; hue?: Paint; bc?: Paint };
  event: { box?: Frame; when?: string; where?: string; seats?: string; label?: string; link?: Link; bc?: Paint; btnBg?: Paint };
  quote: { box?: Frame; text?: Inline[]; who?: string; accent?: Paint };
  logo: { box?: Air; size: number; align?: Align; tone?: 'dark' | 'light' };
  footer: { box?: Air; align?: Align; size: number; color?: Paint };
};

export type PartType = keyof Parts;

export type PartOf<Type extends PartType> = Type extends PartType ? { id: string; type: Type } & Parts[Type] : never;

export type Part = PartOf<PartType>;

export type Column = { id: string; share: number; parts: Part[] };

export type Section = { id: string; cols: Column[]; bg?: Paint; img?: Sha | null; pt?: number | null; pb?: number | null; px?: number | null; gap?: number | null; hideMobile?: boolean; keepMobile?: boolean };

export type Page = {
  width: 560 | 600 | 640;
  outer: Colour;
  outerY: number;
  bg: Colour;
  frameW: number;
  frameColor: Colour;
  headFont: string;
  textFont: string;
  headWeight: 400 | 600 | 700 | 800;
  headCase: Case;
  h1: number;
  h2: number;
  text: number;
  lh: LineHeight;
  headColor: Colour;
  textColor: Colour;
  linkColor: Colour;
  linkUnderline: boolean;
  btnBg: Colour;
  btnColor: Colour;
  btnRadius: number;
  btnLook: ButtonLook;
  btnBold: boolean;
  sectionY: number;
  sectionX: number;
  gap: number;
  partY: number;
};

export type Look = { page: Page; header?: Section | null; footer: Section };

export type DesignContent = Look & { starter: Section[] };

export type EmailContent = { subject: string; preheader: string; sections: Section[] };

export type Brand = {
  name: string;
  colors: { ink: Colour; paper: Colour; accent: Colour; button: Colour; accent2: Colour };
  headFont: FontId;
  textFont: FontId;
  logo?: Sha | null;
  sender: string;
  why: string;
  unsub: string;
  prefs: string;
  preferencesUrl: string;
  social?: { [Of in Net]?: string | null };
};

export type BrandColourId = keyof Brand['colors'];

export type Design = { id: Id; name: string; content: DesignContent };

/** The design that a mail follows, and how many do. */
export type DesignRef = { id: Id; name: string; usedBy?: number };

/** A mail that follows a design. */
export type Follower = { name: string; sections: Section[] };

export type SavedSection = { id: Id; name: string; content: Section };

/** What the server puts for what a page does not say. */
const PAGE: Page = {
  width: 600, outer: '@paper', outerY: 0, bg: '#ffffff', frameW: 0, frameColor: '@ink',
  headFont: '@head', textFont: '@text', headWeight: 700, headCase: 'none', h1: 30, h2: 21, text: 16, lh: 'normal',
  headColor: '@ink', textColor: '@ink', linkColor: '@ink', linkUnderline: true,
  btnBg: '@button', btnColor: '@ink', btnRadius: 4, btnLook: 'fill', btnBold: true,
  sectionY: 24, sectionX: 32, gap: 24, partY: 6,
};

type Kept = Partial<Omit<DesignContent, 'page' | 'footer'>> & { page?: Partial<Page>; footer: Section };

/** A design with everything that it does not say itself. */
export const wholeDesign = (kept: unknown): DesignContent => {
  const { page, ...rest } = kept as Kept;

  return { starter: [], ...rest, page: { ...PAGE, ...page } };
};

export const wholeEmail = (kept: unknown): EmailContent => ({ subject: '', preheader: '', sections: [], ...(kept as Partial<EmailContent>) });

export const blankDesign = (): DesignContent =>
  wholeDesign({ page: { outer: '#f4f4f2' }, footer: { id: 'footer', bg: '#f4f4f2', pt: 20, pb: 28, cols: [{ id: 'footer-col', share: 1, parts: [{ id: 'footer-text', type: 'footer', align: 'center', size: 12 }] }] } });

/** How little and how much there may be of what somebody can choose. The server says the same in `server/designer/sheet.blood`. */
export const limits = {
  BadgeSize: { min: 20, max: 48 },
  BodySize: { min: 13, max: 20 },
  ButtonRadius: { min: 0, max: 28 },
  Color: { max: 7 },
  ColumnGap: { min: 0, max: 48 },
  Columns: { min: 1, max: 4 },
  CropSide: { min: 80, max: 1000 },
  DividerWidth: { min: 10, max: 100 },
  FieldLine: { max: 500 },
  FooterSize: { min: 10, max: 15 },
  FrameRadius: { min: 0, max: 32 },
  FrameWidth: { min: 0, max: 6 },
  H1Size: { min: 20, max: 48 },
  H2Size: { min: 16, max: 32 },
  HeadingSize: { min: 10, max: 56 },
  ImageRadius: { min: 0, max: 200 },
  ImageWidth: { min: 20, max: 100 },
  LetterSpacing: { min: 0, max: 30 },
  Line: { max: 500 },
  LineThickness: { min: 1, max: 8 },
  LinkUrl: { max: 2000 },
  LogoSize: { min: 14, max: 40 },
  Name: { max: 200 },
  PageFrame: { min: 0, max: 4 },
  PageSpace: { min: 0, max: 64 },
  PartSide: { min: 0, max: 48 },
  PartSpace: { min: 0, max: 64 },
  SectionSide: { min: 0, max: 64 },
  SectionSpace: { min: 0, max: 80 },
  Share: { min: 1, max: 1200, usual: 100 },
  SpacerHeight: { min: 4, max: 120 },
  TextSize: { min: 12, max: 24 },
  Thousandth: { max: 1000 },
  UsualPartSpace: { min: 0, max: 32 },
  VideoRadius: { min: 0, max: 40 },
} as const;

export type EmailDoc = { kind: 'email'; name: string; content: EmailContent; look: Look; design: DesignRef | null };

export type DesignDoc = { kind: 'design'; name: string; content: DesignContent };

export type Doc = EmailDoc | DesignDoc;

export type Draft = { name: string; content: EmailContent | DesignContent };

export const FONTS = {
  helvetica: { name: 'Helvetica', css: 'Helvetica, Arial, sans-serif' },
  arial: { name: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  verdana: { name: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
  trebuchet: { name: 'Trebuchet', css: "'Trebuchet MS', Helvetica, sans-serif" },
  georgia: { name: 'Georgia', css: "Georgia, 'Times New Roman', serif" },
  times: { name: 'Times', css: "'Times New Roman', Times, serif" },
  courier: { name: 'Courier', css: "'Courier New', Courier, monospace" },
  inter: { name: 'Inter', css: 'Inter, Arial, Helvetica, sans-serif' },
} as const satisfies Record<FontId, { name: string; css: string }>;

export const FONT_IDS = ['helvetica', 'arial', 'verdana', 'trebuchet', 'georgia', 'times', 'courier', 'inter'] as const satisfies readonly FontId[];

export const NET_IDS = ['linkedin', 'youtube', 'instagram', 'facebook', 'web'] as const satisfies readonly Net[];

export const BRAND_COLOURS = [
  { id: 'ink', name: t('Text and frames') },
  { id: 'paper', name: t('Background') },
  { id: 'accent', name: t('Accent') },
  { id: 'button', name: t('Buttons') },
  { id: 'accent2', name: t('Second accent') },
] as const satisfies readonly { id: BrandColourId; name: string }[];

export const FIELDS = [
  { id: 'firstName', name: t('First name'), fallback: () => t('there'), inText: true },
  { id: 'company', name: t('Company'), fallback: () => t('your company'), inText: true },
  { id: 'title', name: t('Title'), fallback: () => '', inText: true },
  { id: 'ownerName', name: t('Our contact person'), fallback: (brand: Brand) => brand.name, inText: true },
  { id: 'month', name: t('Month'), fallback: () => '', inText: true },
  { id: 'bookingLink', name: t('Link to book a meeting'), fallback: () => '', inText: false },
] as const satisfies readonly { id: FieldId; name: string; fallback: (brand: Brand) => string; inText: boolean }[];

export const fieldOf = (id: string) => FIELDS.find((field) => field.id === id);

export type Recipient = { id: string; name: string; mail: string; values: FieldValues };

export const RECIPIENTS: readonly Recipient[] = [
  { id: 'anna', name: 'Anna Bergqvist', mail: 'anna.bergqvist@nordkraft.example', values: { firstName: 'Anna', company: 'Nordkraft AB', title: t('IT manager'), ownerName: 'Stefan Holm', month: t('November') } },
  { id: 'omar', name: 'Omar Lind', mail: 'omar.lind@granlund.example', values: { firstName: 'Omar', company: 'Granlund Bygg', title: t('Head of development'), ownerName: 'Malin Ek', month: t('November') } },
  { id: 'utan', name: t('A contact without a first name'), mail: 'info@granit.example', values: { company: 'Granit & Co', month: t('November') } },
];

export const newId = (): string => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

export const column = (...parts: Part[]): Column => ({ id: newId(), share: limits.Share.usual, parts });

export const section = (cols: Column[], values: Partial<Omit<Section, 'id' | 'cols'>> = {}): Section => ({ id: newId(), cols, ...values });

export type Role = 'header' | 'footer' | 'body';

export const SECTION_NAMES = { header: t('Header'), footer: t('Footer'), body: t('Section') } as const satisfies Record<Role, string>;
