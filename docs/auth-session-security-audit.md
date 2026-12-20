# Audit alur autentikasi dan sesi admin

## Temuan dan perbaikan kode

### Callback undangan dan reset password
- Callback login sebelumnya mengarahkan setiap `token_hash` atau `code` ke halaman reset password, tanpa membedakan `type=invite` dan `type=recovery`.
- Login sekarang mengarahkan undangan ke `/admin/accept-invitation` dan pemulihan password ke `/admin/accept-password-reset`.
- Fungsi `invite-staff` sekarang menetapkan redirect ke halaman penerimaan undangan, bukan halaman login.
- Halaman penerimaan undangan menangani PKCE `code` dengan `exchangeCodeForSession`, serta implicit callback yang membawa sesi pada URL hash.
- Verifikasi token-hash undangan tetap menggunakan `verifyOtp({ type: 'invite' })` sebelum password disimpan.

### Pemeriksaan sesi dan status akun
- AdminShell memeriksa ulang identitas dan profil saat sesi masuk, token diperbarui, atau data user berubah.
- Profil nonaktif atau role yang tidak diizinkan akan ditolak dan sesi lokal ditutup.
- Edge Functions undangan, perubahan role, perubahan status, dan penghapusan akun memverifikasi token ke Auth serta memeriksa role dan status aktif di database.

## Konfigurasi Supabase yang perlu dipastikan sebelum rilis

1. Tambahkan URL berikut pada Authentication > URL Configuration > Redirect URLs:
   - `https://berita-komsi.vercel.app/admin/accept-invitation`
   - `https://berita-komsi.vercel.app/admin/accept-password-reset`
   - URL development yang dipakai untuk pengujian, bila diperlukan.
2. Pastikan Invite user email template menggunakan variabel Supabase yang benar (`{{ .ConfirmationURL }}` atau template TokenHash yang sesuai dengan handler aplikasi).
3. Pastikan redirect allowlist mencakup alamat Production yang tepat. Jika URL redirect tidak diizinkan, Supabase dapat memakai Site URL fallback.
4. Invitation link mengikuti masa berlaku Email OTP Expiration. Jika kedaluwarsa atau sudah dipakai, admin harus mengirim undangan baru.
5. Jangan mengaktifkan perubahan email template secara manual tanpa pengujian alur end-to-end.

## Catatan keamanan sesi

- Penghapusan akun Auth tidak otomatis menjamin access token JWT yang sudah diterbitkan langsung tidak berlaku untuk semua jalur database. Operasi sensitif perlu tetap memeriksa status/otorisasi server-side; untuk pencabutan sesi ketat, perlu validasi session ID atau mekanisme revokasi terpusat.
- AdminShell adalah kontrol navigasi di sisi klien, bukan pengganti RLS atau pemeriksaan otorisasi server-side.
- Password minimal 8 karakter saat undangan/reset. Perlindungan password bocor/Pwned Passwords tetap bergantung pada ketersediaan fitur paket Supabase.

## Status pengujian

Perubahan kode sudah tersimpan di branch fitur. Belum menjalankan build atau uji email nyata, belum mengubah konfigurasi Auth di dashboard, dan belum deploy Edge Functions. Wajib uji invitation, reset password, login, refresh token, akun nonaktif, serta role journalist/editor/admin/super_admin setelah kuota deployment tersedia.
