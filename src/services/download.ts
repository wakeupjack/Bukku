import { libraryRepo } from '$lib/db/dexie';
import { isNativePlatform } from '$lib/platform/device';
import { downloadBinaryBlob } from '$lib/platform/http';
import type { Book } from '$lib/sources/types';

export interface ActiveDownload {
  bookId: string;
  fraction: number;
  controller: AbortController;
}

function isZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function resolveWebProxyUrl(
  gutenbergId?: number,
  proxyTemplate?: string
): string | undefined {
  if (!gutenbergId || !Number.isInteger(gutenbergId) || gutenbergId <= 0) {
    return undefined;
  }

  if (proxyTemplate === undefined && import.meta.env.VITE_ENABLE_WEB_PROXY === 'false') {
    return undefined;
  }

  const template = (proxyTemplate ?? import.meta.env.VITE_EPUB_PROXY_URL ?? '').trim();
  if (!template) {
    return `/api/epub/${gutenbergId}`;
  }

  if (template.includes('{id}')) {
    return template.replace('{id}', String(gutenbergId));
  }

  return `${template.replace(/\/+$/, '')}/${gutenbergId}`;
}

export function canDownloadDirectly(book: Book, proxyTemplate?: string): boolean {
  if (book.source === 'local') return true;
  if (book.bundledEpubPath) return true;
  if (isNativePlatform() && book.epubUrl) return true;
  if (book.gutenbergId && resolveWebProxyUrl(book.gutenbergId, proxyTemplate)) return true;
  return false;
}

export function resolveDownloadUrl(book: Book, proxyTemplate?: string): string | undefined {
  if (book.bundledEpubPath) return book.bundledEpubPath;
  if (isNativePlatform() && book.epubUrl) return book.epubUrl;
  if (book.gutenbergId) return resolveWebProxyUrl(book.gutenbergId, proxyTemplate);
  return undefined;
}

async function readHeaderBytes(blob: Blob, count = 4): Promise<Uint8Array> {
  const slice = blob.slice(0, count);
  if (typeof slice.arrayBuffer === 'function') {
    return new Uint8Array(await slice.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read EPUB header'));
    reader.readAsArrayBuffer(slice);
  });
}

export const FINISHED_FRACTION_THRESHOLD = 0.98;

export async function assertValidEpubBlob(blob: Blob): Promise<void> {
  if (blob.size < 128) {
    throw new Error('Downloaded EPUB file appears empty or incomplete.');
  }

  const header = await readHeaderBytes(blob, 4);
  if (!isZipSignature(header)) {
    throw new Error('Downloaded file is not a valid EPUB archive.');
  }
}

export async function downloadAndStoreBook(
  book: Book,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const url = resolveDownloadUrl(book);
  if (!url) {
    throw new Error('Direct EPUB download requires curated edition on Web or native Android app.');
  }

  const blob = await downloadBinaryBlob(url, onProgress, signal);
  await assertValidEpubBlob(blob);

  await libraryRepo.saveBookWithFile(book, blob, 'application/epub+zip');
  return blob;
}
