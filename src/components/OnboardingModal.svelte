<script lang="ts">
  import { t } from '$lib/i18n/index.svelte';
  import { settingsStore } from '$lib/stores/settings.svelte';

  let dialogEl = $state<HTMLDialogElement | undefined>(undefined);
  // Step 0 = Figma 1. Spash Screen (3855:5393); Steps 1..3 = Onboarding slides (3855:5364, 5306, 5335)
  let step = $state<number>(0);
  let splashTimer: ReturnType<typeof setTimeout> | null = null;

  const SLIDES = [
    {
      illustration: './assets/figma/onboarding-1.svg',
      titleKey: 'onboarding.slide1Title',
      descKey: 'onboarding.slide1Desc',
      ctaKey: 'onboarding.next'
    },
    {
      illustration: './assets/figma/onboarding-2.svg',
      titleKey: 'onboarding.slide2Title',
      descKey: 'onboarding.slide2Desc',
      ctaKey: 'onboarding.start'
    },
    {
      illustration: './assets/figma/onboarding-3.svg',
      titleKey: 'onboarding.slide3Title',
      descKey: 'onboarding.slide3Desc',
      ctaKey: 'onboarding.start'
    }
  ];

  function clearSplashTimer(): void {
    if (splashTimer) {
      clearTimeout(splashTimer);
      splashTimer = null;
    }
  }

  function advanceFromSplash(): void {
    clearSplashTimer();
    if (step === 0) {
      step = 1;
    }
  }

  $effect(() => {
    if (!dialogEl) return;
    if (!settingsStore.onboardingDone) {
      step = 0;
      if (!dialogEl.open) {
        dialogEl.showModal();
      }
      clearSplashTimer();
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReduced) {
        splashTimer = setTimeout(() => {
          if (step === 0 && !settingsStore.onboardingDone) {
            step = 1;
          }
        }, 1600);
      }
    } else {
      clearSplashTimer();
      if (dialogEl.open) {
        dialogEl.close();
      }
    }

    return () => {
      clearSplashTimer();
    };
  });

  function finish(): void {
    clearSplashTimer();
    settingsStore.setOnboardingDone(true);
  }

  function next(): void {
    if (step < SLIDES.length) {
      step += 1;
    } else {
      finish();
    }
  }

  const activeSlide = $derived(step >= 1 ? SLIDES[step - 1] : null);
</script>

<dialog
  bind:this={dialogEl}
  class={['onboarding-dialog', step === 0 && 'is-splash']}
  aria-labelledby={step === 0 ? 'splash-brand-title' : 'onboarding-title'}
  oncancel={(e) => {
    e.preventDefault();
    finish();
  }}
>
  {#if step === 0}
    <!-- Figma 1. Spash Screen (3855:5393) -->
    <button
      type="button"
      class="splash-screen"
      onclick={advanceFromSplash}
      aria-label="{t('app.name')} — {t('app.tapToContinue')}"
    >
      <img
        src="./assets/figma/bukku-logo-watermark.svg"
        alt=""
        aria-hidden="true"
        width="316"
        height="316"
        class="splash-watermark"
      />

      <div class="splash-lockup">
        <img
          src="./assets/figma/bukku-logo-mark.svg"
          alt=""
          aria-hidden="true"
          width="38"
          height="38"
          class="splash-logo-mark"
        />
        <span id="splash-brand-title" class="splash-wordmark">{t('app.name')}</span>
      </div>

      <span class="splash-hint">{t('app.tapToContinue')}</span>
    </button>
  {:else if activeSlide}
    <!-- Figma 1.1–1.3 Onboarding (3855:5364, 3855:5306, 3855:5335) -->
    <div class="onboarding-shell">
      <div class="onboarding-inner">
        <header class="onboarding-header">
          <button type="button" class="onboarding-skip bukku-touch-target" onclick={finish}>
            {t('onboarding.skip')}
          </button>
        </header>

        <div class="onboarding-content">
          <div class="onboarding-art-frame">
            <img
              src={activeSlide.illustration}
              alt=""
              aria-hidden="true"
              width="320"
              height="320"
              class="onboarding-art"
            />
          </div>

          <h1 id="onboarding-title" class="onboarding-title">{t(activeSlide.titleKey)}</h1>
          <p class="onboarding-desc">{t(activeSlide.descKey)}</p>
        </div>

        <footer class="onboarding-footer">
          <div class="onboarding-dots" role="tablist" aria-label="Onboarding steps">
            {#each SLIDES as _, idx (idx)}
              <button
                type="button"
                role="tab"
                aria-selected={idx + 1 === step}
                aria-label="Slide {idx + 1}"
                class={['dot', idx + 1 === step && 'is-active']}
                onclick={() => (step = idx + 1)}
              ></button>
            {/each}
          </div>

          <button type="button" class="onboarding-cta bukku-touch-target" onclick={next}>
            {t(activeSlide.ctaKey)}
          </button>
        </footer>
      </div>
    </div>
  {/if}
</dialog>

<style>
  .onboarding-dialog {
    padding: 0;
    margin: 0;
    border: 0;
    inline-size: 100%;
    block-size: 100dvh;
    max-inline-size: 100%;
    max-block-size: 100dvh;
    background: var(--bukku-bg);
    color: var(--bukku-text);
    overflow: hidden;
  }

  .onboarding-dialog[open] {
    display: flex;
    flex-direction: column;
  }

  .onboarding-dialog.is-splash {
    background: #1e1e1e;
    color: #ffffff;
  }

  .onboarding-dialog::backdrop {
    background: var(--bukku-bg);
  }

  .onboarding-dialog.is-splash::backdrop {
    background: #1e1e1e;
  }

  /* Splash Screen (Figma 3855:5393) */
  .splash-screen {
    appearance: none;
    border: 0;
    background: #1e1e1e;
    color: #ffffff;
    inline-size: 100%;
    block-size: 100%;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    overflow: hidden;
    padding: var(--space-6);
  }

  .splash-watermark {
    position: absolute;
    inset-inline-start: -36px;
    inset-block-end: -8px;
    inline-size: min(316px, 84vw);
    block-size: auto;
    transform: rotate(90deg);
    opacity: 0.9;
    pointer-events: none;
    user-select: none;
  }

  .splash-lockup {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 13px;
  }

  .splash-logo-mark {
    inline-size: 38px;
    block-size: 38px;
    transform: rotate(90deg);
    flex-shrink: 0;
  }

  .splash-wordmark {
    font-family: var(--font-body);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.4;
    letter-spacing: -0.04em;
    color: #ffffff;
  }

  .splash-hint {
    position: absolute;
    z-index: 1;
    inset-block-end: calc(var(--space-8) + env(safe-area-inset-bottom, 0px));
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.04em;
    color: rgba(255, 255, 255, 0.56);
  }

  /* Onboarding Slides (Figma 3855:5364, 5306, 5335) */
  .onboarding-shell {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: var(--bukku-bg);
    overflow-y: auto;
  }

  .onboarding-inner {
    inline-size: 100%;
    max-inline-size: 440px;
    min-block-size: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: calc(var(--space-4) + env(safe-area-inset-top, 0px)) var(--space-6)
      calc(var(--space-8) + env(safe-area-inset-bottom, 0px));
    box-sizing: border-box;
  }

  .onboarding-header {
    display: flex;
    align-items: center;
    justify-content: flex-start;
  }

  .onboarding-skip {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--bukku-accent);
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.4;
    padding: 8px 16px;
    border-radius: 16px;
    cursor: pointer;
  }

  .onboarding-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--space-4);
    margin-block: var(--space-4);
  }

  .onboarding-art-frame {
    inline-size: min(300px, 76vw);
    aspect-ratio: 1 / 1;
    border-radius: 24px;
    overflow: hidden;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .onboarding-art {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
    display: block;
  }

  .onboarding-title {
    margin: var(--space-2) 0 0;
    max-inline-size: 292px;
    font-family: var(--font-heading);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: -0.03em;
    color: var(--bukku-text);
  }

  .onboarding-desc {
    margin: 0;
    max-inline-size: 295px;
    font-family: var(--font-body);
    font-size: 16px;
    font-weight: 400;
    line-height: 1.5;
    color: var(--bukku-text-muted);
  }

  .onboarding-footer {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-6);
    padding-block-start: var(--space-4);
  }

  .onboarding-dots {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .dot {
    appearance: none;
    border: 0;
    padding: 0;
    inline-size: 6px;
    block-size: 6px;
    border-radius: 999px;
    background: var(--bukku-border);
    cursor: pointer;
    transition:
      transform 180ms ease,
      background-color 180ms ease;
  }

  .dot.is-active {
    inline-size: 8px;
    block-size: 8px;
    background: var(--bukku-accent);
  }

  .onboarding-cta {
    inline-size: 100%;
    block-size: 56px;
    border-radius: 12px;
    border: 0;
    background: var(--bukku-accent);
    color: var(--bukku-accent-contrast);
    font-family: var(--font-heading);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.02em;
    cursor: pointer;
  }

  @media (min-width: 769px) {
    :global(html:not(.is-native-app)) .onboarding-dialog {
      max-inline-size: var(--bukku-web-max-width);
      margin-inline: auto;
      border-inline: 1px solid var(--bukku-border);
      box-shadow: var(--bukku-mobile-frame-shadow);
    }

    :global(html:not(.is-native-app)) .onboarding-dialog::backdrop,
    :global(html:not(.is-native-app)) .onboarding-dialog.is-splash::backdrop {
      background: var(--bukku-desktop-stage-bg);
    }
  }
</style>
