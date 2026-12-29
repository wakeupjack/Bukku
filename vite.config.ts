import dns from 'node:dns';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

dns.setDefaultResultOrder('ipv4first');

const isAndroid = process.env.VITE_TARGET === 'android';
const EPUB_PROXY_PREFIX = '/api/epub/';
const VALID_GUTENBERG_ID = /^\d{1,7}$/;
const APP_USER_AGENT = 'Bukku/2.0 (Open-Source Public-Domain Reader)';

function buildGutenbergCandidates(id: string): string[] {
  return [
    `https://www.gutenberg.org/cache/epub/${id}/pg${id}.epub`,
    `https://www.gutenberg.org/ebooks/${id}.epub.noimages`,
    `https://www.gutenberg.org/ebooks/${id}.epub3.images`
  ];
}

function isZipHeader(bytes: Buffer): boolean {
  return (
    bytes.length >= 128 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function attachEpubProxyMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const rawUrl = req.url ?? '';
  if (!rawUrl.startsWith(EPUB_PROXY_PREFIX)) {
    next();
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const pathname = rawUrl.split('?')[0];
  const id = pathname.slice(EPUB_PROXY_PREFIX.length);
  if (!VALID_GUTENBERG_ID.test(id)) {
    res.writeHead(400, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ error: 'Invalid Project Gutenberg ID' }));
    return;
  }

  void (async () => {
    for (const upstreamUrl of buildGutenbergCandidates(id)) {
      try {
        const upstream = await fetch(upstreamUrl, {
          headers: {
            'User-Agent': APP_USER_AGENT,
            Accept: 'application/epub+zip, application/octet-stream'
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(30000)
        });
        if (!upstream.ok) continue;

        const buffer = Buffer.from(await upstream.arrayBuffer());
        if (!isZipHeader(buffer)) continue;

        res.writeHead(200, {
          'Content-Type': 'application/epub+zip',
          'Content-Length': String(buffer.byteLength),
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(buffer);
        return;
      } catch {
        // Try next candidate URL
      }
    }

    res.writeHead(502, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ error: 'Unable to fetch EPUB from Project Gutenberg' }));
  })();
}

function gutenbergEpubProxyPlugin(): Plugin {
  return {
    name: 'bukku-gutenberg-epub-proxy',
    configureServer(server) {
      server.middlewares.use(attachEpubProxyMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(attachEpubProxyMiddleware);
    }
  };
}

export default defineConfig({
  base: isAndroid ? './' : '/',
  plugins: [
    gutenbergEpubProxyPlugin(),
    svelte(),
    ...(!isAndroid
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: [
              'icons/icon.svg',
              'icons/maskable.svg',
              'collection/catalog.json',
              'assets/figma/bukku-logo-mark.svg',
              'assets/figma/bukku-logo-watermark.svg',
              'assets/figma/onboarding-1.svg',
              'assets/figma/onboarding-2.svg',
              'assets/figma/onboarding-3.svg'
            ],
            manifest: {
              name: 'Bukku — Public Domain Reader',
              short_name: 'Bukku',
              description:
                'Modern offline-first reader for free public-domain books from Project Gutenberg & Standard Ebooks.',
              theme_color: '#1e1e1e',
              background_color: '#ffffff',
              display: 'standalone',
              orientation: 'portrait-primary',
              icons: [
                {
                  src: 'icons/icon.svg',
                  sizes: 'any',
                  type: 'image/svg+xml',
                  purpose: 'any'
                },
                {
                  src: 'icons/maskable.svg',
                  sizes: 'any',
                  type: 'image/svg+xml',
                  purpose: 'maskable'
                }
              ]
            },
            workbox: {
              navigateFallbackDenylist: [/^\/api\//],
              globPatterns: ['**/*.{js,css,html,svg,woff2,json}'],
              maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
              runtimeCaching: [
                {
                  urlPattern: /^https:\/\/gutendex\.com\/books/i,
                  handler: 'NetworkFirst',
                  options: {
                    cacheName: 'bukku-gutendex-cache',
                    expiration: {
                      maxEntries: 80,
                      maxAgeSeconds: 60 * 60 * 24
                    }
                  }
                },
                {
                  urlPattern:
                    /^https:\/\/(www\.gutenberg\.org|covers\.openlibrary\.org)\/.*\.(jpg|jpeg|png|webp)/i,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'bukku-covers-cache',
                    expiration: {
                      maxEntries: 300,
                      maxAgeSeconds: 60 * 60 * 24 * 30
                    }
                  }
                }
              ]
            }
          })
        ]
      : [])
  ],
  resolve: {
    alias: {
      $lib: path.resolve(import.meta.dirname, './src')
    }
  },
  optimizeDeps: {
    entries: ['index.html']
  },
  server: {
    watch: {
      ignored: ['**/android/**', '**/dist/**']
    }
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    emptyOutDir: true
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.ts']
  }
});
