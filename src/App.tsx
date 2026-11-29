import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/layout/Layout';
import { TabWorkspace } from './components/layout/TabWorkspace';
import { Skeleton } from './components/ui/Skeleton';
import { AlertProvider } from './context/AlertContext';
import { useAuthStore } from './store/authStore';

const queryClient = new QueryClient();

const Login = lazy(() => import('./pages/Login').then((module) => ({ default: module.Login })));

const RouteFallback = () => (
  <div className="space-y-6 p-8" aria-label="Memuat halaman">
    <Skeleton className="h-8 w-56 rounded-md" />
    <Skeleton className="h-24 w-full rounded-lg" />
    <Skeleton className="h-72 w-full rounded-lg" />
  </div>
);

// Semua halaman setelah login dibuka sebagai tab di dalam TabWorkspace (daftar route ada di sana)
const ProtectedWorkspace: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Layout>
      <TabWorkspace />
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AlertProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/*" element={<ProtectedWorkspace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AlertProvider>
    </QueryClientProvider>
  );
};
