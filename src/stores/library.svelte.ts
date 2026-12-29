import { libraryRepo } from '$lib/db/dexie';
import {
  assertValidEpubBlob,
  downloadAndStoreBook,
  FINISHED_FRACTION_THRESHOLD
} from '$lib/services/download';
import type { Book, ReadingProgress } from '$lib/sources/types';

class LibraryState {
  savedBooks = $state<Book[]>([]);
  downloadedIds = $state<Set<string>>(new Set());
  progressByBook = $state<Map<string, ReadingProgress>>(new Map());
  downloadProgress = $state<Map<string, number>>(new Map());
  storageBytes = $state<number>(0);
  ready = $state<boolean>(false);

  private controllers = new Map<string, AbortController>();

  readonly continueReading = $derived.by(() => {
    const entries: Array<{ book: Book; progress: ReadingProgress }> = [];
    for (const book of this.savedBooks) {
      const prog = this.progressByBook.get(book.id);
      if (prog && prog.fraction > 0 && prog.fraction < FINISHED_FRACTION_THRESHOLD) {
        entries.push({ book, progress: prog });
      }
    }
    return entries.sort((a, b) => b.progress.updatedAt - a.progress.updatedAt);
  });

  async refresh(): Promise<void> {
    const [books, ids, progMap, stats] = await Promise.all([
      libraryRepo.getDownloadedBooks(),
      libraryRepo.getAllDownloadedIds(),
      libraryRepo.getAllProgressMap(),
      libraryRepo.getStorageStats()
    ]);
    this.savedBooks = books;
    this.downloadedIds = ids;
    this.progressByBook = progMap;
    this.storageBytes = stats.bytes;
    this.ready = true;
  }

  isDownloaded(bookId: string): boolean {
    return this.downloadedIds.has(bookId);
  }

  isDownloading(bookId: string): boolean {
    return this.downloadProgress.has(bookId);
  }

  getDownloadFraction(bookId: string): number {
    return this.downloadProgress.get(bookId) ?? 0;
  }

  getProgressFraction(bookId: string): number | undefined {
    return this.progressByBook.get(bookId)?.fraction;
  }

  async downloadBook(book: Book): Promise<void> {
    if (this.controllers.has(book.id)) return;
    const controller = new AbortController();
    this.controllers.set(book.id, controller);

    const nextMap = new Map(this.downloadProgress);
    nextMap.set(book.id, 0.02);
    this.downloadProgress = nextMap;

    try {
      await downloadAndStoreBook(
        book,
        (fraction) => {
          const updated = new Map(this.downloadProgress);
          updated.set(book.id, fraction);
          this.downloadProgress = updated;
        },
        controller.signal
      );
      await this.refresh();
    } finally {
      this.controllers.delete(book.id);
      const cleaned = new Map(this.downloadProgress);
      cleaned.delete(book.id);
      this.downloadProgress = cleaned;
    }
  }

  cancelDownload(bookId: string): void {
    this.controllers.get(bookId)?.abort();
  }

  async removeDownload(bookId: string): Promise<void> {
    await libraryRepo.removeBookDownload(bookId);
    await this.refresh();
  }

  async updateProgress(progress: ReadingProgress): Promise<void> {
    await libraryRepo.saveProgress(progress);
    const updated = new Map(this.progressByBook);
    updated.set(progress.bookId, progress);
    this.progressByBook = updated;
  }

  async importLocalEpub(file: File): Promise<Book> {
    await assertValidEpubBlob(file);

    const cleanTitle = file.name
      .replace(/\.epub$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    const id = `local:${crypto.randomUUID()}`;
    const book: Book = {
      id,
      title: cleanTitle || 'Imported EPUB',
      authors: [],
      languages: ['en'],
      subjects: [],
      bookshelves: [],
      source: 'local',
      sourceUrl: '',
      downloadCount: 0,
      copyright: false,
      addedAt: Date.now()
    };

    // Attempt lightweight metadata & cover extraction via foliate-js view helper if running in browser
    let parsed:
      | {
          metadata?: {
            title?: string | Record<string, string>;
            author?: string | Array<string | { name?: string }>;
            language?: string | string[];
            description?: string;
          };
          getCover?: () => Promise<Blob | null>;
          destroy?: () => void;
        }
      | undefined;

    try {
      const { makeBook } = (await import('$lib/vendor/foliate-js/view.js')) as {
        makeBook?: (f: File) => Promise<NonNullable<typeof parsed>>;
      };
      if (typeof makeBook === 'function') {
        parsed = await makeBook(file);
        const metaTitle = parsed.metadata?.title;
        if (typeof metaTitle === 'string' && metaTitle.trim()) {
          book.title = metaTitle.trim();
        } else if (metaTitle && typeof metaTitle === 'object') {
          const firstVal = Object.values(metaTitle)[0];
          if (firstVal) book.title = firstVal;
        }
        const metaAuthor = parsed.metadata?.author;
        if (typeof metaAuthor === 'string' && metaAuthor.trim()) {
          book.authors = [{ name: metaAuthor.trim() }];
        } else if (Array.isArray(metaAuthor) && metaAuthor.length > 0) {
          book.authors = metaAuthor
            .map((a) => (typeof a === 'string' ? a : (a?.name ?? '')))
            .filter(Boolean)
            .map((name) => ({ name }));
        }
        if (parsed.metadata?.description) {
          book.summary = parsed.metadata.description;
        }
        const coverBlob = await parsed.getCover?.();
        if (coverBlob && coverBlob.size < 600_000) {
          book.coverUrl = await blobToDataUrl(coverBlob);
        }
      }
    } catch {
      // Fallback to filename metadata if parsing fails
    } finally {
      try {
        parsed?.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
    }

    await libraryRepo.saveBookWithFile(book, file, 'application/epub+zip');
    await this.refresh();
    return book;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export const libraryStore = new LibraryState();
