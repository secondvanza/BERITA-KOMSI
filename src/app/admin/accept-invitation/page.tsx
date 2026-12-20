'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function AcceptInvitationPage() {
  const [tokenHash, setTokenHash] = useState('');
  const [legacyConfirmationUrl, setLegacyConfirmationUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const code = params.get('code');
    const implicitType = hashParams.get('type');
    const accessToken = hashParams.get('access_token');

    // PKCE invitation links return a one-time code that must be exchanged
    // before the invited user can set a password.
    if (code) {
      if (!supabase) {
        setError('Konfigurasi autentikasi belum tersedia. Muat ulang halaman atau hubungi admin.');
        return;
      }
      let alive = true;
      supabase.auth.exchangeCodeForSession(code).then(({ data, error: exchangeError }) => {
        if (!alive) return;
        if (exchangeError || !data.session) {
          setError('Verifikasi undangan gagal atau tautan sudah kedaluwarsa. Minta admin mengirim undangan baru.');
          return;
        }
        setVerified(true);
      });
      return () => { alive = false; };
    }

    // Implicit-flow invitation links may return the session in the URL hash.
    if (implicitType === 'invite' && accessToken) {
      if (!supabase) {
        setError('Konfigurasi autentikasi belum tersedia. Muat ulang halaman atau hubungi admin.');
        return;
      }
      let alive = true;
      const acceptSession = (session: { access_token: string } | null) => {
        if (alive && session) setVerified(true);
      };
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') acceptSession(session);
      });
      supabase.auth.getSession().then(({ data }) => acceptSession(data.session));
      return () => { alive = false; subscription.unsubscribe(); };
    }

    const hash = params.get('token_hash') || '';
    const type = params.get('type') || '';
    const rawUrl = params.get('confirmation_url');

    if (hash) {
      if (type !== 'invite') {
        setError('Jenis tautan undangan tidak valid. Minta admin mengirim undangan baru.');
        return;
      }
      setTokenHash(hash);
      return;
    }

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
    if (busy || !supabase) return;
    if (password.length < 8 || password.length > 72) {
      setError('Password harus terdiri dari 8–72 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak sama.');
      return;
    }
    setBusy(true);
    setError('');

    try {
      if (!verified && tokenHash) {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'invite',
        });
        if (verifyError) {
          setError(
            /expired|invalid|used|not found/i.test(verifyError.message)
              ? 'Tautan undangan tidak berlaku atau sudah digunakan. Minta admin mengirim undangan baru.'
              : `Verifikasi undangan gagal: ${verifyError.message}`,
          );
          return;
        }
        setVerified(true);
      } else if (!verified && legacyConfirmationUrl) {
        window.location.assign(legacyConfirmationUrl);
        return;
      } else if (!verified) {
        setError('Tautan undangan tidak tersedia. Minta admin mengirim undangan baru.');
        return;
      }

      const { error: passwordError } = await supabase.auth.updateUser({ password });
      if (passwordError) {
        setError(`Email berhasil diverifikasi, tetapi password belum tersimpan: ${passwordError.message}. Coba tekan tombol sekali lagi.`);
        return;
      }

      await supabase.auth.signOut();
      window.location.replace('/admin/login?invitation=accepted');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Terjadi kesalahan saat menerima undangan.');
    } finally {
      setBusy(false);
    }
  }

  const hasToken = Boolean(tokenHash || legacyConfirmationUrl);

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#171717' }}>
      <section style={{ width: 'min(460px,100%)', padding: 32, borderRadius: 15, background: 'white', boxShadow: '0 24px 80px #0005' }}>
        <div className="eyebrow">Undangan ruang redaksi</div>
        <h1 style={{ fontSize: 28, margin: '8px 0' }}>Bergabung dengan KOMSI</h1>
        <p className="muted" style={{ lineHeight: 1.7 }}>
          Verifikasi email dan buat password akun untuk mulai bergabung dengan tim redaksi KOMSI.
        </p>
        {error && <p role="alert" style={{ color: '#b91c1c', fontSize: 14, lineHeight: 1.6 }}>{error}</p>}
        <label style={{ display: 'block', marginTop: 16, fontWeight: 700, fontSize: 14 }}>Buat password (minimal 8 karakter)</label>
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          style={{ width: '100%', padding: 12, marginTop: 7, border: '1px solid #ddd', borderRadius: 7 }}
        />
        <label style={{ display: 'block', marginTop: 12, fontWeight: 700, fontSize: 14 }}>Ulangi password</label>
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          style={{ width: '100%', padding: 12, marginTop: 7, border: '1px solid #ddd', borderRadius: 7 }}
        />
        <button
          type="button"
          disabled={busy || (!hasToken && !verified)}
          onClick={acceptInvitation}
          style={{ width: '100%', padding: 13, marginTop: 16, border: 0, borderRadius: 7, background: '#c91f2c', color: 'white', fontWeight: 800, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1 }}
        >
          {busy ? 'Memverifikasi…' : verified ? 'Simpan password dan lanjutkan' : 'Verifikasi email dan terima undangan'}
        </button>
        <a href="/admin/login" style={{ display: 'inline-block', marginTop: 18, color: '#c91f2c', fontWeight: 700 }}>Kembali ke halaman login</a>
      </section>
    </main>
  );
}
