import React, { useState } from 'react';
import { validatePasswordChange } from '../auth/policy.js';

// Reuses the supplied sign-up card design; public registration is not supported.
export default function SignUpPage({ user, busy, onChangePassword, onLogout, onNavigate }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const invalid = validatePasswordChange(current, next, confirm);
    setError(invalid);
    if (invalid) return;
    try { await onChangePassword(current, next); }
    catch (err) { setError(err.message); }
    finally { setCurrent(''); setNext(''); setConfirm(''); }
  };

  const fields = [
    { id: 'current-password', label: 'PASSWORD SAAT INI', value: current, set: setCurrent, autocomplete: 'current-password' },
    { id: 'new-password', label: 'PASSWORD BARU', value: next, set: setNext, autocomplete: 'new-password' },
    { id: 'confirm-password', label: 'KONFIRMASI PASSWORD BARU', value: confirm, set: setConfirm, autocomplete: 'new-password' },
  ];

  return (
    <div className="min-h-screen bg-atelier-radial flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      <div className="w-full max-w-[940px] relative flex flex-col lg:flex-row items-center justify-center">
        <div className="w-full lg:w-[540px] lg:min-h-[540px] rounded-[32px] p-8 sm:p-11 flex flex-col justify-between text-white shadow-luxury-canvas relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #DE8555 0%, #C66B3D 55%, #A65328 100%)' }}>
          <div className="space-y-5 lg:pr-16 relative z-10">
            <h1 className="font-serif text-4xl sm:text-5xl font-bold tracking-tight">SECURE ACCESS.</h1>
            <p className="text-sm text-white/90 leading-relaxed max-w-sm">{user.mustChangePassword ? 'Untuk keamanan akun, ganti password sementara sebelum mengakses ORLIN CRM.' : 'Kelola keamanan akun ORLIN CRM dengan memperbarui kata sandi Anda.'}</p>
            <div className="space-y-3 pt-2">
              {[
                ['verified_user', 'Akun internal ORLIN'],
                ['lock', 'Password minimal 15 karakter'],
                ['devices', 'Sesi aktif dicabut setelah penggantian'],
              ].map(([icon, title]) => (
                <div key={icon} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/15 backdrop-blur-xs text-xs font-semibold">
                  <span className="material-symbols-outlined text-lg">{icon}</span><span>{title}</span>
                </div>
              ))}
            </div>
          </div>
          <button type="button" disabled={busy} onClick={async () => {
            setError('');
            try { await onLogout(); } catch (err) { setError(err.message); }
          }} className="relative z-10 pt-6 text-left text-xs font-bold tracking-wider uppercase text-white hover:underline cursor-pointer disabled:opacity-60">KELUAR DARI AKUN</button>
        </div>
        <div className="w-full max-w-[430px] lg:min-h-[565px] bg-[#24140D]/95 backdrop-blur-xl rounded-[28px] p-6 text-white shadow-luxury-overlay border border-white/10 lg:-ml-14 relative z-20 flex flex-col justify-between mt-6 lg:mt-0">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-bold tracking-widest text-white border-b-2 border-terracotta-light pb-1">GANTI PASSWORD</span>
            {!user.mustChangePassword && <button type="button" disabled={busy} onClick={() => onNavigate('dashboard')} aria-label="Kembali ke dashboard"
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer">×</button>}
          </div>
          <form onSubmit={handleSubmit} className="space-y-5 my-auto py-4">
            <div>
              <h2 className="font-serif text-2xl font-bold">Keamanan Akun</h2>
              <p className="text-xs text-white/60 mt-1 break-words">{user.name} · {user.username}</p>
            </div>
            {fields.map(field => (
              <div key={field.id} className="border-input-line pb-2">
                <label htmlFor={field.id} className="block text-[10px] font-bold tracking-widest uppercase text-white/60 mb-1">{field.label}</label>
                <input id={field.id} type={visible ? 'text' : 'password'} autoComplete={field.autocomplete} required disabled={busy}
                  value={field.value} onChange={e => field.set(e.target.value)} className="w-full bg-transparent border-none outline-none text-sm text-white" />
              </div>
            ))}
            <label className="flex items-center gap-2 text-xs text-white/75 cursor-pointer">
              <input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} className="atelier-checkbox rounded" /> Tampilkan password
            </label>
            {error && <p role="alert" className="text-xs text-red-200 break-words">{error}</p>}
            <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-gradient-to-r from-terracotta-light to-terracotta text-white font-bold text-xs tracking-widest uppercase shadow-lg hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed">
              {busy ? 'MENYIMPAN...' : 'SIMPAN PASSWORD BARU'}
            </button>
          </form>
          <p className="text-center text-xs text-white/60 pt-3 border-t border-white/10">Setelah berhasil, masuk kembali menggunakan password baru.</p>
        </div>
      </div>
    </div>
  );
}
