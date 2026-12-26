import React, { useEffect, useState } from 'react';
import { Contact2 as IdCard, FileSignature } from 'lucide-react';
import { UploadTile } from '../common/UploadTile';
import { customerApi } from '../../services/endpoints';
import type { Customer } from '../../types';

/** Data form nasabah baru — dipakai di Registrasi Nasabah dan Gadai Baru supaya tampilan & aturannya sama. */
export interface NewCustomerData {
  nik: string;
  fullName: string;
  gender: string;
  phone: string;
  occupation: string;
  address: string;
  ktpFile: File | null;
  formPhotoFile: File | null;
}

export const EMPTY_CUSTOMER: NewCustomerData = {
  nik: '', fullName: '', gender: 'MALE', phone: '', occupation: '', address: '', ktpFile: null, formPhotoFile: null,
};

/** Pesan error pertama, atau '' jika data sudah valid */
export const validateNewCustomer = (d: NewCustomerData, nikMatch: Customer | null): string =>
  (!/^\d{16}$/.test(d.nik) && 'NIK harus 16 digit angka.') ||
  (nikMatch && `NIK sudah terdaftar atas nama ${nikMatch.full_name}.`) ||
  (!d.fullName.trim() && 'Nama lengkap wajib diisi.') ||
  (!d.phone.trim() && 'Nomor HP wajib diisi.') ||
  '';

/** Cek NIK yang sudah terdaftar (debounce) */
export const useNikDuplicate = (nik: string, enabled = true) => {
  const [match, setMatch] = useState<Customer | null>(null);
  useEffect(() => {
    setMatch(null);
    if (!enabled || nik.length < 16) return;
    const t = setTimeout(() => {
      customerApi
        .list(nik, 1, 5)
        .then((res) => setMatch((res.data || []).find((c: Customer) => c.nik === nik) || null))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [nik, enabled]);
  return match;
};

const inputCls =
  'w-full bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:border-blue-500 disabled:opacity-60';
const labelCls = 'text-[13px] font-semibold text-slate-700';

interface Props {
  value: NewCustomerData;
  onChange: (patch: Partial<NewCustomerData>) => void;
  disabled?: boolean;
  nikMatch?: Customer | null;
  /** Jika diisi, tampilkan tautan "pakai nasabah ini" saat NIK sudah terdaftar */
  onUseExisting?: (c: Customer) => void;
}

export const NewCustomerFields: React.FC<Props> = ({ value: v, onChange, disabled, nikMatch, onUseExisting }) => (
  <div className="space-y-3">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="space-y-1">
        <label className={labelCls}>NIK (16 digit)</label>
        <input value={v.nik} maxLength={16} inputMode="numeric" disabled={disabled}
          onChange={(e) => onChange({ nik: e.target.value.replace(/\D/g, '') })} placeholder="1371xxxxxxxxxxxx" className={inputCls} />
        {nikMatch && (
          onUseExisting ? (
            <button type="button" onClick={() => onUseExisting(nikMatch)} className="text-[12px] font-semibold text-amber-700 hover:underline cursor-pointer">
              NIK ini sudah terdaftar atas nama {nikMatch.full_name}. Klik untuk pakai nasabah ini →
            </button>
          ) : (
            <p className="text-[12px] font-semibold text-amber-700">NIK ini sudah terdaftar atas nama {nikMatch.full_name} ({nikMatch.customer_code}).</p>
          )
        )}
      </div>
      <div className="space-y-1">
        <label className={labelCls}>Nama Lengkap (sesuai KTP)</label>
        <input value={v.fullName} disabled={disabled} onChange={(e) => onChange({ fullName: e.target.value })} placeholder="Nama sesuai KTP" className={inputCls} />
      </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div className="space-y-1">
        <label className={labelCls}>Jenis Kelamin</label>
        <select value={v.gender} disabled={disabled} onChange={(e) => onChange({ gender: e.target.value })} className={`${inputCls} cursor-pointer`}>
          <option value="MALE">Laki-laki</option>
          <option value="FEMALE">Perempuan</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className={labelCls}>Nomor HP / WhatsApp</label>
        <input value={v.phone} disabled={disabled} onChange={(e) => onChange({ phone: e.target.value })} placeholder="08xxxxxxxxxx" className={inputCls} />
      </div>
      <div className="space-y-1">
        <label className={labelCls}>Pekerjaan</label>
        <input value={v.occupation} disabled={disabled} onChange={(e) => onChange({ occupation: e.target.value })} placeholder="Wiraswasta" className={inputCls} />
      </div>
    </div>
    <div className="space-y-1">
      <label className={labelCls}>Alamat</label>
      <input value={v.address} disabled={disabled} onChange={(e) => onChange({ address: e.target.value })} placeholder="Jl. ..., RT/RW, Kelurahan" className={inputCls} />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <UploadTile icon={IdCard} title="Foto KTP" accept="image/jpeg,image/png,image/webp" camera="photo" facing="environment"
        files={v.ktpFile ? [v.ktpFile] : []} onChange={(f) => onChange({ ktpFile: f[0] || null })} />
      <UploadTile icon={FileSignature} title="Foto Nasabah Memegang Form" accept="image/jpeg,image/png,image/webp" camera="photo" facing="user"
        files={v.formPhotoFile ? [v.formPhotoFile] : []} onChange={(f) => onChange({ formPhotoFile: f[0] || null })} />
    </div>
  </div>
);
