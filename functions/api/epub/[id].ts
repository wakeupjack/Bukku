const VALID_GUTENBERG_ID = /^\d{1,7}$/;
const APP_USER_AGENT = 'Bukku/2.0 (Open-Source Public-Domain Reader)';
const MAX_EPUB_BYTES = 30 * 1024 * 1024;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

interface PagesFunctionContext {
  params: {
    id?: string | string[];
  };
}

function buildGutenbergCandidates(id: string): string[] {
  return [
    `https://www.gutenberg.org/cache/epub/${id}/pg${id}.epub`,
    `https://www.gutenberg.org/ebooks/${id}.epub.noimages`,
    `https://www.gutenberg.org/ebooks/${id}.epub3.images`
  ];
}

function isZipHeader(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 128 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function onRequestOptions(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const rawId = Array.isArray(context.params.id) ? context.params.id[0] : (context.params.id ?? '');
  if (!VALID_GUTENBERG_ID.test(rawId)) {
    return new Response(JSON.stringify({ error: 'Invalid Project Gutenberg ID' }), {
      status: 400,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json'
      }
    });
  }

  for (const upstreamUrl of buildGutenbergCandidates(rawId)) {
    try {
      const upstream = await fetch(upstreamUrl, {
        headers: {
          'User-Agent': APP_USER_AGENT,
          Accept: 'application/epub+zip, application/octet-stream'
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000)
      });
      if (!upstream.ok) continue;

      const contentLength = Number(upstream.headers.get('content-length') ?? 0);
      if (Number.isFinite(contentLength) && contentLength > MAX_EPUB_BYTES) continue;

      const bytes = new Uint8Array(await upstream.arrayBuffer());
      if (bytes.byteLength > MAX_EPUB_BYTES || !isZipHeader(bytes)) continue;

      return new Response(bytes, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/epub+zip',
          'Content-Length': String(bytes.byteLength),
          'Cache-Control': 'public, max-age=86400, s-maxage=86400',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch {
      // Try next upstream URL candidate
    }
  }

  return new Response(JSON.stringify({ error: 'Unable to fetch EPUB from Project Gutenberg' }), {
    status: 502,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json'
    }
  });
}
