<script lang="ts">
  import { t } from '$lib/i18n/index.svelte';

  interface Props {
    message?: string;
    onRetry?: () => void;
  }

  let { message, onRetry }: Props = $props();
</script>

<div class="error-state" role="alert">
  <div class="error-icon" aria-hidden="true">
    <i class="f7-icons">wifi_exclamationmark</i>
  </div>
  <h2 class="error-title">{t('common.errorTitle')}</h2>
  <p class="error-desc">{message || t('common.errorDesc')}</p>
  {#if onRetry}
    <button type="button" class="error-retry bukku-touch-target" onclick={onRetry}>
      <i class="f7-icons" aria-hidden="true">arrow_clockwise</i>
      <span>{t('common.retry')}</span>
    </button>
  {/if}
</div>

<style>
  .error-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-6) var(--space-4);
    margin-block: var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--bukku-surface);
    border: 1px solid var(--bukku-border);
  }

  .error-icon {
    color: var(--bukku-accent);
    margin-block-end: var(--space-2);
  }

  .error-icon i {
    font-size: 32px;
  }

  .error-title {
    margin: 0 0 var(--space-1);
    font-size: var(--text-lg);
    font-weight: 700;
  }

  .error-desc {
    margin: 0 0 var(--space-4);
    font-size: var(--text-sm);
    color: var(--bukku-text-muted);
    max-inline-size: 360px;
  }

  .error-retry {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 9px 20px;
    border-radius: var(--radius-pill);
    border: 0;
    background: var(--bukku-accent);
    color: var(--bukku-accent-contrast);
    font-size: var(--text-sm);
    font-weight: 600;
    cursor: pointer;
  }

  .error-retry i {
    font-size: 16px;
  }
</style>
