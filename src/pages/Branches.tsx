import React, { useEffect, useState } from 'react';
import { Building2, MapPin, Phone } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { branchApi, BranchSummary } from '../services/endpoints';
import { useRefreshOnActivate } from '../utils/dataSync';

const formatIDR = (v: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);

export const Branches: React.FC = () => {
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    branchApi
      .list()
      .then(setBranches)
      .catch((e) => setError(e.response?.data?.message || e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useRefreshOnActivate(load);

  const total = branches.reduce(
    (t, b) => ({ loans: t.loans + b.active_loans, out: t.out + b.outstanding, items: t.items + b.items_stored, staff: t.staff + b.staff_count }),
    { loans: 0, out: 0, items: 0, staff: 0 }
  );

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cabang</h1>
        <p className="text-xs text-slate-500">Posisi setiap cabang saat ini, dihitung langsung dari data transaksi</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Cabang', String(branches.length)],
          ['Gadai aktif', String(total.loans)],
          ['Pinjaman berjalan', formatIDR(total.out)],
          ['Barang di gudang', `${total.items} unit`],
        ].map(([k, v]) => (
          <Card key={k} className="p-4 bg-white border border-slate-200">
            <p className="text-xs text-slate-500">{k}</p>
            <p className="text-xl font-extrabold text-slate-900">{v}</p>
          </Card>
        ))}
      </div>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</p>}
      {loading && <p className="text-xs text-slate-400">Memuat...</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {branches.map((b) => (
          <Card key={b.id} className="space-y-3 bg-white border border-slate-200 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{b.name}</p>
                  <p className="text-[10px] font-mono text-slate-400">{b.code}</p>
                </div>
              </div>
              <span className={`text-[10px] font-bold ${b.is_active ? 'text-emerald-700' : 'text-slate-400'}`}>{b.is_active ? 'AKTIF' : 'NONAKTIF'}</span>
            </div>
            <div className="space-y-1 text-[11px] text-slate-600">
              {b.address && <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />{b.address}</p>}
              {b.phone && <p className="flex items-center gap-1.5"><Phone className="h-3 w-3 text-slate-400" />{b.phone}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
              <div><span className="block text-[10px] text-slate-400">Pegawai aktif</span><strong>{b.staff_count}</strong></div>
              <div><span className="block text-[10px] text-slate-400">Gadai aktif</span><strong>{b.active_loans}</strong></div>
              <div><span className="block text-[10px] text-slate-400">Pinjaman berjalan</span><strong className="font-mono">{formatIDR(b.outstanding)}</strong></div>
              <div><span className="block text-[10px] text-slate-400">Barang di gudang</span><strong>{b.items_stored} unit</strong></div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
