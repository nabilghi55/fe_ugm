import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { UserPlus, Search, ArrowRight } from 'lucide-react';
import { NewCustomerFields, NewCustomerData, EMPTY_CUSTOMER, useNikDuplicate, validateNewCustomer } from '../components/customer/NewCustomerFields';
import { RiskBadge } from '../components/common/RiskBadge';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { customerApi, storageApi } from '../services/endpoints';
import { Customer } from '../types';
import { useRefreshOnActivate } from '../utils/dataSync';
import { Pager, usePaged } from '../components/ui/Pager';
import { useAlert } from '../context/AlertContext';

export const Customers: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const { showSuccess, showError, showWarning } = useAlert();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State (komponen & aturan yang sama dengan Gadai Baru)
  const [form, setForm] = useState<NewCustomerData>(EMPTY_CUSTOMER);
  const [submitting, setSubmitting] = useState(false);
  const nikMatch = useNikDuplicate(form.nik, isModalOpen);
  const formError = validateNewCustomer(form, nikMatch);
  const resetForm = () => setForm(EMPTY_CUSTOMER);
  const { nik, fullName, gender, phone, address, occupation, ktpFile, formPhotoFile } = form;

  const navigate = useNavigate();
  const location = useLocation();

  // Pencarian dari kolom cari di header (/customers?search=...)
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('search');
    if (q !== null) setSearch(q);
  }, [location.search]);

  const pagedCustomers = usePaged(customers, 50);

  const fetchCustomers = () => {
    setLoading(true);
    customerApi
      .list(search, 1, 5000)
      .then((res) => setCustomers(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCustomers();
  }, [search]);
  useRefreshOnActivate(fetchCustomers);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formError) return;
    setSubmitting(true);
    try {
      const uploads: { file: File; type: string; folder: string }[] = [
        ...(ktpFile ? [{ file: ktpFile, type: 'KTP', folder: 'ktp' }] : []),
        ...(formPhotoFile ? [{ file: formPhotoFile, type: 'SELFIE_WITH_FORM', folder: 'selfie-form' }] : []),
      ];

      // 1) Upload semua file dulu. Kalau ada yang gagal, berhenti di sini:
      //    nasabah belum dibuat, jadi petugas cukup klik Simpan lagi (tidak ada NIK dobel).
      const uploaded: { type: string; objectKey: string }[] = [];
      for (const u of uploads) {
        const presigned = await storageApi.getPresignedUpload(u.file.name, u.file.type, u.folder);
        await storageApi.uploadToPresignedUrl(presigned.upload_url, u.file);
        uploaded.push({ type: u.type, objectKey: presigned.object_key });
      }

      // 2) Simpan nasabah
      const cust = await customerApi.create({
        nik,
        full_name: fullName,
        gender,
        phone,
        whatsapp: phone,
        address,
        occupation,
      });

      // 3) Catat dokumen ke nasabah
      const failedDocs: string[] = [];
      for (const u of uploaded) {
        try {
          await customerApi.addDocument(cust.id, u.type, u.objectKey);
        } catch {
          failedDocs.push(u.type);
        }
      }

      setIsModalOpen(false);
      resetForm();
      fetchCustomers();
      if (failedDocs.length > 0) {
        showWarning(
          `Nasabah ${fullName} tersimpan, tetapi ${failedDocs.length} dokumen gagal dicatat (${failedDocs.join(', ')}).`,
          'Sebagian Dokumen Gagal'
        );
      } else {
        showSuccess(`Nasabah baru atas nama ${fullName} berhasil didaftarkan!`, 'Nasabah Didaftarkan');
      }
    } catch (err: any) {
      showError(err.response?.data?.message || err.message, 'Gagal Menambah Nasabah');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manajemen Nasabah</h1>
          <p className="text-xs text-slate-500">Registrasi nasabah baru, verifikasi identitas NIK, dan dokumentasi KTP</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl flex items-center space-x-2 text-xs font-semibold cursor-pointer shadow-sm transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>Registrasi Nasabah Baru</span>
        </button>
      </div>

      <Card className="p-4 flex items-center space-x-3 bg-white border border-slate-200 shadow-sm">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari berdasarkan Nama, NIK, Kode Nasabah, atau Nomor HP..."
          className="w-full bg-transparent border-none text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
        />
      </Card>

      {/* Risk & Legal Alert Banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex items-start gap-3">
        <div className="rounded-lg bg-amber-100 p-1.5 text-amber-700 flex-shrink-0 font-bold text-xs">
          HUKUM
        </div>
        <div className="space-y-0.5">
          <p className="font-semibold text-amber-950">Status Risiko & Blacklist Nasabah</p>
          <p className="text-amber-800/90 leading-relaxed text-[11px]">
            Nasabah berstatus <strong>BLACKLIST</strong> otomatis diblokir dari pengajuan gadai baru (mis. barang curian, sengketa kepemilikan, macet berulang). Status <strong>PERINGATAN</strong> tetap boleh gadai namun petugas akan diberi peringatan. Status diatur Admin / Manager di halaman Detail Nasabah.
          </p>
        </div>
      </div>

      <Card className="overflow-hidden p-0 bg-white border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[900px]">
            <colgroup>
            <col style={{ width: '20%' }} />
            <col style={{ width: '22%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '11%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Kode / NIK</th>
                <th>Nama Lengkap</th>
                <th>No HP / WA</th>
                <th>Status Profil</th>
                <th>Dokumen</th>
                <th className="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pagedCustomers.pageItems.map((c) => {
                return (
                  <tr key={c.id}>
                    <td>
                      <span className="font-mono font-bold text-emerald-700 block truncate" title={c.customer_code}>{c.customer_code}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{c.nik}</span>
                    </td>
                    <td className="font-semibold text-slate-800">
                      <div className="truncate" title={c.full_name}>{c.full_name}</div>
                      <div className="text-[11px] text-slate-400 font-normal">{c.occupation || 'Wiraswasta'}</div>
                    </td>
                    <td className="text-slate-700 font-medium">{c.phone}</td>
                    <td>
                      <RiskBadge status={c.risk_status} note={c.risk_note} />
                    </td>
                    <td>
                      <Badge variant={c.documents?.some((d) => d.document_type === 'KTP') ? 'success' : 'warning'}>
                        {c.documents?.some((d) => d.document_type === 'KTP') ? 'KTP TERUNGGAH' : 'BELUM UNGGAH KTP'}
                      </Badge>
                    </td>
                    <td className="text-center">
                      <button
                        onClick={() => navigate(`/customers/${c.id}`)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium cursor-pointer transition-colors border border-emerald-200"
                      >
                        Detail <ArrowRight className="w-3.5 h-3.5 inline ml-1 text-emerald-600" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {customers.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-xs">
                    Belum ada data nasabah. Klik tombol di atas untuk mendaftar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager page={pagedCustomers.page} totalPages={pagedCustomers.totalPages} total={pagedCustomers.total} pageSize={50} onPage={pagedCustomers.setPage} label="nasabah" />
      </Card>

      {/* Form Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Registrasi Nasabah Baru" maxWidth="4xl">
        <form onSubmit={handleCreateCustomer} className="space-y-5 text-xs text-slate-800">
          <NewCustomerFields
            value={form}
            onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
            disabled={submitting}
            nikMatch={nikMatch}
          />
          <p className="text-[11px] text-slate-500">Foto barang &amp; video diunggah saat membuat Gadai Baru (langkah Barang).</p>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-[11px] font-medium text-amber-700 min-h-[1em]">{submitting ? 'Menyimpan nasabah...' : formError}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!!formError || submitting}
                className="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Nasabah'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

