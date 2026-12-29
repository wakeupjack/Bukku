import Dexie, { type Table } from 'dexie';
import type {
  ApiCacheEntry,
  Book,
  BookmarkItem,
  ReadingProgress,
  StoredBookFile
} from '$lib/sources/types';

export class BukkuDatabase extends Dexie {
  books!: Table<Book, string>;
  files!: Table<StoredBookFile, string>;
  progress!: Table<ReadingProgress, string>;
  bookmarks!: Table<BookmarkItem, string>;
  apiCache!: Table<ApiCacheEntry, string>;

  constructor(name = 'bukku_v2') {
    super(name);
    this.version(1).stores({
      books: 'id, gutenbergId, source, addedAt',
      files: 'bookId, downloadedAt',
      progress: 'bookId, updatedAt, finishedAt',
      bookmarks: 'id, bookId, createdAt',
      apiCache: 'url, expiresAt'
    });
  }
}

export const db = new BukkuDatabase();

/**
 * Strip Svelte 5 $state Proxies (and any non-cloneable wrappers) from pure JSON metadata
 * objects before passing them to IndexedDB's Structured Clone Algorithm.
 */
function toPlain<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

let persistRequested = false;

async function requestPersistentStorageOnce(): Promise<void> {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  try {
    await navigator.storage?.persist?.();
  } catch {
    // Ignore unsupported environments
  }
}

export const libraryRepo = {
  async getCachedJson<T>(url: string): Promise<T | null> {
    try {
      const entry = await db.apiCache.get(url);
      if (!entry) return null;
      if (Date.now() > entry.expiresAt) {
        await db.apiCache.delete(url);
        return null;
      }
      return entry.payload as T;
    } catch {
      return null;
    }
  },

  async setCachedJson(url: string, payload: unknown, ttlMs = 24 * 60 * 60 * 1000): Promise<void> {
    try {
      await db.apiCache.put({
        url,
        payload: toPlain(payload),
        expiresAt: Date.now() + ttlMs
      });
    } catch {
      // Ignore cache write errors
    }
  },

  async clearAllCache(): Promise<void> {
    await db.apiCache.clear();
  },

  async upsertBookMetadata(book: Book): Promise<void> {
    const plainBook = toPlain(book);
    const existing = await db.books.get(plainBook.id);
    await db.books.put(
      toPlain({
        ...existing,
        ...plainBook,
        addedAt: existing?.addedAt ?? plainBook.addedAt ?? Date.now()
      })
    );
  },

  async saveBookWithFile(book: Book, blob: Blob, mimeType = 'application/epub+zip'): Promise<void> {
    await requestPersistentStorageOnce();
    const plainBook = toPlain(book);
    const now = Date.now();
    await db.transaction('rw', db.books, db.files, async () => {
      const existing = await db.books.get(plainBook.id);
      await db.books.put(
        toPlain({
          ...existing,
          ...plainBook,
          addedAt: existing?.addedAt ?? now
        })
      );
      await db.files.put({
        bookId: plainBook.id,
        blob,
        size: blob.size,
        mimeType,
        downloadedAt: now
      });
    });
  },

  async getBook(bookId: string): Promise<Book | undefined> {
    return db.books.get(bookId);
  },

  async getBookFile(bookId: string): Promise<StoredBookFile | undefined> {
    return db.files.get(bookId);
  },

  async getAllDownloadedIds(): Promise<Set<string>> {
    const keys = await db.files.toCollection().primaryKeys();
    return new Set(keys);
  },

  async getDownloadedBooks(): Promise<Book[]> {
    const files = await db.files.orderBy('downloadedAt').reverse().toArray();
    const ids = files.map((f) => f.bookId);
    const books = await db.books.bulkGet(ids);
    return books.filter((b): b is Book => Boolean(b));
  },

  async removeBookDownload(bookId: string): Promise<void> {
    await db.transaction('rw', db.files, db.books, db.progress, async () => {
      await db.files.delete(bookId);
      const prog = await db.progress.get(bookId);
      if (!prog) {
        await db.books.delete(bookId);
      }
    });
  },

  async saveProgress(progress: ReadingProgress): Promise<void> {
    await db.progress.put(toPlain(progress));
  },

  async getProgress(bookId: string): Promise<ReadingProgress | undefined> {
    return db.progress.get(bookId);
  },

  async getAllProgressMap(): Promise<Map<string, ReadingProgress>> {
    const items = await db.progress.toArray();
    return new Map(items.map((p) => [p.bookId, p]));
  },

  async getBookmarks(bookId: string): Promise<BookmarkItem[]> {
    const list = await db.bookmarks.where('bookId').equals(bookId).toArray();
    return list.sort((a, b) => b.createdAt - a.createdAt);
  },

  async addBookmark(item: BookmarkItem): Promise<void> {
    await db.bookmarks.put(toPlain(item));
  },

  async removeBookmark(id: string): Promise<void> {
    await db.bookmarks.delete(id);
  },

  async getStorageStats(): Promise<{ count: number; bytes: number }> {
    const files = await db.files.toArray();
    let bytes = 0;
    for (const f of files) {
      bytes += f.size || 0;
    }
    return { count: files.length, bytes };
  }
};
