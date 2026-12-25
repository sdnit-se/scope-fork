import { type Found, type Selection, type Target, bodyOf, bodyRange, duplicatePart, duplicateSection, fixed, fresh, held, locate, lookOf, patchPage, patchPart, patchSection, placePart, placeSection, removePart, removeSection, roleOf, sectionOf, sectionsOf, settle, wordless } from './document.ts';
import { type Stop, type Stopped, misfitsIn, newMisfit, say } from './fit.ts';
import { type History, begin, record, redo, undo } from './history.ts';
import { type PartSeed, newPart } from './kinds.ts';
import { type Brand, type Design, type DesignRef, type Doc, type Draft, type Follower, type Look, type Page, type Part, type SavedSection, type Section, column, limits, section } from './model.ts';

export type Fresh = ({ kind: 'part' } & PartSeed) | { kind: 'layout'; ratio: readonly number[] } | { kind: 'saved'; saved: SavedSection };

export type Following = { look: Look; design: DesignRef | null };

export class Editor {
  readonly kind: Doc['kind'];
  #history: History<Doc>;
  #following: Following | undefined;
  readonly doc: Doc;
  selection: Selection;
  lastPicked: Selection;
  device = $state<'dator' | 'mobil'>('dator');
  brand: Brand;
  designs: Design[];
  followers = $state.raw<Follower[]>([]);
  said = $state.raw<{ words: string; list: boolean }>();
  readonly misfits: Stop[];
  #trial: { stop: Stop | undefined } | undefined;
  onchange: () => void = () => {};

  constructor(doc: Doc, brand: Brand, designs: Design[]) {
    this.kind = doc.kind;
    this.#history = $state.raw(begin(doc));
    this.#following = $state.raw(doc.kind === 'email' ? { look: doc.look, design: doc.design } : undefined);
    this.selection = $state.raw({ layer: 'page' });
    this.lastPicked = $state.raw({ layer: 'page' });
    this.brand = $state.raw(brand);
    this.designs = $state.raw(designs);
    this.doc = $derived.by(() => {
      const present = this.#history.present;

      return present.kind === 'email' && this.#following ? { ...present, ...this.#following } : present;
    });
    this.misfits = $derived(misfitsIn(lookOf(this.doc), bodyOf(this.doc)));
  }

  get draft(): Draft {
    return this.#history.present;
  }

  get canUndo(): boolean {
    return this.#history.past.length > 0;
  }

  get canRedo(): boolean {
    return this.#history.future.length > 0;
  }

  get mobile(): boolean {
    return this.device === 'mobil';
  }

  get design(): Design | undefined {
    return this.designs.find((each) => each.id === this.#following?.design?.id);
  }

  get found(): Found | undefined {
    return this.selection.layer !== 'page' && this.selection.part !== undefined ? locate(this.doc, this.selection.part) : undefined;
  }

  get section(): Section | undefined {
    return this.selection.layer === 'page' ? undefined : sectionOf(this.doc, this.selection.section);
  }

  follow(now: Following): void {
    if (this.#following && JSON.stringify(now) !== JSON.stringify(this.#following)) {
      this.#following = now;
      this.select(this.selection);
    }
  }

  change(proposed: Doc, group?: string, select?: Selection, list = false): void {
    if (this.#trial) return void (this.#trial.stop = this.misfit(proposed));

    const kept = held(proposed);

    if (!kept.ok) return void (this.said = { words: kept.why, list });

    const next = kept.doc;

    if (next === this.doc || next.kind !== this.kind) {
      if (select) this.select(select);

      return;
    }

    const stop = this.misfit(next);

    if (stop) return void (this.said = { words: say(stop, 'change'), list });

    this.said = undefined;
    this.#history = record(this.#history, next, group, Date.now());
    this.select(select ?? this.selection);
    this.onchange();
  }

  misfit(proposed: Doc): Stop | undefined {
    return newMisfit(this.doc, proposed, this.followers);
  }

  attempt(act: () => void, at: Stopped): string | undefined {
    this.#trial = { stop: undefined };

    try {
      act();

      return this.#trial.stop && say(this.#trial.stop, at);
    } finally {
      this.#trial = undefined;
    }
  }

  undo(): void {
    this.#step(undo(this.#history));
  }

  redo(): void {
    this.#step(redo(this.#history));
  }

  #step(history: History<Doc>): void {
    if (history === this.#history) return;

    [this.#history, this.said] = [history, undefined];
    this.select(this.selection);
    this.onchange();
  }

  select(selection: Selection): void {
    const next = settle(this.doc, selection);

    if (JSON.stringify(next) !== JSON.stringify(this.selection)) [this.selection, this.lastPicked, this.said] = [next, next.layer === 'page' ? this.lastPicked : next, undefined];
  }

  selectOut(): void {
    if (this.selection.layer === 'part') this.select({ layer: 'section', section: this.selection.section, part: this.selection.part });
    else if (this.selection.layer === 'section') this.select({ layer: 'page' });
  }

  patch(part: Part, group?: string): void {
    this.change(patchPart(this.doc, part), group ?? `set:${part.id}`);
  }

  patchSection(next: Section, group?: string): void {
    this.change(patchSection(this.doc, next), group ?? `set:${next.id}`);
  }

  patchPage(next: Page, group?: string): void {
    this.change(patchPage(this.doc, next), group ?? 'set:page');
  }

  make(what: Fresh): { part: Part } | { section: Section } {
    if (what.kind === 'part') return { part: newPart(what.type, what.values) };

    if (what.kind === 'saved') return { section: (this.kind === 'design' ? wordless : fresh)(what.saved.content) };

    return { section: section(what.ratio.map((share) => ({ ...column(), share: share * limits.Share.usual }))) };
  }

  land(what: { part: Part } | { section: Section }, target: Target, list = false): void {
    if ('part' in what) {
      this.change(placePart(this.doc, what.part, target), undefined, { layer: 'part', section: '', part: what.part.id }, list);
    } else if (target.at === 'section') {
      this.change(placeSection(this.doc, what.section, target.index), undefined, { layer: 'section', section: what.section.id }, list);
    }
  }

  add(what: Fresh): void {
    const made = this.make(what);
    const doc = this.doc;
    const found = this.found;
    const at = this.section;
    const own = at !== undefined && roleOf(doc, at.id) === 'body';
    const after = own ? sectionsOf(doc).findIndex((each) => each.id === at.id) + 1 : bodyRange(doc).to;

    if ('section' in made) return this.land(made, { at: 'section', index: after }, true);

    if (found && this.selection.layer === 'part' && !fixed(doc, found.section.id)) return this.land(made, { at: 'in', section: found.section.id, column: found.ci, index: found.pi + 1 }, true);

    const empty = at && !fixed(doc, at.id) ? at.cols.findIndex((col) => col.parts.length === 0) : -1;

    this.land(made, at && empty >= 0 ? { at: 'in', section: at.id, column: empty, index: 0 } : { at: 'section', index: after }, true);
  }

  duplicate(): void {
    const copied = this.selection.layer === 'part' ? duplicatePart(this.doc, this.selection.part) : this.selection.layer === 'section' ? duplicateSection(this.doc, this.selection.section) : undefined;

    if (!copied) return;

    this.change(copied.doc, undefined, this.selection.layer === 'part' ? { layer: 'part', section: this.selection.section, part: copied.id } : { layer: 'section', section: copied.id });
  }

  remove(): void {
    // Then nothing is marked, or a second press would take its section.
    if (this.selection.layer === 'part') this.change(removePart(this.doc, this.selection.part), undefined, { layer: 'page' });
    else if (this.selection.layer === 'section') this.change(removeSection(this.doc, this.selection.section));
  }

  get empty(): boolean {
    return bodyOf(this.doc).length === 0;
  }
}
