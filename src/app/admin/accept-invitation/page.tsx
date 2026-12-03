'use client';

import { useEffect, useState } from 'react';

export default function AcceptInvitationPage() {
  const [confirmationUrl, setConfirmationUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('confirmation_url');
    if (!raw) {
      setError('Tautan undangan belum lengkap. Buka kembali email undangan dan gunakan tautan terbaru.');
      return;
    }

    try {
      const target = new URL(raw);
      const configuredSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!configuredSupabaseUrl) throw new Error('Konfigurasi autentikasi tidak tersedia.');
      const expectedOrigin = new URL(configuredSupabaseUrl).origin;
      if (
        target.origin !== expectedOrigin ||
        target.pathname !== '/auth/v1/verify' ||
        target.searchParams.get('type') !== 'invite' ||
        !target.searchParams.get('token')
      ) {
        throw new Error('Tautan undangan tidak valid. Pastikan menggunakan email undangan KOMSI yang terbaru.');
      }
      setConfirmationUrl(target.toString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tautan undangan tidak valid.');
    }
  }, []);

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#171717' }}>
      <section style={{ width: 'min(460px,100%)', padding: 32, borderRadius: 15, background: 'white', boxShadow: '0 24px 80px #0005' }}>
        <div className="eyebrow">Undangan ruang redaksi</div>
        <h1 style={{ fontSize: 28, margin: '8px 0' }}>Bergabung dengan KOMSI</h1>
        <p className="muted" style={{ lineHeight: 1.7 }}>
          Klik tombol di bawah untuk menerima undangan dan mengonfirmasi alamat email Anda.
          Tautan verifikasi hanya akan dibuka setelah tombol ini diklik.
        </p>
        {error ? (
          <p role="alert" style={{ color: '#b91c1c', fontSize: 14, lineHeight: 1.6 }}>{error}</p>
        ) : (
          <button
            type="button"
            disabled={!confirmationUrl}
            onClick={() => window.location.assign(confirmationUrl)}
            style={{ width: '100%', padding: 13, marginTop: 16, border: 0, borderRadius: 7, background: '#c91f2c', color: 'white', fontWeight: 800, cursor: 'pointer' }}
          >
            Terima undangan dan konfirmasi email
          </button>
        )}
        <a href="/admin/login" style={{ display: 'inline-block', marginTop: 18, color: '#c91f2c', fontWeight: 700 }}>Kembali ke halaman login</a>
      </section>
    </main>
  );
}
