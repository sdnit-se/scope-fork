<script lang="ts">
  import { onDestroy } from 'svelte';

  import { MAIL } from '../lib/route.ts';
  import { navigate } from '../lib/router.svelte.ts';
  import { t } from '../lib/text.ts';
  import Icon from '../ui/Icon.svelte';
  import Notice from '../ui/Notice.svelte';
  import PageTitle from '../ui/PageTitle.svelte';
  import Topbar from '../ui/Topbar.svelte';
  import type { Design } from './model.ts';
  import { type Around, makeEmail, watchAround } from './store.ts';
  import Thumb from './Thumb.svelte';

  let around = $state.raw<Around>();

  let refused = $state('');

  let busy = $state(false);

  onDestroy(
    watchAround((found) => {
      if (found.ok) around = found.body;
      else refused = found.message;
    }),
  );

  async function start(design?: Design) {
    if (busy) return;

    busy = true;

    const made = await makeEmail(design?.id, design?.content.starter);

    busy = false;

    if (made.ok) navigate(MAIL.designer('email', made.body), true);
    else refused = made.message;
  }
</script>

<PageTitle title={t('New email')} />

<Topbar title={t('New email')} parent={{ label: t('Mail'), href: MAIL.home }} />

<div class="scroll-pane">
  <div class="mail-page">
    <h1 class="page-title">{t('Choose how the email should look')}</h1>
    <p class="page-lead">{t("You get the design's look and write the words yourself. You can switch design later.")}</p>
    {#if refused !== ''}<Notice tone="danger">{refused}</Notice>{/if}
    {#if around}
      <div class="picture-grid designs">
        {#each around.designs as design (design.id)}
          <button type="button" class="design" onclick={() => void start(design)}>
            <span class="framed-picture large"><Thumb look={design.content} body={design.content.starter} brand={around.brand.kit} width={200} height={240} /></span>
            <b>{design.name}</b>
          </button>
        {/each}
        <button type="button" class="design" onclick={() => void start()}>
          <span class="framed-picture large blank"><Icon name="plus" size="lg" />{t('Start without a design')}</span>
          <b>{t('Empty page')}</b>
          <span class="hint">{t("Only the brand's footer")}</span>
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .designs {
    grid-template-columns: repeat(auto-fill, var(--design-pick-width));
  }

  .design {
    display: grid;
    align-content: start;
    gap: var(--space-half);
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .design b {
    margin-top: var(--space-2);
    font-weight: var(--weight-semibold);
  }

  .design:focus-visible {
    border-radius: var(--radius-lg);
  }

  .blank {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    height: var(--design-pick-height);
    border: var(--line-strong) dashed var(--border-strong);
    background: var(--bg-subtle);
    box-shadow: none;
    color: var(--text-secondary);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .design:hover .blank {
    border-color: var(--accent);
    box-shadow: none;
    color: var(--accent-text);
  }
</style>
