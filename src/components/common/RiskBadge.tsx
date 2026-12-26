import React from 'react';
import type { RiskStatus } from '../../types';

export const RISK_META: Record<RiskStatus, { label: string; cls: string; desc: string }> = {
  LANCAR: { label: 'Lancar', cls: 'bg-green-50 text-green-700', desc: 'Nasabah normal' },
  PERINGATAN: { label: 'Peringatan', cls: 'bg-amber-50 text-amber-700', desc: 'Boleh gadai, tapi perlu perhatian' },
  BLACKLIST: { label: 'Blacklist', cls: 'bg-red-50 text-red-700', desc: 'Diblokir dari gadai baru' },
};

/** Badge status risiko nasabah. Arahkan kursor untuk melihat alasannya. */
export const RiskBadge: React.FC<{ status?: RiskStatus | string; note?: string }> = ({ status, note }) => {
  const meta = RISK_META[(status as RiskStatus) || 'LANCAR'] || RISK_META.LANCAR;
  return (
    <span
      title={note ? `Alasan: ${note}` : meta.desc}
      className={`inline-flex items-center rounded px-2 py-0.5 text-[12px] font-medium ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
};
