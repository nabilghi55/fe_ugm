import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, RefreshCw, BellRing, CalendarClock, AlertTriangle, ArrowRight } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { currentPeriodLabel, MAX_EXTENSIONS } from '../utils/periods';
import { useRefreshOnActivate } from '../utils/dataSync';
import {
  CYCLE_DAYS,
  REMIND_BEFORE_DAYS,
  DueReminder,
  ReminderLevel,
  buildReminderMessage,
  fetchDueReminders,
  openWhatsApp,
} from '../utils/dueReminders';

const formatIDR = (val: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

const formatDate = (s: string) =>
  new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });

const levelStyle: Record<ReminderLevel, { row: string; badge: string }> = {
  OVERDUE: { row: 'bg-rose-50/70 border-l-4 border-l-rose-500', badge: 'bg-rose-600 text-white' },
  TODAY: { row: 'bg-amber-50/70 border-l-4 border-l-amber-500', badge: 'bg-amber-500 text-white' },
  SOON: { row: 'border-l-4 border-l-sky-400', badge: 'bg-sky-100 text-sky-800' },
};

const levelText = (r: DueReminder) =>
  r.level === 'OVERDUE' ? `Lewat ${Math.abs(r.daysToDue)} hari` : r.level === 'TODAY' ? 'Jatuh tempo hari ini' : `H-${r.daysToDue}`;

export const Overdue: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<DueReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | ReminderLevel>('ALL');

  const load = () => {
    setLoading(true);
    fetchDueReminders()
      .then(setItems)
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);
  useRefreshOnActivate(load);

  const counts = useMemo(
    () => ({
      OVERDUE: items.filter((i) => i.level === 'OVERDUE').length,
      TODAY: items.filter((i) => i.level === 'TODAY').length,
      SOON: items.filter((i) => i.level === 'SOON').length,
    }),
    [items]
  );

  const shown = filter === 'ALL' ? items : items.filter((i) => i.level === filter);

  const summary: { key: ReminderLevel; label: string; color: string }[] = [
    { key: 'OVERDUE', label: 'Lewat jatuh tempo', color: 'text-rose-700' },
    { key: 'TODAY', label: 'Jatuh tempo hari ini', color: 'text-amber-700' },
    { key: 'SOON', label: `Segera (H-1 s/d H-${REMIND_BEFORE_DAYS})`, color: 'text-sky-700' },
  ];

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pengingat Jatuh Tempo & Perpanjangan</h1>
          <p className="text-xs text-slate-500">
            Siklus gadai {CYCLE_DAYS} hari. Pengingat muncul mulai H-{REMIND_BEFORE_DAYS} sebelum jatuh tempo, di setiap siklus perpanjangan.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </button>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {summary.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setFilter(filter === s.key ? 'ALL' : s.key)}
            className={`text-left rounded-2xl border bg-white p-4 transition-colors cursor-pointer ${
              filter === s.key ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className={`text-2xl font-extrabold ${s.color}`}>{counts[s.key]}</p>
          </button>
        ))}
      </div>

      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
        <p>
          Tiap perpanjangan +{CYCLE_DAYS} hari dengan biaya admin 10% dari pokok, maksimal {MAX_EXTENSIONS}x. Klik{' '}
          <strong>WA Nasabah</strong> untuk mengirim pengingat, atau <strong>Proses</strong> untuk membuka transaksi dan memproses
          perpanjangan/pelunasan.
        </p>
      </div>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table sticky-actions min-w-[1000px]">
            <colgroup>
            <col style={{ width: '15%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '22%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>No Transaksi</th>
                <th>Nasabah</th>
                <th>Barang</th>
                <th>Pokok / Admin 10%</th>
                <th>Jatuh Tempo</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.pawn.id} className={levelStyle[r.level].row}>
                  <td>
                    <span className="font-mono font-bold text-slate-900 block">{r.pawn.pawn_number}</span>
                    <span className="text-[11px] text-slate-500">
                      {currentPeriodLabel(r.pawn)}
                      {r.extensionCount >= MAX_EXTENSIONS && <span className="ml-1 font-semibold text-rose-600">· wajib lunas</span>}
                    </span>
                  </td>
                  <td>
                    <span className="font-semibold text-slate-900 block">{r.pawn.customer?.full_name || '-'}</span>
                    <span className="text-[11px] text-slate-500 font-mono">{r.pawn.customer?.phone || '-'}</span>
                  </td>
                  <td className="font-medium text-slate-800">{r.assetName}</td>
                  <td className="font-mono">
                    <span className="block font-semibold text-slate-900">{formatIDR(r.pawn.principal_amount)}</span>
                    <span className="text-[11px] text-rose-700">{formatIDR(r.extensionFee)}</span>
                  </td>
                  <td>
                    <span className="block text-slate-800">{formatDate(r.pawn.due_date)}</span>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${levelStyle[r.level].badge}`}>
                      {levelText(r)}
                    </span>
                  </td>
                  <td className="text-right [&>*]:m-0.5">
                    <button
                      type="button"
                      disabled={!r.pawn.customer?.phone}
                      onClick={() => openWhatsApp(r.pawn.customer?.phone || '', buildReminderMessage(r))}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WA Nasabah
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/pawn-transactions/${r.pawn.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      Proses
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <BellRing className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                    Tidak ada gadai yang perlu diingatkan saat ini.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <CalendarClock className="w-6 h-6 mx-auto mb-2 text-slate-300 animate-pulse" />
                    Memuat data jatuh tempo...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
