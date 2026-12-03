'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (!supabase) {
      setError('Layanan autentikasi belum tersedia. Silakan hubungi administrator.');
      return;
    }

    let alive = true;
    let recoveryTimeout: number | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      if (event === 'PASSWORD_RECOVERY' && session) {
        if (recoveryTimeout) window.clearTimeout(recoveryTimeout);
        setReady(true);
        setError('');
      }
    });

    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(window.location.search);
    const verifiedRedirect = query.get('verified') === '1';
    const authError = hash.get('error_description') || query.get('error_description');
    if (authError) {
      setError('Tautan reset tidak dapat digunakan atau sudah kedaluwarsa. Minta tautan reset yang baru dari halaman login.');
    } else {
      recoveryTimeout = window.setTimeout(() => {
        if (alive) setError(current => current || 'Sesi pemulihan belum terverifikasi. Buka tautan terbaru dari email reset password, lalu coba kembali.');
      }, 9000);
      supabase.auth.getSession().then(({ data, error: sessionError }) => {
        if (!alive) return;
        if (sessionError) setError('Sesi pemulihan tidak dapat diverifikasi. Minta tautan reset yang baru.');
        if (data.session && (hash.get('type') === 'recovery' || verifiedRedirect)) {
          if (recoveryTimeout) window.clearTimeout(recoveryTimeout);
          setReady(true);
          setError('');
        }
      });
    }

    return () => {
      alive = false;
      if (recoveryTimeout) window.clearTimeout(recoveryTimeout);
      subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (password.length < 8) { setError('Kata sandi minimal 8 karakter.'); return; }
    if (password !== confirm) { setError('Konfirmasi kata sandi belum sama.'); return; }
    if (!supabase || !ready) { setError('Sesi pemulihan belum valid. Minta tautan reset yang baru.'); return; }

    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message.includes('same_password') ? 'Gunakan kata sandi yang berbeda dari sebelumnya.' : 'Kata sandi gagal diperbarui. Silakan coba lagi atau minta tautan reset baru.');
      return;
    }

    setMessage('Kata sandi berhasil diperbarui. Silakan masuk kembali menggunakan kata sandi baru.');
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError('Kata sandi sudah diperbarui, tetapi sesi belum tertutup. Silakan kembali ke halaman login dan masuk ulang.');
      return;
    }
    window.setTimeout(() => router.replace('/admin/login?password=updated'), 1200);
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#171717' }}>
      <form onSubmit={submit} style={{ background: 'white', padding: 32, borderRadius: 15, width: 'min(430px,100%)', boxShadow: '0 24px 80px #0005' }}>
        <div className="eyebrow">Keamanan akun</div>
        <h1 style={{ fontSize: 28, margin: '8px 0' }}>Atur Kata Sandi Baru</h1>
        <p className="muted">Gunakan kata sandi minimal 8 karakter dan jangan gunakan kata sandi yang pernah dipakai.</p>
        {ready && <>
          <label style={label}>Kata sandi baru</label>
          <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={field} />
          <label style={label}>Ulangi kata sandi</label>
          <input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} style={field} />
          <button disabled={busy} style={{ ...field, background: '#c91f2c', color: 'white', fontWeight: 800, border: 0, marginTop: 22, cursor: busy ? 'wait' : 'pointer' }}>
            {busy ? 'Menyimpan…' : 'Simpan kata sandi baru'}
          </button>
        </>}
        {error && <p role="alert" style={{ color: '#b91c1c', fontSize: 13, lineHeight: 1.6 }}>{error}</p>}
        {message && <p role="status" style={{ color: '#166534', fontSize: 13, lineHeight: 1.6 }}>{message}</p>}
        <a href="/admin/login" style={{ display: 'inline-block', marginTop: 16, color: '#c91f2c', fontWeight: 700 }}>Kembali ke login</a>
      </form>
    </main>
  );
}

const label: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 700, marginTop: 18 };
const field: React.CSSProperties = { width: '100%', padding: 13, border: '1px solid #ddd', borderRadius: 7, marginTop: 7 };
