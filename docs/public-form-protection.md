# Perlindungan Formulir Publik

Form komentar dan newsletter sekarang mengirim data ke endpoint Next.js, bukan langsung ke Supabase dari browser.

## Konfigurasi wajib sebelum rilis

Tambahkan environment variable server-only berikut pada Vercel Production dan Preview yang akan diuji:

- `SUPABASE_SERVICE_ROLE_KEY`: service-role key dari Supabase. Jangan gunakan awalan `NEXT_PUBLIC_`, jangan masukkan ke source code, dan jangan kirim ke browser.

Endpoint `/api/comments` dan `/api/newsletter` menggunakan key tersebut hanya di server untuk menulis data setelah validasi. Jika variabel belum tersedia, endpoint akan mengembalikan HTTP 503.

## Lapisan perlindungan

- Memastikan request berasal dari origin yang sama.
- Membatasi ukuran payload dan memvalidasi format email, ID artikel, nama, serta isi komentar.
- Honeypot tersembunyi dan waktu minimum pengisian 2,5 detik.
- Pembatasan sementara maksimal 5 pengiriman per 10 menit per IP dan per instance aplikasi.
- Komentar hanya diterima untuk artikel yang benar-benar sudah terbit dan selalu disimpan dengan status `pending`.
- Error respons tidak membocorkan detail database.

## Migrasi database

Migrasi `20261220210000_route_public_submissions_through_server.sql` menghapus kebijakan INSERT publik pada tabel komentar dan newsletter. Setelah migrasi diterapkan, browser tidak dapat lagi melewati endpoint aplikasi untuk menulis langsung dengan anon key.

**Penting:** migrasi ini belum diterapkan ke Supabase produksi. Terapkan hanya bersamaan dengan rilis API route dan setelah `SUPABASE_SERVICE_ROLE_KEY` tersedia. Jika migrasi diterapkan lebih dahulu, formulir publik lama akan gagal mengirim.

## Batasan rate limit

Rate limit saat ini bersifat best-effort per instance serverless; ia bukan penghitung terdistribusi yang persisten. Pada deployment multi-instance, batas ini dapat berbeda antar-instance. Untuk perlindungan volume tinggi, tambahkan penyimpanan rate limit terdistribusi (misalnya Redis/Upstash) atau layanan CAPTCHA/Turnstile setelah konfigurasi dan ketersediaannya dipastikan.

Tidak ada data komentar/newsletter yang dihapus atau diubah oleh perubahan ini.
