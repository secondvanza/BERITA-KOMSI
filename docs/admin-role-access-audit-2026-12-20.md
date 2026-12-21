# Audit Hak Akses Panel Redaksi — 20 Desember 2026

## Ruang lingkup
Pemeriksaan statis terhadap `src/components/AdminShell.tsx`, `src/app/admin/layout.tsx`, dan Edge Functions pengelolaan pengguna pada branch `feat/admin-account-security`. Ini bukan penetration test dan bukan pengujian sesi browser untuk setiap role.

## Temuan dari AdminShell

### Matriks akses yang saat ini diterapkan di UI

| Area | Super admin / admin | Editor / editor-in-chief | Jurnalis |
|---|---:|---:|---:|
| Dashboard, analitik, laporan, kalender, papan kerja, kinerja kategori, SEO | Ya | Ya | Dashboard saja |
| Berita, antrean, notifikasi, revisi | Ya | Ya | Ya |
| Kategori, tag, halaman, agenda, komentar, newsletter | Ya | Ya | Tidak |
| Media | Ya | Ya | Ya |
| Aktivitas admin | Ya | Editor-in-chief saja | Tidak |
| Backup konten | Ya | Tidak | Tidak |
| Pengguna, pengaturan | Ya | Tidak | Tidak |

Matriks ini adalah hasil pembacaan fungsi `canAccessAdminPath`; ia menggambarkan navigasi/pembatasan UI, bukan bukti bahwa setiap query database memiliki izin yang sama.

## Temuan dan tindak lanjut

1. **Pemeriksaan role di AdminShell adalah client-side.** Komponen membaca user melalui `supabase.auth.getUser()`, lalu mengambil `profiles.role,is_active`. Ini berguna untuk pengalaman pengguna, tetapi bukan batas keamanan yang berdiri sendiri. Semua operasi sensitif harus tetap memeriksa identitas, status aktif, dan role pada server/Edge Function atau dilindungi RLS.
2. **Akses editor cukup luas.** Role `editor` dan `editor_in_chief` memperoleh akses UI ke hampir semua area selain Pengguna, Pengaturan, Backup, dan Aktivitas (yang hanya mengizinkan editor-in-chief). Perlu konfirmasi pemilik portal apakah editor biasa memang boleh mengelola kategori, halaman, agenda, komentar, newsletter, SEO, laporan, dan kalender.
3. **Jurnalis dapat membuka Media dan Revisi.** Ini sesuai fungsi kerja redaksi bila operasi unggah media dan baca/pulihkan revisi dibatasi pada konten milik sendiri atau izin editorial yang sesuai. Kebijakan tabel/storage dan endpoint harus menjadi penentu akhir.
4. **Pemeriksaan ulang sesi belum membuktikan pencabutan JWT seketika.** Menonaktifkan akun atau menghapus user tidak boleh dianggap otomatis membatalkan semua access token yang sudah terbit. Endpoint sensitif harus memeriksa status akun/role terkini, bukan hanya mempercayai role dari client.
5. **Perilaku gagal saat memeriksa profil perlu diuji.** Kode mengarahkan user ke login bila profil hilang/tidak aktif atau query gagal; perlu uji saat jaringan putus, token refresh, sign-out lintas tab, dan akun dinonaktifkan ketika sesi masih terbuka.
6. **Konsistensi Edge Function.** `admin-set-profile-role`, `admin-set-profile-status`, `invite-staff`, dan `super-admin-delete-user` melakukan verifikasi token dan mengambil role/status actor dari database menggunakan service role. Ini pola yang benar untuk operasi admin, tetapi perlu uji negatif untuk setiap kombinasi role dan target.

## Rekomendasi pengujian sebelum rilis

- Login satu akun per role: super_admin, admin, editor_in_chief, editor, journalist.
- Uji akses langsung dengan mengetik URL, bukan hanya klik menu.
- Uji panggilan API/Edge Function tanpa token, token kedaluwarsa, akun nonaktif, dan role tidak berwenang.
- Uji editor mencoba mengelola akun, konfigurasi, backup, dan aktivitas.
- Uji jurnalis mencoba membaca/mengubah artikel milik pengguna lain, mengakses halaman editorial terbatas, serta membaca/mengubah media dan revisi pengguna lain.
- Uji status akun dicabut saat sesi masih terbuka dan setelah token diperbarui.
- Pastikan RLS tetap menjadi pengaman akhir; jangan mengandalkan filter tampilan atau query client.
- Catat keputusan final tentang batas kewenangan role editor sebelum mengubah matriks UI.

7. **Perlindungan super admin terakhir kini diperkuat di database.** Migration `20261220233000_guard_last_active_super_admin.sql` menambahkan trigger yang menyerialisasi demosi, penonaktifan, dan penghapusan super admin aktif terakhir menggunakan advisory transaction lock. Ini melengkapi pemeriksaan di Edge Functions dan melindungi jalur penghapusan melalui cascade Auth. Migration belum diterapkan di produksi.

## Status
- Audit statis selesai; temuan dicatat.
- Tidak ada perubahan pada database, akun, sesi, atau konten berita.
- Belum ada build, browser test, deploy, atau penerapan migrasi produksi.
- Perubahan tetap berada di branch fitur; rilis menunggu kuota Vercel dan persetujuan penggabungan.
