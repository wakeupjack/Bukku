import type { Book } from './types';

export interface CuratedCatalogManifest {
  generatedAt: string;
  books: Book[];
}

/**
 * Fallback curated starter entries so Discover works out-of-the-box even offline
 * before or alongside loading ./collection/catalog.json.
 */
const BUILTIN_CURATED_BOOKS: Book[] = [
  {
    id: 'pg:1342',
    gutenbergId: 1342,
    title: 'Pride and Prejudice',
    authors: [{ name: 'Austen, Jane', birthYear: 1775, deathYear: 1817 }],
    languages: ['en'],
    subjects: ['Courtship -- Fiction', 'England -- Fiction', 'Love stories', 'Sisters -- Fiction'],
    bookshelves: ['Best Books Ever Listings', 'Harvard Classics'],
    summary:
      'Pride and Prejudice by Jane Austen is a classic romantic comedy of manners following spirited Elizabeth Bennet and proud Fitzwilliam Darcy as they overcome hasty judgments and social expectations in Regency England.',
    coverUrl: 'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
    epubUrl: 'https://www.gutenberg.org/ebooks/1342.epub3.images',
    bundledEpubPath: './collection/pg1342.epub',
    webReadUrl: 'https://www.gutenberg.org/ebooks/1342',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/1342',
    downloadCount: 68400,
    copyright: false,
    isCurated: true
  },
  {
    id: 'pg:11',
    gutenbergId: 11,
    title: "Alice's Adventures in Wonderland",
    authors: [{ name: 'Carroll, Lewis', birthYear: 1832, deathYear: 1898 }],
    languages: ['en'],
    subjects: ['Alice (Fictitious character : Carroll) -- Juvenile fiction', 'Fantasy fiction'],
    bookshelves: ["Children's Literature"],
    summary:
      'Young Alice tumbles down a rabbit hole into a whimsical subterranean world populated by the White Rabbit, the Cheshire Cat, the Mad Hatter, and the Queen of Hearts.',
    coverUrl: 'https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg',
    epubUrl: 'https://www.gutenberg.org/ebooks/11.epub3.images',
    bundledEpubPath: './collection/pg11.epub',
    webReadUrl: 'https://www.gutenberg.org/ebooks/11',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/11',
    downloadCount: 51200,
    copyright: false,
    isCurated: true
  },
  {
    id: 'pg:1661',
    gutenbergId: 1661,
    title: 'The Adventures of Sherlock Holmes',
    authors: [{ name: 'Doyle, Arthur Conan', birthYear: 1859, deathYear: 1930 }],
    languages: ['en'],
    subjects: [
      'Detective and mystery stories',
      'Holmes, Sherlock (Fictitious character) -- Fiction'
    ],
    bookshelves: ['Detective Fiction'],
    summary:
      'Twelve celebrated mystery stories narrated by Dr. John Watson, chronicling brilliant consulting detective Sherlock Holmes across Victorian London.',
    coverUrl: 'https://www.gutenberg.org/cache/epub/1661/pg1661.cover.medium.jpg',
    epubUrl: 'https://www.gutenberg.org/ebooks/1661.epub3.images',
    bundledEpubPath: './collection/pg1661.epub',
    webReadUrl: 'https://www.gutenberg.org/ebooks/1661',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/1661',
    downloadCount: 47900,
    copyright: false,
    isCurated: true
  },
  {
    id: 'pg:84',
    gutenbergId: 84,
    title: 'Frankenstein; Or, The Modern Prometheus',
    authors: [{ name: 'Shelley, Mary Wollstonecraft', birthYear: 1797, deathYear: 1851 }],
    languages: ['en'],
    subjects: ['Gothic fiction', 'Monsters -- Fiction', 'Science fiction', 'Scientists -- Fiction'],
    bookshelves: ['Gothic Fiction', 'Science Fiction'],
    summary:
      'Obsessed young scientist Victor Frankenstein brings a sentient creature to life, setting off a haunting tragedy of ambition, isolation, and moral responsibility.',
    coverUrl: 'https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg',
    epubUrl: 'https://www.gutenberg.org/ebooks/84.epub3.images',
    bundledEpubPath: './collection/pg84.epub',
    webReadUrl: 'https://www.gutenberg.org/ebooks/84',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/84',
    downloadCount: 84100,
    copyright: false,
    isCurated: true
  },
  {
    id: 'pg:2680',
    gutenbergId: 2680,
    title: 'Meditations',
    authors: [{ name: 'Marcus Aurelius, Emperor of Rome', birthYear: 121, deathYear: 180 }],
    languages: ['en'],
    subjects: ['Ethics', 'Life', 'Stoics'],
    bookshelves: ['Philosophy', 'Harvard Classics'],
    summary:
      'Personal Stoic reflections written by Roman Emperor Marcus Aurelius on resilience, virtue, clarity of mind, and living in harmony with nature.',
    coverUrl: 'https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg',
    epubUrl: 'https://www.gutenberg.org/ebooks/2680.epub3.images',
    bundledEpubPath: './collection/pg2680.epub',
    webReadUrl: 'https://www.gutenberg.org/ebooks/2680',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/2680',
    downloadCount: 28400,
    copyright: false,
    isCurated: true
  },
  {
    id: 'pg:174',
    gutenbergId: 174,
    title: 'The Picture of Dorian Gray',
    authors: [{ name: 'Wilde, Oscar', birthYear: 1854, deathYear: 1900 }],
    languages: ['en'],
    subjects: ['Appearance (Philosophy) -- Fiction', 'Gothic fiction', 'Portraits -- Fiction'],
    bookshelves: ['Gothic Fiction'],
    summary:
      'Handsome Dorian Gray wishes his painted portrait would bear the marks of age and sin in his stead, descending into hedonism while remaining outwardly youthful.',
    coverUrl: 'https://www.gutenberg.org/cache/epub/174/pg174.cover.medium.jpg',
    epubUrl: 'https://www.gutenberg.org/ebooks/174.epub3.images',
    bundledEpubPath: './collection/pg174.epub',
    webReadUrl: 'https://www.gutenberg.org/ebooks/174',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/174',
    downloadCount: 42300,
    copyright: false,
    isCurated: true
  }
];

let cachedCurated: Book[] | null = null;
let cachedMap: Map<string, Book> | null = null;

export const curatedAdapter = {
  async loadCuratedBooks(): Promise<Book[]> {
    if (cachedCurated) return cachedCurated;

    try {
      if (typeof fetch === 'function' && typeof location !== 'undefined') {
        const res = await fetch('./collection/catalog.json');
        if (res.ok) {
          const manifest = (await res.json()) as CuratedCatalogManifest;
          if (Array.isArray(manifest.books) && manifest.books.length > 0) {
            cachedCurated = manifest.books.map((b) => ({ ...b, isCurated: true }));
            cachedMap = new Map(cachedCurated.map((b) => [b.id, b]));
            return cachedCurated;
          }
        }
      }
    } catch {
      // Fallback to built-in curated list when offline or in unit tests
    }

    cachedCurated = BUILTIN_CURATED_BOOKS;
    cachedMap = new Map(cachedCurated.map((b) => [b.id, b]));
    return cachedCurated;
  },

  async decorateWithCuratedInfo(book: Book): Promise<Book> {
    if (!cachedMap) {
      await this.loadCuratedBooks();
    }
    const match = cachedMap?.get(book.id);
    if (!match) return book;
    return {
      ...book,
      isCurated: true,
      bundledEpubPath: match.bundledEpubPath ?? book.bundledEpubPath,
      summary: book.summary || match.summary,
      coverUrl: book.coverUrl || match.coverUrl
    };
  },

  async getCuratedById(bookId: string): Promise<Book | undefined> {
    if (!cachedMap) {
      await this.loadCuratedBooks();
    }
    return cachedMap?.get(bookId);
  }
};
