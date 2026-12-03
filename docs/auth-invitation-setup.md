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
