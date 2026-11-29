import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { paymentApi, PaymentRow } from '../services/endpoints';
import { useRefreshOnActivate } from '../utils/dataSync';
import { downloadCsv } from '../utils/csv';

const TYPE_LABEL: Record<string, string> = {
  EXTENSION_PAYMENT: 'Perpanjangan',
  INTEREST_PAYMENT: 'Bayar Biaya',
  FULL_PAYOFF: 'Pelunasan',
  PARTIAL_PAYMENT: 'Cicilan Pokok',
};
/** Label jenis + periode, mis. "Perpanjangan ke-2" atau "Pelunasan (+ periode telat 3)" */
const kindLabel = (r: { payment_type: string; extension_numbers: string }) => {
  if (r.payment_type === 'EXTENSION_PAYMENT') return `Perpanjangan ke-${r.extension_numbers || '?'}`;
  if (r.payment_type === 'FULL_PAYOFF') return r.extension_numbers ? `Pelunasan (+ periode telat ${r.extension_numbers})` : 'Pelunasan';
  return TYPE_LABEL[r.payment_type] || r.payment_type;
};
const formatIDR = (v: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const Payments: React.FC = () => {
  const navigate = useNavigate();
  const today = new Date();
  const [from, setFrom] = useState(isoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(isoDate(today));
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('ALL');
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    paymentApi
      .list(from, to, 1, 5000)
      .then((res) => setRows(res.data || []))
      .catch((e) => setError(e.response?.data?.message || e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, [from, to]);
  useRefreshOnActivate(load);

  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (q && ![r.payment_number, r.pawn_number, r.customer_name].some((v) => (v || '').toLowerCase().includes(q))) return false;
    if (kind === 'PAYOFF') return r.payment_type === 'FULL_PAYOFF';
    if (kind.startsWith('EXT')) return r.payment_type === 'EXTENSION_PAYMENT' && (kind === 'EXT' || r.extension_numbers.split(',').includes(kind.slice(3)));
    return true;
  });
  const total = shown.reduce((n, r) => n + r.total_amount, 0);

  const exportCsv = () =>
    downloadCsv(`pembayaran_${from}_${to}.csv`, [
      ['No Bayar', 'Tanggal', 'No Transaksi', 'Nasabah', 'Jenis', 'Pokok', 'Biaya/Bunga', 'Admin', 'Denda', 'Simpan', 'Total', 'Metode'],
      ...shown.map((r) => [
        r.payment_number, new Date(r.created_at).toLocaleString('id-ID'), r.pawn_number, r.customer_name, kindLabel(r),
        r.principal_paid, r.interest_paid, r.admin_paid, r.penalty_paid, r.storage_paid, r.total_amount, r.payment_method,
      ]),
    ]);

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Riwayat Pembayaran</h1>
          <p className="text-xs text-slate-500">Semua perpanjangan, pelunasan, dan cicilan yang tercatat di sistem</p>
        </div>
        <button
          onClick={exportCsv}
          disabled={shown.length === 0}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white px-4 py-2.5 rounded-xl flex items-center gap-2 text-xs font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" /> Download Excel (CSV)
        </button>
      </div>

      <Card className="p-4 grid grid-cols-1 md:grid-cols-5 gap-3 bg-white border border-slate-200 shadow-sm text-xs">
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 cursor-pointer">
          <option value="ALL">Semua jenis</option>
          <option value="EXT">Semua perpanjangan</option>
          <option value="EXT1">Perpanjangan ke-1</option>
          <option value="EXT2">Perpanjangan ke-2</option>
          <option value="EXT3">Perpanjangan ke-3</option>
          <option value="PAYOFF">Pelunasan</option>
        </select>
        <div className="md:col-span-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
          <Search className="w-4 h-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari no bayar, no transaksi, atau nama nasabah..."
            className="w-full bg-transparent py-2 focus:outline-none" />
        </div>
        <label className="flex items-center gap-2"><span className="text-slate-500 shrink-0">Dari</span>
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2" />
        </label>
        <label className="flex items-center gap-2"><span className="text-slate-500 shrink-0">s/d</span>
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2" />
        </label>
      </Card>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[1000px]">
            <colgroup>
              <col style={{ width: '15%' }} /><col style={{ width: '13%' }} /><col style={{ width: '17%' }} /><col style={{ width: '17%' }} />
              <col style={{ width: '12%' }} /><col style={{ width: '14%' }} /><col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>No Bayar</th><th>Tanggal</th><th>Transaksi</th><th>Nasabah</th><th>Jenis</th><th className="text-right">Total</th><th>Bukti</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono font-bold text-emerald-700 truncate" title={r.payment_number}>{r.payment_number}</td>
                  <td className="text-slate-500 text-[11px]">{new Date(r.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>
                    <button onClick={() => navigate(`/pawn-transactions/${r.pawn_id}`)} className="font-mono text-slate-700 hover:text-emerald-700 hover:underline cursor-pointer truncate max-w-full" title={r.pawn_number}>
                      {r.pawn_number}
                    </button>
                  </td>
                  <td className="font-semibold text-slate-800 truncate">{r.customer_name || '-'}</td>
                  <td>{kindLabel(r)}<span className="block text-[10px] text-slate-400">{r.payment_method}</span></td>
                  <td className="text-right font-mono font-bold text-slate-900">
                    {formatIDR(r.total_amount)}
                    <span className="block text-[10px] font-normal text-slate-400">
                      {[r.principal_paid && `pokok ${formatIDR(r.principal_paid)}`, r.interest_paid && `biaya ${formatIDR(r.interest_paid)}`, r.admin_paid && `admin ${formatIDR(r.admin_paid)}`, r.penalty_paid && `denda ${formatIDR(r.penalty_paid)}`].filter(Boolean).join(' · ')}
                    </span>
                  </td>
                  <td>
                    {r.receipt_printed_at ? (
                      <span className="text-[11px] text-emerald-700 font-semibold">Dicetak</span>
                    ) : (
                      <span className="text-[11px] text-orange-700 font-semibold">Belum dicetak</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && shown.length === 0 && (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400">{error || 'Belum ada pembayaran pada periode ini.'}</td></tr>
              )}
              {loading && <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400">Memuat...</td></tr>}
            </tbody>
          </table>
        </div>
        {shown.length > 0 && (
          <div className="flex justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <span className="text-slate-600">{shown.length} pembayaran</span>
            <span className="font-bold text-slate-900">Total diterima: <span className="font-mono">{formatIDR(total)}</span></span>
          </div>
        )}
      </Card>
    </div>
  );
};
