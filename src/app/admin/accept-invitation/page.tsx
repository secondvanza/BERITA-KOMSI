'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function AcceptInvitationPage() {
  const [tokenHash, setTokenHash] = useState('');
  const [legacyConfirmationUrl, setLegacyConfirmationUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = params.get('token_hash') || '';
    const type = params.get('type') || '';
    const rawUrl = params.get('confirmation_url');

    // Preferred flow: keep the one-time token on our page until the recipient
    // explicitly clicks the button. This prevents email security scanners from
    // consuming Supabase's GET verification link before the recipient does.
    if (hash) {
      if (type !== 'invite') {
        setError('Jenis tautan undangan tidak valid. Minta admin mengirim undangan baru.');
        return;
      }
      setTokenHash(hash);
      return;
    }

    // Backward compatibility for invitations sent with the previous template.
    if (rawUrl) {
      try {
        const target = new URL(rawUrl);
        const configuredSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (!configuredSupabaseUrl) throw new Error('Konfigurasi autentikasi tidak tersedia.');
        if (
          target.origin !== new URL(configuredSupabaseUrl).origin ||
          target.pathname !== '/auth/v1/verify' ||
          target.searchParams.get('type') !== 'invite' ||
          !target.searchParams.get('token')
        ) {
          throw new Error('Tautan undangan tidak valid. Minta admin mengirim undangan baru.');
        }
        setLegacyConfirmationUrl(target.toString());
        return;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Tautan undangan tidak valid.');
        return;
      }
    }

    setError('Tautan undangan belum lengkap. Buka email undangan terbaru atau minta admin mengirim ulang.');
  }, []);

  async function acceptInvitation() {
    if (busy) return;
    setBusy(true);
    setError('');

    if (tokenHash) {
      if (!supabase) {
        setError('Konfigurasi autentikasi belum tersedia. Muat ulang halaman atau hubungi admin.');
        setBusy(false);
        return;
      }
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: 'invite',
      });

      if (verifyError) {
        setError(
          /expired|invalid|used|not found/i.test(verifyError.message)
            ? 'Tautan undangan sudah kedaluwarsa atau pernah digunakan. Minta admin mengirim undangan baru.'
            : `Verifikasi undangan gagal: ${verifyError.message}`,
        );
        setBusy(false);
        return;
      }

      // Verification creates a session. The invitation flow intentionally
      // returns the user to the login screen so they can use the initial
      // password supplied by the administrator.
      await supabase.auth.signOut();
      window.location.replace('/admin/login?invitation=accepted');
      return;
    }

    if (legacyConfirmationUrl) {
      window.location.assign(legacyConfirmationUrl);
      return;
    }

    setError('Tautan undangan tidak tersedia. Minta admin mengirim undangan baru.');
    setBusy(false);
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#171717' }}>
      <section style={{ width: 'min(460px,100%)', padding: 32, borderRadius: 15, background: 'white', boxShadow: '0 24px 80px #0005' }}>
        <div className="eyebrow">Undangan ruang redaksi</div>
        <h1 style={{ fontSize: 28, margin: '8px 0' }}>Bergabung dengan KOMSI</h1>
        <p className="muted" style={{ lineHeight: 1.7 }}>
          Klik tombol di bawah untuk memverifikasi alamat email dan menerima undangan. Tautan hanya diproses setelah Anda menekan tombol.
        </p>
        {error && <p role="alert" style={{ color: '#b91c1c', fontSize: 14, lineHeight: 1.6 }}>{error}</p>}
        <button
          type="button"
          disabled={busy || (!tokenHash && !legacyConfirmationUrl)}
          onClick={acceptInvitation}
          style={{ width: '100%', padding: 13, marginTop: 16, border: 0, borderRadius: 7, background: '#c91f2c', color: 'white', fontWeight: 800, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1 }}
        >
          {busy ? 'Memverifikasi undangan…' : 'Terima undangan dan verifikasi email'}
        </button>
        <a href="/admin/login" style={{ display: 'inline-block', marginTop: 18, color: '#c91f2c', fontWeight: 700 }}>Kembali ke halaman login</a>
      </section>
    </main>
  );
}
