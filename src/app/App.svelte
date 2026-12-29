<script lang="ts">
  import { onMount } from 'svelte';
  import { App as CapApp } from '@capacitor/app';
  import { App, Link, Toolbar, ToolbarPane, View, Views, f7, f7ready } from 'framework7-svelte';
  import OnboardingModal from '$lib/components/OnboardingModal.svelte';
  import { t } from '$lib/i18n/index.svelte';
  import { isNativePlatform } from '$lib/platform/device';
  import { libraryStore } from '$lib/stores/library.svelte';
  import { readerStore } from '$lib/stores/reader.svelte';
  import { settingsStore } from '$lib/stores/settings.svelte';
  import { routes } from './routes';

  const f7params = {
    name: 'Bukku',
    theme: 'auto' as const,
    routes,
    view: {
      browserHistory: false
    }
  };

  onMount(() => {
    void libraryStore.refresh();

    const releaseFocusAndInert = (el: HTMLElement | null | undefined, inert: boolean) => {
      if (!el) return;
      if (
        inert &&
        document.activeElement instanceof HTMLElement &&
        el.contains(document.activeElement)
      ) {
        document.activeElement.blur();
      }
      el.inert = inert;
    };

    let removeF7Listeners: (() => void) | undefined;
    f7ready((app) => {
      document.querySelectorAll<HTMLElement>('.view.tab:not(.tab-active)').forEach((tab) => {
        tab.inert = true;
      });

      const onPageBeforeOut = (page: { el?: HTMLElement }) => releaseFocusAndInert(page?.el, true);
      const onPageBeforeIn = (page: { el?: HTMLElement }) => releaseFocusAndInert(page?.el, false);
      const onTabHide = (tabEl: HTMLElement) => releaseFocusAndInert(tabEl, true);
      const onTabShow = (tabEl: HTMLElement) => releaseFocusAndInert(tabEl, false);

      app.on('pageBeforeOut', onPageBeforeOut);
      app.on('pageBeforeIn', onPageBeforeIn);
      app.on('tabHide', onTabHide);
      app.on('tabShow', onTabShow);

      removeF7Listeners = () => {
        app.off('pageBeforeOut', onPageBeforeOut);
        app.off('pageBeforeIn', onPageBeforeIn);
        app.off('tabHide', onTabHide);
        app.off('tabShow', onTabShow);
      };
    });

    const handlePopState = () => {
      if (readerStore.isOpen) {
        readerStore.close(true);
      }
    };
    window.addEventListener('popstate', handlePopState);

    let removeBackListener: (() => void) | undefined;
    if (isNativePlatform()) {
      void CapApp.addListener('backButton', ({ canGoBack }) => {
        if (readerStore.isOpen) {
          readerStore.close(true);
          return;
        }
        const currentView = f7?.views?.current;
        if (currentView && currentView.router.history.length > 1) {
          currentView.router.back();
          return;
        }
        if (!canGoBack) {
          void CapApp.exitApp();
        }
      }).then((handle) => {
        removeBackListener = () => void handle.remove();
      });
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
      removeF7Listeners?.();
      removeBackListener?.();
    };
  });
</script>

<a href="#main-content" class="skip-link visually-hidden">{t('app.skipToContent')}</a>

<App {...f7params} dark={settingsStore.isDark}>
  <Views tabs class="safe-areas">
    <Toolbar bottom tabbar icons aria-label={t('app.name')}>
      <ToolbarPane>
        <Link
          tabLink="#view-discover"
          tabLinkActive
          iconF7="house_fill"
          text={t('tabs.discover')}
        />
        <Link tabLink="#view-category" iconF7="doc_text_fill" text={t('tabs.category')} />
        <Link tabLink="#view-library" iconF7="bookmark_fill" text={t('tabs.library')} />
        <Link tabLink="#view-settings" iconF7="person_fill" text={t('tabs.settings')} />
      </ToolbarPane>
    </Toolbar>

    <View id="view-discover" main tab tabActive url="/discover/" />
    <View id="view-category" tab url="/categories/" />
    <View id="view-library" tab url="/library/" />
    <View id="view-settings" tab url="/settings/" />
  </Views>
</App>

<OnboardingModal />

{#if readerStore.activeBook}
  {#await import('$lib/pages/ReaderModal.svelte') then mod}
    <mod.default book={readerStore.activeBook} />
  {/await}
{/if}
