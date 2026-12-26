import type { PawnTransaction } from '../types';

type Variant = 'default' | 'success' | 'warning' | 'danger' | 'info';

/** Nama status dalam bahasa kasir, dipakai di semua halaman */
const LABELS: Record<string, [string, Variant]> = {
  DRAFT: ['Draf', 'default'],
  WAITING_APPRAISAL: ['Menunggu taksiran', 'warning'],
  WAITING_APPROVAL: ['Menunggu persetujuan', 'warning'],
  APPROVED: ['Siap dicairkan', 'info'],
  ACTIVE: ['Berjalan', 'success'],
  DUE_SOON: ['Segera jatuh tempo', 'warning'],
  OVERDUE: ['Telat', 'danger'],
  EXTENDED: ['Diperpanjang', 'success'],
  PAID: ['Lunas', 'default'],
  READY_FOR_RELEASE: ['Siap diambil', 'info'],
  RELEASED: ['Barang diambil', 'default'],
  DEFAULTED: ['Gagal bayar', 'danger'],
  AUCTION_READY: ['Siap lelang', 'danger'],
  AUCTIONED: ['Sudah dilelang', 'default'],
  CANCELLED: ['Dibatalkan', 'default'],
  REJECTED: ['Ditolak', 'default'],
};

const RUNNING = ['ACTIVE', 'DUE_SOON', 'OVERDUE', 'EXTENDED'];

export const isRunning = (p: PawnTransaction) => RUNNING.includes(p.status);

/** Gadai berjalan yang sudah melewati jatuh tempo, walau status di server belum berubah */
export const isLate = (p: PawnTransaction) => isRunning(p) && Date.now() > new Date(p.due_date).getTime();

export const pawnStatus = (p: Pick<PawnTransaction, 'status'>): { label: string; variant: Variant } => {
  const [label, variant] = LABELS[p.status] || [p.status, 'default'];
  return { label, variant };
};
