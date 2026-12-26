import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Routes, Route, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, RotateCw, X } from 'lucide-react';
import { Skeleton } from '../ui/Skeleton';
import { TabActiveContext } from './TabContext';
import { useAuthStore } from '../../store/authStore';
import type { Role } from '../../types';
import { ShieldAlert } from 'lucide-react';

const Dashboard = lazy(() => import('../../pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Customers = lazy(() => import('../../pages/Customers').then((m) => ({ default: m.Customers })));
const CustomerDetail = lazy(() => import('../../pages/CustomerDetail').then((m) => ({ default: m.CustomerDetail })));
const Assets = lazy(() => import('../../pages/Assets').then((m) => ({ default: m.Assets })));
const PawnTransactions = lazy(() => import('../../pages/PawnTransactions').then((m) => ({ default: m.PawnTransactions })));
const PawnDetail = lazy(() => import('../../pages/PawnDetail').then((m) => ({ default: m.PawnDetail })));
const Payments = lazy(() => import('../../pages/Payments').then((m) => ({ default: m.Payments })));
const Inventory = lazy(() => import('../../pages/Inventory').then((m) => ({ default: m.Inventory })));
const Overdue = lazy(() => import('../../pages/Overdue').then((m) => ({ default: m.Overdue })));
const Reports = lazy(() => import('../../pages/Reports').then((m) => ({ default: m.Reports })));
const Users = lazy(() => import('../../pages/Users').then((m) => ({ default: m.Users })));
const Branches = lazy(() => import('../../pages/Branches').then((m) => ({ default: m.Branches })));
const Settings = lazy(() => import('../../pages/Settings').then((m) => ({ default: m.Settings })));
const AuditLogs = lazy(() => import('../../pages/AuditLogs').then((m) => ({ default: m.AuditLogs })));

interface TabRoute {
  path: string;
  label: string;
  element: React.ReactNode;
  /** Role yang boleh membuka halaman ini (kosong = semua role) */
  roles?: Role[];
}

// Sumber tunggal hak akses halaman (dipakai juga oleh Sidebar)
export const PAGE_ROLES: Record<string, Role[]> = {
  '/payments': ['SUPER_ADMIN', 'ADMIN', 'CASHIER', 'MANAGER'],
  '/reports': ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
  '/users': ['SUPER_ADMIN', 'MANAGER'],
  '/branches': ['SUPER_ADMIN'],
  '/settings': ['SUPER_ADMIN', 'MANAGER'],
  '/audit-logs': ['SUPER_ADMIN', 'MANAGER'],
};

const TAB_ROUTES: TabRoute[] = [
  { path: '/dashboard', label: 'Dashboard', element: <Dashboard /> },
  { path: '/customers', label: 'Nasabah', element: <Customers /> },
  { path: '/customers/:id', label: 'Detail Nasabah', element: <CustomerDetail /> },
  { path: '/assets', label: 'Barang Gadai', element: <Assets /> },
  { path: '/pawn-transactions', label: 'Transaksi Gadai', element: <PawnTransactions /> },
  { path: '/pawn-transactions/:id', label: 'Detail Gadai', element: <PawnDetail /> },
  { path: '/payments', label: 'Pembayaran', element: <Payments /> },
  { path: '/inventory', label: 'Gudang', element: <Inventory /> },
  { path: '/overdue', label: 'Jatuh Tempo', element: <Overdue /> },
  { path: '/reports', label: 'Laporan', element: <Reports /> },
  { path: '/users', label: 'Pengguna', element: <Users /> },
  { path: '/branches', label: 'Cabang', element: <Branches /> },
  { path: '/settings', label: 'Tarif & LTV', element: <Settings /> },
  { path: '/audit-logs', label: 'Riwayat Aktivitas', element: <AuditLogs /> },
];

// Halaman Appraisal & Harga Pasar lama sudah digabung ke langkah 3 Gadai Baru
const REDIRECTS: Record<string, string> = { '/': '/dashboard', '/appraisal': '/pawn-transactions', '/market-intelligence': '/pawn-transactions' };
const HOME = '/dashboard';
const MAX_TABS = 15;
const STORAGE_KEY = 'ugm_open_tabs';

interface Tab {
  key: string; // pathname
  url: string; // pathname + search
  label: string;
}

const findRoute = (pathname: string) => TAB_ROUTES.find((r) => matchPath({ path: r.path, end: true }, pathname));

const makeTab = (pathname: string, search = ''): Tab | null => {
  const r = findRoute(pathname);
  return r ? { key: pathname, url: pathname + search, label: r.label } : null;
};

const loadTabs = (username?: string): Tab[] => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (raw && raw.user === username && Array.isArray(raw.tabs)) {
      return (raw.tabs as Tab[]).filter((t) => findRoute(t.key));
    }
  } catch {
    /* abaikan data rusak */
  }
  return [];
};

const RouteFallback = () => (
  <div className="space-y-6" aria-label="Memuat halaman">
    <Skeleton className="h-8 w-56 rounded-md" />
    <Skeleton className="h-24 w-full rounded-lg" />
    <Skeleton className="h-72 w-full rounded-lg" />
  </div>
);

const NoAccess: React.FC = () => (
  <div className="mx-auto mt-16 max-w-md rounded-lg border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
    <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-amber-600" />
    <p className="font-semibold">Anda tidak punya akses ke halaman ini.</p>
    <p className="mt-1 text-[13px] text-amber-800">Hubungi Owner jika perlu akses.</p>
  </div>
);

const buildRouteElements = (role?: Role) =>
  TAB_ROUTES.map((r) => {
    const allowed = PAGE_ROLES[r.path];
    const ok = !allowed || (role && allowed.includes(role));
    return <Route key={r.path} path={r.path} element={ok ? r.element : <NoAccess />} />;
  });

export const TabWorkspace: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const username = useAuthStore((s) => s.user?.username);
  const role = useAuthStore((s) => s.user?.role);
  const routeElements = buildRouteElements(role);

  const [tabs, setTabs] = useState<Tab[]>(() => {
    const saved = loadTabs(username);
    const home = makeTab(HOME)!;
    return saved.some((t) => t.key === HOME) ? saved : [home, ...saved];
  });
  const [reloadKeys, setReloadKeys] = useState<Record<string, number>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<number>();
  const scrollPos = useRef<Record<string, number>>({});
  const paneRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const tabBarRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeKey = location.pathname;

  // Redirect alamat lama / tidak dikenal
  useEffect(() => {
    if (REDIRECTS[location.pathname]) navigate(REDIRECTS[location.pathname], { replace: true });
    else if (!findRoute(location.pathname)) navigate(HOME, { replace: true });
  }, [location.pathname, navigate]);

  // Buka tab baru (atau perbarui URL tab) setiap kali alamat berubah
  useEffect(() => {
    const tab = makeTab(location.pathname, location.search);
    if (!tab) return;
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.key === tab.key);
      if (idx >= 0) {
        if (prev[idx].url === tab.url) return prev;
        const next = [...prev];
        next[idx] = tab;
        return next;
      }
      let next = [...prev, tab];
      // Batasi jumlah tab: tutup tab terlama selain Dashboard & tab aktif
      while (next.length > MAX_TABS) {
        const drop = next.findIndex((t) => t.key !== HOME && t.key !== tab.key);
        if (drop < 0) break;
        next = next.filter((_, i) => i !== drop);
      }
      return next;
    });
  }, [location.pathname, location.search]);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ user: username, tabs }));
  }, [tabs, username]);

  // Pulihkan posisi scroll tiap tab saat diaktifkan kembali
  useLayoutEffect(() => {
    const el = paneRefs.current[activeKey];
    if (el) el.scrollTop = scrollPos.current[activeKey] || 0;
  }, [activeKey]);

  // Gulir tab aktif agar terlihat di bar tab
  useEffect(() => {
    tabBarRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeKey, tabs.length]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const closeTab = (key: string) => {
    if (key === HOME) return;
    const idx = tabs.findIndex((t) => t.key === key);
    const next = tabs.filter((t) => t.key !== key);
    setTabs(next);
    delete scrollPos.current[key];
    if (key === activeKey) {
      const neighbor = next[idx] || next[idx - 1] || next[0];
      navigate(neighbor ? neighbor.url : HOME);
    }
  };

  const closeAll = () => {
    setTabs(tabs.filter((t) => t.key === HOME));
    setMenuOpen(false);
    navigate(HOME);
  };

  // Ambil ulang data halaman aktif; ikon berputar sebentar sebagai tanda tombol bekerja
  const reloadTab = (key: string) => {
    setReloadKeys((r) => ({ ...r, [key]: (r[key] || 0) + 1 }));
    setSpinning(true);
    window.clearTimeout(spinTimer.current);
    spinTimer.current = window.setTimeout(() => setSpinning(false), 700);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Bar tab ala aplikasi desktop: setiap fitur yang dibuka jadi tab */}
      <div className="flex h-10 shrink-0 items-stretch gap-1 border-b border-slate-200 bg-white px-3 lg:px-5">
        <div ref={tabBarRef} className="flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto [scrollbar-width:none]">
          {tabs.map((t) => {
            const active = t.key === activeKey;
            return (
              <div
                key={t.key}
                data-active={active}
                title={t.url}
                onClick={() => !active && navigate(t.url)}
                onAuxClick={(e) => e.button === 1 && closeTab(t.key)}
                className={`group flex shrink-0 cursor-pointer select-none items-center gap-1.5 border-b-2 pl-3 text-[13px] transition-colors ${
                  t.key === HOME ? 'pr-3' : 'pr-1.5'
                } ${
                  active
                    ? 'border-blue-600 font-medium text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span className="max-w-[180px] truncate">{t.label}</span>
                {t.key !== HOME && (
                  <button
                    type="button"
                    aria-label={`Tutup tab ${t.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(t.key);
                    }}
                    className={`grid h-5 w-5 place-items-center rounded ${
                      active ? 'text-blue-600 hover:bg-blue-50' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => reloadTab(activeKey)}
            title="Ambil data terbaru halaman ini"
            aria-label="Refresh"
            className="flex h-7 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
          >
            <RotateCw className={`h-3.5 w-3.5 ${spinning ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              title="Daftar tab terbuka"
              className="flex h-7 items-center gap-0.5 rounded px-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {tabs.length}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 z-40 mt-1 w-60 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
                <div className="max-h-72 overflow-y-auto py-1">
                  {tabs.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate(t.url);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[13px] ${
                        t.key === activeKey ? 'bg-blue-50 font-semibold text-blue-800' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={closeAll}
                  disabled={tabs.length <= 1}
                  className="w-full border-t border-slate-100 px-3 py-2 text-left text-[13px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                >
                  Tutup semua tab
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Isi tab: semua tab tetap hidup (state form tidak hilang), hanya yang aktif ditampilkan */}
      <div className="relative min-h-0 flex-1">
        {tabs.map((t) => {
          const active = t.key === activeKey;
          return (
            <div
              key={`${t.key}#${reloadKeys[t.key] || 0}`}
              ref={(el) => (paneRefs.current[t.key] = el)}
              onScroll={(e) => (scrollPos.current[t.key] = e.currentTarget.scrollTop)}
              className={`absolute inset-0 overflow-y-auto ${active ? '' : 'hidden'}`}
              aria-hidden={!active}
            >
              <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
                <TabActiveContext.Provider value={active}>
                  <Suspense fallback={<RouteFallback />}>
                    <Routes location={t.url}>{routeElements}</Routes>
                  </Suspense>
                </TabActiveContext.Provider>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
