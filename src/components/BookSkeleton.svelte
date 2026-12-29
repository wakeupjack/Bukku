<script lang="ts">
  interface Props {
    count?: number;
    shelf?: boolean;
  }

  let { count = 6, shelf = false }: Props = $props();
  const items = $derived(Array.from({ length: count }, (_, i) => i));
</script>

<ul class={shelf ? 'bukku-shelf' : 'bukku-book-grid'} aria-hidden="true">
  {#each items as idx (idx)}
    <li class="skeleton-card">
      <div class="skeleton-cover skeleton-effect-wave"></div>
      <div class="skeleton-line skeleton-title skeleton-effect-wave"></div>
      <div class="skeleton-line skeleton-author skeleton-effect-wave"></div>
    </li>
  {/each}
</ul>

<style>
  .skeleton-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .skeleton-cover {
    inline-size: 100%;
    aspect-ratio: 127 / 160;
    border-radius: 8px;
    background: var(--bukku-surface-tint);
  }

  .skeleton-line {
    border-radius: 6px;
    background: var(--bukku-divider);
  }

  .skeleton-title {
    block-size: 14px;
    inline-size: 86%;
  }

  .skeleton-author {
    block-size: 12px;
    inline-size: 58%;
  }
</style>
