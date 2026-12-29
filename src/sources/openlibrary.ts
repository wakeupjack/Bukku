import { fetchJson } from '$lib/platform/http';
import type { Book } from './types';

interface OpenLibrarySearchDoc {
  cover_i?: number;
  first_sentence?: string[] | string;
}

interface OpenLibrarySearchResponse {
  docs?: OpenLibrarySearchDoc[];
}

export const openLibraryAdapter = {
  async enrichBook(book: Book, signal?: AbortSignal): Promise<Partial<Book>> {
    const author = book.authors[0]?.name ?? '';
    const params = new URLSearchParams({
      title: book.title,
      limit: '1',
      fields: 'cover_i,first_sentence'
    });
    if (author) {
      params.set('author', author);
    }

    const url = `https://openlibrary.org/search.json?${params.toString()}`;
    const res = await fetchJson<OpenLibrarySearchResponse>(url, {
      timeoutMs: 8000,
      retries: 0,
      signal
    });

    const doc = res.docs?.[0];
    if (!doc) return {};

    const patch: Partial<Book> = {};
    if (!book.coverUrl && doc.cover_i) {
      patch.coverUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
    }
    if (!book.summary && doc.first_sentence) {
      patch.summary = Array.isArray(doc.first_sentence)
        ? doc.first_sentence[0]
        : doc.first_sentence;
    }
    return patch;
  }
};
