<script lang="ts">
  import { onMount } from 'svelte';
  import { Page, f7 } from 'framework7-svelte';
  import type { Router } from 'framework7/types';
  import { Search, Star, User } from 'lucide-svelte';
  import CoverImage from '$lib/components/CoverImage.svelte';
  import ErrorState from '$lib/components/ErrorState.svelte';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import { t } from '$lib/i18n/index.svelte';
  import {
    clearActiveViewTransitions,
    runViewTransition,
    setPageTitle
  } from '$lib/platform/device';
  import { catalogService } from '$lib/services/catalog';
  import type { Book } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { readerStore } from '$lib/stores/reader.svelte';
  import { settingsStore } from '$lib/stores/settings.svelte';

  interface Props {
    f7router: Router.Router;
  }

  let { f7router }: Props = $props();

  let curatedBooks = $state<Book[]>([]);
  let popularBooks = $state<Book[]>([]);
  let loadingPopular = $state<boolean>(true);
  let popularError = $state<string | null>(null);
  let loadedLanguage = $state<string | null>(null);
  let searchQuery = $state<string>('');

  const heroContinue = $derived(libraryStore.continueReading[0] ?? null);

  // Dynamic covers for the Top Books Category collage & banners
  const collageBooks = $derived.by(() => {
    const pool = [...curatedBooks, ...popularBooks];
    return pool.slice(0, 6);
  });

  function formatAuthorName(book: Book): string {
    const raw = book.authors[0]?.name;
    if (!raw) return t('book.unknownAuthor');
    if (!raw.includes(',')) return raw;
    const [last, first] = raw.split(',').map((s) => s.trim());
    return first ? `${first} ${last}` : last;
  }

  function getStarCount(book: Book): number {
    const count = book.downloadCount ?? 0;
    if (count >= 45000) return 5;
    if (count >= 15000) return 4;
    if (count >= 3000) return 4;
    return 3;
  }

  async function loadAll(bypassCache = false): Promise<void> {
    popularError = null;
    loadingPopular = true;
    const lang = settingsStore.bookLanguage;
    loadedLanguage = lang;

    try {
      curatedBooks = await catalogService.getCuratedBooks();
    } catch {
      // Built-in curated list fallback is already handled inside adapter
    }

    try {
      const res = await catalogService.queryBooks(
        { language: lang, sort: 'popular', page: 1 },
        bypassCache
      );
      popularBooks = res.books;
    } catch (err) {
      popularError = err instanceof Error ? err.message : t('common.errorDesc');
    } finally {
      loadingPopular = false;
    }
  }

  onMount(() => {
    setPageTitle(t('discover.title'));
    void loadAll(false);
  });

  $effect(() => {
    const lang = settingsStore.bookLanguage;
    if (loadedLanguage !== null && loadedLanguage !== lang) {
      void loadAll(false);
    }
  });

  async function handlePtrRefresh(done: () => void): Promise<void> {
    await loadAll(true);
    done();
  }

  function openBook(book: Book, sourceEl?: HTMLElement | null): void {
    const coverEl = sourceEl?.querySelector<HTMLElement>('.cover-frame') ?? null;
    if (coverEl) {
      clearActiveViewTransitions();
      coverEl.style.viewTransitionName = 'book-cover-hero';
      coverEl.setAttribute('data-vt-active', 'true');
    }
    runViewTransition(() => {
      f7router.navigate(`/book/${encodeURIComponent(book.id)}/`, {
        props: { initialBook: book }
      });
    }, '#book-detail-heading');
  }

  function handleSearchSubmit(ev: SubmitEvent): void {
    ev.preventDefault();
    const trimmed = searchQuery.trim();
    f7router.navigate('/search/', trimmed ? { props: { initialQuery: trimmed } } : undefined);
    searchQuery = '';
  }

  function openCategory(slug: string): void {
    if (slug === 'all') {
      f7.tab.show('#view-category', true);
      return;
    }
    f7router.navigate(`/category/${encodeURIComponent(slug)}/`);
  }

  function openProfile(): void {
    f7.tab.show('#view-settings', true);
  }
</script>

<Page
  name="discover"
  ptr
  onPtrRefresh={handlePtrRefresh}
  onPageTabShow={() => setPageTitle(t('discover.title'))}
>
  <OfflineBanner />

  <main id="main-content" class="home-page" tabindex="-1">
    <div class="home-inner">
      <!-- Figma 6244:3902 Flush Header + Placeholder Avatar -->
      <header class="home-header">
        <div class="home-header-top">
          <h1 class="home-title">{t('discover.title')}</h1>
          <button
            type="button"
            class="home-avatar bukku-touch-target"
            aria-label={t('tabs.settings')}
            onclick={openProfile}
          >
            <User size={22} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
        <p class="home-subtitle">{t('discover.dailyGoalSubtitle')}</p>
      </header>

      <!-- Figma 6244:3808 Full-Width Pill Search Bar -->
      <form role="search" class="home-search-form" onsubmit={handleSearchSubmit}>
        <label for="home-search-input" class="visually-hidden">
          {t('discover.searchPlaceholder')}
        </label>
        <input
          id="home-search-input"
          type="search"
          class="home-search-input"
          placeholder={t('discover.searchPlaceholder')}
          bind:value={searchQuery}
        />
        <button type="submit" class="home-search-btn" aria-label={t('tabs.search')}>
          <Search size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </form>

      <!-- Compact Resume Strip (shown only when user has active reading progress) -->
      {#if heroContinue}
        <section class="resume-strip" aria-label={t('discover.continueReading')}>
          <div class="resume-thumb">
            <CoverImage
              src={heroContinue.book.coverUrl}
              title={heroContinue.book.title}
              author={heroContinue.book.authors[0]?.name}
              aspectRatio="2 / 3"
              radius="4px"
            />
          </div>
          <div class="resume-info">
            <span class="resume-eyebrow">{t('discover.continueReading')}</span>
            <span class="resume-title" lang={heroContinue.book.languages[0] || 'en'}>
              {heroContinue.book.title}
            </span>
            <div class="resume-bar-row">
              <div class="resume-bar">
                <div
                  class="resume-bar-fill"
                  style:width="{Math.round(heroContinue.progress.fraction * 100)}%"
                ></div>
              </div>
              <span class="resume-pct">
                {Math.round(heroContinue.progress.fraction * 100)}%
              </span>
            </div>
          </div>
          <button
            type="button"
            class="resume-cta bukku-touch-target"
            onclick={() => readerStore.open(heroContinue.book)}
          >
            {t('discover.resume')}
          </button>
        </section>
      {/if}

      <!-- Figma 6244:3812 Must Read Horizontal Cover Carousel -->
      <section class="home-section" aria-labelledby="must-read-heading">
        <div class="home-section-head">
          <div class="home-section-copy">
            <h2 id="must-read-heading" class="home-section-title">
              {t('discover.mustReadTitle')}
            </h2>
            <p class="home-section-sub">{t('discover.mustReadSubtitle')}</p>
          </div>
          <button type="button" class="home-see-all" onclick={() => openCategory('all')}>
            {t('discover.seeAll')}
          </button>
        </div>

        {#if curatedBooks.length === 0}
          <div class="must-read-track" aria-hidden="true">
            {#each [0, 1, 2, 3] as idx (idx)}
              <div class="must-read-skeleton skeleton-effect-wave"></div>
            {/each}
          </div>
        {:else}
          <div
            class="must-read-track"
            role="region"
            aria-roledescription="carousel"
            aria-label={t('discover.mustReadTitle')}
          >
            {#each curatedBooks as book, index (book.id)}
              <button
                type="button"
                class="must-read-card"
                aria-label="{book.title} — {formatAuthorName(book)}"
                onclick={(ev) => openBook(book, ev.currentTarget)}
              >
                <CoverImage
                  src={book.coverUrl}
                  title={book.title}
                  author={formatAuthorName(book)}
                  priority={index === 0 ? 'high' : index >= 3 ? 'low' : 'normal'}
                  aspectRatio="148 / 217"
                  radius="4px"
                />
              </button>
            {/each}
          </div>
        {/if}
      </section>

      <!-- Figma 6244:3877 Top Books Category Horizontal Banner Carousel -->
      <section class="home-section category-section" aria-labelledby="top-category-heading">
        <div class="home-section-head">
          <div class="home-section-copy">
            <h2 id="top-category-heading" class="home-section-title">
              {t('discover.topCategoryTitle')}
            </h2>
            <p class="home-section-sub">{t('discover.topCategorySubtitle')}</p>
          </div>
        </div>

        <div
          class="category-track"
          role="region"
          aria-roledescription="carousel"
          aria-label={t('discover.topCategoryTitle')}
        >
          <!-- Card 1: Self-Development / Philosophy with 3 tilted real covers -->
          <button
            type="button"
            class="cat-banner is-gray"
            onclick={() => openCategory('philosophy')}
          >
            <div class="cat-copy">
              <span class="cat-title">{t('discover.catSelfDevTitle')}</span>
              <span class="cat-sub">{t('discover.catSelfDevSub')}</span>
            </div>
            <div class="cat-collage" aria-hidden="true">
              {#if collageBooks[4]}
                <div class="collage-book is-back">
                  <CoverImage
                    src={collageBooks[4].coverUrl}
                    title={collageBooks[4].title}
                    aspectRatio="2 / 3"
                    radius="2px"
                  />
                </div>
              {/if}
              {#if collageBooks[0]}
                <div class="collage-book is-mid">
                  <CoverImage
                    src={collageBooks[0].coverUrl}
                    title={collageBooks[0].title}
                    aspectRatio="2 / 3"
                    radius="2px"
                  />
                </div>
              {/if}
              {#if collageBooks[1]}
                <div class="collage-book is-front">
                  <CoverImage
                    src={collageBooks[1].coverUrl}
                    title={collageBooks[1].title}
                    aspectRatio="2 / 3"
                    radius="2px"
                  />
                </div>
              {/if}
            </div>
          </button>

          <!-- Card 2: Free Ebooks (#e64a19) -->
          <button type="button" class="cat-banner is-orange" onclick={() => openCategory('all')}>
            <div class="cat-copy is-wide">
              <span class="cat-title is-light">
                <span class="cat-title-dark">{t('discover.catFreePrefix')}</span>
                {' '}{t('discover.catFreeSuffix')}
              </span>
              <span class="cat-sub is-light">{t('discover.catFreeSub')}</span>
            </div>
            {#if collageBooks[2]}
              <div class="cat-single-cover" aria-hidden="true">
                <CoverImage
                  src={collageBooks[2].coverUrl}
                  title={collageBooks[2].title}
                  aspectRatio="105 / 137"
                  radius="4px"
                />
              </div>
            {/if}
          </button>

          <!-- Card 3: Historical Fiction (#7986cb) -->
          <button
            type="button"
            class="cat-banner is-indigo"
            onclick={() => openCategory('history')}
          >
            <div class="cat-copy is-wide">
              <span class="cat-title is-light">{t('discover.catHistoryTitle')}</span>
              <span class="cat-sub is-light">{t('discover.catHistorySub')}</span>
            </div>
            {#if collageBooks[3]}
              <div class="cat-single-cover is-angled" aria-hidden="true">
                <CoverImage
                  src={collageBooks[3].coverUrl}
                  title={collageBooks[3].title}
                  aspectRatio="105 / 145"
                  radius="4px"
                />
              </div>
            {/if}
          </button>

          <!-- Card 4: Mystery & Gothic (#212121) -->
          <button type="button" class="cat-banner is-dark" onclick={() => openCategory('mystery')}>
            <div class="cat-copy is-wide">
              <span class="cat-title is-light">{t('discover.catMysteryTitle')}</span>
              <span class="cat-sub is-light-muted">{t('discover.catMysterySub')}</span>
            </div>
            {#if collageBooks[5]}
              <div class="cat-single-cover is-angled" aria-hidden="true">
                <CoverImage
                  src={collageBooks[5].coverUrl}
                  title={collageBooks[5].title}
                  aspectRatio="105 / 145"
                  radius="4px"
                />
              </div>
            {/if}
          </button>
        </div>
      </section>

      <!-- Figma 6244:3825 Popular Books Horizontal Card + Rating Carousel -->
      <section class="home-section" aria-labelledby="popular-books-heading">
        <div class="home-section-head">
          <div class="home-section-copy">
            <h2 id="popular-books-heading" class="home-section-title">
              {t('discover.popularBooksTitle')}
            </h2>
            <p class="home-section-sub">{t('discover.popularBooksSubtitle')}</p>
          </div>
          <button type="button" class="home-see-all" onclick={() => openCategory('fiction')}>
            {t('discover.seeAll')}
          </button>
        </div>

        {#if loadingPopular}
          <div class="popular-track" aria-hidden="true">
            {#each [0, 1, 2] as idx (idx)}
              <div class="popular-skeleton-card">
                <div class="popular-skeleton-cover skeleton-effect-wave"></div>
                <div class="popular-skeleton-line skeleton-effect-wave"></div>
                <div class="popular-skeleton-line is-short skeleton-effect-wave"></div>
              </div>
            {/each}
          </div>
        {:else if popularError}
          <ErrorState message={popularError} onRetry={() => loadAll(true)} />
        {:else}
          <div
            class="popular-track"
            role="region"
            aria-roledescription="carousel"
            aria-label={t('discover.popularBooksTitle')}
          >
            {#each popularBooks as book (book.id)}
              <button
                type="button"
                class="popular-card"
                onclick={(ev) => openBook(book, ev.currentTarget)}
              >
                <div class="popular-cover-wrap">
                  <CoverImage
                    src={book.coverUrl}
                    title={book.title}
                    author={formatAuthorName(book)}
                    priority="normal"
                    aspectRatio="168 / 246"
                    radius="4px"
                  />
                </div>
                <div class="popular-info">
                  <span class="popular-title" lang={book.languages[0] || 'en'}>
                    {book.title}
                  </span>
                  <span class="popular-author" lang={book.languages[0] || 'en'}>
                    {t('discover.byAuthor', { author: formatAuthorName(book) })}
                  </span>
                  <div class="popular-stars" aria-label="{getStarCount(book)} / 5">
                    {#each [1, 2, 3, 4, 5] as n (n)}
                      <Star
                        size={12}
                        strokeWidth={1.5}
                        fill={n <= getStarCount(book)
                          ? 'var(--bukku-amber-star)'
                          : 'var(--bukku-border)'}
                        color={n <= getStarCount(book)
                          ? 'var(--bukku-amber-star)'
                          : 'var(--bukku-border)'}
                        aria-hidden="true"
                      />
                    {/each}
                  </div>
                </div>
              </button>
            {/each}
          </div>
        {/if}
      </section>
    </div>
  </main>
</Page>

<style>
  .home-page {
    container-type: inline-size;
    min-block-size: 100%;
    background: var(--bukku-home-bg);
    color: var(--bukku-text);
    padding-block-start: calc(20px + env(safe-area-inset-top, 0px));
    padding-block-end: calc(var(--space-8) + 76px);
  }

  .home-inner {
    max-inline-size: 1080px;
    margin-inline: auto;
    padding-inline: 16px;
  }

  @container (min-width: 600px) {
    .home-inner {
      padding-inline: 24px;
    }

    .must-read-track,
    .category-track,
    .popular-track {
      margin-inline: -24px;
      padding-inline: 24px;
    }
  }

  /* Flush Header (Figma 6244:3902) */
  .home-header {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .home-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .home-title {
    margin: 0;
    font-family: var(--font-heading);
    font-size: clamp(2.25rem, 8cqi, 2.75rem);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
    color: var(--bukku-text);
  }

  /* Placeholder Profile Avatar */
  .home-avatar {
    appearance: none;
    border: 0;
    padding: 0;
    inline-size: 42px;
    block-size: 42px;
    border-radius: 9999px;
    background: linear-gradient(145deg, #ef5350 0%, #e53935 100%);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    box-shadow: 0 4px 12px rgba(229, 57, 53, 0.28);
  }

  .home-subtitle {
    margin: 0;
    font-family: var(--font-body);
    font-size: 16px;
    font-weight: 400;
    line-height: 1.4;
    color: var(--bukku-text-secondary);
  }

  /* Full-Width Pill Search Bar (Figma 6244:3808) */
  .home-search-form {
    margin-block-start: 28px;
    display: flex;
    align-items: center;
    gap: 8px;
    block-size: 52px;
    padding-inline: 18px 8px;
    border-radius: 9999px;
    background: var(--bukku-search-pill);
  }

  .home-search-input {
    flex: 1;
    min-inline-size: 0;
    border: 0;
    background: transparent;
    color: var(--bukku-text);
    font-family: var(--font-body);
    font-size: 16px;
    font-weight: 400;
    line-height: 1;
    outline: none;
  }

  .home-search-input::placeholder {
    color: var(--bukku-text-secondary);
  }

  .home-search-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--bukku-text-secondary);
    inline-size: 40px;
    block-size: 40px;
    border-radius: 9999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  /* Optional Resume Strip */
  .resume-strip {
    margin-block-start: 20px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 12px;
    background: var(--bukku-surface);
    border: 1px solid var(--bukku-border);
    box-shadow: var(--shadow-card);
    overflow: hidden;
  }

  .resume-thumb {
    inline-size: 40px;
    flex-shrink: 0;
  }

  .resume-info {
    flex: 1;
    min-inline-size: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .resume-eyebrow {
    font-size: 11px;
    font-weight: 600;
    color: var(--bukku-red-action);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .resume-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--bukku-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .resume-bar-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .resume-bar {
    flex: 1;
    block-size: 4px;
    border-radius: 999px;
    background: var(--bukku-border);
    overflow: hidden;
  }

  .resume-bar-fill {
    block-size: 100%;
    border-radius: 999px;
    background: var(--bukku-red-action);
  }

  .resume-pct {
    font-size: 11px;
    font-weight: 600;
    color: var(--bukku-text-secondary);
  }

  .resume-cta {
    appearance: none;
    border: 0;
    padding: 8px 14px;
    border-radius: 999px;
    background: var(--bukku-accent);
    color: var(--bukku-accent-contrast);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    inline-size: auto;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  /* Section Headers (Figma 6244:3813 & 3826) */
  .home-section {
    margin-block-start: 30px;
  }

  .category-section {
    margin-block-start: 18px;
  }

  .home-section-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    margin-block-end: 20px;
  }

  .home-section-copy {
    flex: 1;
    min-inline-size: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .home-section-title {
    margin: 0;
    font-family: var(--font-heading);
    font-size: 24px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: var(--bukku-text);
  }

  .home-section-sub {
    margin: 0;
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 400;
    line-height: 1.3;
    color: var(--bukku-text-secondary);
  }

  .home-see-all {
    appearance: none;
    border: 0;
    background: transparent;
    padding: 6px 4px;
    min-block-size: 32px;
    color: var(--bukku-red-action);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    inline-size: auto;
    display: inline-flex;
    align-items: center;
  }

  /* Shared Carousel Track Rules (modern-web-guidance: carousel) */
  .must-read-track,
  .category-track,
  .popular-track {
    display: flex;
    gap: 20px;
    margin-inline: -16px;
    padding-inline: 16px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
    touch-action: pan-x pan-y;
    scrollbar-width: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    .must-read-track,
    .category-track,
    .popular-track {
      scroll-behavior: smooth;
    }
  }

  .must-read-track::-webkit-scrollbar,
  .category-track::-webkit-scrollbar,
  .popular-track::-webkit-scrollbar {
    display: none;
  }

  /* Must Read Carousel (Figma 6244:3818) — extra bottom padding preserves deep shadow */
  .must-read-track {
    padding-block: 4px 28px;
  }

  .must-read-card {
    appearance: none;
    border: 0;
    padding: 0;
    background: transparent;
    flex: 0 0 148px;
    border-radius: 4px;
    cursor: pointer;
    scroll-snap-align: start;
    box-shadow: 0 16px 32px -8px rgba(12, 12, 13, 0.36);
    transition: transform 180ms ease;
  }

  .must-read-card:hover {
    transform: translateY(-2px);
  }

  .must-read-skeleton {
    flex: 0 0 148px;
    aspect-ratio: 148 / 217;
    border-radius: 4px;
    background: var(--bukku-divider);
  }

  /* Top Books Category Banners (Figma 6244:3881) */
  .category-track {
    padding-block: 4px 16px;
  }

  .cat-banner {
    appearance: none;
    border: 0;
    padding: 0;
    flex: 0 0 min(315px, 84cqi);
    block-size: 161px;
    border-radius: 12px;
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    text-align: start;
    cursor: pointer;
    scroll-snap-align: start;
    box-shadow:
      0 1px 4px rgba(12, 12, 13, 0.1),
      0 1px 4px rgba(12, 12, 13, 0.05);
  }

  .cat-banner.is-gray {
    background: var(--bukku-cat-gray);
  }

  .cat-banner.is-orange {
    background: #e64a19;
  }

  .cat-banner.is-indigo {
    background: #7986cb;
  }

  .cat-banner.is-dark {
    background: #212121;
  }

  .cat-copy {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 16px;
    max-inline-size: calc(100% - 144px);
  }

  .cat-copy.is-wide {
    max-inline-size: calc(100% - 118px);
  }

  .cat-title {
    font-family: var(--font-heading);
    font-size: 20px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.02em;
    color: var(--bukku-text);
  }

  .cat-title.is-light {
    color: #ffffff;
  }

  .cat-title-dark {
    color: #212121;
  }

  .cat-sub {
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 400;
    line-height: 1.3;
    color: var(--bukku-text-secondary);
  }

  .cat-sub.is-light {
    color: rgba(255, 255, 255, 0.92);
  }

  .cat-sub.is-light-muted {
    color: rgba(255, 255, 255, 0.72);
  }

  /* 3-Book Tilted Collage (Figma 6244:3884, 3889, 3890) */
  .cat-collage {
    position: absolute;
    inset-block: 0;
    inset-inline-end: -14px;
    inline-size: 158px;
    pointer-events: none;
  }

  .collage-book {
    position: absolute;
    transform: rotate(-20deg);
    border-radius: 2px;
    box-shadow:
      0 16px 16px -8px rgba(12, 12, 13, 0.16),
      0 4px 4px -4px rgba(12, 12, 13, 0.08);
  }

  .collage-book.is-mid {
    inline-size: 74px;
    inset-inline-start: 0;
    inset-block-start: -4px;
    z-index: 1;
  }

  .collage-book.is-back {
    inline-size: 66px;
    inset-inline-end: -6px;
    inset-block-start: -8px;
    z-index: 2;
  }

  .collage-book.is-front {
    inline-size: 76px;
    inset-inline-start: 48px;
    inset-block-start: 50px;
    z-index: 3;
  }

  .cat-single-cover {
    position: absolute;
    inset-inline-end: 12px;
    inset-block-start: 12px;
    inline-size: 98px;
    box-shadow: 0 12px 24px rgba(12, 12, 13, 0.28);
    border-radius: 4px;
    overflow: hidden;
    pointer-events: none;
  }

  .cat-single-cover.is-angled {
    transform: rotate(-8deg);
    inset-block-start: 18px;
    inset-inline-end: 14px;
  }

  /* Popular Books Carousel (Figma 6244:3831) */
  .popular-track {
    padding-block: 4px 20px;
  }

  .popular-card {
    appearance: none;
    border: 0;
    padding: 0;
    background: transparent;
    flex: 0 0 168px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    text-align: start;
    cursor: pointer;
    scroll-snap-align: start;
  }

  .popular-cover-wrap {
    inline-size: 168px;
    border-radius: 4px;
    box-shadow:
      0 16px 32px -4px rgba(12, 12, 13, 0.14),
      0 4px 4px -4px rgba(12, 12, 13, 0.06);
    transition: transform 180ms ease;
  }

  .popular-card:hover .popular-cover-wrap {
    transform: translateY(-2px);
  }

  .popular-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-inline-size: 0;
  }

  .popular-title {
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 500;
    line-height: 1.25;
    color: var(--bukku-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .popular-author {
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 400;
    line-height: 1.2;
    color: var(--bukku-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .popular-stars {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-block-start: 2px;
  }

  .popular-skeleton-card {
    flex: 0 0 168px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .popular-skeleton-cover {
    aspect-ratio: 168 / 246;
    border-radius: 4px;
    background: var(--bukku-divider);
  }

  .popular-skeleton-line {
    block-size: 12px;
    inline-size: 86%;
    border-radius: 4px;
    background: var(--bukku-divider);
  }

  .popular-skeleton-line.is-short {
    inline-size: 58%;
  }
</style>
