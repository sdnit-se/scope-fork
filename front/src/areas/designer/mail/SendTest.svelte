<script lang="ts">
  import { t } from '../lib/text.ts';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import { initial } from '../ui/initial.ts';
  import MenuButton from '../ui/MenuButton.svelte';
  import Notice from '../ui/Notice.svelte';
  import { look, sendTest, senderChoice } from './store.ts';

  let { id, settle, onclose }: { id: string; settle: () => Promise<boolean>; onclose: () => void } = $props();

  type Choice = { value: string; label: string };

  let choices = $state.raw<{ to: Choice[]; from: Choice[] }>();

  let picked = $state({ to: '', from: '' });

  let step = $state<'loading' | 'ready' | 'sending' | 'sent'>('loading');

  let refusal = $state('');

  void look(initial(() => id)).then((found) => {
    step = 'ready';

    if (!found.ok) return void (refusal = found.message);

    // One's own address is the first of them.
    const to = found.body.tests.map((email, at) => ({ value: email, label: at === 0 ? t('My inbox, {email}', { email }) : email }));
    const from = found.body.senders.map(senderChoice);

    [choices, picked] = [{ to, from }, { to: to[0]?.value ?? '', from: from[0]?.value ?? '' }];

    if (from.length === 0) refusal = t('There is no address that you may send from.');
  });

  async function send() {
    [step, refusal] = ['sending', ''];

    const sent = (await settle()) ? await sendTest(id, picked.to, picked.from) : { ok: false as const, message: t('The email is not saved yet. Try again when it says Saved.') };

    [step, refusal] = sent.ok ? ['sent', ''] : ['ready', sent.message];
  }
</script>

{#snippet choice(label: string, options: Choice[], value: string, onchange: (next: string) => void)}
  <div class="form-row">
    <span class="form-label">{label}</span>
    {#if options.length > 1 && step !== 'sending'}<span><MenuButton {label} {options} {value} {onchange} /></span>{:else}<span class="one-line">{options.find((option) => option.value === value)?.label}</span>{/if}
  </div>
{/snippet}

<Dialog title={t('Send a test')} {onclose}>
  {#if step === 'loading'}
    <p class="lead-line">{t('Getting the test addresses …')}</p>
  {:else if step === 'sent'}
    <Notice tone="success" icon="circle-check">{t('The test is on its way to {to}. It usually arrives within a minute.', { to: picked.to })}</Notice>
    <div class="button-row end"><Button variant="primary" onclick={onclose}>{t('Done')}</Button></div>
  {:else}
    {const ready = $derived(choices !== undefined && choices.to.length > 0 && choices.from.length > 0)}
    {#if ready && choices}
      <p class="lead-line">{t('The email as it is saved goes to your own inbox or to one of the approved test addresses, so you can see it in a real mail program before anyone else gets it.')}</p>
      {@render choice(t('To'), choices.to, picked.to, (to) => (picked.to = to))}
      {@render choice(t('From'), choices.from, picked.from, (from) => (picked.from = from))}
    {/if}
    {#if refusal !== ''}<Notice tone="danger">{refusal}</Notice>{/if}
    <div class="button-row end">
      <Button onclick={onclose}>{ready ? t('Cancel') : t('Close')}</Button>
      {#if ready}<Button variant="primary" icon="send" disabled={step === 'sending'} onclick={() => void send()}>{step === 'sending' ? t('Sending …') : t('Send')}</Button>{/if}
    </div>
  {/if}
</Dialog>
