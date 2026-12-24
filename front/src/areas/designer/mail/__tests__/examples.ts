import { newPart } from '../kinds.ts';
import { type DesignDoc, type EmailDoc, type Look, type Page, type Section, column, section } from '../model.ts';
import { type Block, type Inline, type Marks, PLAIN } from '../richtext.ts';

export const run = (text: string, marks: Partial<Marks> = {}): Inline => ({ t: 'text', text, marks: { ...PLAIN, ...marks } });

export const para = (...inline: Inline[]): Block => ({ list: false, inline });

export const item = (...inline: Inline[]): Block => ({ list: true, inline });

export const PAGE: Page = {
  width: 600,
  outer: '@paper',
  outerY: 0,
  bg: '#ffffff',
  frameW: 0,
  frameColor: '@ink',
  headFont: '@head',
  textFont: '@text',
  headWeight: 700,
  headCase: 'none',
  h1: 28,
  h2: 21,
  text: 16,
  lh: 'normal',
  headColor: '@ink',
  textColor: '@ink',
  linkColor: '@ink',
  linkUnderline: true,
  btnBg: '@button',
  btnColor: '@ink',
  btnRadius: 4,
  btnLook: 'fill',
  btnBold: true,
  sectionY: 24,
  sectionX: 32,
  gap: 24,
  partY: 6,
};

export const look = (values: Partial<Look> = {}): Look => ({ page: PAGE, header: section([column(newPart('logo'))]), footer: section([column(newPart('footer'))]), ...values });

export const emailDoc = (body: Section[], around: Look = look()): EmailDoc => ({ kind: 'email', name: 'November', content: { subject: 'Subject', preheader: '', sections: body }, look: around, design: { id: 'd1', name: 'Newsletter' } });

export const designDoc = (starter: Section[] = [], around: Look = look()): DesignDoc => ({ kind: 'design', name: 'Newsletter', content: { ...around, starter } });
