import React from 'react';
import type { PawnTransaction } from '../../types';
import { buildPeriods, fmtDate, MAX_EXTENSIONS, PERIOD_STATUS_META } from '../../utils/periods';

const formatIDR = (v: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);

/** Tabel periode & arus kas: Periode Awal + Perpanjangan 1–3, masing-masing 10 hari & biaya admin 10% pokok */
export const PeriodTimeline: React.FC<{ pawn: PawnTransaction }> = ({ pawn }) => {
  const periods = buildPeriods(pawn);
  const paid = periods.filter((p) => p.status === 'PAID' || p.status === 'CURRENT');
  const totalPaid = paid.reduce((n, p) => n + p.fee, 0);
  const used = pawn.extensions?.length || 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="font-semibold text-slate-800">Periode & Arus Kas Biaya Admin</span>
        <span className="text-slate-500">
          Perpanjangan dipakai <strong className="text-slate-800">{Math.min(used, MAX_EXTENSIONS)}/{MAX_EXTENSIONS}</strong>
          {used >= MAX_EXTENSIONS && <span className="ml-1 font-semibold text-rose-600">· batas habis, wajib pelunasan</span>}
        </span>
      </div>
      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="data-table min-w-[620px]">
          <colgroup>
            <col style={{ width: '20%' }} /><col style={{ width: '27%' }} /><col style={{ width: '16%' }} /><col style={{ width: '15%' }} /><col style={{ width: '22%' }} />
          </colgroup>
          <thead>
            <tr><th>Periode</th><th>Masa (10 hari)</th><th className="text-right">Biaya Admin</th><th>Status</th><th>Dibayar</th></tr>
          </thead>
          <tbody>
            {periods.map((p) => {
              const meta = PERIOD_STATUS_META[p.status];
              return (
                <tr key={`${p.index}-${p.start.toISOString()}`} className={p.status === 'DUE' ? 'bg-rose-50/60' : ''}>
                  <td className="font-semibold text-slate-800">{p.label}</td>
                  <td className="text-slate-600">{fmtDate(p.start)} – {fmtDate(p.end)}</td>
                  <td className="text-right tabular-nums">{formatIDR(p.fee)}</td>
                  <td><span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>{meta.label}</span></td>
                  <td className="text-[12px] text-slate-500">
                    {p.paidAt ? fmtDate(p.paidAt) : '-'}
                    {p.paymentNumber && <span className="block tabular-nums text-[11px] text-slate-400 truncate">{p.paymentNumber}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[13px]">
        <span className="text-slate-600">Total biaya admin sudah dibayar ({paid.length} periode)</span>
        <span className="tabular-nums font-semibold text-blue-700">{formatIDR(totalPaid)}</span>
      </div>
    </div>
  );
};
