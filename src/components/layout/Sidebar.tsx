import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Building2,
  Clock,
  CreditCard,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import type { Role } from '../../types';
import { PAGE_ROLES } from './TabWorkspace';
import { ChangePasswordModal } from '../common/ChangePasswordModal';
import { roleLabel } from '../../utils/roles';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavItem {
  name: string;
  path: string;
  icon: LucideIcon;
  roles?: Role[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [{ name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Operasional',
    items: [
      { name: 'Nasabah', path: '/customers', icon: Users },
      { name: 'Barang Gadai', path: '/assets', icon: Package },
      { name: 'Transaksi Gadai', path: '/pawn-transactions', icon: FileText },
      { name: 'Pembayaran', path: '/payments', icon: CreditCard },
      { name: 'Gudang', path: '/inventory', icon: Boxes },
      { name: 'Jatuh Tempo', path: '/overdue', icon: Clock },
    ],
  },
  {
    label: 'Laporan',
    items: [{ name: 'Laporan', path: '/reports', icon: BarChart3 }],
  },
  {
    label: 'Pengaturan',
    items: [
      { name: 'Pengguna', path: '/users', icon: UserCheck, roles: ['SUPER_ADMIN', 'MANAGER'] },
      { name: 'Cabang', path: '/branches', icon: Building2, roles: ['SUPER_ADMIN'] },
      { name: 'Tarif & LTV', path: '/settings', icon: Settings, roles: ['SUPER_ADMIN', 'MANAGER'] },
      { name: 'Riwayat Aktivitas', path: '/audit-logs', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'MANAGER'] },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user, logout } = useAuthStore();
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = isOpen && window.innerWidth < 1024 ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <>
      {isOpen && (
        <button type="button" aria-label="Tutup navigasi" onClick={onClose} className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-[232px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:sticky ${
          isOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
          <img src="/ugm-logo.png" alt="UGM, Usaha Gadai Mandiri" className="h-9 w-auto" />
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigasi utama">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => {
              const roles = PAGE_ROLES[item.path] || item.roles;
              return !roles || (user && roles.includes(user.role));
            });
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label} className="mb-4 last:mb-0">
                {group.items.length > 1 && <p className="mb-1 px-3 text-[12px] text-slate-400">{group.label}</p>}
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex h-9 items-center gap-3 rounded-md px-3 text-[13px] font-medium transition-colors ${
                          isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
                      <span className="truncate">{item.name}</span>
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 border-t border-slate-200 p-3">
          <div className="min-w-0 flex-1 px-2">
            <p className="truncate text-[13px] font-medium text-slate-900">{user?.full_name || 'Pengguna'}</p>
            <p className="truncate text-[12px] text-slate-500">{roleLabel(user?.role)}</p>
          </div>
          <button
            type="button"
            onClick={() => setPwOpen(true)}
            title="Ganti password"
            aria-label="Ganti password"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <KeyRound className="h-4 w-4" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            aria-label="Keluar"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
      </aside>
      <ChangePasswordModal isOpen={pwOpen} onClose={() => setPwOpen(false)} />
    </>
  );
};
