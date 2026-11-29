import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { customerApi, pawnApi } from '../services/endpoints';
import { Customer, PawnTransaction } from '../types';
import { useAlert } from '../context/AlertContext';
import { useAuthStore } from '../store/authStore';
import { RiskBadge, RISK_META } from '../components/common/RiskBadge';
import { useRefreshOnActivate } from '../utils/dataSync';
import type { RiskStatus } from '../types';

export const CustomerDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [pawns, setPawns] = useState<PawnTransaction[]>([]);
  const { showSuccess, showError } = useAlert();
  const role = useAuthStore((st) => st.user?.role);
  const canEditRisk = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MANAGER';
  const [riskEdit, setRiskEdit] = useState<RiskStatus>('LANCAR');
  const [riskNote, setRiskNote] = useState('');
  const [savingRisk, setSavingRisk] = useState(false);

  useEffect(() => {
    if (customer) {
      setRiskEdit((customer.risk_status as RiskStatus) || 'LANCAR');
      setRiskNote(customer.risk_note || '');
    }
  }, [customer?.id, customer?.risk_status, customer?.risk_note]);

  const saveRisk = async () => {
    if (!customer) return;
    setSavingRisk(true);
    try {
      await customerApi.updateRisk(customer.id, riskEdit, riskNote);
      setCustomer(await customerApi.get(customer.id));
      showSuccess(`Status ${customer.full_name} sekarang ${riskEdit}.`, 'Status Diperbarui');
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Ubah Status');
    } finally {
      setSavingRisk(false);
    }
  };
  const navigate = useNavigate();

  const load = () => {
    if (id) {
      customerApi
        .get(id)
        .then((res) => setCustomer(res))
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
      pawnApi
        .list('', '', 1, 1000)
        .then((res) => setPawns((res.data || []).filter((p: PawnTransaction) => p.customer_id === id)))
        .catch(() => {});
    }
  };
  useEffect(load, [id]);
  useRefreshOnActivate(load);

  const handleVerifyOCR = async (docId: string, status: 'VERIFIED' | 'REJECTED') => {
    if (!docId) return;
    try {
      await customerApi.verifyOCR(docId, { status });
      showSuccess(`Status dokumen OCR KTP berhasil diubah menjadi ${status}`, 'Verifikasi OCR Selesai');
      if (id) {
        const updated = await customerApi.get(id);
        setCustomer(updated);
      }
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Update Status OCR');
    }
  };

  if (loading || !customer) {
    return <div className="p-8 text-center text-slate-500">Loading detail nasabah...</div>;
  }

  const ktpDocs = (customer.documents || []).filter((d) => d.document_type === 'KTP');
  const otherDocs = (customer.documents || []).filter((d) => d.document_type !== 'KTP');
  const docLabel: Record<string, string> = {
    SELFIE_WITH_FORM: 'Foto Nasabah Memegang Form',
    ASSET_PHOTO: 'Foto Barang',
    VIDEO_STATEMENT: 'Video Pernyataan / Fisik Barang',
  };
  const isVideo = (key: string) => /\.(mp4|mov|webm|3gp)$/i.test(key);

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Back Header */}
      <div className="flex items-center space-x-3">
        <button
          onClick={() => navigate('/customers')}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-800">{customer.full_name}</h1>
          <p className="text-xs text-emerald-700 font-mono font-bold">Kode Nasabah: {customer.customer_code}</p>
        </div>
      </div>

      {/* Status Risiko Nasabah */}
      {(() => {
        const overdueCount = pawns.filter(
          (p) => p.status === 'OVERDUE' || (['ACTIVE', 'EXTENDED', 'DUE_SOON'].includes(p.status) && new Date(p.due_date) < new Date())
        ).length;
        const extCount = pawns.reduce((n, p) => n + (p.extensions?.length || 0), 0);
        const changed = riskEdit !== (customer.risk_status || 'LANCAR') || riskNote !== (customer.risk_note || '');
        return (
          <Card className="bg-white border border-slate-200 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-start gap-4 text-xs">
              <div className="lg:w-1/3 space-y-1.5">
                <span className="text-sm font-semibold text-slate-800 block">Status Risiko</span>
                <RiskBadge status={customer.risk_status} note={customer.risk_note} />
                {customer.risk_note && <p className="text-slate-600">Alasan: {customer.risk_note}</p>}
                {customer.risk_updated_at && (
                  <p className="text-[11px] text-slate-400">Diubah {new Date(customer.risk_updated_at).toLocaleString('id-ID')}</p>
                )}
                <p className="text-[11px] text-slate-500">
                  Riwayat: {pawns.length} transaksi · {extCount} perpanjangan ·{' '}
                  <span className={overdueCount > 0 ? 'font-semibold text-rose-600' : ''}>{overdueCount} sedang telat</span>
                </p>
              </div>
              {canEditRisk ? (
                <div className="flex-1 grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-2 items-end">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Ubah status</label>
                    <select
                      value={riskEdit}
                      onChange={(e) => setRiskEdit(e.target.value as RiskStatus)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      {(Object.keys(RISK_META) as RiskStatus[]).map((k) => (
                        <option key={k} value={k}>{RISK_META[k].label} — {RISK_META[k].desc}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">
                      Alasan {riskEdit !== 'LANCAR' && <span className="text-rose-600">(wajib)</span>}
                    </label>
                    <input
                      value={riskNote}
                      onChange={(e) => setRiskNote(e.target.value)}
                      placeholder={riskEdit === 'BLACKLIST' ? 'mis. barang terindikasi curian' : riskEdit === 'PERINGATAN' ? 'mis. telat bayar 2x' : 'opsional'}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveRisk}
                    disabled={!changed || savingRisk || (riskEdit !== 'LANCAR' && !riskNote.trim())}
                    className="rounded-xl bg-slate-800 px-4 py-2 font-semibold text-white hover:bg-slate-900 disabled:opacity-40 cursor-pointer"
                  >
                    {savingRisk ? 'Menyimpan...' : 'Simpan Status'}
                  </button>
                </div>
              ) : (
                <p className="flex-1 text-[11px] text-slate-400 self-center">Hanya Admin / Manager yang dapat mengubah status nasabah.</p>
              )}
            </div>
          </Card>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer Bio Card */}
        <Card className="lg:col-span-1 space-y-4 bg-white border border-slate-200 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">Informasi Pribadi Nasabah</h3>
          
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-slate-500 block">NIK</span>
              <span className="font-mono font-bold text-slate-800">{customer.nik}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Nomor HP / WA</span>
              <span className="text-slate-800 font-medium">{customer.phone}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Email</span>
              <span className="text-slate-800">{customer.email || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Pekerjaan</span>
              <span className="text-slate-800">{customer.occupation || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Alamat Lengkap</span>
              <span className="text-slate-800">{customer.address || '-'}</span>
            </div>
          </div>
        </Card>

        {/* Customer Document & OCR Card */}
        <Card className="lg:col-span-2 space-y-4 bg-white border border-slate-200 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2 flex items-center justify-between">
            <span>Dokumentasi KTP & Verification OCR</span>
            <Badge variant="info">MinIO Signed Temporary URL</Badge>
          </h3>

          <div className="space-y-4">
            {ktpDocs.length > 0 ? (
              ktpDocs.map((doc) => (
                <div key={doc.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-700 mb-2 block">Foto {doc.document_type}</span>
                    {doc.view_url ? (
                      <img src={doc.view_url} alt="KTP Document" className="w-full h-48 object-cover rounded-xl border border-slate-200 shadow-sm" />
                    ) : (
                      <div className="w-full h-48 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 text-xs border border-slate-200">
                        Gambar Privat MinIO
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Hasil OCR Extraction</span>
                      <Badge variant={doc.verification_status === 'VERIFIED' ? 'success' : 'warning'}>
                        {doc.verification_status} ({doc.ocr_confidence || 90}%)
                      </Badge>
                    </div>

                    <div className="p-3 rounded-lg bg-white border border-slate-200 text-[11px] font-mono text-slate-600 space-y-1">
                      <p>NIK: 3171012345670001</p>
                      <p>Nama: NASABAH VERIFIED OCR</p>
                      <p>Tgl Lahir: 1990-05-15</p>
                      <p>Status: UNVERIFIED REVIEW NEEDED</p>
                    </div>

                    <div className="pt-2 flex space-x-2">
                      <button
                        onClick={() => handleVerifyOCR(doc.id, 'VERIFIED')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold flex items-center space-x-1 cursor-pointer hover:bg-emerald-100 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Verifikasi & Konfirmasi</span>
                      </button>
                      <button
                        onClick={() => handleVerifyOCR(doc.id, 'REJECTED')}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-300 text-xs font-semibold flex items-center space-x-1 cursor-pointer hover:bg-rose-100 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        <span>Tolak KTP</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">Belum ada dokumen KTP ter-upload.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Riwayat Gadai Nasabah */}
      <Card className="space-y-3 bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-semibold text-slate-800">Riwayat Gadai ({pawns.length})</h3>
          <button
            onClick={() => navigate('/pawn-transactions?new=1')}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            + Gadai Baru
          </button>
        </div>
        {pawns.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {pawns.map((p) => (
              <button
                key={p.id}
                onClick={() => navigate(`/pawn-transactions/${p.id}`)}
                className="w-full flex items-center justify-between gap-3 py-2.5 text-left text-xs hover:bg-slate-50 px-2 rounded-lg cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-800 truncate">
                    {p.appraisal?.asset ? `${p.appraisal.asset.brand} ${p.appraisal.asset.model}` : '-'}
                  </span>
                  <span className="block text-[11px] text-slate-500 font-mono">
                    {p.pawn_number} · jatuh tempo {new Date(p.due_date).toLocaleDateString('id-ID')}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-mono font-semibold text-slate-900">
                    {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p.principal_amount)}
                  </span>
                  <Badge variant={p.status === 'ACTIVE' ? 'success' : p.status === 'OVERDUE' ? 'warning' : 'info'}>{p.status}</Badge>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 py-4 text-center">Belum ada transaksi gadai.</p>
        )}
      </Card>

      {/* Dokumentasi Lainnya: foto pegang form, foto barang, video */}
      <Card className="space-y-4 bg-white border border-slate-200 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
          Dokumentasi Lainnya ({otherDocs.length})
        </h3>
        {otherDocs.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {otherDocs.map((doc) => (
              <div key={doc.id} className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">{docLabel[doc.document_type] || doc.document_type}</span>
                {doc.view_url && isVideo(doc.object_key) ? (
                  <video src={doc.view_url} controls preload="metadata" className="w-full h-48 rounded-xl border border-slate-200 bg-black" />
                ) : doc.view_url ? (
                  <a href={doc.view_url} target="_blank" rel="noreferrer">
                    <img src={doc.view_url} alt={doc.document_type} className="w-full h-48 object-cover rounded-xl border border-slate-200 hover:opacity-90" />
                  </a>
                ) : (
                  <div className="w-full h-48 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 text-xs border border-slate-200">
                    File tidak tersedia
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 py-4 text-center">Belum ada foto pegang form, foto barang, atau video.</p>
        )}
      </Card>
    </div>
  );
};
