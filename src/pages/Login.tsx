import React, { useState } from 'react';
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
      setError(
        requestError.response?.status === 401
          ? 'Username atau password salah.'
          : requestError.response?.data?.message || 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-[380px]">
        <img src="/ugm-logo.png" alt="UGM, Usaha Gadai Mandiri" className="mx-auto h-16 w-auto" />

        <div className="mt-8 rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="text-[18px] font-semibold text-slate-900">Masuk</h1>

          {error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] text-red-700" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="username" className="mb-1.5 block text-[13px] font-medium text-slate-700">Username</label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="field h-11 w-full text-[14px]"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-slate-700">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field h-11 w-full text-[14px]"
              />
            </div>

            <button type="submit" disabled={isLoading} className="btn btn-primary h-11 w-full text-[14px]">
              {isLoading ? 'Memeriksa…' : 'Masuk'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
};
