<script lang="ts">
  import { MAIL } from './lib/route.ts';
  import { router } from './lib/router.svelte.ts';
  import { t } from './lib/text.ts';
  import Designer from './mail/Designer.svelte';
  import MailPreview from './mail/MailPreview.svelte';
  import MailStart from './mail/MailStart.svelte';
  import NewMail from './mail/NewMail.svelte';
  import Button from './ui/Button.svelte';
  import EmptyState from './ui/EmptyState.svelte';
  import PageTitle from './ui/PageTitle.svelte';
  import './ui/text.css';
  import './ui/tokens.css';

  /** The colleague who writes. The browser keeps what is not saved yet for each of them. */
  let { member }: { member: string } = $props();
</script>

{#if router.route.screen === 'mail'}
  <MailStart tab={router.route.tab} />
{:else if router.route.screen === 'newMail'}
  <NewMail />
{:else if router.route.screen === 'designer'}
  {#key router.route.id}
    <Designer {member} kind={router.route.kind} id={router.route.id} />
  {/key}
{:else if router.route.screen === 'mailPreview'}
  {#key router.route.id}
    <MailPreview kind={router.route.kind} id={router.route.id} />
  {/key}
{:else}
  <PageTitle title={t('The page does not exist')} />
  <EmptyState icon="search" title={t('The address leads nowhere in the CRM')} level={1}>
    {#snippet action()}
      <Button href={MAIL.home} size="large">{t('Go to Mail')}</Button>
    {/snippet}
  </EmptyState>
{/if}
