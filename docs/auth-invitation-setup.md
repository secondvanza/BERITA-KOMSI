# Konfigurasi email undangan KOMSI

File `invite.html` adalah template untuk Supabase Authentication → Email Templates → Invite user.

1. Buka Supabase Dashboard → Authentication → Email Templates → Invite user.
2. Ganti isi template undangan dengan isi file `supabase/templates/invite.html` dari branch pengembangan ini.
3. Simpan template.
4. Pastikan Authentication → URL Configuration memiliki Site URL `https://berita-komsi.vercel.app` dan Redirect URLs yang mengizinkan `https://berita-komsi.vercel.app/admin/login`.
5. Pada Vercel, tambahkan environment variable `APP_URL=https://berita-komsi.vercel.app` untuk Production dan Preview bila diperlukan, lalu redeploy Preview setelah perubahan kode.

**Penting:** Template harus menggunakan halaman perantara `/admin/accept-invitation` dan parameter `confirmation_url`. Jangan menggantinya kembali dengan tautan langsung `{{ .ConfirmationURL }}`, karena pemindai keamanan email dapat membuka tautan sekali pakai sebelum penerima mengekliknya.


## Konfigurasi email reset password

File `supabase/templates/recovery.html` adalah template untuk Supabase Authentication → Email Templates → Reset Password.

1. Buka Supabase Dashboard → Authentication → Email Templates → Reset Password.
2. Ganti isi template Reset Password dengan isi file `supabase/templates/recovery.html` dari branch pengembangan ini, lalu simpan.
3. Di Authentication → URL Configuration, pastikan Site URL adalah `https://berita-komsi.vercel.app` dan Redirect URLs mengizinkan `https://berita-komsi.vercel.app/admin/reset-password`.
4. Pada halaman login KOMSI, gunakan **Lupa password?** dan kirim permintaan reset baru. Tautan lama yang sudah pernah diklik tidak dapat digunakan kembali.

**Penting:** Template reset harus mengarah ke halaman perantara `/admin/accept-password-reset` dengan parameter `confirmation_url`. Jangan gunakan tautan `{{ .ConfirmationURL }}` secara langsung, agar pemindai keamanan email tidak menghabiskan token reset sebelum pengguna mengeklik tombol konfirmasi.


## Menggunakan Resend sebagai SMTP bersama

Undangan staf, konfirmasi email, dan reset password dikirim oleh Supabase Auth melalui satu provider SMTP: **Resend**. Kode aplikasi tidak menyimpan API key Resend; kredensial hanya disimpan pada pengaturan SMTP Supabase.

### 1. Siapkan Resend

1. Buat/masuk ke akun di https://resend.com/.
2. Buka **Domains** dan tambahkan domain yang benar-benar kamu miliki serta bisa kamu ubah DNS-nya.
3. Tambahkan record DNS yang diberikan Resend (SPF dan DKIM, serta DMARC bila disediakan/disarankan).
4. Tunggu hingga domain berstatus **Verified**.
5. Buka **API Keys**, buat API key untuk SMTP, lalu simpan secara rahasia. Jangan kirim API key melalui chat, GitHub, atau frontend.

Catatan: `onboarding@resend.dev` hanya cocok untuk uji coba terbatas. Untuk mengirim undangan/reset ke alamat staf lain, gunakan alamat pengirim dari domain milik sendiri yang sudah diverifikasi. Subdomain `berita-komsi.vercel.app` bukan domain DNS milik kita sehingga tidak dapat diverifikasi di Resend.

### 2. Hubungkan Resend ke Supabase Free

Buka Supabase Dashboard proyek **BERITA KOMSI** → **Authentication** → **SMTP Settings** (pada sebagian tampilan: Project Settings → Authentication → SMTP Settings), lalu aktifkan **Enable Custom SMTP**.

Isi:

| Kolom Supabase | Nilai |
|---|---|
| Sender email | alamat pengirim dari domain Verified, misalnya `noreply@domain-milikmu.id` |
| Sender name | `Portal Berita KOMSI` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | API key Resend (`re_...`) |

Simpan. Jangan masukkan API key ke environment variable `NEXT_PUBLIC_*`, source code, atau repository.

### 3. Atur URL autentikasi

Pada Supabase → Authentication → URL Configuration:

- Site URL: `https://berita-komsi.vercel.app`
- Redirect URLs izinkan `https://berita-komsi.vercel.app/admin/login` dan `https://berita-komsi.vercel.app/admin/reset-password`.
- Tambahkan URL preview hanya bila memang dipakai untuk pengujian.

Pada Vercel, environment variable `APP_URL` untuk Preview/Production diarahkan ke URL aplikasi yang sesuai. Kredensial SMTP tidak perlu disimpan di Vercel karena pengiriman email autentikasi ditangani Supabase Auth.

### 4. Pasang template setelah Custom SMTP aktif

- Authentication → Email Templates → **Invite user**: gunakan isi `supabase/templates/invite.html`.
- Authentication → Email Templates → **Reset Password**: gunakan isi `supabase/templates/recovery.html`.

Kedua template menggunakan halaman perantara dengan tombol konfirmasi manual. Jangan mengganti tautan perantara dengan tautan langsung `{{ .ConfirmationURL }}`, karena pemindai keamanan email dapat membuka token sekali pakai sebelum penerima mengekliknya.

### 5. Alur email bersama

- Undangan staf: Edge Function `invite-staff` memanggil `auth.admin.inviteUserByEmail`; Supabase Auth mengirim email melalui SMTP Resend proyek.
- Reset password: halaman login memanggil `auth.resetPasswordForEmail`; Supabase Auth mengirim email melalui SMTP Resend yang sama.
- Konfirmasi email dan alur Auth lainnya juga menggunakan SMTP proyek.

Tidak perlu memasang SDK Resend di browser atau menyimpan API key Resend pada aplikasi. Edge Function undangan tidak mengirim email kedua secara terpisah.

### 6. Batas dan pengujian

Paket gratis Resend saat ini mencakup 3.000 email per bulan dan 100 email per hari. Kuota dapat berubah; periksa halaman harga Resend.

Setelah SMTP tersimpan:
1. Kirim satu email uji dan periksa statusnya pada Resend → Emails.
2. Uji undangan ke alamat staf yang dapat diakses.
3. Klik tombol konfirmasi undangan satu kali, lalu masuk.
4. Uji Lupa Password dengan meminta tautan baru, klik tombol konfirmasi satu kali, lalu simpan password baru.

Jangan menguji berulang kali dalam waktu singkat. Periksa log Auth Supabase dan status email Resend bila pengiriman gagal.
