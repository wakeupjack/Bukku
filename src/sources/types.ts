export type BookSource = 'gutenberg' | 'standard-ebooks' | 'local';

export type BookLanguage = 'en' | 'id' | 'fr' | 'de' | 'es' | 'all';

export type CatalogSort = 'popular' | 'ascending' | 'descending';

export type ReaderTheme = 'light' | 'sepia' | 'dark' | 'amoled';
export type ReaderFontFamily = 'serif' | 'sans' | 'humanist' | 'mono';
export type ReaderFlow = 'paginated' | 'scrolled';

export interface BookAuthor {
  name: string;
  birthYear?: number | null;
  deathYear?: number | null;
}

export interface Book {
  /** Namespaced ID, e.g. 'pg:1342', 'se:pride-and-prejudice', 'local:uuid' */
  id: string;
  gutenbergId?: number;
  title: string;
  authors: BookAuthor[];
  languages: string[];
  subjects: string[];
  bookshelves: string[];
  summary?: string;
  coverUrl?: string;
  /** Direct EPUB URL (same-origin for curated web bundle, or Gutenberg EPUB3 URL) */
  epubUrl?: string;
  /** Bundled same-origin EPUB path when part of the curated collection */
  bundledEpubPath?: string;
  /** Web readable HTML URL on Project Gutenberg for CORS fallback */
  webReadUrl?: string;
  source: BookSource;
  sourceUrl: string;
  downloadCount: number;
  copyright: boolean;
  isCurated?: boolean;
  addedAt?: number;
}

export interface StoredBookFile {
  bookId: string;
  blob: Blob;
  size: number;
  mimeType: string;
  downloadedAt: number;
}

export interface ReadingProgress {
  bookId: string;
  cfi: string;
  fraction: number;
  chapterLabel?: string;
  updatedAt: number;
  finishedAt?: number | null;
}

export interface BookmarkItem {
  id: string;
  bookId: string;
  cfi: string;
  fraction: number;
  chapterLabel: string;
  excerpt?: string;
  createdAt: number;
}

export interface ApiCacheEntry {
  url: string;
  payload: unknown;
  expiresAt: number;
}

export interface CategoryDefinition {
  slug: string;
  i18nKey: string;
  topicQuery: string;
  icon: string;
}

export interface CatalogPageResult {
  books: Book[];
  totalCount: number;
  nextPage: number | null;
}
