<script lang="ts">
  import { Navbar, Page, f7 } from 'framework7-svelte';
  import type { Router } from 'framework7/types';
  import { libraryRepo } from '$lib/db/dexie';
  import { t } from '$lib/i18n/index.svelte';
  import { formatBytes, setPageTitle } from '$lib/platform/device';
  import type { BookLanguage } from '$lib/sources/types';
  import { libraryStore } from '$lib/stores/library.svelte';
  import {
    settingsStore,
    type ColorSchemeChoice,
    type UiLanguage
  } from '$lib/stores/settings.svelte';

  interface Props {
    f7router: Router.Router;
  }

  let { f7router }: Props = $props();

  const currentSystemLabel = $derived(
    settingsStore.systemPrefersDark ? t('settings.themeDark') : t('settings.themeLight')
  );

  const BOOK_LANGUAGES: BookLanguage[] = ['en', 'id', 'fr', 'de', 'es', 'all'];

  async function clearCache(): Promise<void> {
    await libraryRepo.clearAllCache();
    f7.toast
      .create({
        text: t('settings.cacheCleared'),
        closeTimeout: 2200
      })
      .open();
  }
</script>

<Page name="settings" onPageTabShow={() => setPageTitle(t('settings.title'))}>
  <!-- Figma 9. Profile centered navbar -->
  <Navbar title={t('settings.title')} />

  <div class="profile-page-wrap">
    <!-- Top Identity Row (Figma 236:3179) -->
    <div class="profile-header bukku-list-divider">
      <div class="profile-identity">
        <div class="profile-avatar" aria-hidden="true">
          <img
            src="./assets/figma/bukku-logo-mark.svg"
            alt=""
            width="28"
            height="28"
            class="avatar-mark"
          />
        </div>
        <div class="profile-meta">
          <h2 class="profile-name">{t('settings.readerTitle')}</h2>
          <p class="profile-sub">
            {t('settings.offlineStats', {
              count: libraryStore.savedBooks.length,
              size: formatBytes(libraryStore.storageBytes)
            })}
          </p>
        </div>
      </div>

      <button type="button" class="clear-cache-link bukku-touch-target" onclick={clearCache}>
        {t('settings.clearCacheShort')}
      </button>
    </div>

    <!-- Menu Rows (Figma 281:3441) -->
    <div class="profile-menu">
      <!-- App Theme -->
      <div class="menu-block">
        <div class="menu-row-head">
          <span class="menu-icon-circle" aria-hidden="true">
            <i class="f7-icons">paintbrush_fill</i>
          </span>
          <span class="menu-label">{t('settings.themeLabel')}</span>
        </div>
        <div class="choice-row" role="group" aria-label={t('settings.themeLabel')}>
          {#each ['system', 'light', 'dark'] as ColorSchemeChoice[] as choice (choice)}
            <button
              type="button"
              class="bukku-pill"
              aria-pressed={settingsStore.colorScheme === choice}
              onclick={() => settingsStore.setColorScheme(choice)}
            >
              {#if choice === 'system'}
                {t('settings.themeSystem', { current: currentSystemLabel })}
              {:else if choice === 'light'}
                {t('settings.themeLight')}
              {:else}
                {t('settings.themeDark')}
              {/if}
            </button>
          {/each}
        </div>
      </div>

      <!-- Interface Language -->
      <div class="menu-block">
        <div class="menu-row-head">
          <span class="menu-icon-circle" aria-hidden="true">
            <i class="f7-icons">textformat</i>
          </span>
          <span class="menu-label">{t('settings.uiLanguageLabel')}</span>
        </div>
        <div class="choice-row" role="group" aria-label={t('settings.uiLanguageLabel')}>
          {#each ['id', 'en'] as UiLanguage[] as lang (lang)}
            <button
              type="button"
              class="bukku-pill"
              aria-pressed={settingsStore.uiLanguage === lang}
              onclick={() => settingsStore.setUiLanguage(lang)}
            >
              {lang === 'id' ? 'Bahasa Indonesia' : 'English'}
            </button>
          {/each}
        </div>
      </div>

      <!-- Default Catalog Language -->
      <div class="menu-row">
        <div class="menu-row-left">
          <span class="menu-icon-circle" aria-hidden="true">
            <i class="f7-icons">globe</i>
          </span>
          <label for="default-book-lang" class="menu-label">
            {t('settings.bookLanguageLabel')}
          </label>
        </div>
        <select
          id="default-book-lang"
          class="setting-select"
          value={settingsStore.bookLanguage}
          onchange={(e) =>
            settingsStore.setBookLanguage(
              (e.currentTarget as HTMLSelectElement).value as BookLanguage
            )}
        >
          {#each BOOK_LANGUAGES as lang (lang)}
            <option value={lang}>{t(`languages.${lang}`)}</option>
          {/each}
        </select>
      </div>

      <!-- Licenses -->
      <button
        type="button"
        class="menu-nav-row bukku-touch-target"
        onclick={() => f7router.navigate('/licenses/')}
      >
        <div class="menu-row-left">
          <span class="menu-icon-circle is-violet" aria-hidden="true">
            <i class="f7-icons">doc_text_fill</i>
          </span>
          <span class="menu-label">{t('settings.licensesLink')}</span>
        </div>
        <i class="f7-icons menu-chevron" aria-hidden="true">chevron_right</i>
      </button>

      <!-- Replay Onboarding -->
      <button
        type="button"
        class="menu-nav-row bukku-touch-target"
        onclick={() => settingsStore.setOnboardingDone(false)}
      >
        <div class="menu-row-left">
          <span class="menu-icon-circle" aria-hidden="true">
            <i class="f7-icons">sparkles</i>
          </span>
          <span class="menu-label">{t('settings.replayOnboarding')}</span>
        </div>
        <i class="f7-icons menu-chevron" aria-hidden="true">chevron_right</i>
      </button>

      <!-- Version -->
      <div class="menu-row">
        <div class="menu-row-left">
          <span class="menu-icon-circle" aria-hidden="true">
            <i class="f7-icons">info_circle_fill</i>
          </span>
          <span class="menu-label">{t('settings.versionLabel')}</span>
        </div>
        <span class="menu-val">2.0.0</span>
      </div>
    </div>

    <p class="privacy-note">{t('settings.privacyNote')}</p>
  </div>
</Page>

<style>
  .profile-page-wrap {
    max-inline-size: 680px;
    margin-inline: auto;
    padding-block-end: calc(var(--space-8) + 72px);
    border-block-start: 1px solid var(--bukku-divider);
  }

  .profile-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 24px;
    background: var(--bukku-bg);
  }

  .profile-identity {
    display: flex;
    align-items: center;
    gap: 16px;
    min-inline-size: 0;
  }

  .profile-avatar {
    inline-size: 56px;
    block-size: 56px;
    border-radius: 50%;
    background: #1e1e1e;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .avatar-mark {
    inline-size: 28px;
    block-size: 28px;
    transform: rotate(90deg);
  }

  .profile-meta {
    min-inline-size: 0;
  }

  .profile-name {
    margin: 0;
    font-family: var(--font-heading);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.4;
    color: var(--bukku-text);
  }

  .profile-sub {
    margin: 2px 0 0;
    font-size: 14px;
    color: var(--bukku-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .clear-cache-link {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--bukku-danger);
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.02em;
    cursor: pointer;
    padding: 8px 4px;
    white-space: nowrap;
  }

  .profile-menu {
    display: flex;
    flex-direction: column;
    padding-block: 8px;
  }

  .menu-block {
    padding: 16px 24px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .menu-row-head,
  .menu-row-left {
    display: flex;
    align-items: center;
    gap: 16px;
    min-inline-size: 0;
  }

  .menu-row,
  .menu-nav-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 24px;
    inline-size: 100%;
    box-sizing: border-box;
  }

  .menu-nav-row {
    appearance: none;
    border: 0;
    background: transparent;
    text-align: start;
    cursor: pointer;
  }

  .menu-icon-circle {
    inline-size: 40px;
    block-size: 40px;
    border-radius: 50%;
    background: var(--bukku-surface-tint);
    color: var(--bukku-accent);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .menu-icon-circle.is-violet {
    color: var(--bukku-violet);
  }

  .menu-icon-circle i {
    font-size: 20px;
  }

  .menu-label {
    font-family: var(--font-body);
    font-size: 16px;
    font-weight: 500;
    line-height: 1.5;
    color: var(--bukku-text);
  }

  .menu-val {
    font-size: 14px;
    font-weight: 600;
    color: var(--bukku-text-muted);
  }

  .menu-chevron {
    font-size: 18px;
    color: var(--bukku-text-muted);
  }

  .choice-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-inline-start: 56px;
  }

  .setting-select {
    padding: 7px 12px;
    border-radius: 8px;
    border: 1px solid var(--bukku-border);
    background: var(--bukku-surface-subtle);
    color: var(--bukku-text);
    font-size: 14px;
    font-weight: 500;
  }

  .privacy-note {
    margin: 16px 24px 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--bukku-text-muted);
  }
</style>
