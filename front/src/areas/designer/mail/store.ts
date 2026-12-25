import { type Id, type Operations, type Refusal, Refused, type Row, type Step, scope } from 'scope';

import { both, groupsNow, viewOf, withinShown } from '@/lists/view';
import { kindOf } from '@/records/kinds';
import { word } from '~/areas/word';

import { has, t } from '../lib/text.ts';
import { fresh } from './document.ts';
import { type Brand, type Design, type DesignContent, type Doc, type EmailContent, type FieldValues, type Follower, type SavedSection, type Section, type Sha, blankDesign, wholeDesign, wholeEmail } from './model.ts';

export type Kind = 'email' | 'design';

/** What each is called on the server. */
const KIND = { email: 'draft', design: 'design' } as const satisfies Record<Kind, string>;

export type No = { ok: false; code: Refusal['code']; field: string | undefined; message: string };

export type Outcome<Body> = { ok: true; body: Body } | No;

type Gives<Name extends keyof Operations> = Operations[Name]['gives'];

function no(error: unknown): No {
  if (!(error instanceof Refused)) throw error;

  const { code, field, sentence } = error.refusal;

  return { ok: false, code, field: field ?? undefined, message: has(sentence) ? t(sentence as 'Mail') : code === 'forbidden' ? t('You may not do this.') : word(sentence) };
}

const tried = <Body>(ask: Promise<Body>): Promise<Outcome<Body>> => ask.then((body) => ({ ok: true, body }), no);

/** Asks, and asks again when something that the answer rests on has changed. What it gives back stops that. */
const watched = <Body>(ask: () => Promise<{ body: Body; rests: string[] }>, show: (answer: Outcome<Body>) => void): (() => void) =>
  scope.watch(
    ask,
    ({ body }) => show({ ok: true, body }),
    (error) => show(no(error)),
  );

// ── Writing ──

/** A mail or a design as a window opens it. */
export type Opened = { doc: Doc; trashed: boolean; revision: number; state: State; ground: Ground | null; followers: Follower[] };

export type State = 'draft' | 'scheduled' | 'going' | 'sent' | 'stopped';

async function opened(kind: Kind, id: Id): Promise<{ body: Opened; rests: string[] }> {
  const steps: Step[] = [{ do: 'draft.open', with: { kind: KIND[kind], id } }];

  if (kind === 'email') steps.push({ do: 'find', with: { kind: 'draft', fields: ['state'], where: { field: 'id', is: id } } });

  const { answers } = await scope.call(steps);
  const now: Gives<'draft.open'> = answers[0];
  const state: State = answers[1]?.rows[0]?.state ?? 'draft';
  const { name, trashed, revision } = now;
  const doc: Doc =
    kind === 'design'
      ? { kind, name, content: wholeDesign(now.content) }
      : { kind, name, content: wholeEmail(now.content), look: wholeDesign(now.look), design: now.design ? { id: now.design, name: now.design_name ?? '', usedBy: now.used_by } : null };

  return {
    body: { doc, trashed, revision, state, ground: (now.ground ?? null) as Ground | null, followers: now.followers.map((one) => ({ name: one.name, sections: one.sections as Section[] })) },
    // A mail that is sent or stopped follows its design no more, or again.
    rests: ['draft', 'design', 'mailing', ...(answers[1]?.rests ?? [])],
  };
}

export const watchOpen = (kind: Kind, id: Id, show: (answer: Outcome<Opened>) => void) => watched(() => opened(kind, id), show);

/** What a window has beside what is written: the brand, all designs and the kept sections. */
export type Around = { brand: BrandKept; designs: Design[]; sections: SavedSection[] };

export type BrandKept = { id: Id; kit: Brand };

const DESIGNS: Step = { do: 'find', with: { kind: 'design', fields: ['name', 'content'], order: ['name'], limit: 2000 } };

const BRAND: Step = { do: 'find', with: { kind: 'brand', fields: ['kit'], limit: 1 } };

const design = ({ id, name, content }: Row<'design', 'name' | 'content'>): Design => ({ id, name: name ?? '', content: wholeDesign(content) });

/** What all these answers rest on. */
const restsOf = (answers: { rests: string[] }[]) => answers.flatMap(({ rests }) => rests);

async function around(): Promise<{ body: Around; rests: string[] }> {
  const { answers } = await scope.call([BRAND, DESIGNS, { do: 'find', with: { kind: 'section', fields: ['name', 'content'], order: ['name'], limit: 2000 } }]);

  const [brand, designs, sections] = answers;

  return { body: { brand: brand.rows[0], designs: designs.rows.map(design), sections: sections.rows }, rests: restsOf(answers) };
}

export const watchAround = (show: (answer: Outcome<Around>) => void) => watched(around, show);

/** Which window wrote it, and how many times that one had. The browser keeps it in this form until it is saved. */
export type Write = { revision: number; saveId: { editor: string; sequence: number }; name: string; content: EmailContent | DesignContent };

const written = (kind: Kind, id: Id, { revision, saveId, name, content }: Write): Operations['draft.save']['with'] => ({ kind: KIND[kind], id, revision, ...saveId, name, content });

/** The most that a browser sends for a page that is gone. */
const OUTLIVES_PAGE = 60_000;

export const save = (kind: Kind, id: Id, write: Write): Promise<Outcome<{ revision: number }>> => tried(scope.act('draft.save', written(kind, id, write)).then(({ answer }) => answer));

/** The last save of a page that closes, which nobody waits for. What does not arrive is in the browser still. */
export function saveLast(kind: Kind, id: Id, write: Write): void {
  const body = JSON.stringify({ id: crypto.randomUUID(), steps: [{ do: 'draft.save', with: written(kind, id, write) }] });

  void fetch('/do', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: new Blob([body]).size < OUTLIVES_PAGE }).catch(() => {});
}

/** Has a mail follow another design, or none, unless somebody else has saved it since. */
export const follow = (id: Id, write: Write, to: Id | null): Promise<Outcome<{ revision: number }>> =>
  tried(
    scope
      .call([{ do: 'draft.save', with: written('email', id, write) }, { do: 'change', with: { changes: [{ kind: 'draft', id, set: { design: to } }] } }, { do: 'draft.open', with: { kind: 'draft', id } }])
      .then(({ answers }) => ({ revision: (answers[2] as Gives<'draft.open'>).revision })),
  );

function made<K extends 'draft' | 'design' | 'section'>(kind: K, set: Parameters<typeof scope.make<K>>[1]): Promise<Outcome<Id>> {
  const id = crypto.randomUUID();

  return tried(scope.make(kind, set, id).then(() => id));
}

export const makeDesign = (name: string, content: DesignContent) => made('design', { name, content });

/** A new mail, which begins with the empty sections of its design. */
export const makeEmail = (of?: Id, starter: Section[] = []) => made('draft', { name: t('New email'), design: of ?? null, content: { subject: '', preheader: '', sections: starter.map(fresh) } });

export async function copyOf(doc: Doc, name = t('Copy of {name}', { name: doc.name }), ground?: Ground | null): Promise<Outcome<Id>> {
  if (doc.kind === 'design') return made('design', { name, content: doc.content });

  const copy = await made('draft', { name, content: doc.content, design: doc.design?.id ?? null, ground: ground ?? null });

  // No new mail follows a design that is archived.
  return !copy.ok && copy.field === 'design' && doc.design ? { ...copy, message: t('The design {name} is archived, and the copy would lose its look. Take the design back from the archive first.', { name: doc.design.name }) } : copy;
}

/** A copy of one in a list, which does not know of a design that is archived. */
export async function duplicate({ id, doc }: Line, name: string): Promise<Outcome<Id>> {
  if (doc.kind === 'design') return copyOf(doc, name);

  const now = await tried(opened('email', id));

  return now.ok ? copyOf(now.body.body.doc, name, now.body.body.ground) : now;
}

export const keepSection = (name: string, content: Section) => made('section', { name, content });

/** Into the archive, or back out of it. */
export const archive = (kind: Kind | 'section', id: Id, trash: boolean) => tried(scope.change([{ kind: kind === 'section' ? kind : KIND[kind], id, trash }]));

export const history = (id: Id) => tried(scope.act('design.history', { design: id }).then(({ answer }) => answer.versions.map((one) => ({ ...one, content: wholeDesign(one.content) }))));

export type Version = { revision: number; name: string; content: DesignContent; until: string };

export const saveBrand = (id: Id, kit: Brand, seen: Brand) => tried(scope.set('brand', id, { kit }, { kit: seen }).then(() => ({ revision: 0, kit })));

// ── The first page ──

/** A mail or a design as a list shows it. */
export type Line = { id: Id; name: string; doc: Doc; at: string; state: State; ground: Ground | null; usedBy: number };

export type Start = { brand: BrandKept; emails: Line[]; designs: Line[]; archived: { emails: Line[]; designs: Line[] } };

type DraftRow = Row<'draft', 'name' | 'design' | 'content' | 'ground' | 'state' | 'changed_at' | 'made_at'>;

type DesignRow = Row<'design', 'name' | 'content' | 'changed_at' | 'made_at'>;

export const watchStart = (show: (answer: Outcome<Start>) => void) =>
  watched(
    async () => {
      const [drafts, designs] = [
        { kind: 'draft', fields: ['name', 'design', 'content', 'ground', 'state', 'changed_at', 'made_at'], limit: 2000 },
        { kind: 'design', fields: ['name', 'content', 'changed_at', 'made_at'], order: ['name'], limit: 2000 },
      ];
      const { answers } = await scope.call([BRAND, { do: 'find', with: drafts }, { do: 'find', with: { ...drafts, trashed: true } }, { do: 'find', with: designs }, { do: 'find', with: { ...designs, trashed: true } }]);
      const [brand, live, old, looks, oldLooks] = answers.map(({ rows }) => rows) as [BrandKept[], DraftRow[], DraftRow[], DesignRow[], DesignRow[]];
      const every = new Map([...looks, ...oldLooks].map((one) => [one.id, design(one)]));
      const line = (one: DraftRow | DesignRow, doc: Doc): Line => ({ id: one.id, name: doc.name, doc, at: one.changed_at ?? one.made_at ?? '', state: 'draft', ground: null, usedBy: 0 });
      const email = (one: DraftRow): Line => {
        const of = every.get(one.design?.id ?? '');

        return { ...line(one, { kind: 'email', name: one.name ?? '', content: wholeEmail(one.content), look: of?.content ?? blankDesign(), design: of ?? null }), state: one.state ?? 'draft', ground: one.ground };
      };
      const look = (one: DesignRow): Line => ({ ...line(one, { kind: 'design', ...design(one) }), usedBy: live.filter((each) => each.design?.id === one.id && (each.state ?? 'draft') === 'draft').length });
      const newest = (rows: DraftRow[]) => rows.map(email).sort((first, second) => second.at.localeCompare(first.at));

      return { body: { brand: brand[0]!, emails: newest(live), designs: looks.map(look), archived: { emails: newest(old), designs: oldLooks.map(look) } }, rests: restsOf(answers) };
    },
    show,
  );

// ── Pictures ──

export type Picture = { id: Sha; name: string };

export const pictureUrl = (id: Sha | null | undefined): string => (id ? `/platform/api/mail/assets/${id}` : '');

const WIDEST = 1440;

// Outlook on Windows shows no WebP.
const KEPT_AS_IS = ['image/png', 'image/jpeg'];

/** The picture as mail programs can show it, no wider than they do, or nothing when it is none. */
export async function prepared(file: Blob): Promise<Blob | undefined> {
  try {
    const bitmap = await createImageBitmap(file);

    if (bitmap.width <= WIDEST && KEPT_AS_IS.includes(file.type)) return file;

    const scale = Math.min(1, WIDEST / bitmap.width);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });

    const paper = canvas.getContext('2d');

    paper?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    // A JPEG is black where the picture lets what lies behind it through, as logos do.
    const seenThrough = paper?.getImageData(0, 0, canvas.width, canvas.height).data.some((value, at) => at % 4 === 3 && value < 255) ?? false;

    return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type === 'image/png' || seenThrough ? 'image/png' : 'image/jpeg', 0.88))) ?? undefined;
  } catch {
    return undefined;
  }
}

export const pictures = (): Promise<Outcome<Picture[]>> =>
  tried(scope.find('picture', { fields: ['sha', 'name'], where: { all: [{ field: 'name', empty: false }, { field: 'size', empty: false }] }, order: ['-made_at'], limit: 500 }).then(({ rows }) => rows.map(({ sha, name }) => ({ id: sha ?? '', name: name ?? '' }))));

/** As much of a picture as goes in one call. */
const PART = 600_000;

export function addPicture(picture: Blob, name?: string): Promise<Outcome<Picture>> {
  const called = name === undefined ? undefined : name.trim().slice(0, 200) || t('Picture');

  return tried(
    (async () => {
      const bytes = new Uint8Array(await picture.arrayBuffer());
      const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (one) => one.toString(16).padStart(2, '0')).join('');
      const parts = Math.max(1, Math.ceil(bytes.length / PART));

      for (let part = 0; part < parts; part += 1) {
        const data = btoa(Array.from(bytes.subarray(part * PART, (part + 1) * PART), (one) => String.fromCharCode(one)).join(''));
        const { answer } = await scope.act('picture.add', { sha, part, parts, data, ...(called !== undefined && { name: called }) });

        if (answer.whole) return { id: sha, name: answer.name ?? called ?? t('Picture') };
      }

      return { id: sha, name: called ?? t('Picture') };
    })(),
  );
}

// ── Looking and sending ──

export type Drawn = Gives<'draft.draw'>;

export const drawn = (kind: Kind, id: Id, values?: FieldValues) => tried(scope.act('draft.draw', { kind: KIND[kind], id, values }).then(({ answer }) => answer));

export type Ground = 'newsletter' | 'business';

export type Looked = Gives<'mailing.look'>;

type Reached = Looked['people'][number];

/** Why somebody on a list gets nothing. */
export type Reason = 'no_address' | 'bad_address' | 'twice' | 'stopped' | 'blocked' | 'no_consent' | 'said_no' | 'private' | 'candidate' | 'closed';

/** Who gets nothing, by why, the most first. */
export function reasonsIn(people: Reached[], ground: Ground): [Reason, Reached[]][] {
  const groups = new Map<Reason, Reached[]>();

  for (const person of people) {
    const why = person[ground] as Reason | undefined;

    if (why) groups.set(why, [...(groups.get(why) ?? []), person]);
  }

  return [...groups].sort(([, one], [, other]) => other.length - one.length);
}

/** What stands in the way of a mailing. `only_tests` only makes it smaller. */
type Stop = 'only_tests' | 'customers' | 'off' | 'under_way' | 'no_sender' | 'no_subject' | 'heavy';

export const stopsIn = ({ only_tests, stops }: Looked) => [...(typeof only_tests === 'number' ? ['only_tests'] : []), ...stops] as Stop[];

/** Who would get a mail now. With `set`, after choosing the list or the kind of mailing. */
export const look = (id: Id, set?: { list: Id } | { ground: Ground }): Promise<Outcome<Looked>> =>
  tried(scope.call([...(set ? [{ do: 'change', with: { changes: [{ kind: 'draft', id, set }] } }] : []), { do: 'mailing.look', with: { draft: id } }]).then(({ answers }) => answers.at(-1)));

export type List = { id: Id; name: string; view: boolean; byHand: boolean; people: number | undefined; at: string };

/** All lists, those that somebody has made here apart from those that came with an import. */
export const lists = (): Promise<Outcome<List[]>> =>
  tried(
    (async () => {
      const { answers } = await scope.call([
        { do: 'find', with: { kind: 'list', fields: ['name', 'view', 'changed_at', 'made_at', 'made_by', 'made_via'], limit: 2000 } },
        { do: 'total', with: { kind: 'listed', by: 'list' } },
        { do: 'find', with: { kind: 'view', fields: ['ask', 'groups'], where: { field: 'kind', is: 'person' }, limit: 2000 } },
        { do: 'kinds', with: {} },
      ]);
      const rows: Row<'list', 'name' | 'view' | 'changed_at' | 'made_at' | 'made_by' | 'made_via'>[] = answers[0].rows;
      const picked = new Map<Id, number>(answers[1].groups.map((one: { key: { id: Id } | null; count: number }) => [one.key?.id, one.count]));
      const person = kindOf(answers[3].kinds, 'person');
      const views = new Map((answers[2].rows as Parameters<typeof viewOf>[0][]).map((row) => [row.id, viewOf(row)]));
      // One view that cannot be counted says so in its own line only.
      const follows = async (id: Id) => {
        const view = views.get(id);
        if (!view || !person) return undefined;
        const where = both(view.ask.where, withinShown(person, { groups: groupsNow(person, view.groups) }));
        return scope.act('total', { kind: 'person', where }).then(
          ({ answer }) => (answer.groups as { count: number }[])[0]?.count ?? 0,
          () => undefined,
        );
      };
      const all = await Promise.all(
        rows.map(async ({ id, name, view, changed_at, made_at, made_by, made_via }): Promise<List> => ({ id, name: name ?? '', view: view !== null, byHand: made_by !== null && made_via === null, people: view === null ? (picked.get(id) ?? 0) : await follows(view.id), at: changed_at ?? made_at ?? '' })),
      );

      return all.sort((first, second) => second.at.localeCompare(first.at));
    })(),
  );

const SENT = ['name', 'subject', 'sender', 'sender_name', 'list_name', 'people', 'goes_at', 'state', 'gone', 'delivered', 'bounced', 'complained', 'left'] as const;

export type Sent = Row<'mailing', (typeof SENT)[number]>;

/** The last mailing of a mail, or nothing. Reports come for two weeks. */
export const watchSent = (id: Id, show: (answer: Outcome<Sent | undefined>) => void) =>
  watched(() => scope.find('mailing', { fields: [...SENT], where: { all: [{ field: 'draft', is: id }, { field: 'test', is: false }] }, order: ['-made_at'], limit: 1 }).then(({ rows, rests }) => ({ body: rows[0], rests })), show);

export const sentCopy = (mailing: Id) => tried(scope.act('mailing.shown', { mailing }).then(({ answer }) => answer));

export const send = (draft: Id, from: string, seen: string, at?: string) => tried(scope.act('mailing.write', { draft, from, seen, ...(at !== undefined && { at }) }));

export const move = (mailing: Id, at: string) => tried(scope.act('mailing.move', { mailing, at }));

export const stop = (mailing: Id) => tried(scope.act('mailing.stop', { mailing }));

export const sendTest = (draft: Id, to: string, from: string) => tried(scope.act('mailing.test', { draft, to, from }));

export const senderChoice = ({ name, address }: { name: string; address: string }) => ({ value: address, label: name ? `${name} <${address}>` : address });
