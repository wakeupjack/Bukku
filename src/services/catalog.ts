import { libraryRepo } from '$lib/db/dexie';
import { curatedAdapter } from '$lib/sources/curated';
import {
  buildGutendexUrl,
  gutendexAdapter,
  type GutendexQueryOptions
} from '$lib/sources/gutendex';
import { openLibraryAdapter } from '$lib/sources/openlibrary';
import type { Book, CatalogPageResult } from '$lib/sources/types';

export const catalogService = {
  async getCuratedBooks(): Promise<Book[]> {
    return curatedAdapter.loadCuratedBooks();
  },

  async queryBooks(
    opts: GutendexQueryOptions = {},
    bypassCache = false
  ): Promise<CatalogPageResult> {
    const cacheKey = `catalog:${buildGutendexUrl(opts)}`;

    if (!bypassCache) {
      const cached = await libraryRepo.getCachedJson<CatalogPageResult>(cacheKey);
      if (cached) {
        const decorated = await Promise.all(
          cached.books.map((b) => curatedAdapter.decorateWithCuratedInfo(b))
        );
        return { ...cached, books: decorated };
      }
    }

    const result = await gutendexAdapter.queryBooks(opts);
    const decorated = await Promise.all(
      result.books.map((b) => curatedAdapter.decorateWithCuratedInfo(b))
    );
    const pageResult: CatalogPageResult = {
      ...result,
      books: decorated
    };

    await libraryRepo.setCachedJson(cacheKey, pageResult);
    return pageResult;
  },

  async getBookDetail(bookId: string, signal?: AbortSignal): Promise<Book | null> {
    const localSaved = await libraryRepo.getBook(bookId);
    if (localSaved) {
      return curatedAdapter.decorateWithCuratedInfo(localSaved);
    }

    const curated = await curatedAdapter.getCuratedById(bookId);
    if (curated && curated.summary) {
      return curated;
    }

    if (bookId.startsWith('pg:')) {
      const pgId = Number.parseInt(bookId.slice(3), 10);
      if (Number.isFinite(pgId)) {
        const cacheKey = `book:${bookId}`;
        const cached = await libraryRepo.getCachedJson<Book>(cacheKey);
        if (cached) {
          return curatedAdapter.decorateWithCuratedInfo(cached);
        }

        const fetched = await gutendexAdapter.fetchBookById(pgId, signal);
        if (!fetched) return curated ?? null;

        let enriched = await curatedAdapter.decorateWithCuratedInfo(fetched);
        if (!enriched.summary || !enriched.coverUrl) {
          try {
            const extra = await openLibraryAdapter.enrichBook(enriched, signal);
            enriched = { ...enriched, ...extra };
          } catch {
            // Optional OpenLibrary enrichment; ignore failures
          }
        }

        await libraryRepo.setCachedJson(cacheKey, enriched);
        return enriched;
      }
    }

    return curated ?? null;
  }
};
