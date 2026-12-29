import idDict from './id.json';
import enDict from './en.json';
import { settingsStore } from '$lib/stores/settings.svelte';

export type UiLocale = 'id' | 'en';

const dictionaries: Record<UiLocale, Record<string, unknown>> = {
  id: idDict,
  en: enDict
};

function lookup(dict: Record<string, unknown>, path: string): string | undefined {
  let cursor: unknown = dict;
  for (const part of path.split('.')) {
    if (!cursor || typeof cursor !== 'object' || !(part in cursor)) {
      return undefined;
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return typeof cursor === 'string' ? cursor : undefined;
}

export function t(key: string, params?: Record<string, string | number>): string {
  const locale = settingsStore.uiLanguage;
  const raw = lookup(dictionaries[locale], key) ?? lookup(dictionaries.en, key) ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, token: string) =>
    token in params ? String(params[token]) : `{${token}}`
  );
}
