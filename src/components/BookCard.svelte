<script lang="ts">
  import type { Book } from '$lib/sources/types';
  import CoverImage from './CoverImage.svelte';
  import ProgressRing from './ProgressRing.svelte';
  import { clearActiveViewTransitions } from '$lib/platform/device';
  import { t } from '$lib/i18n/index.svelte';

  interface Props {
    book: Book;
    isDownloaded?: boolean;
    progressFraction?: number;
    priority?: 'high' | 'low' | 'normal';
    size?: 'small' | 'large';
    enableViewTransition?: boolean;
    onSelect: (book: Book, coverEl?: HTMLElement | null) => void;
  }

  let {
    book,
    isDownloaded = false,
    progressFraction,
    priority = 'normal',
    size = 'small',
    enableViewTransition = true,
    onSelect
  }: Props = $props();

  let cardButton = $state<HTMLButtonElement | undefined>(undefined);

  const primaryAuthor = $derived(
    book.authors[0]?.name ? formatAuthorName(book.authors[0].name) : t('book.unknownAuthor')
  );
  const bookLang = $derived(book.languages[0] || 'en');

  function formatAuthorName(raw: string): string {
    if (!raw.includes(',')) return raw;
    const [last, first] = raw.split(',').map((s) => s.trim());
    return first ? `${first} ${last}` : last;
  }

  function handleClick() {
    const coverEl = cardButton?.querySelector<HTMLElement>('.cover-frame');
    if (enableViewTransition && coverEl) {
      clearActiveViewTransitions();
      coverEl.style.viewTransitionName = 'book-cover-hero';
      coverEl.setAttribute('data-vt-active', 'true');
    }
    onSelect(book, coverEl);
  }
</script>

<button
  bind:this={cardButton}
  type="button"
  class={['book-card', 'bukku-touch-target', size === 'large' && 'is-large']}
  onclick={handleClick}
>
  <div class="book-card-cover-wrap">
    <CoverImage
      src={book.coverUrl}
      title={book.title}
      author={primaryAuthor}
      {priority}
      aspectRatio={size === 'large' ? '4 / 5' : '127 / 160'}
      radius="8px"
    />

    {#if isDownloaded}
      <span class="book-badge is-saved">{t('book.downloadedBadge')}</span>
    {:else if book.isCurated}
      <span class="book-badge is-curated">{t('book.curatedBadge')}</span>
    {/if}

    {#if progressFraction !== undefined && progressFraction > 0}
      <div class="book-progress-wrap">
        <ProgressRing fraction={progressFraction} />
      </div>
    {/if}
  </div>

  <div class="book-card-meta">
    <span class="book-card-title" lang={bookLang}>{book.title}</span>
    <span class="book-card-author" lang={bookLang}>{primaryAuthor}</span>
  </div>
</button>

<style>
  .book-card {
    appearance: none;
    background: transparent;
    border: 0;
    padding: 0;
    margin: 0;
    inline-size: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-align: start;
    color: inherit;
    cursor: pointer;
    border-radius: 8px;
  }

  .book-card-cover-wrap {
    position: relative;
    inline-size: 100%;
    background: var(--bukku-surface-tint);
    border-radius: 8px;
    transition: transform 180ms ease;
  }

  .book-card:hover .book-card-cover-wrap {
    transform: translateY(-2px);
  }

  .book-badge {
    position: absolute;
    inset-block-start: 8px;
    inset-inline-start: 8px;
    padding: 2px 8px;
    border-radius: var(--radius-pill);
    font-size: 0.6875rem;
    font-weight: 700;
    letter-spacing: 0.01em;
    backdrop-filter: blur(8px);
  }

  .book-badge.is-saved {
    background: rgba(43, 110, 68, 0.92);
    color: #fff;
  }

  .book-badge.is-curated {
    background: rgba(30, 30, 30, 0.85);
    color: #fff;
  }

  .book-progress-wrap {
    position: absolute;
    inset-block-end: 8px;
    inset-inline-end: 8px;
  }

  .book-card-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-inline-size: 0;
  }

  .book-card-title {
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--bukku-text);
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .book-card.is-large .book-card-title {
    font-size: 15px;
    line-height: 1.45;
  }

  .book-card-author {
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--bukku-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .book-card.is-large .book-card-author {
    font-size: 13px;
  }
</style>
