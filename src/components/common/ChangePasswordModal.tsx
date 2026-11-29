import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { authApi } from '../../services/endpoints';
import { useAlert } from '../../context/AlertContext';

/** Ganti password akun yang sedang login */
export const ChangePasswordModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { showSuccess } = useAlert();
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const validation =
    (!oldPw && 'Isi password lama.') ||
    (newPw.length < 8 && 'Password baru minimal 8 karakter.') ||
    (newPw === oldPw && 'Password baru harus berbeda dari yang lama.') ||
    (newPw !== confirmPw && 'Konfirmasi password tidak sama.') ||
    '';

  const close = () => {
    setOldPw(''); setNewPw(''); setConfirmPw(''); setError('');
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validation) return;
    setSaving(true);
    setError('');
    try {
      await authApi.changePassword(oldPw, newPw);
      showSuccess('Password berhasil diganti. Gunakan password baru saat login berikutnya.', 'Password Diganti');
      close();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500';
  return (
    <Modal isOpen={isOpen} onClose={close} title="Ganti Password" maxWidth="sm">
      <form onSubmit={submit} className="space-y-3 text-xs text-slate-800">
        <div className="space-y-1">
          <label className="font-semibold text-slate-700">Password lama</label>
          <input type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} className={input} />
        </div>
        <div className="space-y-1">
          <label className="font-semibold text-slate-700">Password baru (min. 8 karakter)</label>
          <input type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={input} />
        </div>
        <div className="space-y-1">
          <label className="font-semibold text-slate-700">Ulangi password baru</label>
          <input type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className={input} />
        </div>
        {(error || (oldPw && validation)) && <p className="text-[11px] font-medium text-rose-600">{error || validation}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={close} className="rounded-xl bg-slate-100 px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer">Batal</button>
          <button type="submit" disabled={!!validation || saving}
            className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer">
            {saving ? 'Menyimpan...' : 'Simpan Password'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
