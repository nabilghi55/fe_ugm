import React, { useState } from 'react';
import { ArrowRight, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/endpoints';
import { useAuthStore } from '../store/authStore';

export const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await authApi.login(username, password);
      if (response.success && response.data) {
        setAuth(response.data.user, response.data.access_token, response.data.refresh_token);
        navigate('/dashboard');
      } else {
        setError(response.message || 'Login gagal');
      }
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'Login gagal. Periksa username dan password Anda.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // Satu kolom di tengah (tidak dibagi kiri-kanan): logo, judul, lalu form
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#13231c] px-5 py-10">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        aria-hidden="true"
        style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.8) 1px, transparent 1px)', backgroundSize: '48px 48px' }}
      />

      <div className="relative w-full max-w-[420px]">
        <div className="flex flex-col items-center text-center">
          <img src="/ugm-logo.png" alt="UGM — Usaha Gadai Mandiri" className="h-20 w-auto object-contain sm:h-24" />
          <h1 className="mt-6 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-white sm:text-[32px]">Sistem Manajemen Gadai</h1>
        </div>

        <div className="mt-8 rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
          <p className="text-[13px] text-slate-600">Masuk dengan akun operasional Anda.</p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="username" className="mb-2 block text-[11px] font-semibold text-slate-700">Username</label>
              <div className="relative">
                <UserRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} aria-hidden="true" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Masukkan username…"
                  className="control h-12 w-full rounded-xl pl-10 pr-4 text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-700/10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-[11px] font-semibold text-slate-700">Password</label>
              <div className="relative">
                <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Masukkan password…"
                  className="control h-12 w-full rounded-xl pl-10 pr-4 text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-700/10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#126447] px-4 text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#0d5038] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <span>{isLoading ? 'Memverifikasi…' : 'Masuk'}</span>
              {!isLoading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </form>
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-white/45">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          © {new Date().getFullYear()} Usaha Gadai Mandiri
        </p>
      </div>
    </main>
  );
};
