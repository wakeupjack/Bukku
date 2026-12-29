#!/usr/bin/env node
/**
 * Polite build-time harvester for Bukku's curated Web collection.
 * Respects Project Gutenberg robot guidelines (>= 2s delay between downloads,
 * descriptive User-Agent, skips already cached files, keeps EPUBs unmodified).
 */
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';

dns.setDefaultResultOrder('ipv4first');

const ROOT = path.resolve(import.meta.dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'collection.config.json');
const OUT_DIR = path.join(ROOT, 'public', 'collection');
const CATALOG_PATH = path.join(OUT_DIR, 'catalog.json');
const USER_AGENT = 'BukkuCollectionBuilder/2.0 (Open-Source Public-Domain Reader)';
const POLITE_DELAY_MS = 2200;

const args = process.argv.slice(2);
const limitIdx = args.indexOf('--limit');
const limit = limitIdx >= 0 ? Number.parseInt(args[limitIdx + 1], 10) : Infinity;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fileExists(p) {
  try {
    const stat = await fs.stat(p);
    return stat.size > 128;
  } catch {
    return false;
  }
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadEpub(id, targetPath, epubUrl) {
  const res = await fetch(epubUrl, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading EPUB #${id}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 128 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error(`Invalid EPUB/ZIP signature for #${id}`);
  }
  await fs.writeFile(targetPath, buf);
  return buf.length;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const ids = (config.gutenbergIds || []).slice(0, Number.isFinite(limit) ? limit : undefined);
  const fallbackMap = config.fallbackMetadata || {};

  await fs.mkdir(OUT_DIR, { recursive: true });
  const books = [];

  console.log(`Building Bukku curated collection for ${ids.length} Project Gutenberg titles...`);

  // Attempt batched Gutendex metadata lookup; fall back gracefully if public Gutendex is slow
  let byId = new Map();
  try {
    const metaUrl = `https://gutendex.com/books/?ids=${ids.join(',')}&copyright=false`;
    const metaRes = await fetchJson(metaUrl);
    byId = new Map((metaRes.results || []).map((r) => [r.id, r]));
  } catch (err) {
    console.warn(`Gutendex metadata lookup unavailable (${err.message}); using fallback metadata.`);
  }

  for (const id of ids) {
    const raw = byId.get(id);
    const fb = fallbackMap[String(id)];
    if (!raw && !fb) {
      console.warn(`Skipping #${id}: no metadata available.`);
      continue;
    }
    if (raw?.copyright === true) {
      console.warn(`Skipping #${id}: copyright flagged.`);
      continue;
    }

    const epubFilename = `pg${id}.epub`;
    const epubDest = path.join(OUT_DIR, epubFilename);
    // Use compact reflowable EPUB (~200-600 KB) instead of 20+ MB scanned-images editions
    const epubUrl = `https://www.gutenberg.org/cache/epub/${id}/pg${id}.epub`;

    const coverUrl =
      Object.entries(raw?.formats || {})
        .find(([k]) => k.startsWith('image/jpeg'))?.[1]
        ?.replace(/^http:\/\//i, 'https://') ||
      `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;

    const title = (raw?.title || fb?.title || `Project Gutenberg #${id}`).trim();

    if (await fileExists(epubDest)) {
      console.log(`  [cached] #${id} — ${title}`);
    } else {
      console.log(`  [fetch]  #${id} — ${title}`);
      try {
        const bytes = await downloadEpub(id, epubDest, epubUrl);
        console.log(`           saved ${(bytes / 1024).toFixed(1)} KB`);
      } catch (err) {
        console.error(`  [error]  #${id}:`, err.message);
        continue;
      }
      await sleep(POLITE_DELAY_MS);
    }

    books.push({
      id: `pg:${id}`,
      gutenbergId: id,
      title,
      authors: raw?.authors
        ? raw.authors.map((a) => ({
            name: a.name,
            birthYear: a.birth_year ?? null,
            deathYear: a.death_year ?? null
          }))
        : (fb?.authors || []),
      languages: raw?.languages || ['en'],
      subjects: (raw?.subjects || fb?.subjects || []).slice(0, 10),
      bookshelves: (raw?.bookshelves || fb?.bookshelves || []).map((b) =>
        b.replace(/^Browsing:\s*/i, '')
      ),
      summary:
        raw?.summaries?.[0]
          ?.replace(/\s*\(This is an automatically generated summary\.\)\s*$/i, '')
          .trim() || fb?.summary,
      coverUrl,
      epubUrl,
      bundledEpubPath: `./collection/${epubFilename}`,
      webReadUrl: `https://www.gutenberg.org/ebooks/${id}`,
      source: 'gutenberg',
      sourceUrl: `https://www.gutenberg.org/ebooks/${id}`,
      downloadCount: raw?.download_count ?? 0,
      copyright: false,
      isCurated: true
    });
  }

  if (books.length === 0) {
    console.error('No books downloaded; leaving existing catalog untouched.');
    process.exit(1);
  }

  await fs.writeFile(
    CATALOG_PATH,
    JSON.stringify({ generatedAt: new Date().toISOString(), books }, null, 2),
    'utf8'
  );
  console.log(`Done! Wrote ${books.length} books to ${path.relative(ROOT, CATALOG_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
