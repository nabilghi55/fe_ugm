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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Jatuh Tempo</h1>
          <p className="text-[13px] text-slate-500">
            Siklus gadai {CYCLE_DAYS} hari. Pengingat muncul mulai H-{REMIND_BEFORE_DAYS} sebelum jatuh tempo, di setiap siklus perpanjangan.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-2 rounded-md bg-white border border-slate-200 text-slate-700 text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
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
            className={`text-left rounded-lg border bg-white p-4 transition-colors cursor-pointer ${
              filter === s.key ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <p className="text-[13px] text-slate-500">{s.label}</p>
            <p className={`mt-1 text-[22px] font-semibold ${s.color}`}>{counts[s.key]}</p>
          </button>
        ))}
      </div>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200">
        <div className="overflow-x-auto">
          <table className="data-table sticky-actions min-w-[1000px]">
            <colgroup>
            <col style={{ width: '212px' }} />
            <col />
            <col />
            <col style={{ width: '140px' }} />
            <col style={{ width: '130px' }} />
            <col style={{ width: '250px' }} />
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
                    <span className="tabular-nums font-semibold text-slate-900 block">{r.pawn.pawn_number}</span>
                    <span className="text-[12px] text-slate-500">
                      {currentPeriodLabel(r.pawn)}
                      {r.extensionCount >= MAX_EXTENSIONS && <span className="ml-1 font-semibold text-rose-600">· wajib lunas</span>}
                    </span>
                  </td>
                  <td>
                    <span className="font-semibold text-slate-900 block">{r.pawn.customer?.full_name || '-'}</span>
                    <span className="text-[12px] text-slate-500 tabular-nums">{r.pawn.customer?.phone || '-'}</span>
                  </td>
                  <td className="font-medium text-slate-800">{r.assetName}</td>
                  <td className="tabular-nums">
                    <span className="block font-semibold text-slate-900">{formatIDR(r.pawn.principal_amount)}</span>
                    <span className="text-[12px] text-rose-700">{formatIDR(r.extensionFee)}</span>
                  </td>
                  <td>
                    <span className="block text-slate-800">{formatDate(r.pawn.due_date)}</span>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${levelStyle[r.level].badge}`}>
                      {levelText(r)}
                    </span>
                  </td>
                  <td className="text-right [&>*]:m-0.5">
                    <button
                      type="button"
                      disabled={!r.pawn.customer?.phone}
                      onClick={() => openWhatsApp(r.pawn.customer?.phone || '', buildReminderMessage(r))}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WA Nasabah
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/pawn-transactions/${r.pawn.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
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
