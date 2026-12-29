import { CapacitorHttp } from '@capacitor/core';
import { isNativePlatform } from './device';

const APP_USER_AGENT = 'Bukku/2.0 (Open-Source Public-Domain Reader; +https://gutenberg.org)';

export interface HttpFetchOptions {
  timeoutMs?: number;
  retries?: number;
  signal?: AbortSignal;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binary = atob(clean);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function fetchJson<T>(url: string, opts: HttpFetchOptions = {}): Promise<T> {
  const { timeoutMs = 15000, retries = 1, signal } = opts;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
      }
      return (await response.json()) as T;
    } catch (err) {
      lastError = err;
      if (signal?.aborted || attempt === retries) break;
      await delay(500 * (attempt + 1));
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

export async function downloadBinaryBlob(
  url: string,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const isSameOrigin =
    url.startsWith('./') ||
    url.startsWith('/') ||
    (typeof location !== 'undefined' && url.startsWith(location.origin));

  // On Capacitor Android native, bypass browser CORS for external domains (e.g. Project Gutenberg)
  if (!isSameOrigin && isNativePlatform()) {
    onProgress?.(0.15);
    const res = await CapacitorHttp.get({
      url,
      responseType: 'blob',
      connectTimeout: 20000,
      readTimeout: 45000,
      headers: {
        'User-Agent': APP_USER_AGENT,
        Accept: 'application/epub+zip, application/octet-stream, */*'
      }
    });

    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} while downloading book`);
    }

    onProgress?.(0.9);
    let blob: Blob;
    if (res.data instanceof Blob) {
      blob = res.data;
    } else if (typeof res.data === 'string') {
      blob = new Blob([base64ToUint8Array(res.data)], { type: 'application/epub+zip' });
    } else if (res.data instanceof ArrayBuffer) {
      blob = new Blob([res.data], { type: 'application/epub+zip' });
    } else {
      throw new Error('Unexpected binary payload format from native HTTP');
    }
    onProgress?.(1);
    return blob;
  }

  // Standard Web fetch with streaming byte progress
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while downloading ${url}`);
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  if (contentType.includes('text/html')) {
    void response.body?.cancel().catch(() => {});
    throw new Error(`Expected EPUB binary but received HTML for ${url}`);
  }

  const totalHeader = response.headers.get('content-length');
  const totalBytes = totalHeader ? Number.parseInt(totalHeader, 10) : 0;

  if (!response.body) {
    const blob = await response.blob();
    onProgress?.(1);
    return blob;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
      copy.set(value);
      chunks.push(copy);
      received += value.byteLength;
      if (totalBytes > 0) {
        onProgress?.(Math.min(0.98, received / totalBytes));
      }
    }
  }

  onProgress?.(1);
  return new Blob(chunks, { type: 'application/epub+zip' });
}
