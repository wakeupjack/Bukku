<script lang="ts">
  interface Props {
    icon?: string;
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
  }

  let { icon = 'book', title, description, actionLabel, onAction }: Props = $props();
</script>

<div class="empty-state">
  <div class="empty-icon-wrap" aria-hidden="true">
    <i class="f7-icons">{icon}</i>
  </div>
  <h2 class="empty-title">{title}</h2>
  <p class="empty-desc">{description}</p>
  {#if actionLabel && onAction}
    <button type="button" class="empty-btn bukku-touch-target" onclick={onAction}>
      {actionLabel}
    </button>
  {/if}
</div>

<style>
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-8) var(--space-5);
    max-inline-size: 400px;
    margin-inline: auto;
  }

  .empty-icon-wrap {
    inline-size: 64px;
    block-size: 64px;
    border-radius: 50%;
    background: var(--bukku-accent-soft);
    color: var(--bukku-accent);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-block-end: var(--space-4);
  }

  .empty-icon-wrap i {
    font-size: 28px;
  }

  .empty-title {
    margin: 0 0 var(--space-2);
    font-size: var(--text-lg);
    font-weight: 700;
    color: var(--bukku-text);
  }

  .empty-desc {
    margin: 0 0 var(--space-5);
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--bukku-text-muted);
  }

  .empty-btn {
    padding: 10px 22px;
    border-radius: var(--radius-pill);
    border: 0;
    background: var(--bukku-accent);
    color: var(--bukku-accent-contrast);
    font-size: var(--text-sm);
    font-weight: 600;
    cursor: pointer;
  }
</style>
