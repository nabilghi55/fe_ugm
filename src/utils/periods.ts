import type { PawnTransaction } from '../types';

/**
 * Skema periode gadai klien:
 *   Periode awal 10 hari  -> biaya admin 10% pokok (dipotong saat pencairan)
 *   Perpanjangan 1, 2, 3  -> masing-masing +10 hari, biaya admin 10% pokok
 */
export const PERIOD_DAYS = 10;
export const MAX_EXTENSIONS = 3;

export type PeriodStatus = 'PAID' | 'CURRENT' | 'DUE' | 'UPCOMING' | 'NOT_USED' | 'PENDING';

export interface PawnPeriod {
  index: number; // 0 = awal, 1..3 = perpanjangan, >3 = telat di atas batas
  label: string;
  start: Date;
  end: Date;
  fee: number;
  status: PeriodStatus;
  paidAt?: string;
  paymentNumber?: string;
}

const DISBURSED = ['ACTIVE', 'DUE_SOON', 'OVERDUE', 'EXTENDED', 'PAID', 'READY_FOR_RELEASE', 'RELEASED', 'DEFAULTED', 'AUCTION_READY', 'AUCTIONED'];
const CLOSED = ['PAID', 'READY_FOR_RELEASE', 'RELEASED', 'CANCELLED', 'AUCTIONED'];

const day = (s: string | Date) => {
  const d = new Date(s);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const periodFee = (p: PawnTransaction) => p.administration_fee || Math.round(p.principal_amount * 0.1);

export const periodName = (i: number) =>
  i === 0 ? 'Periode Awal' : i <= MAX_EXTENSIONS ? `Perpanjangan ${i}` : `Telat (periode ke-${i + 1})`;

/** Label singkat periode yang sedang berjalan, mis. "Awal" atau "Perpanjangan 2/3" */
export const currentPeriodLabel = (p: PawnTransaction) => {
  const n = p.extensions?.length || 0;
  return n === 0 ? 'Periode Awal' : n <= MAX_EXTENSIONS ? `Perpanjangan ${n}/${MAX_EXTENSIONS}` : `Lewat batas (${n}x)`;
};

/** Susun semua periode (yang sudah dibayar + yang masih tersedia) untuk satu transaksi */
export const buildPeriods = (p: PawnTransaction, today = new Date()): PawnPeriod[] => {
  const now = day(today);
  const fee = periodFee(p);
  const exts = [...(p.extensions || [])].sort((a, b) => a.extension_number - b.extension_number);
  const payments = p.payments || [];
  const disbursed = DISBURSED.includes(p.status);
  const closed = CLOSED.includes(p.status);

  const loanStart = day(p.loan_date);
  const firstDue = exts.length ? day(exts[0].old_due_date) : day(p.due_date);
  const periods: PawnPeriod[] = [
    {
      index: 0,
      label: periodName(0),
      start: loanStart,
      end: firstDue,
      fee: p.administration_fee || fee,
      status: disbursed ? 'PAID' : 'PENDING',
      paidAt: p.disbursement?.processed_at || (disbursed ? p.approved_at : undefined),
      paymentNumber: disbursed ? 'Dipotong saat pencairan' : undefined,
    },
  ];
  exts.forEach((e) => {
    periods.push({
      index: e.extension_number,
      label: periodName(e.extension_number),
      start: day(e.old_due_date),
      end: day(e.new_due_date),
      fee: e.admin_fee_paid,
      status: 'PAID',
      paidAt: e.created_at,
      paymentNumber: payments.find((pay) => pay.id === e.payment_id)?.payment_number,
    });
  });
  // Perpanjangan yang belum dipakai (sampai batas 3x)
  let cursor = day(p.due_date);
  for (let i = exts.length + 1; i <= MAX_EXTENSIONS; i++) {
    const start = cursor;
    const end = addDays(start, PERIOD_DAYS);
    periods.push({
      index: i,
      label: periodName(i),
      start,
      end,
      fee,
      status: closed || !disbursed || p.status === 'AUCTION_READY' ? 'NOT_USED' : now >= start ? 'DUE' : 'UPCOMING',
    });
    cursor = end;
  }
  // Tandai periode berbayar yang sedang berjalan hari ini
  if (!closed) {
    periods.forEach((pr) => {
      if (pr.status === 'PAID' && now >= pr.start && now < pr.end) pr.status = 'CURRENT';
    });
  }
  return periods;
};

export const PERIOD_STATUS_META: Record<PeriodStatus, { label: string; cls: string }> = {
  PAID: { label: 'Lunas', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CURRENT: { label: 'Lunas · berjalan', cls: 'bg-emerald-600 text-white border-emerald-600' },
  DUE: { label: 'Wajib bayar', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  UPCOMING: { label: 'Tersedia', cls: 'bg-slate-50 text-slate-500 border-slate-200' },
  NOT_USED: { label: 'Tidak dipakai', cls: 'bg-slate-50 text-slate-400 border-slate-200' },
  PENDING: { label: 'Menunggu pencairan', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
