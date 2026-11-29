import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { reportApi, paymentApi, pawnApi, ReportSummary } from '../services/endpoints';
import { useRefreshOnActivate } from '../utils/dataSync';
import { downloadCsv } from '../utils/csv';
import type { PawnTransaction } from '../types';
import { currentPeriodLabel } from '../utils/periods';

const formatIDR = (v: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const Reports: React.FC = () => {
  const today = new Date();
  const [from, setFrom] = useState(isoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(isoDate(today));
  const [rep, setRep] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    reportApi
      .summary(from, to)
      .then(setRep)
      .catch((e) => setError(e.response?.data?.message || e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, [from, to]);
  useRefreshOnActivate(load);

  const exportBranches = () =>
    rep && downloadCsv(`rekap_cabang_${from}_${to}.csv`, [
      ['Kode', 'Cabang', 'Pencairan', 'Pendapatan Admin Awal', 'Pendapatan Perpanjangan', 'Total Pendapatan', 'Pinjaman Berjalan', 'Barang di Gudang'],
      ...rep.branches.map((b) => [b.code, b.name, b.disbursed, b.admin_income, b.fee_income, b.total_income, b.outstanding, b.items_stored]),
      ['', 'TOTAL', rep.total_disbursed, '', '', rep.total_income, rep.total_outstanding, rep.total_items_stored],
    ]);

  const exportPeriods = () =>
    rep && downloadCsv(`pendapatan_per_periode_${from}_${to}.csv`, [
      ['Periode', 'Jumlah Transaksi', 'Pendapatan Admin'],
      ...rep.period_income.map((p) => [p.label, p.count, p.amount]),
      ['TOTAL', rep.period_income.reduce((n, p) => n + p.count, 0), rep.period_income.reduce((n, p) => n + p.amount, 0)],
    ]);

  const exportDaily = () =>
    rep && downloadCsv(`arus_kas_${from}_${to}.csv`, [['Tanggal', 'Pencairan', 'Pembayaran Masuk'], ...rep.daily.map((d) => [d.day, d.disbursed, d.collected])]);

  const exportTransactions = async () => {
    setExporting('trx');
    try {
      const res = await pawnApi.list('', '', 1, 5000);
      const start = new Date(from + 'T00:00:00');
      const end = new Date(to + 'T23:59:59');
      const rows = (res.data || []).filter((p: PawnTransaction) => {
        const d = new Date(p.loan_date);
        return d >= start && d <= end;
      });
      downloadCsv(`transaksi_${from}_${to}.csv`, [
        ['No Transaksi', 'Tanggal Akad', 'Jatuh Tempo', 'Periode', 'Nasabah', 'NIK', 'Barang', 'Cabang', 'Pokok', 'Admin per Periode', 'Status'],
        ...rows.map((p: PawnTransaction) => [
          p.pawn_number, p.loan_date?.slice(0, 10), p.due_date?.slice(0, 10), currentPeriodLabel(p), p.customer?.full_name, p.customer?.nik,
          p.appraisal?.asset ? `${p.appraisal.asset.brand} ${p.appraisal.asset.model}` : '', p.branch?.name, p.principal_amount, p.administration_fee, p.status,
        ]),
      ]);
    } finally {
      setExporting('');
    }
  };

  const exportPayments = async () => {
    setExporting('pay');
    try {
      const res = await paymentApi.list(from, to, 1, 5000);
      downloadCsv(`pembayaran_${from}_${to}.csv`, [
        ['No Bayar', 'Tanggal', 'No Transaksi', 'Nasabah', 'Jenis / Periode', 'Pokok', 'Biaya Admin', 'Denda', 'Total', 'Metode'],
        ...(res.data || []).map((r) => [r.payment_number, r.created_at.slice(0, 10), r.pawn_number, r.customer_name,
          r.payment_type === 'EXTENSION_PAYMENT' ? `Perpanjangan ke-${r.extension_numbers}` : r.payment_type === 'FULL_PAYOFF' ? (r.extension_numbers ? `Pelunasan (+ periode telat ${r.extension_numbers})` : 'Pelunasan') : r.payment_type,
          r.principal_paid, r.admin_paid + r.interest_paid, r.penalty_paid, r.total_amount, r.payment_method]),
      ]);
    } finally {
      setExporting('');
    }
  };

  const maxDaily = Math.max(1, ...(rep?.daily || []).map((d) => Math.max(d.disbursed, d.collected)));
  const totalCat = (rep?.categories || []).reduce((n, c) => n + c.count, 0);

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Laporan & Rekap</h1>
          <p className="text-xs text-slate-500">Semua angka dihitung langsung dari transaksi yang tercatat</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2" />
          <span className="text-slate-400">s/d</span>
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2" />
        </div>
      </div>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Pencairan (periode)', formatIDR(rep?.total_disbursed || 0)],
          ['Pendapatan (periode)', formatIDR(rep?.total_income || 0)],
          ['Pinjaman berjalan (saat ini)', formatIDR(rep?.total_outstanding || 0)],
          ['Barang di gudang (saat ini)', `${rep?.total_items_stored || 0} unit`],
        ].map(([k, v]) => (
          <Card key={k} className="p-4 bg-white border border-slate-200">
            <p className="text-xs text-slate-500">{k}</p>
            <p className="text-xl font-extrabold text-slate-900">{loading ? '…' : v}</p>
          </Card>
        ))}
      </div>

      {/* Pendapatan per periode 10 hari */}
      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Pendapatan per Periode</h3>
            <p className="text-[11px] text-slate-500">Biaya admin 10% pokok: periode awal (saat pencairan) dan tiap perpanjangan 10 hari</p>
          </div>
          <button onClick={exportPeriods} disabled={!rep} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table min-w-[560px]">
            <colgroup><col style={{ width: '46%' }} /><col style={{ width: '22%' }} /><col style={{ width: '32%' }} /></colgroup>
            <thead><tr><th>Periode</th><th className="text-right">Jumlah Transaksi</th><th className="text-right">Pendapatan Admin</th></tr></thead>
            <tbody>
              {(rep?.period_income || []).map((p) => (
                <tr key={p.period}>
                  <td className="font-semibold text-slate-800">{p.label}</td>
                  <td className="text-right">{p.count}</td>
                  <td className="text-right font-mono font-bold text-emerald-700">{formatIDR(p.amount)}</td>
                </tr>
              ))}
              {rep && (
                <tr>
                  <td className="font-bold text-slate-900">Total</td>
                  <td className="text-right font-bold">{rep.period_income.reduce((n, p) => n + p.count, 0)}</td>
                  <td className="text-right font-mono font-black text-slate-900">{formatIDR(rep.period_income.reduce((n, p) => n + p.amount, 0))}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Rekap per cabang */}
      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-800">Rekap per Cabang</h3>
          <button onClick={exportBranches} disabled={!rep} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table min-w-[900px]">
            <colgroup>
              <col style={{ width: '22%' }} /><col style={{ width: '13%' }} /><col style={{ width: '13%' }} /><col style={{ width: '13%' }} />
              <col style={{ width: '13%' }} /><col style={{ width: '14%' }} /><col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr><th>Cabang</th><th className="text-right">Pencairan</th><th className="text-right">Admin Awal</th><th className="text-right">Perpanjangan</th><th className="text-right">Total Pendapatan</th><th className="text-right">Pinjaman Berjalan</th><th className="text-right">Gudang</th></tr>
            </thead>
            <tbody>
              {(rep?.branches || []).map((b) => (
                <tr key={b.code}>
                  <td><span className="font-semibold text-slate-800">{b.name}</span><span className="block text-[10px] font-mono text-slate-400">{b.code}</span></td>
                  <td className="text-right font-mono">{formatIDR(b.disbursed)}</td>
                  <td className="text-right font-mono">{formatIDR(b.admin_income)}</td>
                  <td className="text-right font-mono">{formatIDR(b.fee_income)}</td>
                  <td className="text-right font-mono font-bold text-emerald-700">{formatIDR(b.total_income)}</td>
                  <td className="text-right font-mono">{formatIDR(b.outstanding)}</td>
                  <td className="text-right">{b.items_stored} unit</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Arus kas harian */}
        <Card className="lg:col-span-2 space-y-3 bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">Arus Kas Harian</h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-orange-600" />Pencairan</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-600" />Pembayaran masuk</span>
              <button onClick={exportDaily} disabled={!rep} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer">
                <Download className="h-3 w-3" /> CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <div className="flex min-w-full items-stretch gap-[3px] border-b border-slate-300" style={{ minWidth: `${(rep?.daily.length || 0) * 22}px` }}>
              {(rep?.daily || []).map((d) => {
                const short = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt` : `${Math.round(v / 1000)}rb`);
                return (
                  <div key={d.day} className="flex h-48 min-w-[18px] flex-1 items-end gap-[2px]" title={`${d.day}\nPencairan ${formatIDR(d.disbursed)}\nPembayaran ${formatIDR(d.collected)}`}>
                    {[
                      { v: d.disbursed, cls: 'bg-orange-600', txt: 'text-orange-700' },
                      { v: d.collected, cls: 'bg-emerald-600', txt: 'text-emerald-700' },
                    ].map((bar, i) => (
                      <div key={i} className="relative flex h-full flex-1 flex-col justify-end">
                        {bar.v > 0 && (
                          <span className={`mx-auto mb-1 whitespace-nowrap text-[9px] font-bold leading-none [writing-mode:vertical-rl] rotate-180 ${bar.txt}`}>{short(bar.v)}</span>
                        )}
                        <div className={`rounded-t ${bar.cls}`} style={{ height: `${(bar.v / maxDaily) * 72}%` }} />
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="flex gap-[3px] pt-1" style={{ minWidth: `${(rep?.daily.length || 0) * 22}px` }}>
              {(rep?.daily || []).map((d, i) => (
                <span key={d.day} className="min-w-[18px] flex-1 text-center text-[9px] text-slate-400">
                  {i === 0 || new Date(d.day).getDate() === 1 || i % 5 === 0 || i === (rep?.daily.length || 0) - 1 ? new Date(d.day + 'T00:00:00').getDate() : ''}
                </span>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-400">Angka di bawah batang = tanggal. Arahkan kursor ke batang untuk rincian per hari.</p>
        </Card>

        {/* Komposisi agunan */}
        <Card className="space-y-3 bg-white border border-slate-200 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800">Komposisi Agunan Aktif</h3>
          {(rep?.categories || []).length === 0 && <p className="text-xs text-slate-400">Belum ada gadai aktif.</p>}
          {(rep?.categories || []).map((c) => (
            <div key={c.category} className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">{c.category}</span>
                <span className="text-slate-500">{c.count} unit · {formatIDR(c.principal)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${(c.count / (totalCat || 1)) * 100}%` }} />
              </div>
            </div>
          ))}
        </Card>
      </div>

      {/* Export data mentah */}
      <Card className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 shadow-sm">
        <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
        <span className="text-xs font-semibold text-slate-800">Download data periode ini (CSV, buka di Excel):</span>
        <button onClick={exportTransactions} disabled={!!exporting} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer">
          {exporting === 'trx' ? 'Menyiapkan...' : 'Daftar Transaksi'}
        </button>
        <button onClick={exportPayments} disabled={!!exporting} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer">
          {exporting === 'pay' ? 'Menyiapkan...' : 'Daftar Pembayaran'}
        </button>
      </Card>
    </div>
  );
};
