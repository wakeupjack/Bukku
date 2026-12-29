<script lang="ts">
  import { Navbar, Page } from 'framework7-svelte';
  import type { Router } from 'framework7/types';
  import BookCard from '$lib/components/BookCard.svelte';
  import BookSkeleton from '$lib/components/BookSkeleton.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import ErrorState from '$lib/components/ErrorState.svelte';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import { t } from '$lib/i18n/index.svelte';
  import { runViewTransition, setPageTitle } from '$lib/platform/device';
  import { catalogService } from '$lib/services/catalog';
  import type { Book, BookLanguage, CatalogSort } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { settingsStore } from '$lib/stores/settings.svelte';

  interface Props {
    f7router: Router.Router;
    initialQuery?: string;
  }

  let { f7router, initialQuery = '' }: Props = $props();

  let query = $state<string>('');
  let consumedInitialQuery = $state<string | null>(null);
  let language = $state<BookLanguage>(settingsStore.bookLanguage);
  let sort = $state<CatalogSort>('popular');
  let results = $state<Book[]>([]);
  let totalCount = $state<number>(0);
  let nextPage = $state<number | null>(null);
  let loading = $state<boolean>(false);
  let loadingMore = $state<boolean>(false);
  let error = $state<string | null>(null);
  let hasSearched = $state<boolean>(false);

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;

  const LANGUAGES: BookLanguage[] = ['en', 'id', 'fr', 'de', 'es', 'all'];

  $effect(() => {
    if (initialQuery && consumedInitialQuery !== initialQuery) {
      consumedInitialQuery = initialQuery;
      query = initialQuery;
      void executeSearch(initialQuery, 1, false);
    }
  });

  async function executeSearch(searchText: string, page = 1, append = false): Promise<void> {
    const trimmed = searchText.trim();
    if (!trimmed) {
      activeController?.abort();
      activeController = null;
      hasSearched = false;
      results = [];
      totalCount = 0;
      nextPage = null;
      error = null;
      loading = false;
      loadingMore = false;
      return;
    }

    activeController?.abort();
    const controller = new AbortController();
    activeController = controller;

    if (append) {
      loadingMore = true;
    } else {
      loading = true;
      error = null;
      hasSearched = true;
    }

    try {
      const res = await catalogService.queryBooks({
        search: trimmed,
        language,
        sort,
        page,
        signal: controller.signal
      });

      if (controller !== activeController) return;

      if (append) {
        const seen = new Set(results.map((b) => b.id));
        results = [...results, ...res.books.filter((b) => !seen.has(b.id))];
      } else {
        results = res.books;
        settingsStore.addRecentSearch(trimmed);
      }
      totalCount = res.totalCount;
      nextPage = res.nextPage;
    } catch (err) {
      if (controller !== activeController) return;
      if ((err as Error).name !== 'AbortError') {
        error = err instanceof Error ? err.message : t('common.errorDesc');
      }
    } finally {
      if (controller === activeController) {
        loading = false;
        loadingMore = false;
      }
    }
  }

  function scheduleSearch(val: string): void {
    query = val;
    if (debounceTimer) clearTimeout(debounceTimer);
    if (!val.trim()) {
      void executeSearch('');
      return;
    }
    debounceTimer = setTimeout(() => {
      void executeSearch(val, 1, false);
    }, 320);
  }

  function handleSubmit(e: SubmitEvent): void {
    e.preventDefault();
    if (debounceTimer) clearTimeout(debounceTimer);
    void executeSearch(query, 1, false);
  }

  function setLanguage(lang: BookLanguage): void {
    language = lang;
    if (query.trim()) {
      void executeSearch(query, 1, false);
    }
  }

  function setSort(nextSort: CatalogSort): void {
    sort = nextSort;
    if (query.trim()) {
      void executeSearch(query, 1, false);
    }
  }

  function loadMore(): void {
    if (!nextPage || loadingMore || loading) return;
    void executeSearch(query, nextPage, true);
  }

  function openBook(book: Book): void {
    runViewTransition(() => {
      f7router.navigate(`/book/${encodeURIComponent(book.id)}/`, {
        props: { initialBook: book }
      });
    }, '#book-detail-heading');
  }
</script>

<Page
  name="search"
  infinite={nextPage !== null}
  infinitePreloader={loadingMore}
  onInfinite={loadMore}
  onPageTabShow={() => setPageTitle(t('search.title'))}
>
  <!-- Figma 5.1 Menu-Search centered navbar with back arrow -->
  <Navbar title={t('search.title')} backLink={t('common.back')} />
  <OfflineBanner />

  <div class="bukku-container">
    <form role="search" class="search-form" onsubmit={handleSubmit}>
      <label for="bukku-search-input" class="visually-hidden">{t('search.title')}</label>
      <div class="search-field">
        <i class="f7-icons search-icon" aria-hidden="true">search</i>
        <input
          id="bukku-search-input"
          type="search"
          class="search-input"
          placeholder={t('search.placeholder')}
          value={query}
          oninput={(e) => scheduleSearch((e.currentTarget as HTMLInputElement).value)}
        />
        {#if query}
          <button
            type="button"
            class="search-clear bukku-touch-target"
            aria-label={t('search.clearRecent')}
            onclick={() => scheduleSearch('')}
          >
            <i class="f7-icons" aria-hidden="true">xmark_circle_fill</i>
          </button>
        {/if}
      </div>
    </form>

    <!-- Language & Sort filters -->
    <div class="filter-bar">
      <div class="bukku-chip-row" role="group" aria-label={t('search.languageLabel')}>
        {#each LANGUAGES as lang (lang)}
          <button
            type="button"
            class="bukku-pill"
            aria-pressed={language === lang}
            onclick={() => setLanguage(lang)}
          >
            {t(`languages.${lang}`)}
          </button>
        {/each}
      </div>

      <div class="sort-row">
        <label for="bukku-sort-select" class="sort-label">{t('search.sortLabel')}</label>
        <select
          id="bukku-sort-select"
          class="sort-select"
          value={sort}
          onchange={(e) => setSort((e.currentTarget as HTMLSelectElement).value as CatalogSort)}
        >
          <option value="popular">{t('search.sortPopular')}</option>
          <option value="ascending">{t('search.sortAscending')}</option>
          <option value="descending">{t('search.sortNewest')}</option>
        </select>
      </div>
    </div>

    {#if !hasSearched}
      {#if settingsStore.recentSearches.length > 0}
        <!-- Figma 5.1 Recent Searches list (2110:3260) -->
        <section class="recent-section" aria-labelledby="recent-heading">
          <div class="bukku-section-header">
            <h2 id="recent-heading" class="recent-title">{t('search.recentTitle')}</h2>
            <button
              type="button"
              class="bukku-section-link"
              onclick={() => settingsStore.clearRecentSearches()}
            >
              {t('search.clearRecent')}
            </button>
          </div>

          <ul class="recent-list" role="list">
            {#each settingsStore.recentSearches as item (item)}
              <li class="recent-item">
                <button
                  type="button"
                  class="recent-btn bukku-touch-target"
                  onclick={() => {
                    query = item;
                    void executeSearch(item, 1, false);
                  }}
                >
                  <span>{item}</span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {:else}
        <EmptyState
          icon="sparkles"
          title={t('search.promptTitle')}
          description={t('search.promptDesc')}
        />
      {/if}
    {:else if loading}
      <div class="bukku-section">
        <BookSkeleton count={8} />
      </div>
    {:else if error}
      <ErrorState message={error} onRetry={() => executeSearch(query, 1, false)} />
    {:else if results.length === 0}
      <EmptyState
        icon="search"
        title={t('search.emptyTitle')}
        description={t('search.emptyDesc')}
      />
    {:else}
      <p class="results-meta" role="status" aria-live="polite">
        {t('search.resultsCount', { count: totalCount.toLocaleString() })}
      </p>

      <ul class="bukku-book-grid" role="list">
        {#each results as book (book.id)}
          <li>
            <BookCard
              {book}
              size="large"
              isDownloaded={libraryStore.isDownloaded(book.id)}
              progressFraction={libraryStore.getProgressFraction(book.id)}
              onSelect={openBook}
            />
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</Page>

<style>
  .search-form {
    margin-block-start: var(--space-3);
  }

  /* Figma 2110:3583 Search input */
  .search-field {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 4px 16px;
    border-radius: 8px;
    background: var(--bukku-surface-subtle);
    border: 1px solid var(--bukku-border);
  }

  .search-icon {
    font-size: 20px;
    color: var(--bukku-text-muted);
  }

  .search-input {
    flex: 1;
    min-block-size: 42px;
    border: 0;
    background: transparent;
    color: var(--bukku-text);
    font-family: var(--font-body);
    font-size: 16px;
    outline: none;
  }

  .search-input::placeholder {
    color: var(--bukku-text-muted);
  }

  .search-clear {
    border: 0;
    background: transparent;
    color: var(--bukku-text-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 4px;
  }

  .filter-bar {
    margin-block-start: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .sort-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .sort-label {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--bukku-text-muted);
  }

  .sort-select {
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid var(--bukku-border);
    background: var(--bukku-surface-subtle);
    color: var(--bukku-text);
    font-size: var(--text-xs);
    font-weight: 600;
  }

  .recent-section {
    margin-block-start: var(--space-6);
  }

  .recent-title {
    margin: 0;
    font-family: var(--font-heading);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.01em;
    color: var(--bukku-text);
  }

  .recent-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .recent-item {
    border-block-end: 1px solid var(--bukku-divider);
  }

  .recent-item:last-child {
    border-block-end: 0;
  }

  .recent-btn {
    appearance: none;
    border: 0;
    background: transparent;
    inline-size: 100%;
    text-align: start;
    padding: 14px 0;
    font-family: var(--font-body);
    font-size: 16px;
    font-weight: 400;
    line-height: 1.5;
    color: var(--bukku-text-secondary);
    cursor: pointer;
  }

  .results-meta {
    margin: var(--space-3) 0;
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--bukku-text-muted);
  }
</style>
