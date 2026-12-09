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

Ganti origin contoh dengan domain publik. Pasang isi `dist/` pada path `/pdf/` melalui HTTPS. Host perlu menyajikan `index.html` untuk setiap direktori, termasuk `/pdf/merge/`. Sitemap tersedia di `/pdf/sitemap.xml` saat `SITE_ORIGIN` diisi.

Saat pertama kali dipakai, browser mengambil mesin MuPDF.js dari jsDelivr dan menyimpannya melalui service worker. Dokumen pengguna diproses di browser. Tinjau pilihan lisensi MuPDF.js sebelum distribusi publik.
