import 'fake-indexeddb/auto';
import { describe, expect, it, beforeEach } from 'vitest';
import {
  buildGutendexUrl,
  mapGutendexBook,
  type GutendexBookRaw
} from '$lib/sources/gutendex';
import { curatedAdapter } from '$lib/sources/curated';
import { db, libraryRepo } from '$lib/db/dexie';

describe('Gutendex Adapter', () => {
  it('maps public-domain book metadata and forces HTTPS URLs', () => {
    const raw: GutendexBookRaw = {
      id: 1342,
      title: ' Pride and Prejudice ',
      authors: [{ name: 'Austen, Jane', birth_year: 1775, death_year: 1817 }],
      summaries: [
        'A classic Regency novel. (This is an automatically generated summary.)'
      ],
      subjects: ['Love stories', 'England -- Fiction'],
      bookshelves: ['Browsing: Fiction', 'Harvard Classics'],
      languages: ['en'],
      copyright: false,
      formats: {
        'application/epub+zip': 'http://www.gutenberg.org/ebooks/1342.epub3.images',
        'image/jpeg': 'http://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
        'text/html': 'http://www.gutenberg.org/ebooks/1342.html.images'
      },
      download_count: 55123
    };

    const mapped = mapGutendexBook(raw);
    expect(mapped).not.toBeNull();
    expect(mapped?.id).toBe('pg:1342');
    expect(mapped?.title).toBe('Pride and Prejudice');
    expect(mapped?.summary).toBe('A classic Regency novel.');
    expect(mapped?.bookshelves).toEqual(['Fiction', 'Harvard Classics']);
    expect(mapped?.epubUrl).toBe('https://www.gutenberg.org/cache/epub/1342/pg1342.epub');
    expect(mapped?.coverUrl).toBe(
      'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg'
    );
  });

  it('rejects books flagged with copyright: true', () => {
    const copyrighted: GutendexBookRaw = {
      id: 99999,
      title: 'Restricted Work',
      copyright: true
    };
    expect(mapGutendexBook(copyrighted)).toBeNull();
  });

  it('builds clean query URLs with language, topic, and sort filters', () => {
    const url = buildGutendexUrl({
      search: 'sherlock',
      language: 'en',
      topic: 'mystery',
      sort: 'ascending',
      page: 2
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get('copyright')).toBe('false');
    expect(parsed.searchParams.get('search')).toBe('sherlock');
    expect(parsed.searchParams.get('languages')).toBe('en');
    expect(parsed.searchParams.get('topic')).toBe('mystery');
    expect(parsed.searchParams.get('sort')).toBe('ascending');
    expect(parsed.searchParams.get('page')).toBe('2');
  });
});

describe('Dexie Library Repository & Curated Decoration', () => {
  beforeEach(async () => {
    await db.books.clear();
    await db.files.clear();
    await db.progress.clear();
    await db.bookmarks.clear();
    await db.apiCache.clear();
  });

  it('decorates matching Gutenberg books with curated instant-read metadata', async () => {
    const plain = mapGutendexBook({
      id: 1342,
      title: 'Pride and Prejudice',
      copyright: false
    });
    expect(plain).not.toBeNull();
    const decorated = await curatedAdapter.decorateWithCuratedInfo(plain!);
    expect(decorated.isCurated).toBe(true);
    expect(decorated.bundledEpubPath).toBe('./collection/pg1342.epub');
  });

  it('stores and retrieves EPUB blobs, reading progress, and bookmarks', async () => {
    const curated = await curatedAdapter.loadCuratedBooks();
    const sample = curated[0];
    const blob = new Blob(['PK\x03\x04dummy-epub-bytes'], {
      type: 'application/epub+zip'
    });

    await libraryRepo.saveBookWithFile(sample, blob);
    const ids = await libraryRepo.getAllDownloadedIds();
    expect(ids.has(sample.id)).toBe(true);

    const stats = await libraryRepo.getStorageStats();
    expect(stats.count).toBe(1);
    expect(stats.bytes).toBe(blob.size);

    await libraryRepo.saveProgress({
      bookId: sample.id,
      cfi: 'epubcfi(/6/4!/4/2/1:0)',
      fraction: 0.42,
      chapterLabel: 'Chapter IV',
      updatedAt: Date.now()
    });

    const prog = await libraryRepo.getProgress(sample.id);
    expect(prog?.fraction).toBeCloseTo(0.42);

    await libraryRepo.addBookmark({
      id: 'bm-1',
      bookId: sample.id,
      cfi: 'epubcfi(/6/4!/4/2/1:0)',
      fraction: 0.42,
      chapterLabel: 'Chapter IV',
      excerpt: 'It is a truth universally acknowledged...',
      createdAt: Date.now()
    });

    const bookmarks = await libraryRepo.getBookmarks(sample.id);
    expect(bookmarks).toHaveLength(1);
    expect(bookmarks[0].chapterLabel).toBe('Chapter IV');

    // Removing download keeps reading progress intact
    await libraryRepo.removeBookDownload(sample.id);
    expect((await libraryRepo.getAllDownloadedIds()).has(sample.id)).toBe(false);
    expect((await libraryRepo.getProgress(sample.id))?.fraction).toBeCloseTo(0.42);
  });

  it('strips Proxy wrappers (such as Svelte 5 $state) before writing to IndexedDB', async () => {
    const curated = await curatedAdapter.loadCuratedBooks();
    const raw = curated[0];
    const proxiedBook = new Proxy(
      {
        ...raw,
        authors: new Proxy(
          raw.authors.map((a) => new Proxy(a, {})),
          {}
        ),
        subjects: new Proxy([...raw.subjects], {})
      },
      {}
    );
    const blob = new Blob(['PK\x03\x04dummy-epub-bytes'], {
      type: 'application/epub+zip'
    });

    await expect(libraryRepo.saveBookWithFile(proxiedBook, blob)).resolves.toBeUndefined();
    const saved = await libraryRepo.getBook(raw.id);
    expect(saved?.id).toBe(raw.id);
    expect(saved?.authors[0]?.name).toBe(raw.authors[0]?.name);
  });
});
