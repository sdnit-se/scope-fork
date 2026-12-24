<script lang="ts">
  import type { Snippet } from 'svelte';

  import { t } from '../lib/text.ts';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons.ts';

  let {
    title,
    icon,
    parent,
    end,
  }: {
    title: string;
    icon?: IconName;
    parent?: { label: string; href: string };
    end?: Snippet | undefined;
  } = $props();
</script>

<header class="topbar">
  {#if parent}
    <nav class="crumbs" aria-label={t('Where you are')}>
      <a href={parent.href}>
        <Icon name="arrow-left" />
        <span><span class="visually-hidden">{t('Back to')} </span>{parent.label}</span>
      </a>
      <Icon name="chevron-right" size="sm" />
      <strong>{title}</strong>
    </nav>
  {:else}
    <h1 class="title">
      {#if icon}<Icon name={icon} size="lg" />{/if}
      {title}
    </h1>
  {/if}
  {#if end}<div class="end">{@render end()}</div>{/if}
</header>

<style>
  .topbar {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-3);
    height: var(--topbar-height);
    padding: 0 var(--space-5);
    border-bottom: var(--line) solid var(--border);
  }

  .title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--tracking-tight);
    white-space: nowrap;
  }

  .title > :global(.icon) {
    color: var(--accent);
  }

  .crumbs {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    color: var(--text-tertiary);
  }

  .crumbs a {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-3);
    color: var(--text-secondary);
    font-weight: var(--weight-medium);
    text-decoration: none;
  }

  .crumbs a:hover {
    color: var(--text);
  }

  .crumbs strong {
    overflow: hidden;
    color: var(--text);
    font-weight: var(--weight-semibold);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .end {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    margin-left: auto;
  }

  @container (max-width: 900px) {
    .topbar {
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      height: auto;
      min-height: var(--topbar-height);
      padding: var(--space-2) var(--space-4);
    }
  }
</style>
