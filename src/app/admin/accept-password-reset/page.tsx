'use client';

import { useEffect, useState } from 'react';

export default function AcceptPasswordResetPage() {
  const [confirmationUrl, setConfirmationUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('confirmation_url');
    if (!raw) {
      setError('Tautan reset belum lengkap. Buka kembali email dan gunakan tautan terbaru.');
      return;
    }
    try {
      const target = new URL(raw);
      const configuredSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!configuredSupabaseUrl) throw new Error('Konfigurasi autentikasi tidak tersedia.');
      if (target.origin !== new URL(configuredSupabaseUrl).origin ||
          target.pathname !== '/auth/v1/verify' ||
          target.searchParams.get('type') !== 'recovery' ||
          !target.searchParams.get('token')) {
        throw new Error('Tautan reset tidak valid. Gunakan tautan terbaru dari email KOMSI.');
      }
      setConfirmationUrl(target.toString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tautan reset tidak valid.');
    }
  }, []);

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#171717' }}>
      <section style={{ width: 'min(460px,100%)', padding: 32, borderRadius: 15, background: 'white', boxShadow: '0 24px 80px #0005' }}>
        <div className="eyebrow">Pemulihan akun</div>
        <h1 style={{ fontSize: 28, margin: '8px 0' }}>Reset Password KOMSI</h1>
        <p className="muted" style={{ lineHeight: 1.7 }}>Tekan tombol di bawah untuk memverifikasi tautan reset dan membuka formulir kata sandi baru. Tautan verifikasi hanya akan dibuka setelah tombol ini diklik.</p>
        {error ? <p role="alert" style={{ color: '#b91c1c', fontSize: 14, lineHeight: 1.6 }}>{error}</p> : (
          <button type="button" disabled={!confirmationUrl} onClick={() => window.location.assign(confirmationUrl)} style={{ width: '100%', padding: 13, marginTop: 16, border: 0, borderRadius: 7, background: '#c91f2c', color: 'white', fontWeight: 800, cursor: 'pointer' }}>
            Verifikasi dan buat password baru
          </button>
        )}
        <a href="/admin/login" style={{ display: 'inline-block', marginTop: 18, color: '#c91f2c', fontWeight: 700 }}>Kembali ke halaman login</a>
      </section>
    </main>
  );
}
