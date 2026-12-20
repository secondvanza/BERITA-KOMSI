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

## Temuan Supabase Performance Advisor

- Advisor menemukan foreign key `notifications.article_id` belum memiliki indeks. Migration baru menambahkan `notifications_article_id_idx`.
- Advisor juga menandai `notifications_unread_idx` belum terpakai. Indeks tersebut tidak dihapus karena statistik pemakaian dapat masih rendah pada fase awal; evaluasi ulang setelah beban penggunaan terkumpul.
- Migration indeks artikel notifikasi belum diterapkan ke database produksi. Perlu diterapkan dan diverifikasi setelah peninjauan serta saat jadwal perubahan database disetujui.


## Audit halaman informasi dan formulir publik

- Halaman informasi kini hanya mengambil kolom `title` dan `content`, bukan seluruh kolom tabel.
- URL gambar dari konten editor diperiksa dan hanya skema HTTP/HTTPS yang dirender; gambar menggunakan lazy loading dan asynchronous decoding.
- Endpoint komentar/newsletter memeriksa origin, content type, honeypot, waktu pengisian, validasi input, throttling best-effort, dan sekarang membaca body JSON secara streaming dengan batas 4 KiB (komentar) / 2 KiB (newsletter), termasuk saat Content-Length tidak tersedia.
- Throttling Map tetap per-instance serverless, bukan proteksi terdistribusi. Untuk produksi bertrafik tinggi, pindahkan ke penyimpanan rate-limit bersama.

- Pemeriksaan penghapusan media kini juga memeriksa relasi `article_media.media_id`, bukan hanya featured image, cover agenda, dan logo.
- Tujuan navigasi notifikasi kini dibatasi ke rute internal admin yang dikenal; URL tidak valid diarahkan ke antrean editorial.
- Kalender editorial kini mengambil agenda dan berita terjadwal hanya untuk rentang bulan yang sedang ditampilkan. Perpindahan bulan memicu pemuatan ulang, sehingga tidak bergantung pada daftar global yang sebelumnya dibatasi 500 berita terjadwal.

## Status
- Perubahan kode dan dokumentasi berada di branch fitur.
- Tidak ada perubahan konten artikel, akun, atau data produksi.
- Build, Lighthouse, load test, dan deployment belum dijalankan; tunggu kuota Vercel tersedia.
