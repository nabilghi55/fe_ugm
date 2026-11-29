import type { PawnTransaction, Payment } from '../types';

// Status setelah uang dicairkan -> nasabah wajib memegang nota SBG
const DISBURSED_STATUSES = [
  'ACTIVE', 'DUE_SOON', 'OVERDUE', 'EXTENDED', 'PAID', 'READY_FOR_RELEASE', 'RELEASED',
  'DEFAULTED', 'AUCTION_READY', 'AUCTIONED',
];

/** Nota SBG sudah semestinya dicetak (sudah cair) tapi belum tercatat dicetak */
export const needsNotaPrint = (p: PawnTransaction) => DISBURSED_STATUSES.includes(p.status) && !p.nota_printed_at;

/** Bukti pembayaran yang belum dicetak */
export const unprintedPayments = (p: PawnTransaction): Payment[] => (p.payments || []).filter((pay) => !pay.receipt_printed_at);
