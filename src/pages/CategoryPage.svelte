<script lang="ts">
  import { onMount } from 'svelte';
  import { Navbar, NavLeft, NavRight, NavTitle, Page, f7 } from 'framework7-svelte';
  import type { Router } from 'framework7/types';
  import BookCard from '$lib/components/BookCard.svelte';
  import BookSkeleton from '$lib/components/BookSkeleton.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import ErrorState from '$lib/components/ErrorState.svelte';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import { t } from '$lib/i18n/index.svelte';
  import { runViewTransition, setPageTitle } from '$lib/platform/device';
  import { catalogService } from '$lib/services/catalog';
  import { BOOK_CATEGORIES, getCategoryBySlug } from '$lib/sources/categories';
  import type { Book } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { settingsStore } from '$lib/stores/settings.svelte';

  interface Props {
    f7router: Router.Router;
    slug?: string;
  }

  let { f7router, slug }: Props = $props();

  const isTabRoot = $derived(!slug);
  let activeSlug = $state<string>('all');

  const activeCategory = $derived(activeSlug === 'all' ? undefined : getCategoryBySlug(activeSlug));
  const pageTitle = $derived(
    isTabRoot
      ? t('categories.title')
      : activeCategory
        ? t(activeCategory.i18nKey)
        : decodeURIComponent(slug || '')
  );

  let books = $state<Book[]>([]);
  let nextPage = $state<number | null>(null);
  let loading = $state<boolean>(true);
  let loadingMore = $state<boolean>(false);
  let error = $state<string | null>(null);
  let loadedLanguage = $state<string | null>(null);
  let activeRequestId = 0;

  async function loadPage(page = 1, append = false, bypassCache = false): Promise<void> {
    const reqId = ++activeRequestId;
    const lang = settingsStore.bookLanguage;
    loadedLanguage = lang;
    if (append) {
      loadingMore = true;
    } else {
      loading = true;
      error = null;
    }

    try {
      const topic = activeSlug === 'all' ? undefined : (activeCategory?.topicQuery ?? activeSlug);
      const res = await catalogService.queryBooks(
        {
          topic,
          language: lang,
          sort: 'popular',
          page
        },
        bypassCache
      );
      if (reqId !== activeRequestId) return;

      if (append) {
        const seen = new Set(books.map((b) => b.id));
        books = [...books, ...res.books.filter((b) => !seen.has(b.id))];
      } else {
        books = res.books;
      }
      nextPage = res.nextPage;
    } catch (err) {
      if (reqId !== activeRequestId) return;
      error = err instanceof Error ? err.message : t('common.errorDesc');
    } finally {
      if (reqId === activeRequestId) {
        loading = false;
        loadingMore = false;
      }
    }
  }

  onMount(() => {
    activeSlug = slug ? decodeURIComponent(slug) : 'all';
    setPageTitle(pageTitle);
    void loadPage(1, false, false);
  });

  $effect(() => {
    const lang = settingsStore.bookLanguage;
    if (loadedLanguage !== null && loadedLanguage !== lang) {
      nextPage = null;
      void loadPage(1, false, false);
    }
  });

  function selectCategory(nextSlug: string): void {
    if (nextSlug === activeSlug) return;
    activeSlug = nextSlug;
    nextPage = null;
    setPageTitle(pageTitle);
    void loadPage(1, false, false);
  }

  async function handleRefresh(done: () => void): Promise<void> {
    await loadPage(1, false, true);
    done();
  }

  function loadMore(): void {
    if (!nextPage || loading || loadingMore) return;
    void loadPage(nextPage, true, false);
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
  name="category"
  ptr
  onPtrRefresh={handleRefresh}
  infinite={nextPage !== null}
  infinitePreloader={loadingMore}
  onInfinite={loadMore}
  onPageTabShow={() => setPageTitle(pageTitle)}
>
  {#if isTabRoot}
    <!-- Figma 5 Menu centered navbar -->
    <Navbar>
      <NavLeft>
        <button
          type="button"
          class="navbar-icon-btn bukku-touch-target"
          aria-label={t('tabs.search')}
          onclick={() => f7router.navigate('/search/')}
        >
          <i class="f7-icons" aria-hidden="true">search</i>
        </button>
      </NavLeft>
      <NavTitle>{t('categories.title')}</NavTitle>
      <NavRight>
        <button
          type="button"
          class="navbar-icon-btn bukku-touch-target"
          aria-label={t('tabs.library')}
          onclick={() => f7.tab.show('#view-library', true)}
        >
          <i class="f7-icons" aria-hidden="true">bookmark</i>
          {#if libraryStore.savedBooks.length > 0}
            <span class="navbar-dot" aria-hidden="true"></span>
          {/if}
        </button>
      </NavRight>
    </Navbar>
  {:else}
    <Navbar title={pageTitle} backLink={t('common.back')} />
  {/if}

  <OfflineBanner />

  <div class="bukku-container">
    <!-- Horizontal underline tabs matching Figma 5 Menu (1864:5845) -->
    <div class="bukku-underline-tabs category-tabs" role="group" aria-label={t('categories.title')}>
      <button
        type="button"
        class="bukku-underline-tab"
        aria-pressed={activeSlug === 'all'}
        onclick={() => selectCategory('all')}
      >
        {t('categories.all')}
      </button>
      {#each BOOK_CATEGORIES as cat (cat.slug)}
        <button
          type="button"
          class="bukku-underline-tab"
          aria-pressed={activeSlug === cat.slug}
          onclick={() => selectCategory(cat.slug)}
        >
          {t(cat.i18nKey)}
        </button>
      {/each}
    </div>

    <div class="category-grid-wrap">
      {#if loading}
        <BookSkeleton count={8} />
      {:else if error}
        <ErrorState message={error} onRetry={() => loadPage(1, false, true)} />
      {:else if books.length === 0}
        <EmptyState
          icon="book"
          title={t('search.emptyTitle')}
          description={t('search.emptyDesc')}
        />
      {:else}
        <ul class="bukku-book-grid" role="list">
          {#each books as book (book.id)}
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
  </div>
</Page>

<style>
  .category-tabs {
    margin-block-start: var(--space-1);
    margin-block-end: var(--space-4);
  }

  .category-grid-wrap {
    margin-block-start: var(--space-1);
  }
</style>
