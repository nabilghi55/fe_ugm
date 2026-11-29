import React, { useEffect, useState } from 'react';
import { KeyRound, Pencil, UserPlus } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { userApi, branchApi, AppUser, BranchSummary } from '../services/endpoints';
import { useAuthStore } from '../store/authStore';
import { useAlert } from '../context/AlertContext';
import { useRefreshOnActivate } from '../utils/dataSync';

const ROLES: { value: string; label: string }[] = [
  { value: 'SUPER_ADMIN', label: 'Super Admin (Pusat)' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'MANAGER', label: 'Manager / Admin Cabang' },
  { value: 'APPRAISER', label: 'Penaksir' },
  { value: 'CASHIER', label: 'Kasir' },
];
const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label || r;

type FormState = { id?: string; username: string; full_name: string; email: string; role: string; branch_id: string; is_active: boolean; password: string };
const EMPTY: FormState = { username: '', full_name: '', email: '', role: 'CASHIER', branch_id: '', is_active: true, password: '' };

const input = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500 disabled:opacity-60';

export const Users: React.FC = () => {
  const me = useAuthStore((s) => s.user);
  const canEdit = me?.role === 'SUPER_ADMIN';
  const { showSuccess, showError } = useAlert();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState | null>(null);
  const [resetFor, setResetFor] = useState<AppUser | null>(null);
  const [resetPw, setResetPw] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([userApi.list(), branchApi.list()])
      .then(([u, b]) => { setUsers(u); setBranches(b); })
      .catch((e) => showError(e.response?.data?.message || e.message, 'Gagal Memuat Pengguna'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useRefreshOnActivate(load);

  const isNew = form && !form.id;
  const formError = !form ? '' :
    (isNew && form.username.trim().length < 3 && 'Username minimal 3 karakter.') ||
    (!form.full_name.trim() && 'Nama lengkap wajib diisi.') ||
    (isNew && form.password.length < 8 && 'Password awal minimal 8 karakter.') ||
    '';

  const save = async () => {
    if (!form || formError) return;
    setSaving(true);
    try {
      const branch_id = form.branch_id || null;
      if (isNew) {
        await userApi.create({ username: form.username, full_name: form.full_name, email: form.email, role: form.role, branch_id, password: form.password });
        showSuccess(`Pengguna ${form.username} dibuat. Minta pengguna mengganti password setelah login.`, 'Pengguna Dibuat');
      } else {
        await userApi.update(form.id!, { full_name: form.full_name, role: form.role, branch_id, is_active: form.is_active });
        showSuccess('Data pengguna diperbarui.', 'Tersimpan');
      }
      setForm(null);
      load();
    } catch (e: any) {
      showError(e.response?.data?.message || e.message, 'Gagal Menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const doReset = async () => {
    if (!resetFor || resetPw.length < 8) return;
    setSaving(true);
    try {
      await userApi.resetPassword(resetFor.id, resetPw);
      showSuccess(`Password ${resetFor.username} direset. Berikan password baru ke pengguna secara langsung.`, 'Password Direset');
      setResetFor(null);
      setResetPw('');
    } catch (e: any) {
      showError(e.response?.data?.message || e.message, 'Gagal Reset Password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pengguna & Hak Akses</h1>
          <p className="text-xs text-slate-500">{canEdit ? 'Tambah pengguna, atur role & cabang, nonaktifkan, atau reset password.' : 'Daftar pengguna (hanya Super Admin yang dapat mengubah).'}</p>
        </div>
        {canEdit && (
          <button onClick={() => setForm({ ...EMPTY })}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <UserPlus className="w-4 h-4" /> Tambah Pengguna
          </button>
        )}
      </div>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[900px]">
            <colgroup>
              <col style={{ width: '16%' }} /><col style={{ width: '22%' }} /><col style={{ width: '18%' }} />
              <col style={{ width: '18%' }} /><col style={{ width: '12%' }} /><col style={{ width: '14%' }} />
            </colgroup>
            <thead>
              <tr><th>Username</th><th>Nama</th><th>Role</th><th>Cabang</th><th>Status</th><th className="text-center">Aksi</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="font-mono font-bold text-emerald-700 truncate">{u.username}</td>
                  <td className="font-semibold text-slate-800 truncate">
                    {u.full_name}
                    <span className="block text-[10px] font-normal text-slate-400">
                      {u.last_login_at ? `Login terakhir ${new Date(u.last_login_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Belum pernah login'}
                    </span>
                  </td>
                  <td>{roleLabel(u.role)}</td>
                  <td className="truncate">{u.branch?.name || 'Kantor Pusat'}</td>
                  <td>
                    <span className={`text-[11px] font-bold ${u.is_active ? 'text-emerald-700' : 'text-slate-400'}`}>{u.is_active ? 'AKTIF' : 'NONAKTIF'}</span>
                  </td>
                  <td className="text-center">
                    {canEdit ? (
                      <div className="inline-flex gap-1">
                        <button title="Ubah" onClick={() => setForm({ id: u.id, username: u.username, full_name: u.full_name, email: u.email, role: u.role, branch_id: u.branch_id || '', is_active: u.is_active, password: '' })}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                        <button title="Reset password" onClick={() => { setResetFor(u); setResetPw(''); }}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"><KeyRound className="h-3.5 w-3.5" /></button>
                      </div>
                    ) : <span className="text-slate-300">—</span>}
                  </td>
                </tr>
              ))}
              {loading && <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-400">Memuat...</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Tambah / ubah pengguna */}
      <Modal isOpen={!!form} onClose={() => setForm(null)} title={isNew ? 'Tambah Pengguna' : `Ubah Pengguna ${form?.username || ''}`} maxWidth="lg">
        {form && (
          <div className="space-y-3 text-xs text-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Username</label>
                <input value={form.username} disabled={!isNew} onChange={(e) => setForm({ ...form, username: e.target.value.replace(/\s/g, '').toLowerCase() })} className={input} />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Nama Lengkap</label>
                <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className={input} />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Role</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={`${input} cursor-pointer`}>
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Cabang</label>
                <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className={`${input} cursor-pointer`}>
                  <option value="">Kantor Pusat (semua cabang)</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              {isNew ? (
                <>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Email (opsional)</label>
                    <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Password Awal (min. 8)</label>
                    <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={input} />
                  </div>
                </>
              ) : (
                <label className="flex items-center gap-2 sm:col-span-2">
                  <input type="checkbox" checked={form.is_active} disabled={form.id === me?.id} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                  <span>Akun aktif {form.id === me?.id && <span className="text-slate-400">(akun Anda sendiri)</span>}</span>
                </label>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <span className="text-[11px] font-medium text-amber-700">{formError}</span>
              <div className="flex gap-2">
                <button onClick={() => setForm(null)} className="rounded-xl bg-slate-100 px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer">Batal</button>
                <button onClick={save} disabled={!!formError || saving} className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reset password */}
      <Modal isOpen={!!resetFor} onClose={() => setResetFor(null)} title={`Reset Password ${resetFor?.username || ''}`} maxWidth="sm">
        <div className="space-y-3 text-xs text-slate-800">
          <p className="text-slate-600">Masukkan password baru untuk <strong>{resetFor?.full_name}</strong>. Berikan langsung ke pengguna, lalu minta diganti setelah login.</p>
          <input type="password" autoComplete="new-password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} placeholder="Minimal 8 karakter" className={input} />
          <div className="flex justify-end gap-2">
            <button onClick={() => setResetFor(null)} className="rounded-xl bg-slate-100 px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer">Batal</button>
            <button onClick={doReset} disabled={resetPw.length < 8 || saving} className="rounded-xl bg-slate-800 px-4 py-2 font-semibold text-white hover:bg-slate-900 disabled:opacity-40 cursor-pointer">Reset Password</button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
