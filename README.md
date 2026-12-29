# Bukku v2

Aplikasi baca e-book domain publik modern yang utamakan luring (*offline-first*), berjalan di **Android (Capacitor)** dan **Web (PWA)** tanpa backend.

## Fitur Utama

- **Katalog Sumber Terbuka Legal:** Terhubung ke [Gutendex](https://gutendex.com) (katalog ~75.000 buku [Project Gutenberg](https://www.gutenberg.org) bebas hak cipta), koleksi kurasi siap baca di browser, serta pengayaan metadata dari [Open Library](https://openlibrary.org).
- **Pembaca EPUB Modern (`foliate-js`):** Mode halaman (*paginated*) maupun gulir vertikal (*scrolled*), 4 tema kertas (*Terang*, *Sepia*, *Gelap*, *AMOLED*), 4 jenis huruf, pengatur ukuran/spasi/margin, daftar isi (TOC), markah (*bookmarks*), dan simpan progres halaman otomatis (CFI).
- **Offline-First & Privasi Penuh:** File EPUB, progres baca, markah, dan cache katalog tersimpan 100% lokal di perangkat via IndexedDB (`Dexie`). Mendukung impor berkas `.epub` lokal langsung dari perangkat.
- **UI/UX Modern:** Framework7 v9 + Svelte 5 (runes), tema Terang/Gelap/Sistem otomatis bebas FOUC, antarmuka dua bahasa (Indonesia & Inggris), dan aksesibilitas penuh (fokus keyboard, kontras AA, zoom diizinkan, dukungan `prefers-reduced-motion`).

## Arsitektur Singkat

```text
src/
├─ app/          # App.svelte, routes.ts, registrasi modul Framework7 v9
├─ pages/        # Discover, Search, Category, BookDetail, Library, ReaderModal, Settings, Licenses
├─ components/   # BookCard, CoverImage, ProgressRing, BookSkeleton, OnboardingModal, Empty/ErrorState
├─ services/     # catalog.ts, download.ts, reader-style.ts
├─ sources/      # gutendex.ts, curated.ts, openlibrary.ts, categories.ts, types.ts
├─ platform/     # http.ts (CapacitorHttp di Android / fetch di Web), device.ts
├─ db/           # dexie.ts (IndexedDB: books, files, progress, bookmarks, apiCache)
├─ stores/       # settings.svelte.ts, library.svelte.ts, reader.svelte.ts
├─ styles/       # tokens.css, app.css
├─ i18n/         # id.json, en.json, index.svelte.ts
└─ vendor/       # foliate-js (MIT)
```

## Perintah Pengembangan

```bash
# 1. Pasang dependensi
npm install

# 2. (Opsional) Bangun koleksi EPUB kurasi statis untuk versi Web
npm run collection:build
# Atau ambil 6 buku perdana saja:
node ./scripts/build-collection.mjs --limit 6

# 3. Jalankan server pengembangan Web
npm run dev

# 4. Typecheck & uji unit
npm run check
npm test

# 5. Build Web PWA produksi (output di dist/)
npm run build

# 6. Build & sinkronisasi ke proyek Android Capacitor (android/)
npm run build:android
npm run cap:open
```

## Menambah Buku Kurasi Web

Tambahkan ID Project Gutenberg (pilih karya penulis yang wafat sebelum 1955 agar berstatus domain publik luas) ke [`collection.config.json`](./collection.config.json), lalu jalankan `npm run collection:build`. Skrip secara otomatis menerapkan jeda sopan (≥ 2 detik) sesuai kebijakan robot Project Gutenberg dan memperbarui `public/collection/catalog.json`.

## Proxy EPUB Web (CORS)

Untuk membaca **seluruh** buku Project Gutenberg langsung di browser (termasuk judul non-kurasi), Bukku menyediakan proxy tipis bervalidasi ID numerik (`/api/epub/:id`):

- **Lokal (`npm run dev` / `npm run preview`):** Aktif otomatis melalui middleware Vite di [`vite.config.ts`](./vite.config.ts).
- **Produksi (Cloudflare Pages):** Siap pakai melalui [`functions/api/epub/[id].ts`](./functions/api/epub/%5Bid%5D.ts).
- **Host statis lain:** Arahkan variabel `VITE_EPUB_PROXY_URL` ke endpoint proxy kustom Anda (lihat [`.env.example`](./.env.example)), atau set `VITE_ENABLE_WEB_PROXY=false` untuk menonaktifkannya.

## Lisensi & Sumber Data

- Kode aplikasi: **MIT**
- Mesin pembaca: [`foliate-js`](https://github.com/johnfactotum/foliate-js) (**MIT**)
- Data & e-book: **Project Gutenberg**, **Gutendex (MIT)**, **Standard Ebooks (CC0)**, dan **Open Library**
