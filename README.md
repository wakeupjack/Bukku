# Bukku

> Offline-first public-domain EPUB reader for **Web PWA** and **Android** — browse, download, and read thousands of free classic books with a clean, distraction-free vertical-scroll experience.

![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Framework7 v9](https://img.shields.io/badge/Framework7-9-EE350F?logo=framework7&logoColor=white)
![Capacitor 9](https://img.shields.io/badge/Capacitor-9-119EFF?logo=capacitor&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

## Features

- **Free & Legal Public-Domain Catalog:** Connects to [Gutendex](https://gutendex.com) (~75,000 copyright-free [Project Gutenberg](https://www.gutenberg.org) books), ships a curated offline-ready starter collection, and enriches metadata via [Open Library](https://openlibrary.org).
- **Modern EPUB Reader (`foliate-js`):** Smooth vertical-scroll reading with 4 paper themes (_Light_, _Sepia_, _Dark_, _AMOLED_), 4 font families, adjustable text size/line-height/margins, Table of Contents, bookmarks, and automatic CFI reading-progress saving.
- **Offline-First & Private by Design:** Downloaded EPUBs, reading progress, bookmarks, and catalog cache live 100% locally on your device via IndexedDB (`Dexie`). Also supports importing your own local `.epub` files.
- **Responsive Editorial UI:** Built with Svelte 5 runes, Framework7 v9, Inter Variable typography, and Lucide icons — featuring a centered tablet shell (`768px`) on desktop browsers and a full-bleed mobile layout on phones and native Android. Includes FOUC-free Light/Dark/System themes, English & Indonesian UI, keyboard focus support, AA contrast, and `prefers-reduced-motion`.
- **Direct In-Browser Reading (CORS Proxy):** Includes a lightweight numeric-ID proxy (`/api/epub/:id`) so Project Gutenberg books open directly in the web browser as well as on Android.

## Tech Stack

| Layer                | Technology                                                        |
| -------------------- | ----------------------------------------------------------------- |
| UI Framework         | Svelte 5 (runes) + Framework7 v9                                  |
| Language & Build     | TypeScript 5.8 + Vite 8 + `vite-plugin-pwa`                       |
| Mobile Runtime       | Capacitor 9 (Android)                                             |
| Reader Engine        | `foliate-js` (MIT)                                                |
| Local Storage        | Dexie 4 (IndexedDB)                                               |
| Typography & Icons   | `@fontsource-variable/inter`, `lucide-svelte`, `framework7-icons` |
| Testing & Formatting | Vitest, `jsdom`, `fake-indexeddb`, `svelte-check`, Prettier       |

## Project Structure

```text
├── src/
│   ├── app/          # App.svelte, routes.ts, Framework7 module registration
│   ├── pages/        # Discover, Category, Search, BookDetail, Library, ReaderModal, Settings, Licenses
│   ├── components/   # BookCard, CoverImage, ProgressRing, BookSkeleton, OnboardingModal, Empty/ErrorState
│   ├── services/     # catalog.ts, download.ts, reader-style.ts
│   ├── sources/      # gutendex.ts, curated.ts, openlibrary.ts, categories.ts, types.ts
│   ├── platform/     # http.ts (CapacitorHttp on Android / fetch on Web), device.ts
│   ├── db/           # dexie.ts (IndexedDB: books, files, progress, bookmarks, apiCache)
│   ├── stores/       # settings.svelte.ts, library.svelte.ts, reader.svelte.ts
│   ├── styles/       # tokens.css, app.css
│   ├── i18n/         # en.json, id.json, index.svelte.ts
│   └── vendor/       # foliate-js (MIT)
├── functions/        # Cloudflare Pages Function (/api/epub/[id].ts)
├── scripts/          # Curated collection builder (build-collection.mjs)
├── android/          # Capacitor Android project
└── tests/            # Vitest unit tests
```

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Build the curated static EPUB collection for Web
npm run collection:build
# Or fetch only the first 6 starter books:
node ./scripts/build-collection.mjs --limit 6

# 3. Start the web development server
npm run dev

# 4. Run typecheck and unit tests
npm run check
npm test

# 5. Build production Web PWA (output in dist/)
npm run build

# 6. Build & sync to Android (Capacitor)
npm run build:android
npm run cap:open
```

## Deploy to Cloudflare Pages

### Git Integration (Recommended)

1. Push this repository to GitHub.
2. In the **Cloudflare Dashboard**, go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Use these build settings:
   - **Framework preset:** `None`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/`

Node.js **22** is auto-detected from [`.node-version`](./.node-version), security and cache headers are applied from [`public/_headers`](./public/_headers), and the `/api/epub/:id` CORS proxy Function is auto-deployed from [`functions/api/epub/[id].ts`](./functions/api/epub/%5Bid%5D.ts).

> Note: Curated `.epub` binaries under `public/collection/` are gitignored. When not bundled in `dist/`, curated books automatically fall back to the `/api/epub/:id` proxy.

### Wrangler CLI

```bash
# Preview the production build and Functions locally
npm run build && npm run pages:dev

# Deploy directly to Cloudflare Pages
npm run pages:deploy
```

## Web EPUB Proxy (CORS)

Project Gutenberg servers do not send browser CORS headers by default. To support reading non-curated Project Gutenberg books directly in the browser, Bukku provides a minimal proxy at `/api/epub/:id` that strictly validates numeric Gutenberg IDs:

- **Local Development & Preview:** Automatically enabled via Vite middleware in [`vite.config.ts`](./vite.config.ts).
- **Cloudflare Pages (Production):** Ready out of the box via [`functions/api/epub/[id].ts`](./functions/api/epub/%5Bid%5D.ts).
- **Other Static Hosts:** Set `VITE_EPUB_PROXY_URL` to your own proxy endpoint (see [`.env.example`](./.env.example)), or set `VITE_ENABLE_WEB_PROXY=false` to disable web proxying.

## Curating Static Web Books

Add Project Gutenberg IDs (prefer authors whose works are widely in the public domain) to [`collection.config.json`](./collection.config.json), then run `npm run collection:build`. The script enforces polite request delays (≥ 2 seconds) in line with Project Gutenberg guidelines and updates `public/collection/catalog.json`.

## License & Attributions

- Application code: **MIT**
- Reader engine: [`foliate-js`](https://github.com/johnfactotum/foliate-js) (**MIT**)
- Books & metadata: **Project Gutenberg**, **Gutendex (MIT)**, **Standard Ebooks (CC0)**, and **Open Library**
