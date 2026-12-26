import React, { useEffect, useRef } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useAuthStore } from '../../store/authStore';
import { ThermalPaper, TLine, TQr, TRow, TSign } from './ThermalReceipt';
import { printElementById } from '../../utils/printReceipt';
import { getAssetDisplayName } from '../../utils/formatters';
import type { PawnTransaction, Payment } from '../../types';
import { fmtDate, MAX_EXTENSIONS } from '../../utils/periods';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pawn: PawnTransaction | null; // data transaksi SETELAH pembayaran (jatuh tempo baru)
  payment: Payment | null;
  autoPrint?: boolean;
  onPrinted?: () => void;
}

const TYPE_LABEL: Record<string, string> = {
  EXTENSION_PAYMENT: 'Perpanjangan gadai (+10 hari)',
  INTEREST_PAYMENT: 'Pembayaran ujrah / biaya',
  FULL_PAYOFF: 'Pelunasan / penebusan',
  PARTIAL_PAYMENT: 'Cicilan pokok',
};

const formatIDR = (val: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);
const formatDate = (s?: string) =>
  s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-';

export const PaymentReceiptModal: React.FC<Props> = ({ isOpen, onClose, pawn, payment, autoPrint, onPrinted }) => {
  const autoPrintedFor = useRef<string | null>(null);
  const cashierName = useAuthStore((st) => st.user?.full_name) || 'Kasir';

  const handlePrint = () => {
    if (!payment) return;
    printElementById('printable-payment-receipt', `Bukti Bayar UGM - ${payment.payment_number}`, true);
    onPrinted?.();
  };

  useEffect(() => {
    if (!isOpen) {
      autoPrintedFor.current = null;
      return;
    }
    if (autoPrint && payment && autoPrintedFor.current !== payment.id) {
      autoPrintedFor.current = payment.id;
      const t = setTimeout(handlePrint, 500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoPrint, payment?.id]);

  if (!pawn || !payment) return null;

  const asset = pawn.appraisal?.asset;
  const assetName = getAssetDisplayName(asset?.brand || '', asset?.model || '', asset?.variant || '');
  const sbgNumber = `SBG-UGM-${pawn.pawn_number.replace('PWN-', '')}`;
  // Periode perpanjangan yang dibayar oleh pembayaran ini
  const exts = (pawn.extensions || []).filter((e) => e.payment_id === payment.id).sort((a, b) => a.extension_number - b.extension_number);
  const isPayoff = payment.payment_type === 'FULL_PAYOFF';
  const isExtension = payment.payment_type === 'EXTENSION_PAYMENT';
  const lines: [string, number][] = [
    ['Pokok dibayar', payment.principal_paid],
    ['Ujrah', payment.interest_paid],
    [payment.payment_type === 'FULL_PAYOFF' ? 'Biaya admin periode telat' : 'Biaya admin 10% pokok', payment.admin_paid],
    ['Biaya simpan', payment.storage_paid],
    ['Denda / ta\'widh', payment.penalty_paid],
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Bukti pembayaran" maxWidth="md">
      <div className="space-y-4 text-[13px] text-slate-800">
        <div className="flex items-center justify-between gap-3 ">
          <span className="text-slate-600">
            {payment.receipt_printed_at ? `Sudah dicetak ${formatDate(payment.receipt_printed_at)}` : 'Bukti belum dicetak'}
          </span>
          <button
            type="button"
            onClick={handlePrint}
            className="btn btn-primary"
          >
            <Printer className="h-4 w-4" /> Cetak
          </button>
        </div>

        <ThermalPaper id="printable-payment-receipt">
          <div className="thermal-center">
            <p className="thermal-title">USAHA GADAI MANDIRI</p>
            <p>{pawn.branch?.name || 'Kantor Cabang UGM'}</p>
            <p className="thermal-bold" style={{ marginTop: 6 }}>BUKTI PEMBAYARAN</p>
            <p className="thermal-bold">
              {exts.length > 0 && isExtension
                ? `Perpanjangan ke-${exts.map((e) => e.extension_number).join(', ')} dari ${MAX_EXTENSIONS}`
                : TYPE_LABEL[payment.payment_type] || payment.payment_type}
            </p>
            {exts.length > 0 && (
              <p>{fmtDate(exts[0].old_due_date)} – {fmtDate(exts[exts.length - 1].new_due_date)}</p>
            )}
          </div>
          <TLine />
          <TRow label="No. bayar" value={payment.payment_number} />
          <TRow label="Tanggal" value={formatDate(payment.created_at)} />
          <TRow label="No. transaksi" value={pawn.pawn_number} />
          <TRow label="Nasabah" value={pawn.customer?.full_name || '-'} bold />
          <TRow label="Barang" value={assetName || '-'} />
          {asset?.license_plate && <TRow label="No. plat" value={asset.license_plate} bold />}
          <TLine />
          {lines.filter(([, v]) => v > 0).map(([l, v]) => (
            <TRow key={l} label={l} value={formatIDR(v)} />
          ))}
          <TRow label="Metode" value={payment.payment_method === 'CASH' ? 'Tunai' : payment.payment_method} />
          <div style={{ height: 4 }} />
          <TRow label="TOTAL" value={formatIDR(payment.total_amount)} bold big />
          <TLine />
          {isExtension && <TRow label="Jatuh tempo baru" value={formatDate(pawn.due_date)} bold />}
          {isPayoff && <p className="thermal-center thermal-bold">LUNAS. Barang dapat diambil dengan membawa bukti ini dan KTP asli.</p>}
          {!isPayoff && !isExtension && <TRow label="Jatuh tempo" value={formatDate(pawn.due_date)} />}
          <TLine />
          <TQr value={sbgNumber} />
          <div style={{ height: 10 }} />
          <TSign left={pawn.customer?.full_name || 'Nasabah'} right={cashierName} />
          <div style={{ height: 10 }} />
          <p className="thermal-center thermal-bold">Simpan bukti ini dengan baik</p>
        </ThermalPaper>
      </div>
    </Modal>
  );
};
