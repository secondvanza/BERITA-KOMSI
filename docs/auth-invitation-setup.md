# Konfigurasi email undangan dan reset password KOMSI

Undangan staf, konfirmasi email, dan reset password menggunakan satu layanan SMTP yang dikonfigurasi pada Supabase Auth. Untuk mempertahankan proyek 100% gratis tanpa domain khusus, gunakan akun Gmail gratis khusus KOMSI.

## 1. Gmail SMTP

1. Gunakan akun Gmail khusus organisasi dan aktifkan Verifikasi 2 Langkah.
2. Buat Sandi Aplikasi dari pengaturan Keamanan Akun Google.
3. Jangan kirim sandi aplikasi melalui chat, masukkan ke GitHub, atau letakkan di frontend.
4. Jika menu Sandi Aplikasi tidak tersedia, jangan gunakan password utama Gmail.

## 2. Pengaturan Supabase SMTP

Pada Supabase Dashboard → Authentication → SMTP Settings, aktifkan Enable Custom SMTP:

| Kolom | Nilai |
|---|---|
| Sender email | Alamat Gmail KOMSI |
| Sender name | `Portal Berita KOMSI` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | Alamat Gmail lengkap yang sama |
| Password | Sandi aplikasi Google |

Simpan konfigurasi. Jangan menaruh sandi aplikasi di Vercel, environment variable `NEXT_PUBLIC_*`, source code, atau repository.

## 3. URL autentikasi

Pada Authentication → URL Configuration:
- Site URL: `https://berita-komsi.vercel.app`
- Redirect URLs mencakup `https://berita-komsi.vercel.app/admin/login` dan `https://berita-komsi.vercel.app/admin/reset-password`.
- Tambahkan URL Preview hanya bila diperlukan untuk pengujian.

Edge Function memakai `APP_URL=https://berita-komsi.vercel.app`. Pastikan URL ini masuk daftar Redirect URLs.

## 4. Template email

Authentication → Email Templates:

### Invite user
Gunakan `supabase/templates/invite.html`. Tautan memakai `{{ .TokenHash }}` dan menuju `/admin/accept-invitation?token_hash=...&type=invite`. Halaman KOMSI menjalankan `verifyOtp({ token_hash, type: 'invite' })` hanya setelah penerima menekan tombol.

### Reset Password
Gunakan `supabase/templates/recovery.html`. Tautan memakai `{{ .TokenHash }}` dan menuju `/admin/accept-password-reset?token_hash=...&type=recovery`. Halaman KOMSI menjalankan `verifyOtp({ token_hash, type: 'recovery' })` setelah pengguna menekan tombol, lalu mengarahkan ke formulir reset password.

Kedua alur menunda penggunaan token sampai tindakan eksplisit pengguna untuk menghindari pemindai tautan email menghabiskan token sekali pakai. Pola TokenHash dan verifyOtp sesuai dokumentasi Supabase.

## 5. Kompatibilitas email lama

Halaman penerimaan undangan dan reset masih mendukung tautan `confirmation_url` dari template lama. Token yang kedaluwarsa atau sudah pernah digunakan tidak dapat dipakai kembali; kirim undangan atau tautan reset baru.

## 6. Alur email bersama

- Undangan staf: Edge Function `invite-staff` memanggil `auth.admin.inviteUserByEmail`; Supabase Auth mengirim melalui SMTP Gmail.
- Reset password: halaman login memanggil `auth.resetPasswordForEmail`; Supabase Auth mengirim melalui SMTP Gmail.
- Seluruh email Auth proyek menggunakan konfigurasi SMTP yang sama.

## 7. Pengujian

1. Pastikan SMTP Gmail tersimpan di Supabase.
2. Simpan template Invite user dan Reset Password terbaru.
3. Pastikan Site URL dan Redirect URLs benar.
4. Kirim undangan baru; klik tautan email, lalu tombol verifikasi di halaman KOMSI.
5. Setelah berhasil, login dengan email dan password awal dari admin.
6. Uji reset password secara terpisah dengan meminta tautan baru.
7. Jika gagal, periksa Authentication Logs dan Edge Function Logs.

Jangan menonaktifkan konfirmasi email untuk melewati masalah. Jangan membagikan App Password atau token undangan/reset.
