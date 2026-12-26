import React, { useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { PrinterSettingsModal } from '../components/common/PrinterSettingsModal';
import { settingsApi } from '../services/endpoints';
import { useAlert } from '../context/AlertContext';

export const Settings: React.FC = () => {
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const { showSuccess, showError } = useAlert();
  const [ltv, setLtv] = useState<number>(70);
  const [savedLtv, setSavedLtv] = useState<number>(70);
  const [saving, setSaving] = useState(false);
  const [grace, setGrace] = useState<number>(0);
  const [savedGrace, setSavedGrace] = useState<number>(0);

  useEffect(() => {
    settingsApi.get().then((st) => {
      setLtv(st.ltv_percent);
      setSavedLtv(st.ltv_percent);
      setGrace(st.grace_days ?? 0);
      setSavedGrace(st.grace_days ?? 0);
    }).catch(console.error);
  }, []);

  const saveGrace = async () => {
    setSaving(true);
    try {
      const st = await settingsApi.updateGrace(grace);
      setSavedGrace(st.grace_days);
      showSuccess(st.grace_days ? `Masa tenggang ${st.grace_days} hari setelah jatuh tempo.` : 'Tanpa masa tenggang: telat 1 hari langsung masuk periode berikutnya.', 'Masa Tenggang Disimpan');
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const saveLtv = async () => {
    setSaving(true);
    try {
      const st = await settingsApi.updateLtv(ltv);
      setSavedLtv(st.ltv_percent);
      showSuccess(`LTV sekarang ${st.ltv_percent}% untuk semua barang.`, 'LTV Disimpan');
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Menyimpan LTV');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Tarif & LTV</h1>
        <p className="text-[13px] text-slate-500">Batas pinjaman, aturan biaya, dan printer.</p>
      </div>

      {/* Syariah Compliance Banner */}
      <div className="rounded-md border border-blue-200 bg-blue-50/70 p-4 text-[13px] text-blue-950 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-blue-700 flex-shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-semibold text-blue-950">Landasan Syariah (Fatwa DSN-MUI No. 25 & 26/DSN-MUI/III/2002)</p>
          <p className="text-blue-900/85 leading-relaxed text-[12px]">
            Pinjaman diberikan murni tanpa bunga (Qardh al-Hasan). Penghasilan usaha diperoleh dari <strong>Akad Ijarah</strong> atas jasa penitipan, penyimpanan di 3 gudang berpengaman, serta perawatan fisik barang gadai (Marhun), ditambah biaya administrasi riil.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* LTV seragam (tersimpan di server) */}
        <Card className="space-y-4 bg-white border border-slate-200">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Batas Pembiayaan (LTV)</h3>
          <div className="space-y-3 text-[13px]">
            <p className="text-slate-600">
              Satu angka LTV untuk semua jenis barang. Plafon pinjaman = <strong>harga taksiran penaksir × LTV</strong>. Perubahan langsung berlaku untuk
              Gadai Baru berikutnya (transaksi lama tidak berubah).
            </p>
            <div className="flex items-end gap-3">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">LTV (%)</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={ltv}
                    onChange={(e) => setLtv(Number(e.target.value))}
                    className="w-24 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-right text-base font-semibold text-blue-700 focus:outline-none focus:border-blue-500"
                  />
                  <span className="text-slate-500 text-sm">%</span>
                </div>
              </div>
              <button
                type="button"
                onClick={saveLtv}
                disabled={saving || ltv === savedLtv || !(ltv > 0 && ltv <= 100)}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white px-4 py-2 rounded-md font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan LTV'}
              </button>
            </div>
            <p className="text-[12px] text-slate-500">
              Contoh: taksiran Rp 10.000.000 × {ltv || 0}% = plafon{' '}
              <strong>{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(100000 * (ltv || 0))}</strong>
            </p>
          </div>
        </Card>

        {/* Aturan biaya (ditetapkan klien) */}
        <Card className="space-y-4 bg-white border border-slate-200">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Aturan Biaya Pinjaman</h3>
          <div className="space-y-2 text-[13px]">
            {[
              ['Periode awal', '10 hari, biaya admin 10% pokok (dipotong saat pencairan)'],
              ['Perpanjangan', '+10 hari per perpanjangan, biaya admin 10% pokok'],
              ['Batas perpanjangan', 'Maksimal 3x (total masa gadai 40 hari)'],
              ['Pelunasan', 'Sisa pokok (+10% per periode jika sudah lewat jatuh tempo)'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                <span className="text-slate-600">{k}</span>
                <span className="font-semibold text-slate-900 text-right">{v}</span>
              </div>
            ))}
            <div className="mt-2 rounded-md border border-slate-200 p-3 space-y-2">
              <label className="font-semibold text-slate-700 block">Masa tenggang setelah jatuh tempo</label>
              <p className="text-[12px] text-slate-500">
                Kelonggaran sebelum nasabah yang telat dihitung masuk periode berikutnya (+10% admin). 0 = telat 1 hari langsung masuk periode berikutnya.
                Berlaku juga untuk batas tandai lelang.
              </p>
              <div className="flex items-center gap-2">
                <input type="number" min={0} max={30} value={grace} onChange={(e) => setGrace(Math.max(0, Math.min(30, Number(e.target.value))))}
                  className="w-20 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-right font-semibold text-slate-900 focus:outline-none focus:border-blue-500" />
                <span className="text-slate-500">hari</span>
                <button type="button" onClick={saveGrace} disabled={saving || grace === savedGrace}
                  className="ml-auto bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white px-4 py-2 rounded-md font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Save className="w-4 h-4" /> Simpan
                </button>
              </div>
            </div>
            <p className="text-[12px] text-slate-400">Aturan biaya ini ditetapkan pemilik usaha dan berlaku untuk semua transaksi.</p>
          </div>
        </Card>

        {/* Printer & Kertas UGM Settings Card (Item 9) */}
        <Card className="space-y-4 bg-white border border-slate-200 md:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Setting Printer & Format Kertas UGM (Usaha Gadai Mandiri)</h3>
              <p className="text-[12px] text-slate-500">Pilihan format kertas kasir (NCR 2-Rangkap, Thermal 80mm/58mm, A5) dan panduan printer rekomendasi</p>
            </div>
            <button
              type="button"
              onClick={() => setIsPrinterModalOpen(true)}
              className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold flex items-center space-x-1.5 cursor-pointer transition-colors"
            >
              <span>Pengaturan printer</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-[13px]">
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Rekomendasi Utama:</span>
              <strong className="text-slate-900 text-[13px] block mt-0.5">Epson LX-310 Dot Matrix</strong>
              <span className="text-[11px] text-blue-700 font-medium">Kertas NCR 2-Rangkap (UGM & Nasabah)</span>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Standar Kasir Cepat:</span>
              <strong className="text-slate-900 text-[13px] block mt-0.5">Epson TM-T82X (Thermal 80mm)</strong>
              <span className="text-[11px] text-slate-600">Auto-cutter 200mm/s</span>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Pilihan Ekonomis:</span>
              <strong className="text-slate-900 text-[13px] block mt-0.5">Panda POS-80 / Iware 80mm</strong>
              <span className="text-[11px] text-slate-600">Dual USB + Bluetooth</span>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Mobile / Lapangan:</span>
              <strong className="text-slate-900 text-[13px] block mt-0.5">Mini Bluetooth POS 58mm</strong>
              <span className="text-[11px] text-slate-600">Baterai portabel praktis</span>
            </div>
          </div>
        </Card>
      </div>

      <PrinterSettingsModal
        isOpen={isPrinterModalOpen}
        onClose={() => setIsPrinterModalOpen(false)}
      />
    </div>
  );
};

