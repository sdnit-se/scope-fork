<script module lang="ts">
  import { LOCALE, t } from '../lib/text.ts';

  type Box = { value: number; label: string; under: string };

  export { boxes, contacts, held };

  const contacts = (brand: string, company: string | null | undefined): string =>
    t('At the bottom it says, for example: “{line}” Next to it is the link to unsubscribe.', { line: company ? t("email: You get it as one of {brand}'s contacts at {company}", { brand, company }) : t("email: You get it as one of {brand}'s contacts", { brand }) });
</script>

<script lang="ts">
  import { relativeDay } from '../lib/format.ts';
  import { LISTS } from '../lib/route.ts';
  import Button from '../ui/Button.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import ItemList from '../ui/ItemList.svelte';
  import Notice from '../ui/Notice.svelte';
  import SearchField from '../ui/SearchField.svelte';
  import Skeleton from '../ui/Skeleton.svelte';
  import { type Ground, type List, type Looked, type Outcome, type Reason, lists as everyList, look, reasonsIn, stopsIn } from './store.ts';

  const GROUNDS: Ground[] = ['newsletter', 'business'];

  let { id, brand, locked, onback, onnext }: { id: string; brand: string; locked: boolean; onback: () => void; onnext: () => void } = $props();

  let lists = $state.raw<Outcome<List[]>>();

  let answer = $state.raw<Outcome<Looked>>();

  let reading = $state<string>();

  let search = $state('');

  let who = $state('');

  let open = $state<Reason>();

  let picked = $state<Ground>();

  let more = $state(false);

  let saving = $state(false);

  let asked = 0;

  let wanted: string | undefined;

  let queue = Promise.resolve<Outcome<Looked> | undefined>(undefined);

  /** Asks who gets it, after whatever was asked before. Only the last answer counts. */
  async function ask(set?: { list: string } | { ground: Ground }) {
    const mine = (asked += 1);

    if (set && 'list' in set) [reading, wanted] = [set.list, set.list];
    else if (set) [picked, saving] = [set.ground, true];

    open = undefined;
    // What was chosen is kept even when somebody goes on to choose something else.
    queue = queue.then(() => (mine === asked || set ? look(id, set) : undefined));

    const got = await queue;

    if (mine === asked) [answer, reading, picked, saving] = [got, undefined, undefined, false];
  }

  async function load() {
    lists = undefined;
    [lists] = await Promise.all([everyList(), ask()]);
  }

  void load();

  const upper = (text: string): string => text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1);

  const all = $derived(lists?.ok ? lists.body : []);

  const found = $derived(reading === undefined && answer?.ok ? answer.body : undefined);

  const chosen = $derived(reading ?? found?.list ?? undefined);

  const list = $derived(all.find((each) => each.id === chosen));

  const shown = $derived(all.filter((each) => each.name.toLocaleLowerCase(LOCALE).includes(search.trim().toLocaleLowerCase(LOCALE))));

  const split = $derived(!search.trim() && new Set(all.map((each) => each.byHand)).size > 1);

  const [first, later] = $derived(split ? [shown.filter((each) => each.byHand), shown.filter((each) => !each.byHand)] : [shown, []]);

  const refused = $derived(found?.refused ?? undefined);

  const ground = $derived(picked ?? ((found?.ground ?? undefined) as Ground | undefined));

  const people = $derived(found?.people ?? []);

  const getsOf = (each: Ground): number => people.filter((person) => !person[each]).length;

  const gets = $derived(ground && found ? getsOf(ground) : undefined);

  const reasons = $derived(ground ? reasonsIn(people, ground) : []);

  /** Why the next step has to wait. Nothing at all until it is known. */
  const hint = $derived(
    !found || !lists?.ok ? undefined
    : !found.list ? (all.length > 0 ? t('Choose a list first.') : undefined)
    : refused?.field === 'people' ? t('At most {count} people per send.', { count: found.most })
    : refused ? t('Choose another list.')
    : people.length === 0 ? t('The list is empty.')
    : !ground ? t('Choose what kind of mailing it is.')
    : gets === 0 ? t('Nobody in the list can get the email.')
    : '',
  );

  export const isSaving = () => saving || reading !== undefined;

  export const canReview = () => hint === '' && !saving;

  const about = (each: List): string => [each.people === undefined ? t('Number not known') : each.people === 0 ? t('Empty list') : t('{count} people', { count: each.people }), ...(each.view ? [t('follows a view')] : []), relativeDay(each.at)].join(' · ');

  const everyone = $derived.by(() => {
    const needle = who.trim().toLocaleLowerCase(LOCALE);

    return people.map((person, at) => ({ person, at })).filter(({ person }) => !needle || [person.name, person.email, person.company].some((field) => field?.toLocaleLowerCase(LOCALE).includes(needle)));
  });

  const named = (person: Looked['people'][number]): string => [person.name ?? t('Unknown'), person.email, person.company].filter(Boolean).join(' · ');
</script>

{#snippet numbers(list: Looked, reach: number | undefined)}
  {const listed = $derived(list.people.length)}
  <div class="totals">
    <div class="boxed"><b class="big num">{(reach ?? listed).toLocaleString(LOCALE)}</b> <span>{reach === undefined ? t('are in the list') : t('get the email')}</span> {#if reach !== undefined}<span class="hint">{t('of {count} in {name}', { count: listed, name: list.name ?? '' })}</span>{/if}</div>
    {#if reach !== undefined}<div class="boxed"><b class="big num">{(listed - reach).toLocaleString(LOCALE)}</b> <span>{t('do not get it')}</span> <span class="hint">{t('They notice nothing of it')}</span></div>{/if}
  </div>
{/snippet}

{#snippet boxes(shown: Box[])}
  <div class="totals three">
    {#each shown as box (box.label)}
      <div class="boxed"><b class="big num">{box.value.toLocaleString(LOCALE)}</b><span class="one-line">{box.label}</span><span class="hint one-line">{box.under}</span></div>
    {/each}
  </div>
{/snippet}

{#snippet held(rows: [Reason | 'only_tests', number][], onopen: () => void)}
  <ul class="reasons boxed">
    {#each rows as [reason, count] (reason)}<li><button type="button" class="menu-line" onclick={onopen}><b class="num count">{count.toLocaleString(LOCALE)}</b><span class="grow">{t(`reason.${reason}`)}</span></button></li>{/each}
  </ul>
{/snippet}

{#snippet row(each: List)}
  <label class={['menu-line', { on: each.id === chosen }]} title={each.name}>
    <input type="radio" name="list" checked={each.id === chosen} disabled={each.people === 0 || locked} onchange={() => void ask({ list: each.id })} />
    <span class="about"><b class="one-line">{each.name}</b><span class="one-line">{about(each)}</span></span>
  </label>
{/snippet}

<div class="recipients">
  <aside class="side">
    <h2 class="page-title">{t('Who should get the email?')}</h2>
    <p class="lead-line">{t('Choose a recipient list.')}</p>
    {#if all.length > 0}<SearchField label={t('Search list')} placeholder={t('Search list')} value={search} oninput={(text) => (search = text)} onclear={() => (search = '')} />{/if}
    <div class="lists scroll-pane" role="radiogroup" aria-label={t('Lists')}>
      {#each first as each (each.id)}
        {@render row(each)}
      {:else}
        {#if all.length > 0}<p class="nothing">{t('No list is called that.')}</p>{/if}
      {/each}
      {#if later.length > 0}
        <button type="button" class="menu-line more" aria-expanded={more} onclick={() => (more = !more)}>
          <Icon name={more ? 'chevron-down' : 'chevron-right'} size="sm" />
          <span class="about"><span class="one-line">{t('More lists ({count})', { count: later.length })}</span><span class="one-line">{t('From HubSpot and other systems')}</span></span>
        </button>
        {#each later.filter((each) => more || each.id === chosen) as each (each.id)}{@render row(each)}{/each}
      {/if}
    </div>
    <a class="link" href={LISTS.all}>{t('Create a new list')}<Icon name="external-link" size="sm" /></a>
  </aside>
  <section class="main" aria-label={t('Recipients')}>
    <div class="scroll-pane">
      <div class="page stacked">
        {#if lists === undefined || (answer === undefined && reading === undefined)}
          <Skeleton width="lg" /><Skeleton /><Skeleton width="sm" />
        {:else if !lists.ok}
          <EmptyState icon="alert-triangle" title={t('Lists are unavailable right now')}>
            {lists.message}
            {#snippet action()}<Button size="large" onclick={() => void load()}>{t('Try again')}</Button>{/snippet}
          </EmptyState>
        {:else if all.length === 0 && !chosen}
          <EmptyState icon="users" title={t('There are no lists yet')}>
            {t('Add people one at a time or use a saved view, such as customers in Stockholm. Your list will appear here.')}
            {#snippet action()}<Button size="large" href={LISTS.all} external>{t('Create a list')}</Button>{/snippet}
          </EmptyState>
        {:else if found && !found.list}
          <EmptyState icon="users" title={t('Choose a list on the left')}>{t('Here you see how many get the email, and who does not.')}</EmptyState>
        {:else}
          <header class="head">
            <h2 class="page-title one-line" title={list?.name ?? found?.name}>{list?.name ?? found?.name}</h2>
            {#if list}<a class="link" href={LISTS.one(list.id)}>{list.view ? t('View-based list · Edit') : t('Manual list · Edit')}<Icon name="external-link" size="sm" /></a>{/if}
          </header>
          {#if reading !== undefined}
            <p class="lead-line" role="status">{t('Reading who is in the list. A large list takes a few seconds.')}</p>
            <Skeleton width="lg" /><Skeleton /><Skeleton width="sm" />
          {:else if answer && !answer.ok}
            <Notice tone="danger">
              {answer.message}
              {#snippet action()}<Button size="small" onclick={() => void ask(wanted === undefined ? undefined : { list: wanted })}>{t('Try again')}</Button>{/snippet}
            </Notice>
          {:else if found && refused}
            <Notice tone={refused.code === 'unknown' ? 'warning' : 'danger'}>
              {#if refused.code === 'unknown'}
                {t('The list {name} has been removed or you no longer have access to it. Choose another list.', { name: found.name ?? '' })}
              {:else if refused.field === 'people'}
                <b>{list?.people ? t('The list has {count} people.', { count: list.people }) : t('The list has too many people.')}</b>
                {t('You can send to at most {most} at a time. Choose a smaller list or split this one and send to each part separately.', { most: found.most.toLocaleString(LOCALE) })}
              {:else}
                {refused.field ? t('This list uses a filter on {field} that cannot be used for mailings. Change the filter or choose another list.', { field: refused.field }) : t('The list follows a view with a filter that does not work for mailings. Change the filter in the view, or choose another list.')}
              {/if}
            </Notice>
          {:else if found && people.length === 0}
            <Notice icon="info-circle">{t('The list is empty. Add people or choose another list.')}</Notice>
          {:else if found}
            {#each stopsIn(found) as each (each)}
              <Notice icon={each === 'only_tests' ? 'info-circle' : 'alert-triangle'}>{t(`stop.${each}`)}</Notice>
            {/each}
            <div class="form-row">
              <span class="form-label">{t('What kind of mailing is it?')}</span>
              <div class="kinds" role="radiogroup" aria-label={t('What kind of mailing is it?')}>
                {#each GROUNDS as each (each)}
                  <label class={['kind boxed', { on: ground === each }]}>
                    <input type="radio" name="ground" checked={ground === each} disabled={locked} onchange={() => void ask({ ground: each })} />
                    <span class="about">
                      <b>{t(`kind.${each}`)}</b>
                      <span>{each === 'business' ? t('Goes to contacts at companies who have not said no. The email says why they get it.') : t('Goes only to those who have said yes to email from {brand}.', { brand })}</span>
                      <b class="num">{t('{count} get it', { count: getsOf(each) })}</b>
                    </span>
                  </label>
                {/each}
              </div>
            </div>
            {#if ground === 'business'}
              <Notice tone="success" icon="info-circle"><b>{t('Every email says why the recipient gets it.')}</b> {contacts(brand, people.find((person) => !person.business && person.company)?.company)}</Notice>
            {:else if gets && (reasons.find(([reason]) => reason === 'no_consent')?.[1].length ?? 0) > gets}
              <Notice tone="success" icon="info-circle"><b>{t('Most have not said yes to mailings from {brand}.', { brand })}</b> {t('The email goes only to the {count} who have said yes. That is as it should be: the others get nothing and notice nothing.', { count: gets })}</Notice>
            {/if}
            {#if ground}{@render numbers(found, gets)}{/if}
            {#if reasons.length > 0}
              <ul class="reasons boxed">
                {#each reasons as [reason, each] (reason)}
                  <li>
                    <button type="button" class="menu-line" aria-expanded={open === reason} onclick={() => (open = open === reason ? undefined : reason)}>
                      <b class="num count">{each.length.toLocaleString(LOCALE)}</b><span class="grow">{t(`reason.${reason}`)}</span>
                      <span class="hint">{open === reason ? t('Hide') : t('Show who')}</span><Icon name={open === reason ? 'chevron-down' : 'chevron-right'} size="sm" />
                    </button>
                    {#if open === reason}
                      <div class="about why">
                        <p>{t(`reason.${reason}.means`)}</p>
                        <ul class="who">{#each each.filter((person) => person.name || person.email) as person, at (at)}<li class="one-line">{named(person)}</li>{/each}</ul>
                      </div>
                    {/if}
                  </li>
                {/each}
              </ul>
            {/if}
            <p class="lead-line">{#if ground}<Icon name="shield-check" size="sm" /> {t(`kind.${ground}.checked`)}{:else}{t('Choose the kind, and you see how many get the email and who does not.')}{/if}</p>
            <div class="who-head">
              <h3 class="form-label">{t('Who is in it ({count})', { count: people.length })}</h3>
              <SearchField label={t('Search name, company or email')} placeholder={t('Search name, company or email')} value={who} oninput={(text) => (who = text)} onclear={() => (who = '')} />
            </div>
            <div class="everyone">
              <ItemList
                items={everyone.map(({ person, at }) => ({
                  id: String(at),
                  title: person.name ?? t('Unknown'),
                  avatar: person.name ?? '',
                  meta: [person.company, person.email].filter(Boolean).join(' · ') || undefined,
                  badge: !ground || person[ground] ? undefined : t('Gets the email'),
                  under: ground && person[ground] ? upper(t(`reason.${person[ground] as Reason}`)) : undefined,
                }))}
              />
              {#if everyone.length === 0}<p class="hint">{t('Nobody in the list matches that.')}</p>{/if}
            </div>
          {/if}
        {/if}
      </div>
    </div>
    <footer class="flow-bar bar">
      <Button variant="ghost" icon="arrow-left" onclick={onback}>{t('Compose')}</Button>
      <span class="grow"></span>
      {#if hint}<span class="hint">{hint}</span>{/if}
      <Button variant="primary" disabled={!canReview()} onclick={onnext}>{t('Next: Review and send')}<Icon name="arrow-right" size="sm" /></Button>
    </footer>
  </section>
</div>

<style>
  .recipients {
    display: grid;
    flex: 1;
    grid-template-columns: var(--side-width) minmax(0, 1fr);
    min-height: 0;
  }

  .side,
  .main {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .side {
    gap: var(--space-2);
    padding: var(--space-5) var(--space-4);
    border-right: var(--line) solid var(--border);
    background: var(--bg-subtle);
  }

  .lists .menu-line {
    padding: var(--space-1h) var(--space-2);
    border: var(--line) solid transparent;
  }

  .lists .on,
  .kind.on {
    border-color: var(--accent);
    background: var(--bg-surface);
  }

  input {
    flex: none;
    width: var(--icon-sm);
    height: var(--icon-sm);
    margin: 0;
    accent-color: var(--accent);
  }

  .more .about > :first-child {
    color: var(--text);
  }

  .page {
    grid-template-columns: minmax(0, 1fr);
    padding: var(--space-5) var(--space-6);
  }

  h3 {
    margin: 0;
  }

  .who-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }

  .everyone {
    max-height: calc(var(--list-row-height) * 8);
    overflow: auto;
  }

  .head {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
  }

  .link {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    color: var(--accent-text);
    font-size: var(--text-sm);
    text-decoration: none;
  }

  .kinds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .kind {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
  }

  .kind b {
    color: var(--text);
  }

  .totals {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .totals .boxed {
    display: grid;
    color: var(--text-secondary);
  }

  .totals.three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .big {
    color: var(--text);
    font-size: var(--text-xl);
  }

  .reasons {
    margin: 0;
    padding: var(--space-1);
    list-style: none;
  }

  .reasons .menu-line {
    align-items: baseline;
    padding-block: var(--space-1h);
    white-space: normal;
  }

  .count {
    flex: none;
    min-width: var(--space-7);
    text-align: right;
  }

  .why {
    padding: 0 var(--space-3) var(--space-3) calc(var(--space-7) + var(--space-4));
  }

  .why p,
  .who {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .who {
    max-height: calc(var(--list-row-height) * 6);
    overflow: auto;
  }

  .bar {
    border-top: var(--line) solid var(--border);
    border-bottom: 0;
  }

  @container (width < 640px) {
    .recipients {
      grid-template-columns: minmax(0, 1fr);
      overflow: auto;
    }

    .totals,
    .totals.three {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
