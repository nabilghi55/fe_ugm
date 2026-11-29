import { pawnApi } from '../services/endpoints';
import type { PawnTransaction } from '../types';
import { MAX_EXTENSIONS, periodFee } from './periods';

// Siklus gadai/perpanjangan UGM = 10 hari. Pengingat muncul mulai H-3 sebelum jatuh tempo.
export const CYCLE_DAYS = 10;
export const REMIND_BEFORE_DAYS = 3;

const ACTIVE_STATUSES = ['ACTIVE', 'DUE_SOON', 'OVERDUE', 'EXTENDED'];

export type ReminderLevel = 'OVERDUE' | 'TODAY' | 'SOON';

export interface DueReminder {
  pawn: PawnTransaction;
  daysToDue: number; // negatif = sudah lewat
  level: ReminderLevel;
  extensionCount: number;
  assetName: string;
  extensionFee: number; // admin perpanjangan 10% dari pokok
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const daysUntil = (dateStr: string) => {
  const due = startOfDay(new Date(dateStr));
  const today = startOfDay(new Date());
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
};

export const getAssetName = (p: PawnTransaction) => {
  const a = p.appraisal?.asset;
  if (!a) return '-';
  const plate = (a as any).license_plate ? ` (${(a as any).license_plate})` : '';
  return `${a.brand} ${a.model}${plate}`;
};

export const fetchDueReminders = async (): Promise<DueReminder[]> => {
  const res = await pawnApi.list('', '', 1, 1000);
  const list = (res?.data || []) as PawnTransaction[];
  return list
    .filter((p) => ACTIVE_STATUSES.includes(p.status) && p.due_date)
    .map((p) => {
      const daysToDue = daysUntil(p.due_date);
      const level: ReminderLevel = daysToDue < 0 ? 'OVERDUE' : daysToDue === 0 ? 'TODAY' : 'SOON';
      return {
        pawn: p,
        daysToDue,
        level,
        extensionCount: p.extensions?.length || 0,
        assetName: getAssetName(p),
        extensionFee: periodFee(p),
      };
    })
    .filter((r) => r.daysToDue <= REMIND_BEFORE_DAYS)
    .sort((a, b) => a.daysToDue - b.daysToDue);
};

const formatIDR = (val: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

const formatDate = (s: string) =>
  new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export const buildReminderMessage = (r: DueReminder) => {
  const name = r.pawn.customer?.full_name || 'Nasabah';
  const status =
    r.level === 'OVERDUE'
      ? `telah *lewat jatuh tempo ${Math.abs(r.daysToDue)} hari* (jatuh tempo ${formatDate(r.pawn.due_date)})`
      : r.level === 'TODAY'
        ? `*jatuh tempo hari ini* (${formatDate(r.pawn.due_date)})`
        : `akan jatuh tempo dalam *${r.daysToDue} hari* (${formatDate(r.pawn.due_date)})`;

  return `*PENGINGAT PERPANJANGAN GADAI - USAHA GADAI MANDIRI (UGM)*
---------------------------------------------------
Yth. Bpk/Ibu *${name}*,
Gadai Anda *${r.pawn.pawn_number}* untuk barang *${r.assetName}* ${status}.

${r.extensionCount >= MAX_EXTENSIONS
    ? `⚠️ *Batas ${MAX_EXTENSIONS}x perpanjangan sudah habis.*
• Mohon lakukan *pelunasan* sebesar pokok ${formatIDR(r.pawn.principal_amount)} di kantor cabang UGM.`
    : `📌 *Perpanjangan ke-${r.extensionCount + 1} dari ${MAX_EXTENSIONS} (${CYCLE_DAYS} hari berikutnya):*
• Pokok Pinjaman: ${formatIDR(r.pawn.principal_amount)}
• Biaya Admin 10% pokok: *${formatIDR(r.extensionFee)}*

Silakan lakukan perpanjangan atau pelunasan di kantor cabang UGM.`}
Terima kasih.
_Usaha Gadai Mandiri - Aman & Terpercaya_`;
};

export const openWhatsApp = (phone: string, message: string) => {
  let clean = (phone || '').replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  window.open(`https://wa.me/${clean}?text=${encodeURIComponent(message)}`, '_blank');
};
