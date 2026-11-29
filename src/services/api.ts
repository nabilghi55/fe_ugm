import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { markDataChanged } from '../utils/dataSync';

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env;
export const API_BASE_URL = metaEnv?.VITE_API_URL || '/api/v1';

// Signed disk-storage URLs are intentionally returned as paths (for example
// /api/v1/storage/objects/...). Resolve those paths against the API origin so
// uploads also work in local development, where Vite and Go use different ports.
export const resolveApiUrl = (url: string) => {
  if (/^https?:\/\//i.test(url)) return url;
  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
  return new URL(url, apiOrigin).toString();
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    // Data berubah -> tab lain akan memuat ulang saat dibuka
    const m = (response.config.method || 'get').toLowerCase();
    if (m !== 'get' && !String(response.config.url || '').includes('/auth/')) markDataChanged();
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
          if (res.data.success) {
            const { access_token, refresh_token, user } = res.data.data;
            useAuthStore.getState().setAuth(user, access_token, refresh_token);
            originalRequest.headers.Authorization = `Bearer ${access_token}`;
            return api(originalRequest);
          }
        } catch (refreshErr) {
          useAuthStore.getState().logout();
          window.location.href = '/login';
        }
      } else {
        useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
