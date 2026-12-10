# pdf

Gabungkan, pisahkan, kompres, dan atur halaman PDF di browser.

## Pengembangan

Gunakan Node.js 22.18+ pada lini 22 atau Node.js 24 ke atas.

```sh
npm ci
npm run dev
npm run check
```

`npm run check` menjalankan ESLint untuk JavaScript, Prettier, pengujian, pemeriksaan TypeScript, dan build produksi.

## Publikasi

```sh
SITE_ORIGIN=https://example.com npm run build
```

Ganti origin contoh dengan domain publik. Pasang isi `dist/` di root domain melalui HTTPS. Host perlu menyajikan `index.html` untuk setiap direktori, termasuk `/merge/`. Sitemap tersedia di `/sitemap.xml` saat `SITE_ORIGIN` diisi.

Saat pertama kali dipakai, browser mengambil mesin MuPDF.js dari jsDelivr dan menyimpannya melalui service worker. Dokumen pengguna diproses di browser. Tinjau pilihan lisensi MuPDF.js sebelum distribusi publik.

Aplikasi dapat dipasang dari menu browser pada HTTPS. Build produksi menyimpan
halaman dan aset aplikasi setelah kunjungan pertama. Untuk memakai semua alat
saat offline, buka aplikasi saat online dan pilih **Unduh WASM** satu kali.
Cache MuPDF dipertahankan saat aplikasi diperbarui. Dokumen pengguna tidak
masuk cache service worker. Sajikan `engine-cache.js` dan HTML dengan
`Cache-Control: no-cache` agar pembaruan terdeteksi.
