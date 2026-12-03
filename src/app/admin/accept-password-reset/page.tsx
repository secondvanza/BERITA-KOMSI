'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function AcceptPasswordResetPage() {
  const [tokenHash, setTokenHash] = useState('');
  const [legacyConfirmationUrl, setLegacyConfirmationUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [implicitRecovery, setImplicitRecovery] = useState(false);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const implicitType = hashParams.get('type');
    const implicitAccessToken = hashParams.get('access_token');
    const hashError = hashParams.get('error_description');

    // Supabase's default {{ .ConfirmationURL }} recovery template verifies
    // the token first, then returns the session in the URL fragment.
    if (hashError) {
      setError('Tautan reset tidak dapat digunakan atau sudah kedaluwarsa. Minta tautan reset baru.');
      return;
    }
    if (implicitType === 'recovery' && implicitAccessToken) {
      if (!supabase) {
        setError('Konfigurasi autentikasi belum tersedia. Muat ulang halaman atau hubungi admin.');
        return;
      }
      setImplicitRecovery(true);
      let alive = true;
      const handoff = (session: { access_token: string } | null) => {
        if (alive && session) window.location.replace('/admin/reset-password?verified=1');
      };
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || event === 'INITIAL_SESSION') handoff(session);
      });
      supabase.auth.getSession().then(({ data }) => handoff(data.session));
      return () => { alive = false; subscription.unsubscribe(); };
    }

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const hash = params.get('token_hash') || '';
    const type = params.get('type') || '';
    const rawUrl = params.get('confirmation_url');

    // Supabase PKCE recovery links return ?code=... instead of token_hash
    // or URL-fragment tokens. Exchange it before showing the password form.
    if (code) {
      if (!supabase) {
        setError('Konfigurasi autentikasi belum tersedia. Muat ulang halaman atau hubungi admin.');
        return;
      }
      let alive = true;
      supabase.auth.exchangeCodeForSession(code).then(({ data, error: exchangeError }) => {
        if (!alive) return;
        if (exchangeError || !data.session) {
          setError('Verifikasi tautan reset gagal atau tautan sudah kedaluwarsa. Minta tautan reset baru.');
          return;
        }
        window.location.replace('/admin/reset-password?verified=1');
      });
      return () => { alive = false; };
    }

    if (hash) {
      if (type !== 'recovery') {
        setError('Jenis tautan pemulihan tidak valid. Minta tautan reset baru.');
        return;
      }
      setTokenHash(hash);
      return;
    }

    // Keep compatibility with reset emails sent before the TokenHash template.
    if (rawUrl) {
      try {
        const target = new URL(rawUrl);
        const configuredSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (!configuredSupabaseUrl) throw new Error('Konfigurasi autentikasi tidak tersedia.');
        if (
          target.origin !== new URL(configuredSupabaseUrl).origin ||
          target.pathname !== '/auth/v1/verify' ||
          target.searchParams.get('type') !== 'recovery' ||
          !target.searchParams.get('token')
        ) {
          throw new Error('Tautan reset tidak valid. Gunakan tautan terbaru dari email KOMSI.');
        }
        setLegacyConfirmationUrl(target.toString());
        return;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Tautan reset tidak valid.');
        return;
      }
    }

    setError('Tautan reset belum lengkap. Buka email terbaru atau minta tautan reset baru.');
  }, []);

  async function verifyRecovery() {
    if (busy) return;
    if (!tokenHash) {
      if (legacyConfirmationUrl) window.location.assign(legacyConfirmationUrl);
      return;
    }
    if (!supabase) {
      setError('Konfigurasi autentikasi belum tersedia. Muat ulang halaman atau hubungi admin.');
      return;
    }

    setBusy(true);
    setError('');
    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'recovery',
    });

    if (verifyError) {
      setError(
        /expired|invalid|used|not found/i.test(verifyError.message)
          ? 'Tautan reset sudah kedaluwarsa atau pernah digunakan. Minta tautan reset baru.'
          : `Verifikasi reset gagal: ${verifyError.message}`,
      );
      setBusy(false);
      return;
    }

    // Preserve an explicit handoff marker so the destination page can
    // recognize the verified recovery session after this navigation.
    window.location.replace('/admin/reset-password?verified=1');
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#171717' }}>
      <section style={{ width: 'min(460px,100%)', padding: 32, borderRadius: 15, background: 'white', boxShadow: '0 24px 80px #0005' }}>
        <div className="eyebrow">Pemulihan akun</div>
        <h1 style={{ fontSize: 28, margin: '8px 0' }}>Reset Password KOMSI</h1>
        <p className="muted" style={{ lineHeight: 1.7 }}>
          {implicitRecovery
            ? 'Verifikasi tautan berhasil diproses. Menyiapkan formulir kata sandi baru…'
            : 'Klik tombol di bawah untuk memverifikasi permintaan reset. Formulir kata sandi baru akan dibuka setelah verifikasi berhasil.'}
        </p>
        {error && <p role="alert" style={{ color: '#b91c1c', fontSize: 14, lineHeight: 1.6 }}>{error}</p>}
        <button
          type="button"
          disabled={implicitRecovery || busy || (!tokenHash && !legacyConfirmationUrl)}
          onClick={verifyRecovery}
          style={{ width: '100%', padding: 13, marginTop: 16, border: 0, borderRadius: 7, background: '#c91f2c', color: 'white', fontWeight: 800, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1 }}
        >
          {implicitRecovery ? 'Menyiapkan formulir…' : busy ? 'Memverifikasi…' : 'Verifikasi dan buat password baru'}
        </button>
        <a href="/admin/login" style={{ display: 'inline-block', marginTop: 18, color: '#c91f2c', fontWeight: 700 }}>Kembali ke login</a>
      </section>
    </main>
  );
}
