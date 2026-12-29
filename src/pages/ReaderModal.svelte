<script lang="ts">
  import { onMount } from 'svelte';
  import { SystemBars } from '@capacitor/core';
  import { libraryRepo } from '$lib/db/dexie';
  import { t } from '$lib/i18n/index.svelte';
  import { isNativePlatform, setPageTitle } from '$lib/platform/device';
  import { FINISHED_FRACTION_THRESHOLD } from '$lib/services/download';
  import { buildReaderCss, READER_PALETTES } from '$lib/services/reader-style';
  import type { Book, BookmarkItem, ReaderFontFamily, ReaderTheme } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { readerStore } from '$lib/stores/reader.svelte';
  import { settingsStore } from '$lib/stores/settings.svelte';

  interface TocItem {
    label: string;
    href?: string;
    subitems?: TocItem[];
  }

  interface FoliateViewElement extends HTMLElement {
    book?: {
      toc?: TocItem[];
      dir?: string;
    };
    renderer?: HTMLElement & {
      setStyles?: (css: string) => void;
      start?: number;
      end?: number;
      viewSize?: number;
      nextSection?: () => Promise<void>;
      prevSection?: () => Promise<void>;
    };
    open: (file: File) => Promise<void>;
    init: (opts: { lastLocation?: string; showTextStart?: boolean }) => Promise<void>;
    close: () => void;
    prev: () => Promise<void>;
    next: () => Promise<void>;
    goLeft: () => Promise<void>;
    goRight: () => Promise<void>;
    goTo: (target: string | number) => Promise<void>;
    goToFraction: (fraction: number) => Promise<void>;
  }

  interface Props {
    book: Book;
  }

  let { book }: Props = $props();

  let stageEl = $state<HTMLDivElement | undefined>(undefined);
  let viewEl: FoliateViewElement | null = null;

  let loading = $state<boolean>(true);
  let error = $state<string | null>(null);
  let chromeVisible = $state<boolean>(true);
  let activeDrawer = $state<'none' | 'toc' | 'bookmarks' | 'appearance'>('none');

  let tocItems = $state<TocItem[]>([]);
  let bookmarks = $state<BookmarkItem[]>([]);
  let fraction = $state<number>(0);
  let currentCfi = $state<string>('');
  let chapterLabel = $state<string>('');
  let currentExcerpt = $state<string>('');

  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let seekTimer: ReturnType<typeof setTimeout> | null = null;
  let isScrubbing = false;
  let lastSectionJumpAt = 0;

  const palette = $derived(READER_PALETTES[settingsStore.readerTheme]);
  const percentDisplay = $derived(Math.round(fraction * 100));
  const isCurrentBookmarked = $derived(
    Boolean(currentCfi && bookmarks.some((bm) => bm.cfi === currentCfi))
  );

  function applyStylesToView(): void {
    if (!viewEl?.renderer) return;
    const css = buildReaderCss({
      theme: settingsStore.readerTheme,
      fontFamily: settingsStore.readerFontFamily,
      fontSize: settingsStore.readerFontSize,
      lineHeight: settingsStore.readerLineHeight,
      margin: settingsStore.readerMargin
    });
    viewEl.renderer.setAttribute('flow', 'scrolled');
    viewEl.renderer.setAttribute('margin', `${settingsStore.readerMargin}px`);
    viewEl.renderer.setAttribute('gap', '0%');
    viewEl.renderer.setAttribute('max-inline-size', '740px');
    viewEl.renderer.setAttribute('max-column-count', '1');
    viewEl.renderer.setStyles?.(css);
  }

  function tryOverscrollSection(direction: 'next' | 'prev'): void {
    const renderer = viewEl?.renderer;
    if (!renderer) return;
    const now = Date.now();
    if (now - lastSectionJumpAt < 650) return;

    const start = renderer.start ?? 0;
    const end = renderer.end ?? 0;
    const viewSize = renderer.viewSize ?? 0;
    if (viewSize <= 0) return;

    if (direction === 'next' && viewSize - end <= 4) {
      lastSectionJumpAt = now;
      void renderer.nextSection?.();
    } else if (direction === 'prev' && start <= 2) {
      lastSectionJumpAt = now;
      void viewEl?.prev?.();
    }
  }

  function attachVerticalOverscroll(target: EventTarget): () => void {
    let touchStartY = 0;
    let startedAtBottom = false;
    let startedAtTop = false;

    const onWheel = (ev: Event) => {
      if (activeDrawer !== 'none') return;
      const wheel = ev as WheelEvent;
      if (wheel.deltaY > 12) {
        tryOverscrollSection('next');
      } else if (wheel.deltaY < -12) {
        tryOverscrollSection('prev');
      }
    };

    const onTouchStart = (ev: Event) => {
      const touch = (ev as TouchEvent).changedTouches?.[0];
      if (!touch) return;
      const renderer = viewEl?.renderer;
      const start = renderer?.start ?? 0;
      const end = renderer?.end ?? 0;
      const viewSize = renderer?.viewSize ?? 0;
      touchStartY = touch.screenY;
      startedAtBottom = viewSize > 0 && viewSize - end <= 8;
      startedAtTop = start <= 4;
    };

    const onTouchEnd = (ev: Event) => {
      if (activeDrawer !== 'none') return;
      const touch = (ev as TouchEvent).changedTouches?.[0];
      if (!touch) return;
      const deltaY = touchStartY - touch.screenY;
      if (startedAtBottom && deltaY > 48) {
        tryOverscrollSection('next');
      } else if (startedAtTop && deltaY < -48) {
        tryOverscrollSection('prev');
      }
    };

    target.addEventListener('wheel', onWheel, { passive: true });
    target.addEventListener('touchstart', onTouchStart, { passive: true });
    target.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      target.removeEventListener('wheel', onWheel);
      target.removeEventListener('touchstart', onTouchStart);
      target.removeEventListener('touchend', onTouchEnd);
    };
  }

  function flushProgressSave(): void {
    if (!currentCfi) return;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    void libraryStore.updateProgress({
      bookId: book.id,
      cfi: currentCfi,
      fraction,
      chapterLabel: chapterLabel || book.title,
      updatedAt: Date.now(),
      finishedAt: fraction >= FINISHED_FRACTION_THRESHOLD ? Date.now() : null
    });
  }

  function scheduleProgressSave(): void {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushProgressSave, 450);
  }

  function setChrome(visible: boolean): void {
    if (
      !visible &&
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest('.reader-bar')
    ) {
      document.activeElement.blur();
    }
    chromeVisible = visible;
    if (isNativePlatform()) {
      void (visible ? SystemBars.show() : SystemBars.hide()).catch(() => {});
    }
  }

  function handleKeydown(ev: KeyboardEvent): void {
    if (activeDrawer !== 'none') {
      if (ev.key === 'Escape') {
        activeDrawer = 'none';
      }
      return;
    }

    if (ev.key === 'ArrowUp' || ev.key === 'PageUp') {
      ev.preventDefault();
      void viewEl?.prev();
    } else if (ev.key === 'ArrowDown' || ev.key === 'PageDown' || ev.key === ' ') {
      ev.preventDefault();
      void viewEl?.next();
    } else if (ev.key === 'Escape') {
      readerStore.close();
    }
  }

  function bindChapterDocument(doc: Document): void {
    // Explicit color-scheme on iframe root so Safari doesn't override with OS prefers-color-scheme
    doc.documentElement.style.colorScheme = palette.colorScheme;
    if (doc.defaultView?.frameElement) {
      doc.defaultView.frameElement.setAttribute('title', book.title);
    }

    doc.addEventListener('keydown', handleKeydown);
    attachVerticalOverscroll(doc);
    doc.addEventListener('click', (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('a[href], button, input, summary')) return;
      const selection = doc.getSelection()?.toString().trim();
      if (selection) return;

      if (activeDrawer !== 'none') {
        activeDrawer = 'none';
        return;
      }

      setChrome(!chromeVisible);
    });
  }

  $effect(() => {
    // Reactively update foliate-js styling whenever reader preferences change
    void settingsStore.readerTheme;
    void settingsStore.readerFontFamily;
    void settingsStore.readerFontSize;
    void settingsStore.readerLineHeight;
    void settingsStore.readerMargin;
    applyStylesToView();
  });

  onMount(() => {
    setPageTitle(book.title);
    window.addEventListener('keydown', handleKeydown);
    const detachStageOverscroll = stageEl ? attachVerticalOverscroll(stageEl) : undefined;

    let disposed = false;

    const boot = async () => {
      try {
        await import('$lib/vendor/foliate-js/view.js');
        const [storedFile, existingProgress, savedBookmarks] = await Promise.all([
          libraryRepo.getBookFile(book.id),
          libraryRepo.getProgress(book.id),
          libraryRepo.getBookmarks(book.id)
        ]);

        if (disposed) return;

        bookmarks = savedBookmarks;

        if (!storedFile) {
          throw new Error(t('reader.loadError'));
        }

        const file = new File([storedFile.blob], `${book.id.replace(/[^a-z0-9]/gi, '_')}.epub`, {
          type: 'application/epub+zip'
        });

        const view = document.createElement('foliate-view') as FoliateViewElement;
        view.style.display = 'block';
        view.style.inlineSize = '100%';
        view.style.blockSize = '100%';
        stageEl?.replaceChildren(view);
        viewEl = view;

        view.addEventListener('load', (ev: Event) => {
          const detail = (ev as CustomEvent<{ doc: Document }>).detail;
          if (detail?.doc) {
            bindChapterDocument(detail.doc);
          }
        });

        view.addEventListener('relocate', (ev: Event) => {
          const detail = (
            ev as CustomEvent<{
              fraction?: number;
              cfi?: string;
              tocItem?: { label?: string };
              range?: Range;
            }>
          ).detail;
          if (!detail) return;
          if (
            !isScrubbing &&
            typeof detail.fraction === 'number' &&
            Number.isFinite(detail.fraction)
          ) {
            fraction = Math.max(0, Math.min(1, detail.fraction));
          }
          if (detail.cfi) {
            currentCfi = detail.cfi;
          }
          if (detail.tocItem?.label) {
            chapterLabel = detail.tocItem.label.trim();
          }
          try {
            const snippet = detail.range?.startContainer?.textContent?.trim() ?? '';
            currentExcerpt = snippet.slice(0, 120);
          } catch {
            currentExcerpt = '';
          }
          scheduleProgressSave();
        });

        await view.open(file);
        if (disposed) return;

        tocItems = view.book?.toc ?? [];
        applyStylesToView();
        await view.init({
          lastLocation: existingProgress?.cfi,
          showTextStart: !existingProgress?.cfi
        });

        loading = false;
      } catch (err) {
        if (!disposed) {
          error = err instanceof Error ? err.message : t('reader.loadError');
          loading = false;
        }
      }
    };

    void boot();

    return () => {
      disposed = true;
      window.removeEventListener('keydown', handleKeydown);
      detachStageOverscroll?.();
      if (seekTimer) {
        clearTimeout(seekTimer);
        seekTimer = null;
      }
      flushProgressSave();
      try {
        viewEl?.close();
      } catch {
        // Ignore cleanup errors
      }
      if (isNativePlatform()) {
        void SystemBars.show().catch(() => {});
      }
    };
  });

  async function toggleBookmark(): Promise<void> {
    if (!currentCfi) return;
    const existing = bookmarks.find((bm) => bm.cfi === currentCfi);
    if (existing) {
      await libraryRepo.removeBookmark(existing.id);
    } else {
      await libraryRepo.addBookmark({
        id: crypto.randomUUID(),
        bookId: book.id,
        cfi: currentCfi,
        fraction,
        chapterLabel: chapterLabel || book.title,
        excerpt: currentExcerpt || undefined,
        createdAt: Date.now()
      });
    }
    bookmarks = await libraryRepo.getBookmarks(book.id);
  }

  async function removeBookmark(id: string): Promise<void> {
    await libraryRepo.removeBookmark(id);
    bookmarks = await libraryRepo.getBookmarks(book.id);
  }

  function jumpTo(target?: string): void {
    if (!target || !viewEl) return;
    activeDrawer = 'none';
    void viewEl.goTo(target);
  }

  function handleSliderInput(ev: Event): void {
    const val = Number.parseFloat((ev.currentTarget as HTMLInputElement).value);
    if (!Number.isFinite(val)) return;
    isScrubbing = true;
    fraction = val;
    if (seekTimer) clearTimeout(seekTimer);
    seekTimer = setTimeout(() => {
      void viewEl?.goToFraction(val);
    }, 120);
  }

  function handleSliderChange(ev: Event): void {
    const val = Number.parseFloat((ev.currentTarget as HTMLInputElement).value);
    if (seekTimer) {
      clearTimeout(seekTimer);
      seekTimer = null;
    }
    if (Number.isFinite(val)) {
      fraction = val;
      void viewEl?.goToFraction(val);
    }
    isScrubbing = false;
  }

  const THEMES: Array<{ id: ReaderTheme; labelKey: string; bg: string; fg: string }> = [
    { id: 'light', labelKey: 'reader.themeLight', bg: '#ffffff', fg: '#1e1b18' },
    { id: 'sepia', labelKey: 'reader.themeSepia', bg: '#f6eedc', fg: '#3b2f21' },
    { id: 'dark', labelKey: 'reader.themeDark', bg: '#191715', fg: '#e8e0d5' },
    { id: 'amoled', labelKey: 'reader.themeAmoled', bg: '#000000', fg: '#ddd6cc' }
  ];

  const FONTS: Array<{ id: ReaderFontFamily; labelKey: string }> = [
    { id: 'serif', labelKey: 'reader.fontSerif' },
    { id: 'sans', labelKey: 'reader.fontSans' },
    { id: 'humanist', labelKey: 'reader.fontHumanist' },
    { id: 'mono', labelKey: 'reader.fontMono' }
  ];

  function flattenToc(items: TocItem[], depth = 0): Array<{ item: TocItem; depth: number }> {
    const out: Array<{ item: TocItem; depth: number }> = [];
    for (const item of items) {
      out.push({ item, depth });
      if (item.subitems?.length) {
        out.push(...flattenToc(item.subitems, Math.min(depth + 1, 3)));
      }
    }
    return out;
  }

  const flatToc = $derived(flattenToc(tocItems));
</script>

<div
  class="reader-root"
  role="dialog"
  aria-modal="true"
  aria-label={book.title}
  style:--r-bg={palette.bg}
  style:--r-fg={palette.fg}
  style:--r-muted={palette.muted}
  style:--r-link={palette.link}
>
  <!-- Top Bar -->
  <header
    class={['reader-bar', 'reader-top-bar', !chromeVisible && 'is-hidden']}
    inert={!chromeVisible}
  >
    <button
      type="button"
      class="reader-icon-btn bukku-touch-target"
      aria-label={t('common.back')}
      onclick={() => readerStore.close()}
    >
      <i class="f7-icons" aria-hidden="true">chevron_left</i>
    </button>

    <div class="reader-title-group">
      <h1 class="reader-book-title" lang={book.languages[0] || 'en'}>{book.title}</h1>
      {#if chapterLabel}
        <span class="reader-chapter-sub">{chapterLabel}</span>
      {/if}
    </div>

    <div class="reader-top-actions">
      <button
        type="button"
        class="reader-icon-btn bukku-touch-target"
        aria-label={t('reader.toc')}
        aria-expanded={activeDrawer === 'toc'}
        onclick={() => (activeDrawer = activeDrawer === 'toc' ? 'none' : 'toc')}
      >
        <i class="f7-icons" aria-hidden="true">list_bullet</i>
      </button>

      <button
        type="button"
        class="reader-icon-btn bukku-touch-target"
        aria-label={isCurrentBookmarked ? t('reader.removeBookmark') : t('reader.addBookmark')}
        aria-pressed={isCurrentBookmarked}
        onclick={toggleBookmark}
      >
        <i class="f7-icons" aria-hidden="true">
          {isCurrentBookmarked ? 'bookmark_fill' : 'bookmark'}
        </i>
      </button>

      <button
        type="button"
        class="reader-icon-btn bukku-touch-target"
        aria-label={t('reader.bookmarks')}
        aria-expanded={activeDrawer === 'bookmarks'}
        onclick={() => (activeDrawer = activeDrawer === 'bookmarks' ? 'none' : 'bookmarks')}
      >
        <i class="f7-icons" aria-hidden="true">collections</i>
      </button>

      <button
        type="button"
        class="reader-icon-btn bukku-touch-target reader-aa-btn"
        aria-label={t('reader.appearance')}
        aria-expanded={activeDrawer === 'appearance'}
        onclick={() => (activeDrawer = activeDrawer === 'appearance' ? 'none' : 'appearance')}
      >
        <span>Aa</span>
      </button>
    </div>
  </header>

  <!-- Main EPUB Stage -->
  <div class="reader-stage-wrap">
    <div bind:this={stageEl} class="reader-stage"></div>

    {#if loading}
      <div class="reader-overlay-msg" role="status" aria-live="polite">
        <span class="reader-spinner" aria-hidden="true"></span>
        <span>{t('reader.loadingBook')}</span>
      </div>
    {:else if error}
      <div class="reader-overlay-msg" role="alert">
        <p>{error}</p>
        <button type="button" class="reader-close-btn" onclick={() => readerStore.close()}>
          {t('common.back')}
        </button>
      </div>
    {/if}
  </div>

  <!-- Bottom Bar (vertical scroll scrubber only — no sideways page buttons) -->
  <footer
    class={['reader-bar', 'reader-bottom-bar', !chromeVisible && 'is-hidden']}
    inert={!chromeVisible}
  >
    <div class="reader-scrubber">
      <label for="reader-progress-range" class="visually-hidden">
        {percentDisplay}%
      </label>
      <input
        id="reader-progress-range"
        type="range"
        min="0"
        max="1"
        step="0.001"
        value={fraction}
        oninput={handleSliderInput}
        onchange={handleSliderChange}
      />
      <span class="reader-pct">{percentDisplay}%</span>
    </div>
  </footer>

  <!-- Side / Bottom Drawers -->
  {#if activeDrawer !== 'none'}
    <button
      type="button"
      class="drawer-backdrop"
      aria-label={t('common.close')}
      onclick={() => (activeDrawer = 'none')}
    ></button>

    <div
      class="reader-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={activeDrawer === 'toc'
        ? t('reader.toc')
        : activeDrawer === 'bookmarks'
          ? t('reader.bookmarks')
          : t('reader.appearance')}
    >
      <div class="sheet-header">
        <h2 class="sheet-title">
          {#if activeDrawer === 'toc'}
            {t('reader.toc')}
          {:else if activeDrawer === 'bookmarks'}
            {t('reader.bookmarks')} ({bookmarks.length})
          {:else}
            {t('reader.appearance')}
          {/if}
        </h2>
        <button
          type="button"
          class="reader-icon-btn bukku-touch-target"
          aria-label={t('common.close')}
          onclick={() => (activeDrawer = 'none')}
        >
          <i class="f7-icons" aria-hidden="true">xmark</i>
        </button>
      </div>

      <div class="sheet-body">
        {#if activeDrawer === 'toc'}
          {#if flatToc.length === 0}
            <p class="sheet-empty">{t('reader.noToc')}</p>
          {:else}
            <ul class="toc-list" role="list">
              {#each flatToc as entry, i (`${entry.item.href ?? 'toc'}-${i}`)}
                <li>
                  <button
                    type="button"
                    class="toc-item"
                    style:padding-inline-start="{12 + entry.depth * 16}px"
                    onclick={() => jumpTo(entry.item.href)}
                  >
                    {entry.item.label}
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        {:else if activeDrawer === 'bookmarks'}
          {#if bookmarks.length === 0}
            <p class="sheet-empty">{t('reader.noBookmarks')}</p>
          {:else}
            <ul class="toc-list" role="list">
              {#each bookmarks as bm (bm.id)}
                <li class="bm-row">
                  <button type="button" class="bm-jump" onclick={() => jumpTo(bm.cfi)}>
                    <span class="bm-chapter">{bm.chapterLabel}</span>
                    <span class="bm-meta">{Math.round(bm.fraction * 100)}%</span>
                    {#if bm.excerpt}
                      <span class="bm-excerpt">“{bm.excerpt}”</span>
                    {/if}
                  </button>
                  <button
                    type="button"
                    class="reader-icon-btn bukku-touch-target"
                    aria-label={t('reader.removeBookmark')}
                    onclick={() => removeBookmark(bm.id)}
                  >
                    <i class="f7-icons" aria-hidden="true">trash</i>
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        {:else}
          <!-- Appearance Controls -->
          <div class="aa-group">
            <span class="aa-label">{t('reader.theme')}</span>
            <div class="theme-grid">
              {#each THEMES as th (th.id)}
                <button
                  type="button"
                  class="theme-swatch"
                  style:background={th.bg}
                  style:color={th.fg}
                  aria-pressed={settingsStore.readerTheme === th.id}
                  onclick={() => settingsStore.updateReader({ readerTheme: th.id })}
                >
                  {t(th.labelKey)}
                </button>
              {/each}
            </div>
          </div>

          <div class="aa-group">
            <span class="aa-label">{t('reader.fontFamily')}</span>
            <div class="aa-pills">
              {#each FONTS as fn (fn.id)}
                <button
                  type="button"
                  class="aa-pill"
                  aria-pressed={settingsStore.readerFontFamily === fn.id}
                  onclick={() => settingsStore.updateReader({ readerFontFamily: fn.id })}
                >
                  {t(fn.labelKey)}
                </button>
              {/each}
            </div>
          </div>

          <div class="aa-stepper-row">
            <span class="aa-label">{t('reader.fontSize')}</span>
            <div class="stepper">
              <button
                type="button"
                class="stepper-btn bukku-touch-target"
                aria-label={t('reader.decreaseFontSize')}
                onclick={() =>
                  settingsStore.updateReader({
                    readerFontSize: Math.max(14, settingsStore.readerFontSize - 1)
                  })}
              >
                A-
              </button>
              <span class="stepper-val">{settingsStore.readerFontSize}px</span>
              <button
                type="button"
                class="stepper-btn bukku-touch-target"
                aria-label={t('reader.increaseFontSize')}
                onclick={() =>
                  settingsStore.updateReader({
                    readerFontSize: Math.min(28, settingsStore.readerFontSize + 1)
                  })}
              >
                A+
              </button>
            </div>
          </div>

          <div class="aa-stepper-row">
            <span class="aa-label">{t('reader.lineHeight')}</span>
            <div class="stepper">
              <button
                type="button"
                class="stepper-btn bukku-touch-target"
                aria-label={t('reader.decreaseLineHeight')}
                onclick={() =>
                  settingsStore.updateReader({
                    readerLineHeight: Math.max(
                      1.2,
                      Number((settingsStore.readerLineHeight - 0.1).toFixed(1))
                    )
                  })}
              >
                −
              </button>
              <span class="stepper-val">{settingsStore.readerLineHeight.toFixed(1)}</span>
              <button
                type="button"
                class="stepper-btn bukku-touch-target"
                aria-label={t('reader.increaseLineHeight')}
                onclick={() =>
                  settingsStore.updateReader({
                    readerLineHeight: Math.min(
                      2.2,
                      Number((settingsStore.readerLineHeight + 0.1).toFixed(1))
                    )
                  })}
              >
                +
              </button>
            </div>
          </div>

          <div class="aa-stepper-row">
            <span class="aa-label">{t('reader.margin')}</span>
            <div class="stepper">
              <button
                type="button"
                class="stepper-btn bukku-touch-target"
                aria-label={t('reader.decreaseMargin')}
                onclick={() =>
                  settingsStore.updateReader({
                    readerMargin: Math.max(12, settingsStore.readerMargin - 6)
                  })}
              >
                −
              </button>
              <span class="stepper-val">{settingsStore.readerMargin}px</span>
              <button
                type="button"
                class="stepper-btn bukku-touch-target"
                aria-label={t('reader.increaseMargin')}
                onclick={() =>
                  settingsStore.updateReader({
                    readerMargin: Math.min(64, settingsStore.readerMargin + 6)
                  })}
              >
                +
              </button>
            </div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .reader-root {
    position: fixed;
    inset: 0;
    z-index: 15000;
    display: flex;
    flex-direction: column;
    block-size: 100dvh;
    inline-size: 100%;
    background: var(--r-bg);
    color: var(--r-fg);
    overflow: hidden;
  }

  .reader-bar {
    position: absolute;
    inset-inline: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    background: color-mix(in srgb, var(--r-bg) 92%, transparent);
    backdrop-filter: blur(12px);
    transition:
      transform 220ms ease,
      opacity 220ms ease;
  }

  .reader-top-bar {
    inset-block-start: 0;
    padding-block-start: calc(var(--space-2) + env(safe-area-inset-top, 0px));
    border-block-end: 1px solid color-mix(in srgb, var(--r-fg) 12%, transparent);
  }

  .reader-top-bar.is-hidden {
    transform: translateY(-100%);
    opacity: 0;
    pointer-events: none;
  }

  .reader-bottom-bar {
    inset-block-end: 0;
    padding-inline: var(--space-4);
    padding-block-end: calc(var(--space-2) + env(safe-area-inset-bottom, 0px));
    border-block-start: 1px solid color-mix(in srgb, var(--r-fg) 12%, transparent);
  }

  .reader-bottom-bar.is-hidden {
    transform: translateY(100%);
    opacity: 0;
    pointer-events: none;
  }

  .reader-title-group {
    flex: 1;
    min-inline-size: 0;
    display: flex;
    flex-direction: column;
  }

  .reader-book-title {
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .reader-chapter-sub {
    font-size: var(--text-xs);
    color: var(--r-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .reader-top-actions {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .reader-icon-btn {
    border: 0;
    background: transparent;
    color: var(--r-fg);
    inline-size: 40px;
    block-size: 40px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .reader-icon-btn i {
    font-size: 20px;
  }

  .reader-aa-btn {
    font-family: Georgia, serif;
    font-size: 0.95rem;
    font-weight: 700;
  }

  .reader-stage-wrap {
    position: relative;
    flex: 1;
    min-block-size: 0;
    padding-block: env(safe-area-inset-top, 0px) env(safe-area-inset-bottom, 0px);
  }

  .reader-stage {
    inline-size: 100%;
    block-size: 100%;
  }

  .reader-overlay-msg {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    background: var(--r-bg);
    padding: var(--space-5);
    text-align: center;
  }

  .reader-spinner {
    inline-size: 28px;
    block-size: 28px;
    border-radius: 50%;
    border: 3px solid color-mix(in srgb, var(--r-fg) 20%, transparent);
    border-block-start-color: var(--r-link);
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .reader-close-btn {
    padding: 10px 20px;
    border-radius: var(--radius-pill);
    border: 0;
    background: var(--r-link);
    color: #fff;
    font-weight: 700;
    cursor: pointer;
  }

  .reader-scrubber {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .reader-scrubber input[type='range'] {
    flex: 1;
    accent-color: var(--r-link);
  }

  .reader-pct {
    min-inline-size: 38px;
    text-align: end;
    font-size: var(--text-xs);
    font-weight: 700;
    color: var(--r-muted);
  }

  .drawer-backdrop {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    z-index: 20;
    background: rgba(0, 0, 0, 0.45);
    border: 0;
    padding: 0;
  }

  .reader-sheet {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 30;
    max-block-size: 72dvh;
    max-inline-size: 620px;
    margin-inline: auto;
    display: flex;
    flex-direction: column;
    background: var(--bukku-surface);
    color: var(--bukku-text);
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
    box-shadow: 0 -10px 32px rgba(0, 0, 0, 0.28);
    padding-block-end: env(safe-area-inset-bottom, 0px);
  }

  .sheet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    border-block-end: 1px solid var(--bukku-border);
  }

  .sheet-title {
    margin: 0;
    font-size: var(--text-base);
    font-weight: 700;
  }

  .sheet-body {
    overflow-y: auto;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .sheet-empty {
    margin: var(--space-4) 0;
    text-align: center;
    color: var(--bukku-text-muted);
    font-size: var(--text-sm);
  }

  .toc-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toc-item {
    inline-size: 100%;
    text-align: start;
    border: 0;
    background: transparent;
    color: var(--bukku-text);
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .toc-item:hover {
    background: var(--bukku-surface-subtle);
  }

  .bm-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    border-block-end: 1px solid var(--bukku-border);
    padding-block: 6px;
  }

  .bm-jump {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-align: start;
    border: 0;
    background: transparent;
    color: inherit;
    padding: 6px;
    cursor: pointer;
  }

  .bm-chapter {
    font-size: var(--text-sm);
    font-weight: 700;
  }

  .bm-meta {
    font-size: var(--text-xs);
    color: var(--bukku-accent);
    font-weight: 600;
  }

  .bm-excerpt {
    font-size: var(--text-xs);
    color: var(--bukku-text-muted);
    font-style: italic;
  }

  .aa-group {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .aa-label {
    font-size: var(--text-xs);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--bukku-text-muted);
  }

  .theme-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .theme-swatch {
    inline-size: 100%;
    padding: 10px 6px;
    border-radius: var(--radius-md);
    border: 2px solid var(--bukku-border);
    font-size: var(--text-xs);
    font-weight: 700;
    cursor: pointer;
  }

  .theme-swatch[aria-pressed='true'] {
    border-color: var(--bukku-accent);
  }

  .aa-pills {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .aa-pill {
    padding: 8px 14px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--bukku-border);
    background: var(--bukku-surface-subtle);
    color: var(--bukku-text);
    font-size: var(--text-xs);
    font-weight: 600;
    cursor: pointer;
  }

  .aa-pill[aria-pressed='true'] {
    background: var(--bukku-accent);
    color: var(--bukku-accent-contrast);
    border-color: var(--bukku-accent);
  }

  .aa-stepper-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .stepper {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .stepper-btn {
    min-inline-size: 38px;
    min-block-size: 36px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--bukku-border);
    background: var(--bukku-surface-subtle);
    color: var(--bukku-text);
    font-weight: 700;
    cursor: pointer;
  }

  .stepper-val {
    min-inline-size: 46px;
    text-align: center;
    font-size: var(--text-sm);
    font-weight: 700;
  }

  @media (min-width: 769px) {
    :global(html:not(.is-native-app)) .reader-root {
      max-inline-size: var(--bukku-web-max-width);
      margin-inline: auto;
      border-inline: 1px solid var(--bukku-border);
      box-shadow: var(--bukku-mobile-frame-shadow);
    }
  }
</style>
