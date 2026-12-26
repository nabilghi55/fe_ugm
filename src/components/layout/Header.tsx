import React, { useEffect, useRef, useState } from 'react';
import { Bell, Menu, QrCode, Search } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DueReminder, fetchDueReminders } from '../../utils/dueReminders';
import { findPawnByCode, toPawnNumber } from '../../utils/scanLookup';
import { ScanNotaModal } from '../common/ScanNotaModal';
import { useAuthStore } from '../../store/authStore';
import { branchApi } from '../../services/endpoints';

interface HeaderProps {
  onToggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const { user } = useAuthStore();
  const location = useLocation();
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
  useEffect(() => {
    if (!user?.branch_id) {
      setBranchLabel('Kantor Pusat');
      return;
    }
    branchApi.list().then((bs) => setBranchLabel(bs.find((b) => b.id === user.branch_id)?.name || 'Cabang')).catch(() => setBranchLabel('Cabang'));
  }, [user?.branch_id]);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:px-8">
      <button
        type="button"
        aria-label="Buka navigasi"
        onClick={onToggleSidebar}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <form onSubmit={handleSearch} className="relative min-w-0 max-w-[420px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          aria-label="Cari nomor transaksi atau nasabah"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchMsg('');
          }}
          placeholder="Cari no. transaksi, NIK, atau nama nasabah"
          className="field w-full pl-9"
        />
        {searchMsg && <p className="absolute left-0 top-full z-10 mt-1 rounded border border-red-200 bg-white px-2 py-1 text-[12px] text-red-600">{searchMsg}</p>}
      </form>

      <div className="ml-auto flex items-center gap-2">
        <span className="hidden max-w-[200px] truncate text-[13px] text-slate-500 md:block" title={user?.full_name}>{branchLabel}</span>
        <button type="button" onClick={() => setScanOpen(true)} title="Scan QR nota nasabah" className="btn btn-secondary">
          <QrCode className="h-4 w-4" strokeWidth={1.8} />
          <span className="hidden sm:inline">Scan nota</span>
        </button>
        <ScanNotaModal isOpen={scanOpen} onClose={() => setScanOpen(false)} />

        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((o) => !o)}
            aria-label={`Notifikasi, ${reminders.length} pengingat jatuh tempo`}
            className="relative grid h-9 w-9 place-items-center rounded-md text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
          >
            <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} />
            {reminders.length > 0 && (
              <span className="absolute right-1 top-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-[11px] font-semibold leading-4 text-white ring-2 ring-white">
                {reminders.length > 99 ? '99+' : reminders.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 text-[13px] font-semibold text-slate-800">
                Jatuh tempo ({reminders.length})
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {reminders.length === 0 && (
                  <p className="px-4 py-6 text-center text-[13px] text-slate-400">Tidak ada gadai yang mendekati jatuh tempo.</p>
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
                      <span className="text-[13px] font-semibold text-slate-800 truncate">{r.pawn.customer?.full_name || r.pawn.pawn_number}</span>
                      <span
                        className={`shrink-0 text-[11px] font-semibold ${
                          r.level === 'OVERDUE' ? 'text-rose-600' : r.level === 'TODAY' ? 'text-amber-600' : 'text-sky-600'
                        }`}
                      >
                        {r.level === 'OVERDUE' ? `Lewat ${Math.abs(r.daysToDue)} hr` : r.level === 'TODAY' ? 'Hari ini' : `H-${r.daysToDue}`}
                      </span>
                    </div>
                    <span className="text-[12px] text-slate-500 truncate block">{r.pawn.pawn_number} · {r.assetName}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  navigate('/overdue');
                }}
                className="w-full px-4 py-2.5 border-t border-slate-100 text-[13px] font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer"
              >
                Lihat semua
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
