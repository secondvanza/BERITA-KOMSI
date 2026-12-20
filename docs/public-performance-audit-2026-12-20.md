# Audit Performa Halaman Publik — 20 Desember 2026

## Perubahan pada branch `feat/admin-account-security`

1. Halaman detail berita membatasi tag terkait hingga 30 dan komentar disetujui terbaru hingga 50 agar satu halaman tidak mengambil daftar tanpa batas.
2. Arsip kategori menggunakan revalidasi 60 detik dan membatasi daftar ke 100 berita terbaru.
3. Arsip tag menggunakan revalidasi 60 detik dan membatasi relasi artikel hingga 200 baris.
4. Thumbnail pada arsip kategori dan tag menggunakan lazy loading dan asynchronous decoding.
5. Sitemap menggunakan pagination 500 baris per permintaan untuk menghindari batas hasil API Supabase, dan direvalidasi setiap jam.
6. Halaman informasi publik menggunakan revalidasi 60 detik.

## Kontrol yang telah ada dan dipertahankan

- Beranda, arsip berita, detail berita, dan agenda sudah menggunakan revalidasi 60 detik.
- Arsip berita menggunakan pagination 9 berita per halaman.
- Homepage membatasi daftar berita utama, kategori, dan agenda.
- Gambar non-hero pada beberapa daftar sudah menggunakan lazy loading.
- Query halaman detail menjalankan kategori, tag, komentar, dan berita terkait secara paralel.

## Trade-off dan tindak lanjut

- Batas 50 komentar berarti komentar lama tidak seluruhnya ditampilkan pada halaman detail. Jika diskusi bertambah, tambahkan pagination komentar.
- Arsip kategori saat ini menampilkan maksimum 100 berita terbaru; arsip yang lebih besar memerlukan pagination.
- Arsip tag saat ini mengambil maksimum 200 relasi artikel; tambahkan pagination bila jumlahnya tumbuh melewati batas.
- Optimasi gambar Next/Image belum diterapkan menyeluruh. URL Supabase dan thumbnail YouTube harus diuji melalui image optimizer sebelum migrasi semua komponen gambar.
- Belum dilakukan pengukuran Lighthouse/Core Web Vitals, profiling query, atau pengujian beban. Rekomendasi indeks database harus berdasarkan EXPLAIN ANALYZE pada query produksi, bukan dugaan.
- Revalidasi 60 detik adalah kebijakan cache halaman; hasil dan perilaku runtime tetap perlu diverifikasi setelah build.

## Status
- Perubahan kode dan dokumentasi berada di branch fitur.
- Tidak ada perubahan konten artikel, akun, atau data produksi.
- Build, Lighthouse, load test, dan deployment belum dijalankan; tunggu kuota Vercel tersedia.
