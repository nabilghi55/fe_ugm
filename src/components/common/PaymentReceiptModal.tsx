import React, { useEffect, useRef } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { QRCodeView } from './QRCodeView';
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
  EXTENSION_PAYMENT: 'PERPANJANGAN GADAI (+10 HARI)',
  INTEREST_PAYMENT: 'PEMBAYARAN UJRAH / BIAYA',
  FULL_PAYOFF: 'PELUNASAN / PENEBUSAN',
  PARTIAL_PAYMENT: 'CICILAN POKOK',
};

const formatIDR = (val: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);
const formatDate = (s?: string) =>
  s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-';

export const PaymentReceiptModal: React.FC<Props> = ({ isOpen, onClose, pawn, payment, autoPrint, onPrinted }) => {
  const autoPrintedFor = useRef<string | null>(null);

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
    ['Ujrah / bunga', payment.interest_paid],
    [payment.payment_type === 'FULL_PAYOFF' ? 'Biaya admin periode telat' : 'Biaya admin 10% pokok', payment.admin_paid],
    ['Biaya simpan', payment.storage_paid],
    ['Denda / ta\'widh', payment.penalty_paid],
  ];

  const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
    <div className={`flex justify-between gap-3 ${bold ? 'font-bold' : ''}`}>
      <span>{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Bukti Pembayaran Gadai" maxWidth="md">
      <div className="space-y-4 text-xs text-slate-800">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
          <span className="text-slate-600">
            {payment.receipt_printed_at ? `Sudah dicetak ${formatDate(payment.receipt_printed_at)}` : 'Bukti belum dicetak'}
          </span>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            <Printer className="h-4 w-4" /> Cetak Bukti (POS-80)
          </button>
        </div>

        <div className="flex justify-center">
          <div id="printable-payment-receipt" className="w-[320px] bg-white border border-slate-300 rounded-xl p-4 font-mono text-[11px] text-black space-y-2 shadow-sm">
            <div className="text-center space-y-0.5">
              <p className="font-bold text-[13px]">USAHA GADAI MANDIRI</p>
              <p>{pawn.branch?.name || 'Kantor Cabang UGM'}</p>
              <p className="font-bold pt-1">BUKTI PEMBAYARAN</p>
              <p className="font-bold">
                {exts.length > 0 && payment.payment_type === 'EXTENSION_PAYMENT'
                  ? `PERPANJANGAN KE-${exts.map((e) => e.extension_number).join(', ')} DARI ${MAX_EXTENSIONS}`
                  : TYPE_LABEL[payment.payment_type] || payment.payment_type}
              </p>
              {exts.length > 0 && (
                <p>Periode {fmtDate(exts[0].old_due_date)} – {fmtDate(exts[exts.length - 1].new_due_date)}</p>
              )}
            </div>
            <div className="border-t border-dashed border-black" />
            <Row label="No. Bayar" value={payment.payment_number} />
            <Row label="Tanggal" value={formatDate(payment.created_at)} />
            <Row label="No. Transaksi" value={pawn.pawn_number} />
            <Row label="Nasabah" value={pawn.customer?.full_name || '-'} />
            <Row label="Barang" value={assetName || '-'} />
            {asset?.license_plate && <Row label="Plat" value={asset.license_plate} />}
            <div className="border-t border-dashed border-black" />
            {lines.filter(([, v]) => v > 0).map(([l, v]) => (
              <Row key={l} label={l} value={formatIDR(v)} />
            ))}
            <div className="border-t border-black" />
            <Row label="TOTAL DIBAYAR" value={formatIDR(payment.total_amount)} bold />
            <Row label="Metode" value={payment.payment_method} />
            <div className="border-t border-dashed border-black" />
            {isExtension && <Row label="JATUH TEMPO BARU" value={formatDate(pawn.due_date)} bold />}
            {isPayoff && <p className="text-center font-bold">LUNAS — barang dapat diambil dengan membawa bukti ini &amp; KTP asli.</p>}
            {!isPayoff && !isExtension && <Row label="Jatuh tempo" value={formatDate(pawn.due_date)} />}
            <div className="flex flex-col items-center pt-1">
              <QRCodeView value={sbgNumber} size={70} label={sbgNumber} />
              <p className="text-[9px] text-slate-600 mt-0.5">Scan untuk membuka transaksi</p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-4 text-center">
              <div>
                <div className="border-t border-black pt-0.5">{pawn.customer?.full_name || 'Nasabah'}</div>
              </div>
              <div>
                <div className="border-t border-black pt-0.5">Kasir</div>
              </div>
            </div>
            <p className="text-center text-[9px] pt-1">*** Simpan bukti ini dengan baik ***</p>
          </div>
        </div>
      </div>
    </Modal>
  );
};
