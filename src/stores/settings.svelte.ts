import type { BookLanguage, ReaderFlow, ReaderFontFamily, ReaderTheme } from '$lib/sources/types';

export type ColorSchemeChoice = 'system' | 'light' | 'dark';
export type UiLanguage = 'id' | 'en';

const PREFS_KEY = 'bukku:preferences:v2';
const COLOR_SCHEME_KEY = 'color-scheme';

interface PersistedPreferences {
  uiLanguage: UiLanguage;
  bookLanguage: BookLanguage;
  onboardingDone: boolean;
  recentSearches: string[];
  readerTheme: ReaderTheme;
  readerFontFamily: ReaderFontFamily;
  readerFontSize: number;
  readerLineHeight: number;
  readerMargin: number;
  readerFlow: ReaderFlow;
}

const DEFAULT_PREFS: PersistedPreferences = {
  uiLanguage: 'id',
  bookLanguage: 'en',
  onboardingDone: false,
  recentSearches: [],
  readerTheme: 'sepia',
  readerFontFamily: 'serif',
  readerFontSize: 18,
  readerLineHeight: 1.6,
  readerMargin: 28,
  readerFlow: 'scrolled'
};

function loadInitialColorScheme(): ColorSchemeChoice {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = localStorage.getItem(COLOR_SCHEME_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // Ignore restricted storage environments
  }
  return 'system';
}

function loadInitialPrefs(): PersistedPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
    return { ...DEFAULT_PREFS, ...parsed, readerFlow: 'scrolled' };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

class SettingsState {
  colorScheme = $state<ColorSchemeChoice>(loadInitialColorScheme());
  systemPrefersDark = $state<boolean>(
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  uiLanguage = $state<UiLanguage>('id');
  bookLanguage = $state<BookLanguage>('en');
  onboardingDone = $state<boolean>(false);
  recentSearches = $state<string[]>([]);

  readerTheme = $state<ReaderTheme>('sepia');
  readerFontFamily = $state<ReaderFontFamily>('serif');
  readerFontSize = $state<number>(18);
  readerLineHeight = $state<number>(1.6);
  readerMargin = $state<number>(28);
  readerFlow = $state<ReaderFlow>('scrolled');

  readonly isDark = $derived(
    this.colorScheme === 'dark' || (this.colorScheme === 'system' && this.systemPrefersDark)
  );

  constructor() {
    const initial = loadInitialPrefs();
    this.uiLanguage = initial.uiLanguage;
    this.bookLanguage = initial.bookLanguage;
    this.onboardingDone = initial.onboardingDone;
    this.recentSearches = initial.recentSearches;
    this.readerTheme = initial.readerTheme;
    this.readerFontFamily = initial.readerFontFamily;
    this.readerFontSize = initial.readerFontSize;
    this.readerLineHeight = initial.readerLineHeight;
    this.readerMargin = initial.readerMargin;
    this.readerFlow = initial.readerFlow;

    if (typeof window !== 'undefined') {
      this.applyColorSchemeToDom();
      this.applyLangToDom();

      if (typeof window.matchMedia === 'function') {
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        media.addEventListener('change', (ev) => {
          this.systemPrefersDark = ev.matches;
          this.applyColorSchemeToDom();
        });
      }

      window.addEventListener('storage', (ev) => {
        if (ev.key === COLOR_SCHEME_KEY) {
          this.colorScheme =
            ev.newValue === 'light' || ev.newValue === 'dark' ? ev.newValue : 'system';
          this.applyColorSchemeToDom();
        }
      });
    }
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      const data: PersistedPreferences = {
        uiLanguage: this.uiLanguage,
        bookLanguage: this.bookLanguage,
        onboardingDone: this.onboardingDone,
        recentSearches: this.recentSearches,
        readerTheme: this.readerTheme,
        readerFontFamily: this.readerFontFamily,
        readerFontSize: this.readerFontSize,
        readerLineHeight: this.readerLineHeight,
        readerMargin: this.readerMargin,
        readerFlow: this.readerFlow
      };
      localStorage.setItem(PREFS_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  private applyColorSchemeToDom(): void {
    if (typeof document === 'undefined') return;
    const meta = document.querySelector('meta[name="color-scheme"]');
    const metaContent = this.colorScheme === 'system' ? 'light dark' : this.colorScheme;
    if (meta) {
      meta.setAttribute('content', metaContent);
    }
    document.documentElement.classList.toggle('dark', this.isDark);
  }

  private applyLangToDom(): void {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = this.uiLanguage;
  }

  setColorScheme(next: ColorSchemeChoice): void {
    this.colorScheme = next;
    if (typeof window !== 'undefined') {
      try {
        if (next === 'system') {
          localStorage.removeItem(COLOR_SCHEME_KEY);
        } else {
          localStorage.setItem(COLOR_SCHEME_KEY, next);
        }
      } catch {
        // Ignore storage restrictions while still updating DOM
      }
    }
    this.applyColorSchemeToDom();
  }

  setUiLanguage(lang: UiLanguage): void {
    this.uiLanguage = lang;
    this.applyLangToDom();
    this.persist();
  }

  setBookLanguage(lang: BookLanguage): void {
    this.bookLanguage = lang;
    this.persist();
  }

  setOnboardingDone(done: boolean): void {
    this.onboardingDone = done;
    this.persist();
  }

  addRecentSearch(query: string): void {
    const trimmed = query.trim();
    if (!trimmed) return;
    this.recentSearches = [
      trimmed,
      ...this.recentSearches.filter((q) => q.toLowerCase() !== trimmed.toLowerCase())
    ].slice(0, 8);
    this.persist();
  }

  clearRecentSearches(): void {
    this.recentSearches = [];
    this.persist();
  }

  updateReader(
    patch: Partial<{
      readerTheme: ReaderTheme;
      readerFontFamily: ReaderFontFamily;
      readerFontSize: number;
      readerLineHeight: number;
      readerMargin: number;
      readerFlow: ReaderFlow;
    }>
  ): void {
    if (patch.readerTheme !== undefined) this.readerTheme = patch.readerTheme;
    if (patch.readerFontFamily !== undefined) this.readerFontFamily = patch.readerFontFamily;
    if (patch.readerFontSize !== undefined) this.readerFontSize = patch.readerFontSize;
    if (patch.readerLineHeight !== undefined) this.readerLineHeight = patch.readerLineHeight;
    if (patch.readerMargin !== undefined) this.readerMargin = patch.readerMargin;
    if (patch.readerFlow !== undefined) this.readerFlow = patch.readerFlow;
    this.persist();
  }
}

export const settingsStore = new SettingsState();
