import { type ComponentType } from 'react';
import { type Kind } from 'scope';
import { type IconComponent } from 'twenty-ui/icon';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { type CommandMenuContextApi } from '@/command-menu-item/types/CommandMenuContextApi';
import { type Block } from '@/records/page/layout';
import { type Row } from '@/records/values';
import { type PermissionFlagType } from '~/types/old';

/**
 * What an area adds to the program. `index.ts` in the area's folder exports one as its default, and no other file names
 * the area. `sv.json` beside it holds the Swedish words by the English ones they stand for: `{ "Ponds": "Dammar" }`.
 * That goes for everything the area puts in `t`, for what `word` is asked, and for new texts in the old screens it changes.
 * What the server calls something, such as `Stage`, is asked of `word`, and may be another word here than in the old screens.
 *
 * Every `index.ts` is part of the first page that loads, so name pages and blocks with `lazy(() => import(...))`, or with `soon` when
 * everybody comes to them each day.
 */
export type Area = {
  addresses?: Address[];
  settings?: SettingsLine[];
  /** What shows a block on the page of a record, by the block's type, such as `notes`. Its title stands above it already. */
  blocks?: Record<string, ComponentType<BlockProps>>;
  /** Tabs with one block each on the page of a kind that nobody has arranged one for, by the kind. */
  tabs?: Record<string, { type: string; title: string; icon: string }[]>;
  /** Asked for each time where they depend on something, such as the kinds of record that there are. */
  buttons?: Button[] | (() => Button[]);
};

/** What a block is given: what the page keeps of it, and the record whose page it stands on. */
export type BlockProps = {
  block: Block;
  kind: Kind;
  row: Row;
  /** Given while somebody arranges the page, to a block that is written in where it stands. */
  onBlock?: (next: Partial<Block>) => void;
};

/** A page and where it is. It comes before an old page with the same address. */
export type Address = {
  /** From the root, such as `/ponds/:id`. Under `/settings/` the page is shown among the settings. */
  address: `/${string}`;
  page: ComponentType;
  /** The right somebody needs. Without it they are sent to their profile, and a line in Settings is not shown. */
  may?: PermissionFlagType;
  /** The kind of record that it shows, such as `form`. Whoever may not see that is not led to it by any menu, and reads there that there is no such page. */
  sees?: string;
  /** What it is called, and the name of its icon, when people go to it by itself and may put it in the menu. */
  named?: { label: string; icon: string };
  /** Its title in the panel beside a list or a record, for a page that can also be opened there. */
  beside?: string;
  /** Whether it can be moved from that panel to the whole window, since it holds nothing half written that would be lost. */
  widens?: boolean;
};

/** A line in the menu of Settings that leads to one of the area's addresses. */
export type SettingsLine = {
  group: 'user' | 'workspace';
  label: string;
  Icon: IconComponent;
  address: `/settings/${string}`;
};

/** A button above lists and records, also found in the command menu. */
export type Button = {
  /** Its own among all buttons, such as `pond.fill`. */
  name: string;
  label: string;
  /** What it is called where that says which kind of record is on the screen. */
  says?: (here: CommandMenuContextApi) => string;
  Icon: IconComponent;
  /** Always there, there with a kind of record on the screen, or there with records selected or one opened. */
  place: 'everywhere' | 'kind' | 'records';
  /** The only kind of record it is for, such as `company`. */
  kind?: string;
  /** Under which words it stands in the list that Ctrl+K opens, when not under those of its place: with what is done to the whole list when
   * nothing is selected in it, what finds, what makes, or what leads somewhere. */
  group?: 'view' | 'find' | 'make' | 'go';
  /** The keys that press it, one after the other, each with those held down with it: `[['G'], ['P']]` or `[['⇧', 'F']]`. The first kind
   * works everywhere and the second where the button is in sight. */
  keys?: string[][];
  when?: (here: CommandMenuContextApi) => boolean;
  /** Whether it stands above the page and not only in the menu. */
  shown?: boolean;
  /** The text on it there, such as `Fill`. Without one it is only its icon. */
  text?: string;
  /** Where it stands there, counted from the right. Without one it comes after those that have one, in the order of the areas. */
  at?: number;
  /** Whether it is what one comes to that page to do, and is filled. */
  isMain?: boolean;
  /** Whether it opens something further in the list, which an arrow tells. */
  opens?: boolean;
  /** Asked before it is done, for what cannot be taken back. */
  asks?: (here: HeadlessCommandContextApi) => {
    title: string;
    text: string;
    does: string;
  };
  /** A hook that gives what pressing does. The button rests until that is over, and an error is told to the person. */
  usePress: () => (here: HeadlessCommandContextApi) => unknown;
};
