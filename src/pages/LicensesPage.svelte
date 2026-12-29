<script lang="ts">
  import { onMount } from 'svelte';
  import { Navbar, Page } from 'framework7-svelte';
  import { t } from '$lib/i18n/index.svelte';
  import { setPageTitle } from '$lib/platform/device';

  onMount(() => {
    setPageTitle(t('licenses.title'));
  });
</script>

<Page name="licenses">
  <Navbar title={t('licenses.title')} backLink={t('common.back')} />

  <div class="bukku-container">
    <p class="lic-intro">{t('licenses.intro')}</p>

    <article class="lic-card">
      <h2>{t('licenses.gutenbergTitle')}</h2>
      <p>{t('licenses.gutenbergDesc')}</p>
      <a href="https://www.gutenberg.org" target="_blank" rel="noopener noreferrer">
        gutenberg.org
      </a>
    </article>

    <article class="lic-card">
      <h2>{t('licenses.standardEbooksTitle')}</h2>
      <p>{t('licenses.standardEbooksDesc')}</p>
      <a href="https://standardebooks.org" target="_blank" rel="noopener noreferrer">
        standardebooks.org
      </a>
    </article>

    <article class="lic-card">
      <h2>{t('licenses.openLibraryTitle')}</h2>
      <p>{t('licenses.openLibraryDesc')}</p>
      <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">
        openlibrary.org
      </a>
    </article>

    <article class="lic-card">
      <h2>{t('licenses.softwareTitle')}</h2>
      <p>{t('licenses.softwareDesc')}</p>
    </article>
  </div>
</Page>

<style>
  .lic-intro {
    margin: var(--space-4) 0;
    font-size: var(--text-sm);
    line-height: 1.6;
    color: var(--bukku-text-muted);
  }

  .lic-card {
    padding: var(--space-4);
    margin-block-end: var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--bukku-surface);
    border: 1px solid var(--bukku-border);
  }

  .lic-card h2 {
    margin: 0 0 var(--space-2);
    font-size: var(--text-lg);
    font-weight: 700;
  }

  .lic-card p {
    margin: 0 0 var(--space-2);
    font-size: var(--text-sm);
    line-height: 1.6;
    color: var(--bukku-text);
  }

  .lic-card a {
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--bukku-accent);
  }
</style>
