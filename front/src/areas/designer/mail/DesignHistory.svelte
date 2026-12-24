<script lang="ts">
  import { dateTimeText } from '../lib/format.ts';
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import { initial } from '../ui/initial.ts';
  import type { Brand } from './model.ts';
  import { type Version, history } from './store.ts';
  import Thumb from './Thumb.svelte';

  let { id, brand, onrestore, onclose }: { id: string; brand: Brand; onrestore: (version: Version) => void; onclose: () => void } = $props();

  let versions = $state.raw<Version[]>();

  let refused = $state('');

  void history(initial(() => id)).then((found) => {
    if (found.ok) versions = found.body;
    else refused = found.message;
  });
</script>

<Dialog title={t("The design's history")} wide {onclose}>
  <p class="lead-line">{t('This is how the design looked before it changed. If you restore one of them, the design looks like that again, and the drafts that follow it change with it. What you have now goes to the top here, so it can be undone.')}</p>
  {#if versions?.length === 0}
    <p class="lead-line">{t('The design has not changed since it was made.')}</p>
  {:else if versions}
    <ul class="stacked">
      {#each versions as version (version.revision)}
        <li class="pictured-row">
          <div class="framed-picture"><Thumb look={version.content} body={version.content.starter} {brand} width={120} height={140} /></div>
          <div class="about">
            <b>{version.name}</b>
            <span>{t('As it was until {time}', { time: dateTimeText(version.until) })}</span>
            <div class="button-row"><Button size="small" onclick={() => onrestore(version)}>{t('Restore')}</Button></div>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
  {#if refused !== ''}<p class="refusal" role="alert">{refused}</p>{/if}
  <div class="button-row end"><Button onclick={onclose}>{t('Close')}</Button></div>
</Dialog>

<style>
  ul {
    max-height: var(--crop-height);
    padding: var(--line);
    overflow: auto;
  }
</style>
