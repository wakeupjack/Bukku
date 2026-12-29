import { fetchJson } from '$lib/platform/http';
import type { Book, BookAuthor, BookLanguage, CatalogPageResult, CatalogSort } from './types';

const GUTENDEX_BASE = 'https://gutendex.com/books';

export interface GutendexPersonRaw {
  name: string;
  birth_year?: number | null;
  death_year?: number | null;
}

export interface GutendexBookRaw {
  id: number;
  title: string;
  authors?: GutendexPersonRaw[];
  summaries?: string[];
  subjects?: string[];
  bookshelves?: string[];
  languages?: string[];
  copyright?: boolean | null;
  media_type?: string;
  formats?: Record<string, string>;
  download_count?: number;
}

export interface GutendexListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: GutendexBookRaw[];
}

export interface GutendexQueryOptions {
  search?: string;
  topic?: string;
  language?: BookLanguage;
  sort?: CatalogSort;
  page?: number;
  signal?: AbortSignal;
}

function pickEpubUrl(id: number, formats: Record<string, string> = {}): string | undefined {
  // Prefer compact no-images EPUB (typically 200-600 KB vs 20+ MB illustrated editions)
  for (const [mime, url] of Object.entries(formats)) {
    if (mime.startsWith('application/epub+zip') && url.includes('noimages')) {
      return url.replace(/^http:\/\//i, 'https://');
    }
  }
  return `https://www.gutenberg.org/cache/epub/${id}/pg${id}.epub`;
}

function pickCoverUrl(id: number, formats: Record<string, string> = {}): string | undefined {
  for (const [mime, url] of Object.entries(formats)) {
    if (mime.startsWith('image/jpeg')) {
      return url.replace(/^http:\/\//i, 'https://');
    }
  }
  return `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;
}

function pickWebReadUrl(id: number, formats: Record<string, string> = {}): string {
  for (const [mime, url] of Object.entries(formats)) {
    if (mime.startsWith('text/html')) {
      return url.replace(/^http:\/\//i, 'https://');
    }
  }
  return `https://www.gutenberg.org/ebooks/${id}`;
}

function cleanSummary(raw?: string): string | undefined {
  if (!raw) return undefined;
  return raw.replace(/\s*\(This is an automatically generated summary\.\)\s*$/i, '').trim();
}

export function mapGutendexBook(raw: GutendexBookRaw): Book | null {
  if (raw.copyright === true) {
    return null;
  }

  const authors: BookAuthor[] = (raw.authors ?? []).map((a) => ({
    name: a.name,
    birthYear: a.birth_year ?? null,
    deathYear: a.death_year ?? null
  }));

  const formats = raw.formats ?? {};

  return {
    id: `pg:${raw.id}`,
    gutenbergId: raw.id,
    title: raw.title.trim(),
    authors,
    languages: raw.languages ?? ['en'],
    subjects: (raw.subjects ?? []).slice(0, 10),
    bookshelves: (raw.bookshelves ?? []).map((b) => b.replace(/^Browsing:\s*/i, '')),
    summary: cleanSummary(raw.summaries?.[0]),
    coverUrl: pickCoverUrl(raw.id, formats),
    epubUrl: pickEpubUrl(raw.id, formats),
    webReadUrl: pickWebReadUrl(raw.id, formats),
    source: 'gutenberg',
    sourceUrl: `https://www.gutenberg.org/ebooks/${raw.id}`,
    downloadCount: raw.download_count ?? 0,
    copyright: false
  };
}

export function buildGutendexUrl(opts: GutendexQueryOptions = {}): string {
  const params = new URLSearchParams();
  params.set('copyright', 'false');
  params.set('mime_type', 'application/epub+zip');

  if (opts.search?.trim()) {
    params.set('search', opts.search.trim());
  }
  if (opts.topic?.trim()) {
    params.set('topic', opts.topic.trim());
  }
  if (opts.language && opts.language !== 'all') {
    params.set('languages', opts.language);
  }
  if (opts.sort && opts.sort !== 'popular') {
    params.set('sort', opts.sort);
  }
  if (opts.page && opts.page > 1) {
    params.set('page', String(opts.page));
  }

  return `${GUTENDEX_BASE}/?${params.toString()}`;
}

function parseNextPage(nextUrl: string | null): number | null {
  if (!nextUrl) return null;
  try {
    const parsed = new URL(nextUrl);
    const pageStr = parsed.searchParams.get('page');
    const num = pageStr ? Number.parseInt(pageStr, 10) : NaN;
    return Number.isFinite(num) ? num : null;
  } catch {
    return null;
  }
}

export const gutendexAdapter = {
  async queryBooks(opts: GutendexQueryOptions = {}): Promise<CatalogPageResult> {
    const url = buildGutendexUrl(opts);
    const data = await fetchJson<GutendexListResponse>(url, {
      timeoutMs: 15000,
      retries: 1,
      signal: opts.signal
    });

    const books = (data.results ?? []).map(mapGutendexBook).filter((b): b is Book => b !== null);

    return {
      books,
      totalCount: data.count ?? books.length,
      nextPage: parseNextPage(data.next)
    };
  },

  async fetchBookById(gutenbergId: number, signal?: AbortSignal): Promise<Book | null> {
    const url = `${GUTENDEX_BASE}/${gutenbergId}/`;
    const raw = await fetchJson<GutendexBookRaw>(url, {
      timeoutMs: 15000,
      retries: 1,
      signal
    });
    return mapGutendexBook(raw);
  }
};
