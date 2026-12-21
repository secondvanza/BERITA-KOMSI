# Audit Keamanan Supabase KOMINFO — 20 Desember 2026

## Ruang lingkup dan batasan
Pemeriksaan dilakukan pada metadata database project KOMSI: status RLS tabel, kebijakan RLS, fungsi PostgreSQL berhak istimewa, bucket Storage, dan hasil Security Issues Supabase. Ini adalah audit konfigurasi berbasis metadata, bukan penetration test dan bukan verifikasi setiap alur UI dengan akun berbeda.

## Hasil yang terverifikasi

### 1. Row Level Security
Semua 16 tabel pada schema `public` yang terdaftar saat pemeriksaan memiliki RLS aktif:
`activity_logs`, `article_media`, `article_tags`, `article_views`, `articles`, `categories`, `comments`, `events`, `media`, `newsletter_subscribers`, `notifications`, `pages`, `profiles`, `revisions`, `site_settings`, dan `tags`.

### 2. Batas akses data penting
- Artikel publik hanya dapat dibaca melalui kebijakan yang mensyaratkan status `published` dan `published_at <= now()`.
- Jurnalis dibatasi pada artikel miliknya untuk operasi tulis dan status yang diizinkan; perubahan status publikasi ditangani aturan database.
- Profil: pengguna dapat membaca profil sendiri; admin/super admin dapat membaca direktori pengguna. Perubahan role langsung ditolak oleh trigger database.
- Notifikasi hanya dapat dibaca dan ditandai oleh penerimanya sendiri.
- Log aktivitas hanya dapat dibaca oleh super admin, admin, dan editor-in-chief.
- Agenda dan halaman publik hanya terbaca jika berstatus terbit.
- Komentar publik hanya dapat masuk sebagai `pending` dan hanya untuk artikel yang sudah terbit.
- Metadata media dibatasi untuk staf redaksi; penghapusan hanya admin/super admin.

### 3. Supabase Storage
Bucket `komsi-media` berstatus public, batas ukuran 10 MiB, dan MIME yang diizinkan PNG/JPEG/WEBP/GIF. Akses baca publik adalah konfigurasi yang disengaja agar gambar portal dapat ditampilkan melalui URL publik. Upload/update dibatasi untuk staf redaksi, dengan pembatasan folder milik pengguna bagi peran yang tidak memiliki hak editorial penuh; penghapusan dibatasi admin/super admin.

### 4. Fungsi PostgreSQL SECURITY DEFINER
Tiga fungsi SECURITY DEFINER pada schema public yang ditemukan:
- `enforce_article_workflow`
- `handle_new_user`
- `rls_auto_enable`

Ketiganya memakai search_path yang dikunci (kosong atau pg_catalog). ACL yang diperiksa tidak memberikan EXECUTE kepada PUBLIC/anon/authenticated; fungsi internal hanya dapat dieksekusi oleh owner/service_role sesuai ACL. Ini mengurangi risiko pemanggilan fungsi istimewa secara langsung.

## Temuan dan tindak lanjut

1. **Peringatan aktif dari Supabase:** Leaked Password Protection dinonaktifkan. Pemeriksaan ini sebelumnya diketahui memerlukan paket Pro pada project ini; tidak diubah dan tidak perlu upgrade hanya untuk menyelesaikan audit ini.
2. **Bucket media bersifat public:** URL file dapat diakses siapa pun yang memilikinya. Ini sesuai kebutuhan gambar berita publik, tetapi jangan menyimpan dokumen internal atau data pribadi di bucket tersebut.
3. **Anti-spam publik:** kebijakan komentar dan newsletter mengizinkan INSERT publik dengan pembatasan status/kolom tertentu. Pemeriksaan metadata tidak membuktikan adanya rate limit aplikasi; perlu pemantauan spam dan pertimbangkan CAPTCHA/rate limit bila serangan spam muncul.
4. **Pembacaan profil direktori:** hanya admin/super admin yang dapat membaca seluruh profil melalui RLS. Pastikan halaman admin tidak menampilkan email atau informasi akun ke peran yang tidak berwenang.
5. **Validasi akun:** pemeriksaan di halaman admin sisi klien bukan batas keamanan utama. Operasi sensitif harus selalu memeriksa role dan status aktif di server/database. PR #31 menambahkan Edge Function untuk perubahan status akun dan proteksi super admin aktif terakhir; fungsi baru itu belum dideploy.

## Kesimpulan
Dalam pemeriksaan metadata ini, RLS aktif pada seluruh tabel public yang terdaftar dan kebijakan utama menunjukkan pembatasan berbasis peran/kepemilikan. Satu peringatan Security Issue yang dilaporkan adalah Leaked Password Protection nonaktif. Audit ini belum mencakup pengujian penetrasi, verifikasi seluruh endpoint Edge Function, atau uji akses dengan semua role melalui browser.

## Checklist sebelum rilis
- [ ] Deploy Edge Function `admin-set-profile-status` bersama frontend PR #31.
- [ ] Uji login dan akses halaman dengan super_admin, admin, editor, editor_in_chief, journalist, serta akun nonaktif.
- [ ] Uji akses langsung ke data draft, direktori pengguna, notifikasi pengguna lain, dan log aktivitas dengan role yang tidak berwenang.
- [ ] Uji upload/update/delete Storage sesuai role.
- [ ] Pastikan PR bertumpuk digabungkan sesuai urutan base branch dan jalankan build setelah kuota Vercel tersedia.
