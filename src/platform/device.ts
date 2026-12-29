import { tick } from 'svelte';
import { Capacitor } from '@capacitor/core';

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function setPageTitle(pageTitle: string): void {
  if (typeof document === 'undefined') return;
  document.title = pageTitle ? `${pageTitle} | Bukku` : 'Bukku';
}

export function clearActiveViewTransitions(): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll<HTMLElement>('[data-vt-active]').forEach((el) => {
    el.style.removeProperty('view-transition-name');
    el.removeAttribute('data-vt-active');
  });
}

/**
 * Progressive-enhancement wrapper for Same-Document View Transitions
 * with programmatic focus routing for screen-reader & keyboard continuity.
 */
export function runViewTransition(
  updateDom: () => void | Promise<void>,
  focusTargetSelector?: string
): void {
  const focusAfter = () => {
    if (!focusTargetSelector || typeof document === 'undefined') return;
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(focusTargetSelector);
      target?.focus({ preventScroll: true });
    });
  };

  if (
    typeof document === 'undefined' ||
    typeof document.startViewTransition !== 'function' ||
    (typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  ) {
    void Promise.resolve(updateDom()).finally(() => {
      clearActiveViewTransitions();
      focusAfter();
    });
    return;
  }

  const transition = document.startViewTransition(async () => {
    // Old snapshot is already captured; clear outgoing card's transition name before mounting
    // the incoming page because Framework7 keeps previous pages mounted (.page-previous).
    clearActiveViewTransitions();
    await updateDom();
    await tick();

    const activeRoot = document.querySelector('.view.tab-active') ?? document;
    const targets = activeRoot.querySelectorAll<HTMLElement>('[data-vt-target="book-cover-hero"]');
    const targetEl = targets[targets.length - 1];
    if (targetEl && !targetEl.closest('.page-previous')) {
      targetEl.style.viewTransitionName = 'book-cover-hero';
      targetEl.setAttribute('data-vt-active', 'true');
    }
  });
  transition.ready.catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => {
      clearActiveViewTransitions();
      focusAfter();
    });
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
