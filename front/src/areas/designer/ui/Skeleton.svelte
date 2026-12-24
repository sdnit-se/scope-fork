<script lang="ts">
  let { width = 'md' }: { width?: 'sm' | 'md' | 'lg' } = $props();
</script>

<span class="skeleton {width}"></span>

<style>
  .skeleton {
    display: inline-block;
    width: var(--skeleton-md);
    max-width: 100%;
    height: var(--skeleton-height);
    border-radius: var(--radius-full);
    background: linear-gradient(90deg, var(--bg-pressed), var(--bg-hover), var(--bg-pressed));
    background-size: 200% 100%;
    animation: shimmer var(--slow) linear infinite;
  }

  .sm {
    width: var(--skeleton-sm);
  }

  .lg {
    width: var(--skeleton-lg);
  }

  @keyframes shimmer {
    to {
      background-position: -200% 0;
    }
  }
</style>
