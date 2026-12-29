import { describe, expect, it } from 'vitest';
import { buildReaderCss, READER_PALETTES } from '$lib/services/reader-style';
import {
  assertValidEpubBlob,
  canDownloadDirectly,
  FINISHED_FRACTION_THRESHOLD,
  resolveDownloadCandidates,
  resolveDownloadUrl
} from '$lib/services/download';
import { formatBytes } from '$lib/platform/device';
import type { Book } from '$lib/sources/types';

describe('Reader Style Generator', () => {
  it('injects explicit light/dark color-scheme and palette tokens for iframe isolation', () => {
    const sepiaCss = buildReaderCss({
      theme: 'sepia',
      fontFamily: 'serif',
      fontSize: 19,
      lineHeight: 1.65,
      margin: 28
    });
    expect(sepiaCss).toContain('color-scheme: light !important');
    expect(sepiaCss).toContain(READER_PALETTES.sepia.bg);
    expect(sepiaCss).toContain('font-size: 19px !important');
    expect(sepiaCss).toContain('line-height: 1.65 !important');
    expect(sepiaCss).toContain('padding: 72px 28px 96px !important');
    expect(sepiaCss).toContain('box-sizing: border-box !important');

    const amoledCss = buildReaderCss({
      theme: 'amoled',
      fontFamily: 'humanist',
      fontSize: 22,
      lineHeight: 1.8
    });
    expect(amoledCss).toContain('color-scheme: dark !important');
    expect(amoledCss).toContain('#000000');
  });
});

describe('Download Resolution, EPUB Validation & Formatting', () => {
  const baseBook: Book = {
    id: 'pg:1342',
    gutenbergId: 1342,
    title: 'Pride and Prejudice',
    authors: [{ name: 'Austen, Jane' }],
    languages: ['en'],
    subjects: [],
    bookshelves: [],
    epubUrl: 'https://www.gutenberg.org/ebooks/1342.epub3.images',
    source: 'gutenberg',
    sourceUrl: 'https://www.gutenberg.org/ebooks/1342',
    downloadCount: 1000,
    copyright: false
  };

  it('allows direct web download when bundledEpubPath is present and falls back to proxy', () => {
    const curated: Book = { ...baseBook, bundledEpubPath: './collection/pg1342.epub' };
    expect(canDownloadDirectly(curated)).toBe(true);
    expect(resolveDownloadUrl(curated)).toBe('./collection/pg1342.epub');
    expect(resolveDownloadCandidates(curated)).toEqual([
      './collection/pg1342.epub',
      '/api/epub/1342'
    ]);
  });

  it('falls back to the web EPUB CORS proxy for non-curated Gutenberg books', () => {
    expect(canDownloadDirectly(baseBook)).toBe(true);
    expect(resolveDownloadUrl(baseBook)).toBe('/api/epub/1342');
    expect(resolveDownloadUrl(baseBook, 'https://proxy.example.com/epub/{id}')).toBe(
      'https://proxy.example.com/epub/1342'
    );
    expect(resolveDownloadUrl(baseBook, 'https://proxy.example.com/epub/')).toBe(
      'https://proxy.example.com/epub/1342'
    );
  });

  it('defers non-Gutenberg external books without bundled EPUB to external fallback on web', () => {
    const externalOnly: Book = {
      ...baseBook,
      id: 'se:sample',
      gutenbergId: undefined,
      source: 'standard-ebooks'
    };
    expect(canDownloadDirectly(externalOnly)).toBe(false);
    expect(resolveDownloadUrl(externalOnly)).toBeUndefined();
  });

  it('validates EPUB ZIP signature and minimum size', async () => {
    expect(FINISHED_FRACTION_THRESHOLD).toBe(0.98);

    const validPayload = new Uint8Array(200);
    validPayload.set([0x50, 0x4b, 0x03, 0x04], 0);
    await expect(assertValidEpubBlob(new Blob([validPayload]))).resolves.toBeUndefined();

    const tinyZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00]);
    await expect(assertValidEpubBlob(new Blob([tinyZip]))).rejects.toThrow(/empty or incomplete/i);

    const htmlPayload = new Uint8Array(200);
    htmlPayload.set(new TextEncoder().encode('<!doctype html><html><body>404</body></html>'), 0);
    await expect(assertValidEpubBlob(new Blob([htmlPayload]))).rejects.toThrow(/valid EPUB/i);
  });

  it('formats storage byte counts cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });
});
