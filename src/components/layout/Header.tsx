import React, { useEffect, useRef, useState } from 'react';
import { Bell, Building2, KeyRound, LogOut, Menu, QrCode, Search } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DueReminder, fetchDueReminders } from '../../utils/dueReminders';
import { findPawnByCode, toPawnNumber } from '../../utils/scanLookup';
import { ScanNotaModal } from '../common/ScanNotaModal';
import { useAuthStore } from '../../store/authStore';
import { branchApi } from '../../services/endpoints';
import { ChangePasswordModal } from '../common/ChangePasswordModal';

interface HeaderProps {
  onToggleSidebar?: () => void;
}

const routeLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  customers: 'Nasabah',
  assets: 'Barang Gadai',
  'pawn-transactions': 'Transaksi Gadai',
  payments: 'Pembayaran',
  inventory: 'Inventory',
  overdue: 'Jatuh Tempo',
  reports: 'Laporan',
  users: 'Pengguna',
  branches: 'Cabang',
  settings: 'Tarif Ijarah & LTV',
  'audit-logs': 'Audit Log',
};

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const currentRoute = location.pathname.split('/').filter(Boolean)[0] || 'dashboard';
  const pageLabel = routeLabels[currentRoute] || 'Workspace';


  const navigate = useNavigate();
  const [reminders, setReminders] = useState<DueReminder[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [searchMsg, setSearchMsg] = useState('');
  const [scanOpen, setScanOpen] = useState(false);

  // ⌘K / Ctrl+K -> fokus ke kolom cari
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Enter di kolom cari: kode nota/transaksi (ketik atau scanner USB) -> buka transaksi,
  // selain itu -> cari nasabah (nama / NIK / kode / no HP)
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchMsg('');
    if (toPawnNumber(q)) {
      try {
        const pawn = await findPawnByCode(q);
        if (pawn) {
          setQuery('');
          navigate(`/pawn-transactions/${pawn.id}`);
        } else {
          setSearchMsg(`Transaksi ${toPawnNumber(q)} tidak ditemukan`);
        }
      } catch {
        setSearchMsg('Gagal mencari transaksi');
      }
      return;
    }
    setQuery('');
    navigate(`/customers?search=${encodeURIComponent(q)}`);
  };

  // Pengingat jatuh tempo siklus 10 hari: dicek saat pindah halaman & tiap 5 menit
  useEffect(() => {
    const load = () => fetchDueReminders().then(setReminders).catch(() => {});
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [location.pathname]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Label cabang akun yang login (hanya tampilan; tidak ada lagi pindah akun tanpa password)
  const [branchLabel, setBranchLabel] = useState('');
  const [pwOpen, setPwOpen] = useState(false);
  useEffect(() => {
    if (!user?.branch_id) {
      setBranchLabel('Kantor Pusat');
      return;
    }
    branchApi.list().then((bs) => setBranchLabel(bs.find((b) => b.id === user.branch_id)?.name || 'Cabang')).catch(() => setBranchLabel('Cabang'));
  }, [user?.branch_id]);

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-4">
        <button
          type="button"
          aria-label="Buka navigasi"
          onClick={onToggleSidebar}
          className="grid h-10 w-10 flex-shrink-0 place-items-center border border-slate-200 text-slate-600 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="eyebrow text-[#126447]">Workspace / {pageLabel}</p>
          <p className="mt-1 truncate text-[12px] text-slate-500">Operasional gadai & kontrol portofolio</p>
        </div>
      </div>

      <div className="hidden w-full max-w-[430px] px-8 xl:block">
        <form onSubmit={handleSearch} className="relative">
          <label className="group flex h-10 items-center gap-2.5 border-b border-slate-300 transition-colors duration-150 focus-within:border-[#126447]">
            <Search className="h-4 w-4 text-slate-400 group-focus-within:text-[#126447]" aria-hidden="true" />
            <span className="sr-only">Cari data</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchMsg('');
              }}
              placeholder="Scan nota, cari no transaksi, NIK, atau nasabah…"
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-[12px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <kbd className="border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-medium text-slate-400">⌘ K</kbd>
          </label>
          {searchMsg && <p className="absolute left-0 top-full mt-1 text-[11px] font-medium text-rose-600">{searchMsg}</p>}
        </form>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5">
        <div className="hidden h-10 items-center gap-2 border border-slate-200 bg-[#f8f9f7] px-3 md:flex" title={user?.full_name}>
          <Building2 className="h-4 w-4 text-[#126447]" aria-hidden="true" />
          <span className="max-w-[160px] truncate text-[11px] font-semibold text-slate-700">{branchLabel}</span>
        </div>

        <button
          type="button"
          onClick={() => setScanOpen(true)}
          title="Scan QR nota nasabah"
          className="flex h-10 items-center gap-1.5 px-2.5 text-[11px] font-semibold text-slate-600 transition-colors duration-150 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
        >
          <QrCode className="h-4 w-4" strokeWidth={1.8} />
          <span className="hidden sm:inline">Scan Nota</span>
        </button>
        <ScanNotaModal isOpen={scanOpen} onClose={() => setScanOpen(false)} />

        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((o) => !o)}
            aria-label={`Notifikasi, ${reminders.length} pengingat jatuh tempo`}
            className="relative grid h-10 w-10 place-items-center text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
          >
            <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} />
            {reminders.length > 0 && (
              <span className="absolute right-1 top-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-[9px] font-bold leading-4 text-white ring-2 ring-white">
                {reminders.length > 99 ? '99+' : reminders.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-800">
                Pengingat Perpanjangan ({reminders.length})
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {reminders.length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-slate-400">Tidak ada gadai yang mendekati jatuh tempo.</p>
                )}
                {reminders.slice(0, 8).map((r) => (
                  <button
                    key={r.pawn.id}
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      navigate(`/pawn-transactions/${r.pawn.id}`);
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 truncate">{r.pawn.customer?.full_name || r.pawn.pawn_number}</span>
                      <span
                        className={`shrink-0 text-[10px] font-bold ${
                          r.level === 'OVERDUE' ? 'text-rose-600' : r.level === 'TODAY' ? 'text-amber-600' : 'text-sky-600'
                        }`}
                      >
                        {r.level === 'OVERDUE' ? `Lewat ${Math.abs(r.daysToDue)} hr` : r.level === 'TODAY' ? 'Hari ini' : `H-${r.daysToDue}`}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 truncate block">{r.pawn.pawn_number} · {r.assetName}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  navigate('/overdue');
                }}
                className="w-full px-4 py-2.5 border-t border-slate-100 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
              >
                Lihat semua di Jatuh Tempo
              </button>
            </div>
          )}
        </div>

        <div className="mx-0.5 h-5 w-px bg-slate-200" />

        <button
          type="button"
          onClick={() => setPwOpen(true)}
          title="Ganti password"
          className="grid h-10 w-10 place-items-center text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
        >
          <KeyRound className="h-4 w-4" strokeWidth={1.8} />
        </button>
        <ChangePasswordModal isOpen={pwOpen} onClose={() => setPwOpen(false)} />

        <button
          type="button"
          onClick={logout}
          className="flex h-10 items-center gap-2 px-2.5 text-[11px] font-semibold text-slate-600 transition-colors duration-150 hover:bg-red-50 hover:text-red-700 sm:px-3"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.8} />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
};
