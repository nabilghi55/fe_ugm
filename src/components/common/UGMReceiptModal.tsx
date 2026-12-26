import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, MessageCircle, Printer, Scissors } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { QRCodeView } from './QRCodeView';
import { PawnTransaction } from '../../types';
import { conditionLabel, getAssetDisplayName } from '../../utils/formatters';
import { printElementById } from '../../utils/printReceipt';
import { currentPeriodLabel } from '../../utils/periods';
import { useAuthStore } from '../../store/authStore';
import { ThermalPaper, TLine, TQr, TRow, TSign } from './ThermalReceipt';

interface UGMReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  pawn: PawnTransaction | null;
  /** Langsung buka dialog print saat modal muncul (dipakai setelah pencairan) */
  autoPrint?: boolean;
  /** Dipanggil setiap kali tombol cetak ditekan (untuk menandai nota sudah dicetak) */
  onPrinted?: () => void;
}

export const UGMReceiptModal: React.FC<UGMReceiptModalProps> = ({
  isOpen,
  onClose,
  pawn,
  autoPrint,
  onPrinted,
}) => {
  const [copiedWA, setCopiedWA] = useState(false);
  const [printFormat, setPrintFormat] = useState<'THERMAL_80MM' | 'TWO_PLY'>('THERMAL_80MM');
  const autoPrintedFor = useRef<string | null>(null);
  const cashierName = useAuthStore((st) => st.user?.full_name) || 'Kasir';

  // Cetak otomatis sekali per transaksi saat modal dibuka dengan autoPrint
  useEffect(() => {
    if (!isOpen) {
      autoPrintedFor.current = null;
      return;
    }
    if (autoPrint && pawn && autoPrintedFor.current !== pawn.id) {
      autoPrintedFor.current = pawn.id;
      const t = setTimeout(() => handlePrint(), 500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoPrint, pawn?.id]);

  if (!pawn) return null;

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const branchName = pawn.branch?.name || 'Cabang Nanggalo (Pusat Padang)';
  const branchAddress = pawn.branch?.address || 'Jl. Siteba No. 12, Nanggalo, Kota Padang';
  const branchPhone = pawn.branch?.phone || '0751-441122';
  const customerName = pawn.customer?.full_name || 'Nasabah UGM';
  const customerPhone = pawn.customer?.phone || pawn.customer?.whatsapp || '';
  const customerNik = pawn.customer?.nik || '-';
  const customerAddress = pawn.customer?.address || 'Kota Padang';

  const assetBrand = pawn.appraisal?.asset?.brand || '';
  const assetModel = pawn.appraisal?.asset?.model || '';
  const assetVariant = pawn.appraisal?.asset?.variant || '';
  const fullAssetName = getAssetDisplayName(assetBrand, assetModel, assetVariant);
  const licensePlate = pawn.appraisal?.asset?.license_plate || '';
  const serialNumber = pawn.appraisal?.asset?.serial_number || pawn.appraisal?.asset?.imei || '-';
  const physicalCondition = pawn.appraisal?.asset?.physical_condition || 'BAIK / NORMAL';

  const principal = pawn.principal_amount || 0;
  // Admin fee default 10%
  const adminFee = pawn.administration_fee || Math.round(principal * 0.10);
  const interestRate = pawn.interest_rate || 10.0;
  const interestAmount = pawn.interest_amount || Math.round(principal * (interestRate / 100.0));
  const netDisbursement = principal - adminFee;
  // Persentase sebenarnya: biaya admin bisa diubah penaksir saat membuat transaksi
  const adminPercent = principal ? Number(((adminFee / principal) * 100).toFixed(1)).toLocaleString('id-ID') : '0';

  const sbgNumber = `SBG-UGM-${pawn.pawn_number.replace('PWN-', '')}`;
  const loanDateStr = new Date(pawn.loan_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const dueDateStr = new Date(pawn.due_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

  // Template Pesan WhatsApp Resmi UGM
  const generateWAMessage = () => {
    return `*SURAT BUKTI GADAI ELEKTRONIK (SBG) - USAHA GADAI MANDIRI (UGM)*
------------------------------------------------
Yth. Bpk/Ibu *${customerName}*,
Terima kasih telah bertransaksi di *Usaha Gadai Mandiri (UGM)*. Berikut kami sampaikan tanda bukti nota transaksi gadai Anda:

📌 *DATA TRANSAKSI:*
• No. Registrasi SBG: *${sbgNumber}*
• No. Transaksi: ${pawn.pawn_number}
• Tanggal Akad: ${loanDateStr}
• Tanggal Jatuh Tempo: *${dueDateStr}* (Siklus 10 Hari)
• Unit Cabang: ${branchName}

📦 *DATA BARANG AGUNAN:*
• Barang: *${fullAssetName}*
${licensePlate ? `• *NOMOR PLAT KENDARAAN:* *${licensePlate}*\n` : ''}• No. Seri / IMEI: ${serialNumber}
• Kondisi: ${physicalCondition}

💰 *RINCIAN POKOK & BIAYA:*
• Pokok Pinjaman: *${formatIDR(principal)}*
• Biaya Administrasi (10%): ${formatIDR(adminFee)}
• *Pencairan Bersih Diterima:* *${formatIDR(netDisbursement)}*

⚠️ *KETENTUAN PENEBUSAN & PERPANJANGAN:*
1. Masa gadai 10 hari. Perpanjangan +10 hari dikenakan biaya admin 10% dari pinjaman pokok, maksimal 3x.
2. Pengambilan agunan wajib menunjukkan KTP asli dan bukti fisik nota ini.
3. Hubungi CS Cabang: ${branchPhone}

Simpan pesan ini sebagai bukti sah Anda.
_Usaha Gadai Mandiri - Solusi Aman, Terpercaya, & Berkah._`;
  };

  const handleSendWA = () => {
    let cleanPhone = customerPhone.replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.slice(1);
    }
    const textEncoded = encodeURIComponent(generateWAMessage());
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${textEncoded}`
      : `https://wa.me/?text=${textEncoded}`;
    window.open(waUrl, '_blank');
  };

  const handleCopyWA = () => {
    navigator.clipboard.writeText(generateWAMessage());
    setCopiedWA(true);
    setTimeout(() => setCopiedWA(false), 2000);
  };

  const handlePrint = () => {
    const isThermal = printFormat === 'THERMAL_80MM';
    printElementById(isThermal ? 'printable-thermal-receipt' : 'printable-ugm-receipt', `Nota UGM - ${sbgNumber}`, isThermal);
    onPrinted?.();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Nota ${pawn.pawn_number}`} maxWidth="4xl">
      <div className="space-y-4 font-sans text-[13px] text-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-md border border-slate-300 p-0.5">
            {([['THERMAL_80MM', 'Struk 80 mm'], ['TWO_PLY', 'A4, 2 lembar']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={printFormat === value}
                onClick={() => setPrintFormat(value)}
                className={`rounded px-3 py-1.5 text-[13px] font-medium ${printFormat === value ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleCopyWA} className="btn btn-secondary">
              {copiedWA ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedWA ? 'Tersalin' : 'Salin pesan'}
            </button>
            <button type="button" onClick={handleSendWA} className="btn btn-secondary">
              <MessageCircle className="h-4 w-4" /> Kirim WhatsApp
            </button>
            <button type="button" onClick={handlePrint} className="btn btn-primary">
              <Printer className="h-4 w-4" /> Cetak
            </button>
          </div>
        </div>

        {/* ================= MODE 1: THERMAL 80MM (POS-80) ================= */}
        {printFormat === 'THERMAL_80MM' && (
          <ThermalPaper id="printable-thermal-receipt">
            <div className="thermal-center">
              <p className="thermal-title">USAHA GADAI MANDIRI</p>
              <p className="thermal-bold">Syariah Padang (Bebas Riba)</p>
              <p>{branchName}</p>
              <p>{branchAddress}</p>
              <p>Telp/WA {branchPhone}</p>
            </div>
            <TLine />
            <TRow label="No. SBG" value={sbgNumber} bold />
            <TRow label="Tgl akad" value={loanDateStr} />
            <TRow label="Jatuh tempo" value={dueDateStr} bold />
            <TRow label="Periode" value={currentPeriodLabel(pawn)} />
            <TRow label="Kasir" value={cashierName} />
            <TLine />
            <p className="thermal-heading">NASABAH</p>
            <TRow label="Nama" value={customerName} bold />
            <TRow label="NIK" value={customerNik} />
            <TRow label="No. HP" value={customerPhone || '-'} />
            <TLine />
            <p className="thermal-heading">BARANG AGUNAN</p>
            <p className="thermal-bold">{fullAssetName}</p>
            {licensePlate && <TRow label="No. plat" value={licensePlate} bold />}
            {serialNumber !== '-' && <TRow label="No. seri/IMEI" value={serialNumber} />}
            <TRow label="Kondisi" value={conditionLabel(physicalCondition)} />
            <TLine />
            <TRow label="Pokok pinjaman" value={formatIDR(principal)} bold />
            <TRow label={`Biaya admin (${adminPercent}%)`} value={formatIDR(adminFee)} />
            <div style={{ height: 4 }} />
            <TRow label="DITERIMA" value={formatIDR(netDisbursement)} bold big />
            <TLine />
            <p className="thermal-heading">KETENTUAN</p>
            <p>1. Masa gadai 10 hari sejak tanggal akad.</p>
            <p>2. Perpanjangan +10 hari, biaya admin 10% dari pokok, maksimal 3x (total 40 hari).</p>
            <p>3. Penebusan wajib membawa struk asli ini dan KTP asli.</p>
            <TLine />
            <TQr value={sbgNumber} />
            <div style={{ height: 10 }} />
            <TSign left={customerName} right={cashierName} />
            <div style={{ height: 10 }} />
            <p className="thermal-center thermal-bold">Simpan nota ini dengan baik</p>
          </ThermalPaper>
        )}

        {/* ================= MODE 2: PRINTABLE AREA DUA RANGKAP (LEMBAR UGM & NASABAH) ================= */}
        {printFormat === 'TWO_PLY' && (
        <div id="printable-ugm-receipt" className="space-y-6 print:m-0 print:p-0">
          {/* ================= LEMBAR 1: BUKTI FISIK UGM (ARSIP KANTOR) ================= */}
          <div className="p-5 rounded-2xl bg-white border-2 border-slate-300 shadow-sm space-y-3.5 print:border-black print:p-2 print:shadow-none">
            {/* Header / Kop Nota */}
            <div className="border-b-2 border-slate-800 pb-2.5 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-black text-[10px] tracking-wider uppercase">
                    LEMBAR 1: BUKTI FISIK UGM (ARSIP KANTOR)
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700">AKAD RAHN SYARIAH (10 HARI)</span>
                </div>
                <h2 className="text-base font-black text-slate-900 mt-1 tracking-tight">USAHA GADAI MANDIRI (UGM)</h2>
                <p className="text-[11px] text-slate-600">
                  {branchName} · {branchAddress} · Telp: {branchPhone}
                </p>
              </div>

              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">No. SBG UGM:</span>
                <span className="text-sm font-mono font-black text-emerald-800 block">{sbgNumber}</span>
                <span className="text-[10px] text-slate-500 font-mono block">Trans: {pawn.pawn_number}</span>
              </div>
            </div>

            {/* Grid 2 Kolom: Identitas Nasabah & Agunan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-b border-slate-200 pb-3">
              {/* Kolom 1: Nasabah */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-0.5">
                  1. IDENTITAS NASABAH (RAHIN)
                </p>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-500 text-[11px]">Nama:</span>
                  <span className="col-span-2 font-bold text-slate-900">{customerName}</span>
                  <span className="text-slate-500 text-[11px]">NIK / KTP:</span>
                  <span className="col-span-2 font-mono font-semibold">{customerNik}</span>
                  <span className="text-slate-500 text-[11px]">No. HP / WA:</span>
                  <span className="col-span-2 font-semibold text-emerald-800">{customerPhone}</span>
                  <span className="text-slate-500 text-[11px]">Alamat:</span>
                  <span className="col-span-2 text-slate-700 text-[11px]">{customerAddress}</span>
                </div>
              </div>

              {/* Kolom 2: Agunan & Plat Nomor */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-0.5">
                  2. BARANG AGUNAN (MARHUN)
                </p>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-500 text-[11px]">Barang:</span>
                  <span className="col-span-2 font-bold text-slate-900">{fullAssetName}</span>

                  {licensePlate && (
                    <>
                      <span className="text-rose-700 font-bold text-[11px]">NOMOR PLAT:</span>
                      <span className="col-span-2 font-mono font-black text-rose-700 text-xs bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 w-fit">
                        {licensePlate}
                      </span>
                    </>
                  )}

                  <span className="text-slate-500 text-[11px]">No Seri / IMEI:</span>
                  <span className="col-span-2 font-mono text-slate-700">{serialNumber}</span>
                  <span className="text-slate-500 text-[11px]">Kondisi Fisik:</span>
                  <span className="col-span-2 text-slate-800">{physicalCondition}</span>
                </div>
              </div>
            </div>

            {/* Rincian Finansial & Jatuh Tempo (10 Hari) */}
            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-semibold">Pokok Pinjaman</span>
                <span className="text-sm font-black font-mono text-slate-900">{formatIDR(principal)}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-semibold">Admin (10% Pencairan)</span>
                <span className="text-xs font-bold font-mono text-slate-800">{formatIDR(adminFee)}</span>
              </div>
              <div>
                <span className="text-emerald-700 block text-[10px] uppercase font-bold">Diterima Bersih</span>
                <span className="text-xs font-black font-mono text-emerald-900">{formatIDR(netDisbursement)}</span>
              </div>
              <div>
                <span className="text-rose-600 block text-[10px] uppercase font-bold">Jatuh Tempo (10 Hari)</span>
                <span className="text-xs font-black text-rose-700">{dueDateStr}</span>
              </div>
            </div>

            {/* Tanda Tangan & QR Code Lembar 1 */}
            <div className="pt-2 flex items-end justify-between text-center px-4">
              <div className="min-w-[130px] space-y-8">
                <p className="text-[10px] font-semibold text-slate-600">Nasabah (Peminjam)</p>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 text-[11px]">{customerName}</p>
                  <p className="text-[9px] text-slate-400">Tanda Tangan Asli</p>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center p-1.5 rounded-lg bg-white border border-slate-200">
                <QRCodeView value={sbgNumber} size={65} label={sbgNumber} />
                <span className="text-[8px] text-slate-400 mt-0.5">Arsip Resmi UGM</span>
              </div>

              <div className="min-w-[130px] space-y-8">
                <p className="text-[10px] font-semibold text-slate-600">Kasir / Petugas UGM</p>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 text-[11px]">Petugas Konter UGM</p>
                  <p className="text-[9px] text-slate-400">Cap & Paraf Sah</p>
                </div>
              </div>
            </div>
          </div>

          {/* ================= GARIS POTONG / PERFORASI ================= */}
          <div className="relative py-2 flex items-center justify-center">
            <div className="w-full border-t-2 border-dashed border-slate-400"></div>
            <span className="absolute bg-white px-3 text-[10px] text-slate-500 font-mono flex items-center gap-1.5 border border-slate-300 rounded-full py-0.5">
              <Scissors className="w-3.5 h-3.5 text-slate-600" />
              <span>Gunting / Sobek di sini untuk Lembar Nasabah</span>
            </span>
          </div>

          {/* ================= LEMBAR 2: BUKTI FISIK NASABAH (TANDA BUKTI SAH GADAI) ================= */}
          <div className="p-5 rounded-2xl bg-white border-2 border-emerald-300 shadow-sm space-y-3.5 print:border-black print:p-2 print:shadow-none">
            {/* Header Lembar Nasabah */}
            <div className="border-b-2 border-emerald-600 pb-2.5 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-black text-[10px] tracking-wider uppercase">
                    LEMBAR 2: BUKTI FISIK NASABAH (DISIMPAN NASABAH)
                  </span>
                  <span className="text-[11px] font-bold text-slate-700">TANDA BUKTI HAK AMBIL AGUNAN</span>
                </div>
                <h2 className="text-base font-black text-slate-900 mt-1 tracking-tight">USAHA GADAI MANDIRI (UGM)</h2>
                <p className="text-[11px] text-slate-600">
                  {branchName} · {branchAddress} · CS: {branchPhone}
                </p>
              </div>

              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">No. SBG:</span>
                <span className="text-sm font-mono font-black text-emerald-800 block">{sbgNumber}</span>
                <span className="text-[10px] text-rose-600 font-bold block">Jatuh Tempo: {dueDateStr}</span>
              </div>
            </div>

            {/* Grid Ringkas Nasabah & Agunan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-b border-slate-200 pb-3">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-500 block uppercase">Nasabah:</span>
                <p className="font-bold text-slate-900">{customerName} ({customerNik})</p>
                <p className="text-[11px] text-slate-600">No HP: {customerPhone}</p>
                <p className="text-[11px] text-slate-600">Alamat: {customerAddress}</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-500 block uppercase">Barang Jaminan:</span>
                <p className="font-bold text-slate-900">{fullAssetName}</p>
                {licensePlate && (
                  <p className="text-xs font-bold text-rose-700 font-mono">
                    NOMOR PLAT: <span className="bg-rose-100 px-1.5 py-0.5 rounded">{licensePlate}</span>
                  </p>
                )}
                <p className="text-[11px] text-slate-600">No Seri / IMEI: {serialNumber}</p>
              </div>
            </div>

            {/* Ringkasan Biaya Lembar Nasabah */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-slate-500 block text-[10px]">Pokok Pinjaman:</span>
                <span className="font-extrabold text-slate-900 font-mono">{formatIDR(principal)}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Biaya Admin (10%):</span>
                <span className="font-bold text-slate-800 font-mono">{formatIDR(adminFee)}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Diterima Bersih:</span>
                <span className="font-extrabold text-emerald-800 font-mono">{formatIDR(netDisbursement)}</span>
              </div>
            </div>

            {/* Klausul Pengambilan Resmi */}
            <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-[10px] text-amber-900 leading-relaxed space-y-0.5">
              <p className="font-bold text-slate-900">PERHATIAN PENGAMBILAN & PERPANJANGAN:</p>
              <p>1. Lembar bukti fisik ini adalah tanda bukti hak milik & hak pengambilan agunan yang sah.</p>
              <p>2. Perpanjangan +10 hari dikenakan biaya admin 10% pinjaman pokok, maksimal 3x perpanjangan.</p>
              <p>3. Penebusan agunan wajib membawa lembar bukti ini beserta KTP asli yang masih berlaku.</p>
            </div>

            {/* Tanda Tangan & QR Code Lembar Nasabah */}
            <div className="pt-2 flex items-end justify-between text-center px-4">
              <div className="min-w-[130px] space-y-8">
                <p className="text-[10px] font-semibold text-slate-600">Nasabah (Pemilik)</p>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 text-[11px]">{customerName}</p>
                  <p className="text-[9px] text-slate-400">Tanda Tangan</p>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center p-1.5 rounded-lg bg-white border border-slate-200">
                <QRCodeView value={sbgNumber} size={65} label={sbgNumber} />
                <span className="text-[8px] text-slate-400 mt-0.5">Bukti Asli Nasabah</span>
              </div>

              <div className="min-w-[130px] space-y-8">
                <p className="text-[10px] font-semibold text-slate-600">Petugas Kasir UGM</p>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 text-[11px]">Kasir Cabang Padang</p>
                  <p className="text-[9px] text-slate-400">Cap & Paraf</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Modal Bottom Close */}
        <div className="flex justify-end pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
