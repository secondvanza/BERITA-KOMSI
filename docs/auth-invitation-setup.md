# Konfigurasi email undangan dan reset password KOMSI

Undangan staf, konfirmasi email, dan reset password menggunakan satu layanan SMTP yang dikonfigurasi pada Supabase Auth. Untuk mempertahankan proyek 100% gratis tanpa domain khusus, gunakan akun Gmail gratis khusus KOMSI.

## 1. Siapkan Gmail untuk SMTP

1. Buat atau pilih satu akun Gmail khusus untuk pengiriman email KOMSI.
2. Aktifkan Verifikasi 2 Langkah pada akun Google tersebut.
3. Buka pengaturan Akun Google → Keamanan → Sandi aplikasi (App passwords), lalu buat sandi aplikasi untuk email.
4. Simpan sandi aplikasi secara pribadi. Jangan kirim melalui chat, masukkan ke GitHub, atau letakkan di frontend.
5. Jika menu Sandi aplikasi tidak tersedia, jangan gunakan password utama Gmail. Periksa persyaratan akun Google atau pilih provider SMTP lain.

## 2. Hubungkan Gmail ke Supabase Free

Buka Supabase Dashboard proyek BERITA KOMSI → Authentication → SMTP Settings, aktifkan Enable Custom SMTP, lalu isi:

| Kolom Supabase | Nilai |
|---|---|
| Sender email | Alamat Gmail khusus KOMSI |
| Sender name | `Portal Berita KOMSI` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | Alamat Gmail lengkap yang sama |
| Password | Sandi aplikasi Google, bukan password login Gmail |

Simpan konfigurasi. Jangan menaruh sandi aplikasi di Vercel, environment variable `NEXT_PUBLIC_*`, source code, atau repository.

## 3. URL autentikasi Supabase

Pada Authentication → URL Configuration:
- Site URL: `https://berita-komsi.vercel.app`
- Redirect URLs: `https://berita-komsi.vercel.app/admin/login` dan `https://berita-komsi.vercel.app/admin/reset-password`
- Tambahkan URL preview hanya bila diperlukan untuk pengujian.

Edge Function menggunakan `APP_URL=https://berita-komsi.vercel.app` untuk redirect undangan. Pastikan URL tersebut sama persis dengan domain Production dan termasuk dalam Redirect URLs.

## 4. Template undangan dan reset password

Authentication → Email Templates → Invite user: gunakan isi `supabase/templates/invite.html`.

Template undangan terbaru menggunakan `{{ .TokenHash }}` dan mengarahkan penerima ke:
`/admin/accept-invitation?token_hash=...&type=invite`

Halaman KOMSI kemudian memanggil `supabase.auth.verifyOtp({ token_hash, type: 'invite' })` hanya setelah penerima menekan tombol. Pola ini menghindari pemindai keamanan email yang membuka tautan GET secara otomatis dan menghabiskan token sekali pakai sebelum pengguna mengkliknya.

Untuk Reset Password, gunakan `supabase/templates/recovery.html`. Alur reset menggunakan halaman perantara `/admin/accept-password-reset` dan `confirmation_url` agar link GET tidak dibuka sebelum tindakan pengguna.

Catatan: undangan yang dikirim sebelum template terbaru dipasang tetap memakai format lama. Halaman penerimaan masih mendukung format `confirmation_url` lama; untuk token yang sudah kedaluwarsa atau pernah dipakai, admin harus mengirim undangan baru.

## 5. Alur email bersama

- Undangan staf: Edge Function `invite-staff` memanggil `auth.admin.inviteUserByEmail`; Supabase Auth mengirim email melalui SMTP Gmail yang sama.
- Reset password: halaman login memanggil `auth.resetPasswordForEmail`; Supabase Auth mengirim email melalui SMTP Gmail yang sama.
- Semua email Auth proyek menggunakan konfigurasi SMTP yang sama.

## 6. Pengujian

1. Pastikan SMTP Gmail tersimpan di Supabase.
2. Pastikan template Invite user menggunakan template terbaru di atas.
3. Pastikan Redirect URLs memuat URL login Production.
4. Kirim undangan baru ke alamat email yang dapat diakses. Jangan menguji dengan undangan lama yang mungkin sudah kedaluwarsa.
5. Buka email, klik Terima undangan KOMSI, lalu klik tombol verifikasi pada halaman KOMSI.
6. Setelah muncul pemberitahuan berhasil, login menggunakan email dan password awal yang ditetapkan admin.
7. Uji Lupa Password secara terpisah.

Jika gagal, periksa Authentication Logs di Supabase. Jangan menonaktifkan konfirmasi email untuk melewati masalah. Jangan membagikan App Password atau token undangan kepada siapa pun.
