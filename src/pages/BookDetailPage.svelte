<script lang="ts">
  import { onMount } from 'svelte';
  import { Navbar, Page, f7 } from 'framework7-svelte';
  import type { Router } from 'framework7/types';
  import CoverImage from '$lib/components/CoverImage.svelte';
  import ErrorState from '$lib/components/ErrorState.svelte';
  import { t } from '$lib/i18n/index.svelte';
  import { isNativePlatform, setPageTitle } from '$lib/platform/device';
  import { catalogService } from '$lib/services/catalog';
  import { canDownloadDirectly } from '$lib/services/download';
  import type { Book } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { readerStore } from '$lib/stores/reader.svelte';

  interface Props {
    f7router: Router.Router;
    bookId: string;
    initialBook?: Book;
  }

  let { f7router, bookId, initialBook }: Props = $props();

  const decodedId = $derived(decodeURIComponent(bookId));
  let loadedBook = $state<Book | null>(null);
  const book = $derived(loadedBook ?? initialBook ?? null);
  let loading = $state<boolean>(false);
  let error = $state<string | null>(null);
  let downloadError = $state<string | null>(null);
  let summaryExpanded = $state<boolean>(false);

  const isSaved = $derived(book ? libraryStore.isDownloaded(book.id) : false);
  const isDownloading = $derived(book ? libraryStore.isDownloading(book.id) : false);
  const dlPercent = $derived(
    book ? Math.round(libraryStore.getDownloadFraction(book.id) * 100) : 0
  );
  const readProgress = $derived(book ? libraryStore.getProgressFraction(book.id) : undefined);
  const canDownload = $derived(book ? canDownloadDirectly(book) : false);
  const bookLang = $derived(book?.languages[0] || 'en');

  // Map download popularity to subtle 1-5 visual star indicator matching Figma 4044:4407
  const popularityStars = $derived.by(() => {
    const count = book?.downloadCount ?? 0;
    if (count >= 40000) return 5;
    if (count >= 15000) return 4;
    if (count >= 5000) return 4;
    if (count >= 1000) return 3;
    return 0;
  });

  function formatAuthorLine(b: Book): string {
    if (!b.authors.length) return t('book.unknownAuthor');
    return b.authors
      .map((a) => {
        const cleanName = a.name.includes(',')
          ? a.name
              .split(',')
              .reverse()
              .map((s) => s.trim())
              .join(' ')
          : a.name;
        if (a.birthYear || a.deathYear) {
          return `${cleanName} (${a.birthYear ?? '?'}–${a.deathYear ?? ''})`;
        }
        return cleanName;
      })
      .join(', ');
  }

  async function loadDetail(): Promise<void> {
    error = null;
    if (!book) loading = true;
    try {
      const detail = await catalogService.getBookDetail(decodedId);
      if (detail) {
        loadedBook = detail;
        setPageTitle(detail.title);
      } else if (!book) {
        error = t('search.emptyTitle');
      }
    } catch (err) {
      if (!book) {
        error = err instanceof Error ? err.message : t('common.errorDesc');
      }
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    if (book) setPageTitle(book.title);
    void loadDetail();
  });

  async function handleDownload(openImmediately = false): Promise<void> {
    if (!book) return;
    downloadError = null;
    try {
      await libraryStore.downloadBook(book);
      if (openImmediately) {
        readerStore.open(book);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        downloadError = err instanceof Error ? err.message : t('common.errorDesc');
      }
    }
  }

  function handleRemoveDownload(): void {
    if (!book) return;
    const targetId = book.id;
    f7.dialog.confirm(t('book.confirmRemove'), t('book.removeDownload'), () => {
      void libraryStore.removeDownload(targetId);
    });
  }

  function handleFavoriteToggle(): void {
    if (isSaved) {
      handleRemoveDownload();
    } else if (canDownload) {
      void handleDownload(false);
    }
  }

  function formatSourceLabel(b: Book): string {
    if (b.source === 'local') return t('library.importedSource');
    if (b.source === 'standard-ebooks') return 'Standard Ebooks (CC0)';
    return b.gutenbergId ? `Project Gutenberg #${b.gutenbergId}` : 'Project Gutenberg';
  }
</script>

<Page name="book-detail" class="book-detail-page">
  <Navbar title="" backLink={t('common.back')} />

  <div class="detail-backdrop-wrap">
    {#if loading}
      <div class="detail-sheet">
        <div class="sheet-grabber" aria-hidden="true"></div>
        <div class="detail-skeleton">
          <div class="sk-cover skeleton-effect-wave"></div>
          <div class="sk-title skeleton-effect-wave"></div>
          <div class="sk-author skeleton-effect-wave"></div>
        </div>
      </div>
    {:else if error || !book}
      <div class="detail-sheet">
        <div class="sheet-grabber" aria-hidden="true"></div>
        <ErrorState message={error ?? undefined} onRetry={loadDetail} />
      </div>
    {:else}
      <!-- Figma 4.3 Detail Menu elevated sheet (4044:4376) -->
      <article class="detail-sheet">
        <div class="sheet-grabber" aria-hidden="true"></div>

        <div class="detail-cover-wrap">
          <CoverImage
            src={book.coverUrl}
            title={book.title}
            author={book.authors[0]?.name}
            priority="high"
            aspectRatio="237 / 313"
            radius="16px"
            transitionTarget="book-cover-hero"
          />
        </div>

        <div class="detail-body">
          <!-- Title + Heart toggle (Figma 4044:4386) -->
          <div class="detail-title-row">
            <div class="detail-title-col">
              <h1 id="book-detail-heading" class="detail-title" tabindex="-1" lang={bookLang}>
                {book.title}
              </h1>
              <p class="detail-author" lang={bookLang}>{formatAuthorLine(book)}</p>
            </div>

            {#if canDownload || isSaved}
              <button
                type="button"
                class="fav-btn bukku-touch-target"
                aria-label={isSaved ? t('book.favoriteRemove') : t('book.favoriteAdd')}
                aria-pressed={isSaved}
                disabled={isDownloading}
                onclick={handleFavoriteToggle}
              >
                <i class="f7-icons" aria-hidden="true">{isSaved ? 'heart_fill' : 'heart'}</i>
              </button>
            {/if}
          </div>

          <div class="detail-meta-strip">
            <span class="meta-source">{formatSourceLabel(book)}</span>
            <span class="meta-chip">{book.languages.join(', ').toUpperCase()}</span>
            <span class="meta-chip is-free">{t('book.freeLabel')}</span>
          </div>

          <!-- Summary -->
          {#if book.summary}
            <p class={['detail-summary', !summaryExpanded && 'is-clamped']} lang={bookLang}>
              {book.summary}
            </p>
            {#if book.summary.length > 220}
              <button
                type="button"
                class="summary-toggle"
                aria-expanded={summaryExpanded}
                onclick={() => (summaryExpanded = !summaryExpanded)}
              >
                {summaryExpanded ? t('common.close') : t('discover.seeAll')}
              </button>
            {/if}
          {:else}
            <p class="detail-summary">{t('book.noSummary')}</p>
          {/if}

          <!-- Popularity / Downloads (Figma 4044:4405 Review row) -->
          {#if book.downloadCount > 0}
            <div class="detail-popularity">
              <div class="star-row" aria-hidden="true">
                {#each [1, 2, 3, 4, 5] as n (n)}
                  <i class={['f7-icons', 'star-icon', n <= popularityStars && 'is-filled']}>
                    star_fill
                  </i>
                {/each}
              </div>
              <span class="pop-count">
                {t('book.downloads', { count: book.downloadCount.toLocaleString() })}
              </span>
            </div>
          {/if}

          <!-- Download progress -->
          {#if isDownloading}
            <div class="download-progress-box" role="status" aria-live="polite">
              <div class="dl-row">
                <span>{t('book.downloading', { percent: dlPercent })}</span>
                <button
                  type="button"
                  class="dl-cancel"
                  onclick={() => book && libraryStore.cancelDownload(book.id)}
                >
                  {t('common.cancel')}
                </button>
              </div>
              <progress value={dlPercent} max="100" class="dl-bar"></progress>
            </div>
          {/if}

          <!-- Figma dual rounded-48px pill CTA bar (4044:4377 & 4044:4378) -->
          <div class="detail-cta-bar">
            {#if isSaved}
              <button
                type="button"
                class="btn-primary bukku-touch-target"
                onclick={() => book && readerStore.open(book)}
              >
                {readProgress && readProgress > 0
                  ? t('book.continueReading', { percent: Math.round(readProgress * 100) })
                  : t('book.readNow')}
              </button>
              <button
                type="button"
                class="btn-secondary bukku-touch-target"
                onclick={handleRemoveDownload}
              >
                {t('book.removeDownload')}
              </button>
            {:else if canDownload}
              <button
                type="button"
                class="btn-primary bukku-touch-target"
                disabled={isDownloading}
                onclick={() => handleDownload(true)}
              >
                {isNativePlatform() ? t('book.download') : t('book.readInstantWeb')}
              </button>
              {#if book.sourceUrl}
                <a
                  href={book.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn-secondary bukku-touch-target"
                >
                  {t('book.viewSource')}
                </a>
              {/if}
            {:else}
              <a
                href={book.webReadUrl || book.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="btn-primary bukku-touch-target"
              >
                {t('book.openExternalGutenberg')}
              </a>
            {/if}
          </div>

          {#if !canDownload && !isSaved}
            <p class="cors-notice">{t('book.webCorsNotice')}</p>
          {/if}

          {#if downloadError}
            <p class="dl-error" role="alert">{downloadError}</p>
          {/if}

          <!-- Subjects & Edition Info -->
          {#if book.subjects.length > 0 || book.bookshelves.length > 0}
            <section class="detail-sub-section" aria-labelledby="subjects-heading">
              <h2 id="subjects-heading" class="detail-sub-title">{t('book.subjectsTitle')}</h2>
              <div class="subject-tags">
                {#each [...new Set( [...book.bookshelves, ...book.subjects] )].slice(0, 10) as tag (tag)}
                  <button
                    type="button"
                    class="subject-chip"
                    lang={bookLang}
                    onclick={() =>
                      f7router.navigate('/search/', {
                        props: { initialQuery: tag.split('--')[0].trim() }
                      })}
                  >
                    {tag}
                  </button>
                {/each}
              </div>
            </section>
          {/if}

          <section class="detail-sub-section" aria-labelledby="edition-heading">
            <h2 id="edition-heading" class="detail-sub-title">{t('book.detailsTitle')}</h2>
            <dl class="edition-list">
              <div class="edition-row">
                <dt>{t('book.sourceLabel')}</dt>
                <dd>
                  {#if book.sourceUrl}
                    <a
                      href={book.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="edition-link"
                    >
                      {formatSourceLabel(book)}
                    </a>
                  {:else}
                    {formatSourceLabel(book)}
                  {/if}
                </dd>
              </div>
              <div class="edition-row">
                <dt>{t('book.languageLabel')}</dt>
                <dd>{book.languages.join(', ').toUpperCase()}</dd>
              </div>
              <div class="edition-row">
                <dt>{t('book.licenseLabel')}</dt>
                <dd>{t('book.publicDomain')}</dd>
              </div>
            </dl>
          </section>
        </div>
      </article>
    {/if}
  </div>
</Page>

<style>
  .detail-backdrop-wrap {
    max-inline-size: 640px;
    margin-inline: auto;
    padding-block-end: calc(var(--space-8) + 64px);
  }

  .detail-sheet {
    background: var(--bukku-bg);
    border-radius: 32px 32px 0 0;
    padding: 16px 24px 24px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-block-size: calc(100dvh - 120px);
  }

  .sheet-grabber {
    inline-size: 56px;
    block-size: 5px;
    border-radius: 5px;
    background: var(--bukku-border);
    margin-inline: auto;
  }

  .detail-skeleton {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    padding-block: var(--space-6);
  }

  .sk-cover {
    inline-size: 220px;
    aspect-ratio: 237 / 313;
    border-radius: 16px;
    background: var(--bukku-surface-tint);
  }

  .sk-title {
    inline-size: 240px;
    block-size: 22px;
    border-radius: 6px;
    background: var(--bukku-divider);
  }

  .sk-author {
    inline-size: 160px;
    block-size: 14px;
    border-radius: 6px;
    background: var(--bukku-divider);
  }

  .detail-cover-wrap {
    inline-size: min(237px, 60vw);
    margin-inline: auto;
    box-shadow: var(--shadow-cover);
    border-radius: 16px;
  }

  .detail-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .detail-title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }

  .detail-title-col {
    flex: 1;
    min-inline-size: 0;
  }

  .detail-title {
    margin: 0;
    font-family: var(--font-heading);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: -0.03em;
    color: var(--bukku-text);
  }

  .detail-author {
    margin: 4px 0 0;
    font-size: 14px;
    font-weight: 500;
    color: var(--bukku-text-secondary);
  }

  .fav-btn {
    appearance: none;
    border: 0;
    background: var(--bukku-surface-tint);
    color: var(--bukku-accent);
    inline-size: 44px;
    block-size: 44px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  .fav-btn i {
    font-size: 22px;
  }

  .detail-meta-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .meta-source {
    font-size: 13px;
    font-weight: 700;
    color: var(--bukku-violet);
  }

  .meta-chip {
    display: inline-flex;
    padding: 3px 10px;
    border-radius: var(--radius-pill);
    background: var(--bukku-surface-subtle);
    border: 1px solid var(--bukku-border);
    color: var(--bukku-text-secondary);
    font-size: 12px;
    font-weight: 600;
  }

  .meta-chip.is-free {
    background: var(--bukku-surface-tint);
    color: var(--bukku-accent);
  }

  .detail-summary {
    margin: 0;
    font-family: var(--font-body);
    font-size: 14px;
    line-height: 1.5;
    color: var(--bukku-text-muted);
  }

  .detail-summary.is-clamped {
    display: -webkit-box;
    line-clamp: 4;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .summary-toggle {
    align-self: flex-start;
    padding: 2px 0;
    border: 0;
    background: transparent;
    color: var(--bukku-accent);
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
  }

  .detail-popularity {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .star-row {
    display: inline-flex;
    gap: 2px;
  }

  .star-icon {
    font-size: 20px;
    color: var(--bukku-border);
  }

  .star-icon.is-filled {
    color: var(--bukku-star);
  }

  .pop-count {
    font-size: 14px;
    font-weight: 600;
    color: var(--bukku-text);
  }

  .download-progress-box {
    inline-size: 100%;
    padding: var(--space-3);
    border-radius: 12px;
    background: var(--bukku-surface-tint);
    border: 1px solid var(--bukku-border);
  }

  .dl-row {
    display: flex;
    justify-content: space-between;
    font-size: var(--text-xs);
    font-weight: 600;
    margin-block-end: 6px;
  }

  .dl-cancel {
    border: 0;
    background: transparent;
    color: var(--bukku-danger);
    font-weight: 700;
    cursor: pointer;
  }

  .dl-bar {
    inline-size: 100%;
    block-size: 8px;
  }

  /* Figma dual rounded-48px pill CTA bar */
  .detail-cta-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-block-start: 8px;
  }

  .btn-primary,
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 14px 24px;
    border-radius: 48px;
    font-family: var(--font-heading);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.015em;
    text-decoration: none;
    cursor: pointer;
    border: 0;
    white-space: nowrap;
  }

  .btn-primary {
    flex: 1.6 1 180px;
    background: var(--bukku-accent);
    color: var(--bukku-accent-contrast);
  }

  .btn-secondary {
    flex: 1 1 115px;
    background: var(--bukku-surface-tint);
    color: var(--bukku-accent);
    border: 1px solid var(--bukku-border);
  }

  .cors-notice {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--bukku-text-muted);
  }

  .dl-error {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--bukku-danger);
  }

  .detail-sub-section {
    padding-block-start: 16px;
    border-block-start: 1px solid var(--bukku-divider);
  }

  .detail-sub-title {
    margin: 0 0 10px;
    font-family: var(--font-heading);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--bukku-text);
  }

  .subject-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .subject-chip {
    padding: 6px 12px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--bukku-border);
    background: var(--bukku-surface-subtle);
    color: var(--bukku-text);
    font-size: 12px;
    cursor: pointer;
  }

  .edition-list {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .edition-row {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    font-size: 14px;
    padding-block: 6px;
    border-block-end: 1px solid var(--bukku-divider);
  }

  .edition-row:last-child {
    border-block-end: 0;
  }

  .edition-row dt {
    color: var(--bukku-text-muted);
  }

  .edition-row dd {
    margin: 0;
    font-weight: 600;
    text-align: end;
  }

  .edition-link {
    color: var(--bukku-violet);
    text-decoration: underline;
  }
</style>
