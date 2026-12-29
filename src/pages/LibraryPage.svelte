<script lang="ts">
  import { Navbar, NavRight, NavTitle, Page, f7 } from 'framework7-svelte';
  import type { Router } from 'framework7/types';
  import BookCard from '$lib/components/BookCard.svelte';
  import CoverImage from '$lib/components/CoverImage.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import { t } from '$lib/i18n/index.svelte';
  import { formatBytes, setPageTitle } from '$lib/platform/device';
  import { FINISHED_FRACTION_THRESHOLD } from '$lib/services/download';
  import type { Book } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { readerStore } from '$lib/stores/reader.svelte';

  interface Props {
    f7router: Router.Router;
  }

  let { f7router }: Props = $props();

  type LibraryFilter = 'all' | 'reading' | 'finished';
  let activeFilter = $state<LibraryFilter>('all');
  let viewMode = $state<'list' | 'grid'>('list');
  let importing = $state<boolean>(false);
  let fileInput = $state<HTMLInputElement | undefined>(undefined);

  const filteredBooks = $derived.by(() => {
    const all = libraryStore.savedBooks;
    if (activeFilter === 'all') return all;
    return all.filter((b) => {
      const frac = libraryStore.getProgressFraction(b.id) ?? 0;
      if (activeFilter === 'finished') return frac >= FINISHED_FRACTION_THRESHOLD;
      return frac > 0 && frac < FINISHED_FRACTION_THRESHOLD;
    });
  });

  function formatStatusLabel(bookId: string): string {
    const frac = libraryStore.getProgressFraction(bookId) ?? 0;
    if (frac >= FINISHED_FRACTION_THRESHOLD) return t('library.finishedStatus');
    if (frac > 0) return t('library.progressStatus', { percent: Math.round(frac * 100) });
    return t('library.notStarted');
  }

  function formatAuthor(book: Book): string {
    const raw = book.authors[0]?.name;
    if (!raw) return t('book.unknownAuthor');
    if (!raw.includes(',')) return raw;
    const [last, first] = raw.split(',').map((s) => s.trim());
    return first ? `${first} ${last}` : last;
  }

  function openBook(book: Book): void {
    readerStore.open(book);
  }

  function openDetails(book: Book): void {
    f7router.navigate(`/book/${encodeURIComponent(book.id)}/`, {
      props: { initialBook: book }
    });
  }

  function goExplore(): void {
    f7.tab.show('#view-discover', true);
  }

  async function handleFileImport(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    importing = true;
    try {
      const imported = await libraryStore.importLocalEpub(file);
      readerStore.open(imported);
    } catch (err) {
      f7.dialog.alert(err instanceof Error ? err.message : t('reader.loadError'));
    } finally {
      importing = false;
    }
  }
</script>

<Page name="library" onPageTabShow={() => setPageTitle(t('library.title'))}>
  <!-- Figma 9.3 Your Favorites centered navbar -->
  <Navbar>
    <NavTitle>{t('library.title')}</NavTitle>
    <NavRight>
      <input
        bind:this={fileInput}
        type="file"
        accept=".epub,application/epub+zip"
        class="visually-hidden"
        id="import-epub-input"
        onchange={handleFileImport}
      />
      <button
        type="button"
        class="navbar-icon-btn bukku-touch-target"
        disabled={importing}
        aria-label={t('library.importEpub')}
        onclick={() => fileInput?.click()}
      >
        <i class="f7-icons" aria-hidden="true">plus_circle_fill</i>
      </button>
    </NavRight>
  </Navbar>

  <OfflineBanner />

  <div class="bukku-container">
    <div class="library-toolbar">
      <div class="bukku-underline-tabs" role="group" aria-label={t('library.title')}>
        <button
          type="button"
          class="bukku-underline-tab"
          aria-pressed={activeFilter === 'all'}
          onclick={() => (activeFilter = 'all')}
        >
          {t('library.filterAll')} ({libraryStore.savedBooks.length})
        </button>
        <button
          type="button"
          class="bukku-underline-tab"
          aria-pressed={activeFilter === 'reading'}
          onclick={() => (activeFilter = 'reading')}
        >
          {t('library.filterReading')}
        </button>
        <button
          type="button"
          class="bukku-underline-tab"
          aria-pressed={activeFilter === 'finished'}
          onclick={() => (activeFilter = 'finished')}
        >
          {t('library.filterFinished')}
        </button>
      </div>

      <div class="library-meta-actions">
        <span class="storage-pill">{formatBytes(libraryStore.storageBytes)}</span>
        <button
          type="button"
          class="view-toggle-btn bukku-touch-target"
          aria-label={viewMode === 'list' ? t('library.viewGrid') : t('library.viewList')}
          onclick={() => (viewMode = viewMode === 'list' ? 'grid' : 'list')}
        >
          <i class="f7-icons" aria-hidden="true">
            {viewMode === 'list' ? 'square_grid_2x2' : 'list_bullet'}
          </i>
        </button>
      </div>
    </div>

    {#if libraryStore.savedBooks.length === 0}
      <EmptyState
        icon="bookmark"
        title={t('library.emptyTitle')}
        description={t('library.emptyDesc')}
        actionLabel={t('library.exploreCta')}
        onAction={goExplore}
      />
    {:else if filteredBooks.length === 0}
      <EmptyState icon="book" title={t('search.emptyTitle')} description={t('library.emptyDesc')} />
    {:else if viewMode === 'list'}
      <!-- Figma 9.3 Your Favorites list rows (98:3792) -->
      <ul class="fav-list" role="list">
        {#each filteredBooks as book (book.id)}
          <li class="fav-row">
            <button
              type="button"
              class="fav-main bukku-touch-target"
              onclick={() => openBook(book)}
            >
              <div class="fav-thumb">
                <CoverImage
                  src={book.coverUrl}
                  title={book.title}
                  author={book.authors[0]?.name}
                  aspectRatio="1 / 1"
                  radius="8px"
                />
              </div>
              <div class="fav-text">
                <span class="fav-title" lang={book.languages[0] || 'en'}>{book.title}</span>
                <span class="fav-author">{formatAuthor(book)}</span>
                <span class="fav-status">{formatStatusLabel(book.id)}</span>
              </div>
            </button>

            <button
              type="button"
              class="fav-info-btn bukku-touch-target"
              aria-label="{t('book.detailsTitle')}: {book.title}"
              onclick={() => openDetails(book)}
            >
              <i class="f7-icons" aria-hidden="true">ellipsis_vertical</i>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <ul class="bukku-book-grid library-grid" role="list">
        {#each filteredBooks as book (book.id)}
          <li class="library-item">
            <BookCard
              {book}
              size="large"
              isDownloaded={true}
              enableViewTransition={false}
              progressFraction={libraryStore.getProgressFraction(book.id)}
              onSelect={openBook}
            />
            <button
              type="button"
              class="info-mini-btn bukku-touch-target"
              aria-label="{t('book.detailsTitle')}: {book.title}"
              onclick={() => openDetails(book)}
            >
              <i class="f7-icons" aria-hidden="true">info_circle</i>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</Page>

<style>
  .library-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-block: var(--space-1) var(--space-3);
  }

  .library-meta-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .storage-pill {
    font-size: 12px;
    font-weight: 600;
    color: var(--bukku-text-secondary);
    padding: 5px 10px;
    border-radius: var(--radius-pill);
    background: var(--bukku-surface-tint);
  }

  .view-toggle-btn {
    appearance: none;
    border: 1px solid var(--bukku-border);
    background: var(--bukku-surface);
    color: var(--bukku-text);
    inline-size: 36px;
    block-size: 36px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .view-toggle-btn i {
    font-size: 18px;
  }

  /* Figma 9.3 Your Favorites rows */
  .fav-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .fav-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-block: 14px;
    border-block-end: 1px solid var(--bukku-border);
  }

  .fav-main {
    appearance: none;
    border: 0;
    padding: 0;
    background: transparent;
    flex: 1;
    min-inline-size: 0;
    display: flex;
    align-items: center;
    gap: 16px;
    text-align: start;
    cursor: pointer;
  }

  .fav-thumb {
    inline-size: 56px;
    block-size: 56px;
    flex-shrink: 0;
    border-radius: 8px;
    overflow: hidden;
  }

  .fav-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 0;
  }

  .fav-title {
    font-family: var(--font-body);
    font-size: 16px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--bukku-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fav-author {
    font-size: 13px;
    color: var(--bukku-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fav-status {
    font-size: 13px;
    font-weight: 700;
    color: var(--bukku-accent);
  }

  .fav-info-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--bukku-text-secondary);
    inline-size: 40px;
    block-size: 40px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  .fav-info-btn i {
    font-size: 20px;
  }

  .library-item {
    position: relative;
  }

  .info-mini-btn {
    position: absolute;
    inset-block-start: 6px;
    inset-inline-end: 6px;
    inline-size: 32px;
    block-size: 32px;
    border-radius: 50%;
    border: 0;
    background: rgba(18, 18, 18, 0.72);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    backdrop-filter: blur(6px);
  }

  .info-mini-btn i {
    font-size: 16px;
  }
</style>
