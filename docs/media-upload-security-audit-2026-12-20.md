# Audit Keamanan Media dan Unggahan — 20 Desember 2026

## Ruang lingkup
Audit statis terhadap Media Library, metadata `public.media`, bucket Storage `komsi-media`, dan migration policies pada branch `feat/admin-account-security`.

## Kontrol yang sudah ada pada konfigurasi saat ini

- Bucket `komsi-media` bersifat public agar gambar artikel dan logo dapat ditayangkan tanpa autentikasi.
- Storage membatasi ukuran file menjadi 10 MiB dan MIME type `image/png`, `image/jpeg`, `image/webp`, atau `image/gif`.
- Public hanya memiliki akses baca objek bucket.
- Upload dan update objek dibatasi pada staf redaksi; jurnalis harus menggunakan folder pertama yang sama dengan `auth.uid()`.
- Penghapusan objek dibatasi pada admin/super admin.
- Metadata media dibaca staf redaksi; insert metadata harus menggunakan `uploaded_by = auth.uid()`; update dibatasi pemilik atau editor; delete metadata admin/super admin.
- UI memeriksa referensi gambar sebelum menghapus file yang masih dipakai artikel, agenda, atau logo.

## Perbaikan UI pada branch ini

Media Library sekarang melakukan pemeriksaan tambahan sebelum upload:
1. Memeriksa ukuran file (lebih dari 0 dan maksimal 10 MiB).
2. Memeriksa signature byte awal untuk PNG, JPEG, WEBP, dan GIF, bukan hanya mempercayai ekstensi atau MIME browser.
3. Mencoba decode gambar di browser untuk menolak file yang rusak.
4. Menolak gambar dengan sisi lebih dari 12.000 px atau lebih dari 40 megapiksel.
5. Menetapkan content type upload berdasarkan tipe yang sudah lolos pemeriksaan.
6. Menormalkan nama path dan membatasi karakter kontrol pada nama tampilan metadata.

## Batasan penting

- Validasi signature dan decode ini adalah pertahanan tambahan di browser, bukan pemindai malware dan bukan jaminan keamanan terhadap klien yang dimodifikasi. Supabase Storage tetap menegakkan batas ukuran dan allowed MIME pada bucket.
- Tidak ada server-side image re-encoding, malware scanning, atau moderasi konten otomatis.
- Karena bucket public, siapa pun yang mengetahui URL objek dapat membacanya. Jangan simpan dokumen internal, data pribadi, atau berkas nonpublik di bucket ini.
- GIF tetap diperbolehkan sesuai kebutuhan media portal; tinjau konten animasi sebelum dipublikasikan.
- Kebijakan storage saat ini membatasi role/folder, tetapi bucket tetap public-read dengan sengaja.

## Checklist sebelum rilis

- Uji file valid PNG/JPEG/WEBP/GIF di bawah 10 MiB.
- Uji file teks/HTML yang diberi ekstensi JPG, MIME palsu, file kosong, file rusak, dan file di atas batas.
- Uji jurnalis upload ke folder milik sendiri dan upaya upload ke folder user lain.
- Uji editor/admin mengelola media dan jurnalis mengubah metadata media milik user lain.
- Uji penghapusan media yang masih dipakai berita, agenda, atau logo.
- Verifikasi header content-type hasil upload dan URL publik pada domain produksi.
- Pertimbangkan server-side image processing bila kelak portal menerima unggahan dari publik atau membutuhkan kontrol malware lebih kuat.

## Status
- Audit statis selesai; pemeriksaan tambahan di UI tersimpan pada branch.
- Tidak ada file media, akun, metadata, atau konten berita yang diubah di database produksi.
- Belum menjalankan build, upload uji, penetration test, atau deployment.
