import { pawnApi } from '../services/endpoints';
import type { PawnTransaction } from '../types';

/**
 * Ubah hasil scan / ketikan menjadi nomor transaksi (PWN-...).
 * Format yang dikenali:
 *  - QR nota (SBG):        SBG-UGM-261128170530-6D24  -> PWN-261128170530-6D24
 *  - Label gudang:          QR-PWN-261128170530-6D24   -> PWN-261128170530-6D24
 *  - Nomor transaksi:       PWN-261128170530-6D24
 * Mengembalikan null jika bukan kode transaksi.
 */
export const toPawnNumber = (raw: string): string | null => {
  const code = raw.trim().toUpperCase().replace(/\s+/g, '');
  let m = code.match(/^SBG-UGM-([0-9]{12}(?:-[0-9A-F]{4})?)$/);
  if (m) return `PWN-${m[1]}`;
  m = code.match(/^(?:QR-)?(PWN-[0-9]{12}(?:-[0-9A-F]{4})?)$/);
  if (m) return m[1];
  return null;
};

/** Cari transaksi berdasarkan kode hasil scan. null jika tidak ditemukan. */
export const findPawnByCode = async (raw: string): Promise<PawnTransaction | null> => {
  const pawnNumber = toPawnNumber(raw);
  if (!pawnNumber) return null;
  const res = await pawnApi.list('', encodeURIComponent(pawnNumber), 1, 5);
  return (res?.data || []).find((p: PawnTransaction) => p.pawn_number.toUpperCase() === pawnNumber) || null;
};
