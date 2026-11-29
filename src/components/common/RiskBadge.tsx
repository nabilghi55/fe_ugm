import React from 'react';
import type { RiskStatus } from '../../types';

export const RISK_META: Record<RiskStatus, { label: string; cls: string; desc: string }> = {
  LANCAR: { label: 'LANCAR', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', desc: 'Nasabah normal' },
  PERINGATAN: { label: 'PERINGATAN', cls: 'bg-amber-100 text-amber-800 border-amber-300', desc: 'Boleh gadai, tapi perlu perhatian' },
  BLACKLIST: { label: 'BLACKLIST', cls: 'bg-rose-100 text-rose-800 border-rose-300', desc: 'Diblokir dari gadai baru' },
};

/** Badge status risiko nasabah. Arahkan kursor untuk melihat alasannya. */
export const RiskBadge: React.FC<{ status?: RiskStatus | string; note?: string }> = ({ status, note }) => {
  const meta = RISK_META[(status as RiskStatus) || 'LANCAR'] || RISK_META.LANCAR;
  return (
    <span
      title={note ? `Alasan: ${note}` : meta.desc}
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
};
