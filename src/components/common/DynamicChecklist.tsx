import React, { useState } from 'react';
import { Plus, Trash2, RotateCcw } from 'lucide-react';

export interface ChecklistItem {
  item_name: string;
  status: 'GOOD' | 'FAIR' | 'POOR' | 'BROKEN';
  notes: string;
}

export const getCategoryPreset = (categoryName: string = ''): ChecklistItem[] => {
  const lower = categoryName.toLowerCase();
  if (lower.includes('emas') || lower.includes('gold') || lower.includes('perhiasan')) {
    return [
      { item_name: 'Uji Kadar Karat (XRF / Batu Uji)', status: 'GOOD', notes: '' },
      { item_name: 'Berat Timbangan Digital (Gram)', status: 'GOOD', notes: '' },
      { item_name: 'Cap / Stamp Produsen (Antam/UBPE)', status: 'GOOD', notes: '' },
      { item_name: 'Kejernihan / Fisik Bebas Cacat', status: 'GOOD', notes: '' },
      { item_name: 'Kuitansi & Sertifikat Original', status: 'GOOD', notes: '' },
    ];
  }
  if (lower.includes('phone') || lower.includes('hp') || lower.includes('smartphone')) {
    return [
      { item_name: 'Layar & LCD (Bebas Shadow/Dead Pixel)', status: 'GOOD', notes: '' },
      { item_name: 'Sensitivitas Touchscreen', status: 'GOOD', notes: '' },
      { item_name: 'Kamera Depan & Belakang', status: 'GOOD', notes: '' },
      { item_name: 'Kesehatan Baterai & Charging', status: 'GOOD', notes: '' },
      { item_name: 'Speaker & Microphone', status: 'GOOD', notes: '' },
      { item_name: 'WiFi, Bluetooth & Sinyal SIM', status: 'GOOD', notes: '' },
      { item_name: 'Keamanan (Fingerprint / Face ID)', status: 'GOOD', notes: '' },
      { item_name: 'Kondisi Casing & Bezel Fisik', status: 'GOOD', notes: '' },
      { item_name: 'Kesesuaian IMEI & Segel', status: 'GOOD', notes: '' },
    ];
  }
  if (lower.includes('laptop') || lower.includes('komputer') || lower.includes('pc')) {
    return [
      { item_name: 'Display & Layar Monitor', status: 'GOOD', notes: '' },
      { item_name: 'Keyboard & Trackpad / Mouse', status: 'GOOD', notes: '' },
      { item_name: 'Charger & Power Adapter Original', status: 'GOOD', notes: '' },
      { item_name: 'Daya Tahan Baterai', status: 'GOOD', notes: '' },
      { item_name: 'Port Output (USB / Type-C / HDMI)', status: 'GOOD', notes: '' },
      { item_name: 'Kekuatan Engsel / Hinge', status: 'GOOD', notes: '' },
      { item_name: 'WiFi, Audio & Webcam', status: 'GOOD', notes: '' },
      { item_name: 'Body Casing & Kemulusan', status: 'GOOD', notes: '' },
    ];
  }
  if (lower.includes('kamera') || lower.includes('camera')) {
    return [
      { item_name: 'Kondisi Sensor & Lensa Optik', status: 'GOOD', notes: '' },
      { item_name: 'Flash & Autofocus System', status: 'GOOD', notes: '' },
      { item_name: 'Tombol Shutter & Dial Controller', status: 'GOOD', notes: '' },
      { item_name: 'Layar LCD Flip / Viewfinder', status: 'GOOD', notes: '' },
      { item_name: 'Slot Memory Card Reader', status: 'GOOD', notes: '' },
      { item_name: 'Baterai & Charger Original', status: 'GOOD', notes: '' },
      { item_name: 'Body Casing & Rubber Grip', status: 'GOOD', notes: '' },
    ];
  }
  if (lower.includes('motor') || lower.includes('kendaraan') || lower.includes('mobil')) {
    return [
      { item_name: 'Kelengkapan Surat (STNK & BPKB)', status: 'GOOD', notes: '' },
      { item_name: 'Kesesuaian Nomor Rangka & Mesin', status: 'GOOD', notes: '' },
      { item_name: 'Kondisi Fisik Cat & Body', status: 'GOOD', notes: '' },
      { item_name: 'Kelistrikan, Starter & Lampu', status: 'GOOD', notes: '' },
      { item_name: 'Performa Mesin & Oli', status: 'GOOD', notes: '' },
      { item_name: 'Kondisi Rem & Ketebalan Ban', status: 'GOOD', notes: '' },
    ];
  }
  return [
    { item_name: 'Kondisi Fisik Utama', status: 'GOOD', notes: '' },
    { item_name: 'Kelengkapan Aksesoris / Bawaan', status: 'GOOD', notes: '' },
    { item_name: 'Segel Garansi / Pabrik', status: 'GOOD', notes: '' },
    { item_name: 'Fungsi Operasional Utama', status: 'GOOD', notes: '' },
  ];
};

interface Props {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  categoryName?: string;
}

export const DynamicChecklist: React.FC<Props> = ({ items, onChange, categoryName = '' }) => {
  const [newItemName, setNewItemName] = useState('');

  const updateItem = (index: number, patch: Partial<ChecklistItem>) => {
    onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const handleAddItem = () => {
    if (!newItemName.trim()) return;
    onChange([...items, { item_name: newItemName.trim(), status: 'GOOD', notes: '' }]);
    setNewItemName('');
  };

  const handleRemoveItem = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const statusOptions: { value: ChecklistItem['status']; label: string; color: string }[] = [
    { value: 'GOOD', label: 'Baik', color: 'text-blue-700 bg-blue-50 border-blue-200' },
    { value: 'FAIR', label: 'Cukup', color: 'text-sky-700 bg-sky-50 border-sky-200' },
    { value: 'POOR', label: 'Kurang', color: 'text-amber-700 bg-amber-50 border-amber-200' },
    { value: 'BROKEN', label: 'Rusak', color: 'text-rose-700 bg-rose-50 border-rose-200' },
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between">
        <label className="text-[13px] font-semibold text-slate-700">Checklist Kondisi Barang</label>
        <button
          type="button"
          onClick={() => onChange(getCategoryPreset(categoryName))}
          className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-blue-700 cursor-pointer"
          title="Kembalikan ke daftar standar kategori ini"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      <div className="rounded-md border border-slate-200 divide-y divide-slate-100">
        {items.length === 0 && (
          <p className="px-3 py-3 text-[13px] text-slate-400 text-center">Belum ada poin pemeriksaan.</p>
        )}
        {items.map((item, idx) => {
          const current = statusOptions.find((o) => o.value === item.status) ?? statusOptions[0];
          return (
            <div key={idx} className="group grid grid-cols-1 md:grid-cols-[1fr_7rem_1fr_1.5rem] items-center gap-2 px-3 py-2">
              <span className="text-[13px] text-slate-800">{item.item_name}</span>
              <select
                value={item.status}
                onChange={(e) => updateItem(idx, { status: e.target.value as ChecklistItem['status'] })}
                className={`w-full rounded-lg border px-2 py-1 text-[13px] font-semibold cursor-pointer focus:outline-none ${current.color}`}
              >
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Catatan (opsional)"
                value={item.notes}
                onChange={(e) => updateItem(idx, { notes: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => handleRemoveItem(idx)}
                className="justify-self-end p-1 rounded-md text-slate-300 md:opacity-0 group-hover:opacity-100 hover:text-rose-600 cursor-pointer transition"
                title="Hapus poin"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}

        {/* Tambah poin custom */}
        <div className="flex items-center gap-2 px-3 py-2">
          <Plus className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddItem();
              }
            }}
            placeholder="Tambah poin lain, lalu tekan Enter"
            className="flex-1 bg-transparent text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none"
          />
          {newItemName.trim() && (
            <button type="button" onClick={handleAddItem} className="text-[13px] font-semibold text-blue-700 hover:text-blue-800 cursor-pointer">
              Tambah
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
