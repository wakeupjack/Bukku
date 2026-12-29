<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '$lib/i18n/index.svelte';

  let isOffline = $state<boolean>(typeof navigator !== 'undefined' ? !navigator.onLine : false);

  onMount(() => {
    const handleOnline = () => (isOffline = false);
    const handleOffline = () => (isOffline = true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  });
</script>

{#if isOffline}
  <div class="offline-banner" role="status" aria-live="polite">
    <i class="f7-icons" aria-hidden="true">wifi_slash</i>
    <span>{t('app.offlineBanner')}</span>
  </div>
{/if}

<style>
  .offline-banner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: 6px var(--space-3);
    background: var(--bukku-accent-soft);
    color: var(--bukku-text);
    font-size: var(--text-xs);
    font-weight: 600;
    border-block-end: 1px solid var(--bukku-border);
  }

  .offline-banner i {
    font-size: 14px;
    color: var(--bukku-accent);
  }
</style>
