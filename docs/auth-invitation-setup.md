# Konfigurasi email undangan dan reset password KOMSI

Undangan staf, konfirmasi email, dan reset password menggunakan satu layanan SMTP yang dikonfigurasi pada Supabase Auth. Untuk mempertahankan proyek 100% gratis tanpa domain khusus, gunakan akun Gmail gratis khusus KOMSI.

## 1. Siapkan Gmail untuk SMTP

1. Buat atau pilih satu akun Gmail khusus untuk pengiriman email KOMSI.
2. Aktifkan Verifikasi 2 Langkah pada akun Google tersebut.
3. Buka pengaturan Akun Google → Keamanan → Sandi aplikasi (App passwords), lalu buat sandi aplikasi untuk email.
4. Simpan sandi aplikasi secara pribadi. Jangan kirim melalui chat, masukkan ke GitHub, atau letakkan di frontend.
5. Jika menu Sandi aplikasi tidak tersedia, jangan gunakan password utama Gmail. Periksa persyaratan akun Google atau pilih provider SMTP lain.

Catatan: alamat Gmail ini akan terlihat sebagai pengirim email undangan dan reset. Gunakan alamat yang memang dikelola organisasi, bukan akun pribadi anggota.

## 2. Hubungkan Gmail ke Supabase Free

Buka Supabase Dashboard proyek **BERITA KOMSI** → **Authentication** → **SMTP Settings** (lokasi menu dapat berbeda pada tampilan Dashboard), aktifkan **Enable Custom SMTP**, lalu isi:

| Kolom Supabase | Nilai |
|---|---|
| Sender email | Alamat Gmail khusus KOMSI |
| Sender name | `Portal Berita KOMSI` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | Alamat Gmail lengkap yang sama |
| Password | Sandi aplikasi Google, bukan password login Gmail |

Simpan konfigurasi. Jangan menaruh sandi aplikasi di Vercel, environment variable `NEXT_PUBLIC_*`, source code, atau repository. Kredensial SMTP disimpan di pengaturan Supabase.

Alternatif koneksi TLS: host `smtp.gmail.com`, port `587`. Gunakan satu konfigurasi saja; mulai dengan port 465.

## 3. Atur URL autentikasi Supabase

Pada Supabase → Authentication → URL Configuration:

- Site URL: `https://berita-komsi.vercel.app`
- Redirect URLs izinkan `https://berita-komsi.vercel.app/admin/login` dan `https://berita-komsi.vercel.app/admin/reset-password`.
- Tambahkan URL Preview hanya bila memang digunakan untuk pengujian.

Pada Vercel, environment variable `APP_URL` untuk Production/Preview diarahkan ke URL aplikasi yang sesuai. SMTP tidak perlu dikonfigurasi di Vercel.

## 4. Template email undangan dan reset

- Authentication → Email Templates → **Invite user**: gunakan isi `supabase/templates/invite.html`.
- Authentication → Email Templates → **Reset Password**: gunakan isi `supabase/templates/recovery.html`.

Template memakai halaman perantara dengan tombol konfirmasi manual. Undangan diarahkan ke `/admin/accept-invitation`, sedangkan reset password diarahkan ke `/admin/accept-password-reset`. Pertahankan parameter `confirmation_url`; jangan menggantinya dengan tautan langsung `{{ .ConfirmationURL }}`, agar pemindai keamanan email tidak menghabiskan token sekali pakai sebelum penerima mengekliknya.

## 5. Alur email bersama

- Undangan staf: Edge Function `invite-staff` memanggil `auth.admin.inviteUserByEmail`; Supabase Auth mengirim email melalui SMTP Gmail yang sama.
- Reset password: halaman login memanggil `auth.resetPasswordForEmail`; Supabase Auth mengirim email melalui SMTP Gmail yang sama.
- Konfirmasi email dan alur Auth lain juga menggunakan SMTP proyek.

Tidak perlu memasang SDK Gmail di browser atau mengirim email kedua dari Edge Function.

## 6. Batas dan pengujian

Akun Gmail personal memiliki batas pengiriman yang ditetapkan Google (hingga 500 pesan per hari pada dokumentasi Gmail), dan Google dapat menahan pesan yang terindikasi spam. Batas aktual dapat berubah; ini bukan jaminan deliverability.

Setelah SMTP tersimpan:
1. Kirim satu email uji ke alamat yang dapat diakses.
2. Pastikan pesan masuk, termasuk memeriksa folder Spam.
3. Uji undangan staf dan klik tombol konfirmasi satu kali.
4. Uji **Lupa Password** dengan meminta tautan baru, klik tombol konfirmasi satu kali, lalu simpan password baru.
5. Periksa Supabase Auth Logs jika terjadi kegagalan.

Jangan menonaktifkan konfirmasi email hanya untuk menghindari batas SMTP. Jangan mengulang klik tautan lama karena token undangan/reset bersifat sekali pakai dan dapat kedaluwarsa.
